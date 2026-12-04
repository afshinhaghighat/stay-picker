#!/usr/bin/env node
// Install smoke test: pack the library, install the tarball into a brand-new
// consumer project, and check that ESM, CommonJS, SSR and TypeScript all work
// exactly as a user would see them. Run after `npm run build`:
//
//   npm run smoke
//
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
const step = (msg) => console.log(`\n▶ ${msg}`);

step('Packing stay-picker');
const packOut = run('npm', ['pack', '--json', '--pack-destination', tmpdir()], root);
const [{ filename, files }] = JSON.parse(packOut);
const tarball = join(tmpdir(), filename);
console.log(`  ${filename} (${files.length} files)`);
const leaked = files.map((f) => f.path).filter((p) => /^(src|test|demo|stories|scripts)\//.test(p));
if (leaked.length) throw new Error(`Tarball contains source files: ${leaked.join(', ')}`);

const app = mkdtempSync(join(tmpdir(), 'stay-picker-consumer-'));
step(`Creating a clean consumer in ${app}`);
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }, null, 2));
run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', tarball, 'react@19', 'react-dom@19', 'typescript@5', '@types/react@19'], app);

step('ESM import of stay-picker/core (examples/validate-booking.mjs)');
copyFileSync(join(root, 'examples/validate-booking.mjs'), join(app, 'validate-booking.mjs'));
const out = run('node', ['validate-booking.mjs'], app);
console.log(out.replace(/^/gm, '  '));
const expected = [
  '2026-03-07 → 2026-03-10: OK, 3 nights',
  "2026-03-08 → 2026-03-11: REJECTED [blocked-arrival] Arrivals aren't possible on Sundays.",
  '2026-03-09 → 2026-03-14: REJECTED [crosses-unavailable] This stay overlaps an unavailable night on Mar 12 (Booked).',
  '2026-03-16 → 2026-03-17: REJECTED [min-stay] The minimum stay is 3 nights (this one is 1 night).',
  'Checkouts from 2026-03-07: 2026-03-10, 2026-03-11, 2026-03-12',
  'Moments: 2026-03-07T15:00:00-05:00[America/New_York] → 2026-03-10T11:00:00-04:00[America/New_York] (67 h, 3 nights)',
];
for (const line of expected) if (!out.includes(line)) throw new Error(`Missing expected output line:\n  ${line}`);

step('CommonJS require + server-side render of <StayPicker>');
writeFileSync(
  join(app, 'ssr.cjs'),
  `const React = require('react');
const { renderToString } = require('react-dom/server');
const { StayPicker, checkStay } = require('stay-picker');
const html = renderToString(React.createElement(StayPicker, { rules: { today: '2026-03-01', minNights: 2 } }));
if (!html.includes('March 2026') || !html.includes('role="grid"')) throw new Error('SSR output looks wrong');
if (checkStay({ checkIn: '2026-03-07', checkOut: '2026-03-10' }, {}).nights !== 3) throw new Error('CJS core broken');
console.log('  SSR ok,', html.length, 'bytes');
`,
);
console.log(run('node', ['ssr.cjs'], app).trimEnd());

step('Stylesheet export resolves');
console.log(run('node', ['-e', "console.log('  ' + require.resolve('stay-picker/styles.css'))"], app).trimEnd());

step('TypeScript types (strict, bundler resolution)');
writeFileSync(
  join(app, 'tsconfig.json'),
  JSON.stringify({ compilerOptions: { strict: true, noEmit: true, jsx: 'react-jsx', module: 'ESNext', moduleResolution: 'Bundler', target: 'ES2020', skipLibCheck: false, types: [] }, include: ['app.tsx'] }),
);
writeFileSync(
  join(app, 'app.tsx'),
  `import { useState } from 'react';
import { StayPicker, type StayRange, type StayRules, type ReasonCode } from 'stay-picker';
import { checkStay, REASON_PRIORITY } from 'stay-picker/core';

const rules: StayRules = { timeZone: 'Europe/Lisbon', minNights: 3, blockedArrivals: { weekdays: [7] } };
const code: ReasonCode | undefined = checkStay({ checkIn: '2026-03-07', checkOut: '2026-03-08' }, rules).reason?.code;
const p: number = REASON_PRIORITY['min-stay'];

export function App() {
  const [stay, setStay] = useState<StayRange | null>(null);
  return <StayPicker rules={rules} value={stay} onChange={(r, { nights }) => { setStay(r); void nights; }} onReject={(reason) => console.log(reason.code, code, p)} />;
}
`,
);
run('npx', ['tsc', '-p', '.'], app);
console.log('  tsc ok');

console.log(`\n✔ Smoke test passed (${readdirSync(join(app, 'node_modules/stay-picker/dist')).length} files in dist)`);
