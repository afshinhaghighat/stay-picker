# Stay Picker

[![CI](https://github.com/afshinhaghighat/stay-picker/actions/workflows/ci.yml/badge.svg)](https://github.com/afshinhaghighat/stay-picker/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/afshinhaghighat/stay-picker)](./LICENSE)
[![demo](https://img.shields.io/badge/demo-live-0f766e)](https://afshinhaghighat.github.io/stay-picker/)

**A React booking calendar that tells guests _why_ a date or stay is unavailable.**

Most date-range pickers grey out a day and leave the guest guessing. Stay Picker runs every
date through a small, pure rules engine (minimum stays, booked nights, no-arrival days, notice
periods, seasonal rules) and shows the reason in plain language: _"The minimum stay is 3 nights
(this one is 2 nights)"_, _"Arrivals aren't possible on Sundays"_. Every reason also has a typed
code, so your backend can enforce the exact same rules.

**[Live demo →](https://afshinhaghighat.github.io/stay-picker/)** ·
[Storybook](https://afshinhaghighat.github.io/stay-picker/storybook/) ·
[API reference](./docs/api.md) · [Rules & priority](./docs/rules.md) ·
[Timezones](./docs/timezones.md) · [Booking integration](./docs/integration.md)

[![Stay Picker demo site](./docs/assets/demo.png)](https://afshinhaghighat.github.io/stay-picker/)

![Stay Picker showing a rejected checkout with its reason](./docs/assets/screenshot.png)

## What it's for

- **Vacation rentals, hotels, campsites, boat and equipment rentals**: anything booked by the night.
- **Teams who've been bitten by timezone bugs.** Stays are property-local calendar dates
  (`Temporal.PlainDate`), never timestamps, so a stay doesn't shift a day for a guest in another
  timezone and a stay across a daylight-saving change still counts the right number of nights.
- **Frontend and backend sharing one source of truth.** The engine (`stay-picker/core`) has no
  React dependency and runs in Node, Deno, Bun, edge functions and the browser.

## Features

- Pick check-in, see which checkouts work, confirm, or inspect why a date is rejected.
- A failed checkout **keeps the check-in**; a blocked arrival **explains itself without committing** anything.
- Rules: min/max nights, seasonal minimums, booked or blackout nights (with labels), blocked
  arrival/departure weekdays and dates, notice period, booking horizon.
- 11 typed reason codes with a [published priority table](./docs/rules.md#rule-priority).
- Two months side by side, one month on phones.
- Full keyboard support (arrows, Home/End, PageUp/PageDown, Enter, Esc) and an ARIA grid; unavailable
  days stay focusable and carry their reason in the accessible name.
- Controlled or uncontrolled, headless hook (`useStayPicker`) for custom markup.
- Themeable with CSS custom properties, automatic dark mode, SSR-safe.
- TypeScript first, ESM + CJS, tree-shakeable. Single runtime dependency: [`temporal-polyfill`](https://github.com/fullcalendar/temporal-polyfill).

## Install

```bash
npm install stay-picker
# or: pnpm add stay-picker · yarn add stay-picker · bun add stay-picker
```

React 18 or 19 is a peer dependency.

## Quick start

```tsx
import { useMemo, useState } from 'react';
import { StayPicker, type StayRange, type StayRules } from 'stay-picker';
import 'stay-picker/styles.css';

export function BookingCalendar() {
  const [stay, setStay] = useState<StayRange | null>(null);

  const rules = useMemo<StayRules>(
    () => ({
      timeZone: 'Europe/Lisbon',          // "today" is computed at the property
      minNights: 3,
      blockedArrivals: { weekdays: [7] }, // no Sunday arrivals (ISO: 1 = Mon … 7 = Sun)
      unavailable: [
        { start: '2026-07-10', end: '2026-07-14', label: 'Booked' }, // nights of the 10th–13th
        '2026-07-20',                                                // a single night
      ],
      seasons: [{ start: '2026-07-01', end: '2026-08-31', minNights: 7, label: 'Summer' }],
    }),
    [],
  );

  return (
    <StayPicker
      rules={rules}
      value={stay}
      onChange={(range, { nights }) => {
        setStay(range); // only ever a valid range, or null when cleared
        console.log(range, nights);
      }}
      onReject={(reason) => console.log(reason.code, reason.message)}
    />
  );
}
```

`onChange` only fires with a complete, valid range. Rejected picks go to `onReject` and are shown
in the calendar's status line.

## Worked example: validate on the server

The same rules, without React. This is [`examples/validate-booking.mjs`](./examples/validate-booking.mjs):

```js
import { checkStay, eligibleCheckouts, stayToInstants } from 'stay-picker/core';

const rules = {
  timeZone: 'America/New_York',
  today: '2026-03-01', // fixed so the output is stable; omit in production
  minNights: 3,
  blockedArrivals: { weekdays: [7] },
  unavailable: [{ start: '2026-03-12', end: '2026-03-15', label: 'Booked' }],
};

for (const r of [
  { checkIn: '2026-03-07', checkOut: '2026-03-10' }, // across the DST change
  { checkIn: '2026-03-08', checkOut: '2026-03-11' }, // Sunday arrival
  { checkIn: '2026-03-09', checkOut: '2026-03-14' }, // overlaps a booking
  { checkIn: '2026-03-16', checkOut: '2026-03-17' }, // too short
]) {
  const v = checkStay(r, rules);
  console.log(`${r.checkIn} → ${r.checkOut}:`,
    v.ok ? `OK, ${v.nights} nights` : `REJECTED [${v.reason.code}] ${v.reason.message}`);
}
console.log('Checkouts from 2026-03-07:', eligibleCheckouts('2026-03-07', rules).join(', '));
const i = stayToInstants({ checkIn: '2026-03-07', checkOut: '2026-03-10' }, rules.timeZone);
console.log(`Moments: ${i.checkIn} → ${i.checkOut} (${i.hours} h, ${i.nights} nights)`);
```

Expected output:

```text
2026-03-07 → 2026-03-10: OK, 3 nights
2026-03-08 → 2026-03-11: REJECTED [blocked-arrival] Arrivals aren't possible on Sundays.
2026-03-09 → 2026-03-14: REJECTED [crosses-unavailable] This stay overlaps an unavailable night on Mar 12 (Booked).
2026-03-16 → 2026-03-17: REJECTED [min-stay] The minimum stay is 3 nights (this one is 1 night).
Checkouts from 2026-03-07: 2026-03-10, 2026-03-11, 2026-03-12
Moments: 2026-03-07T15:00:00-05:00[America/New_York] → 2026-03-10T11:00:00-04:00[America/New_York] (67 h, 3 nights)
```

Note the last line: the stay is 67 hours long because clocks spring forward on March 8, but it is
still 3 nights.

## How it works

```
 StayRules + property timeZone
              │
              ▼
   ┌──────────────────────┐      checkArrival(date)        ┌──────────────┐
   │  pure rules engine   │ ─── checkStay({in, out}) ────▶ │   Verdict    │
   │  (Temporal.PlainDate)│      eligibleCheckouts(in)     │ ok · nights  │
   └──────────────────────┘                                │ reasons[]    │
              ▲                                            └──────┬───────┘
              │ dayState(date, selection)                         │
   ┌──────────┴───────────┐                                       ▼
   │  useStayPicker hook  │── select(date) ──▶ onChange(range, {nights}) or onReject(reason)
   └──────────┬───────────┘
              ▼
       <StayPicker> UI  (grid, keyboard, status line, styles.css)
```

1. A stay is a **half-open interval** `[checkIn, checkOut)` of property-local dates. The guest
   sleeps the nights of `checkIn` through the day before `checkOut`, so a booking that starts on
   your checkout day never conflicts.
2. **Nights are calendar days** (`checkIn.until(checkOut).days`), never hours ÷ 24.
3. **"Today" is computed in the property's timezone** (`rules.timeZone`), so a guest in Tokyo
   can't book "today" in Lisbon after the Lisbon cut-off has passed.
4. Each check collects **every** failing rule, sorted by [priority](./docs/rules.md#rule-priority);
   the UI shows the first, your API can return them all.
5. The hook is a small state machine: _idle → check-in pending → committed_. A rejected checkout
   leaves the pending check-in in place, so the guest only has to fix the part that was wrong.

## Documentation

| Doc | What's in it |
| --- | --- |
| [API reference](./docs/api.md) | Every export: component props, hook, engine functions, types. |
| [Rules & priority](./docs/rules.md) | Each rule, each reason code, the priority table, custom messages. |
| [Timezones & DST](./docs/timezones.md) | Why PlainDate, property "today", DST examples, `stayToInstants`. |
| [Booking integration](./docs/integration.md) | Loading availability, server validation, forms, Next.js, theming. |
| [Acceptance checks & limitations](./docs/acceptance.md) | How to reproduce the acceptance criteria, known limitations. |

## Local development

```bash
git clone https://github.com/afshinhaghighat/stay-picker.git
cd stay-picker
npm install
npm run dev            # demo at http://localhost:5173/stay-picker/
npm test               # Vitest unit + component tests
npm run storybook      # Storybook at http://localhost:6006
npm run build          # library to dist/
npm run smoke          # pack, install into a clean project, run ESM/CJS/SSR/tsc checks
```

## Browser support

Any browser with ES2020 and `Intl.DateTimeFormat` (all evergreen browsers). The Temporal API is
provided by `temporal-polyfill`; you don't need native Temporal support.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Changelog and versions

Every merged change is logged in [CHANGELOG.md](CHANGELOG.md), and each version is tagged with a [GitHub release](https://github.com/afshinhaghighat/stay-picker/releases). Fixes are patch releases and new features are minor releases; while the version is 0.x, a breaking change is a minor release marked **Breaking:** in the changelog. Each pull request adds a changeset (`npx changeset`); see [RELEASING.md](RELEASING.md).

## License

[MIT](./LICENSE) © [Afshin Haghighatnia](https://afshin.dev)
