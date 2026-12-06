import { useEffect, useState } from 'react';
import { ArrowRight, Moon, Sun, TreePalm } from 'lucide-react';
import { REASON_PRIORITY, checkStay, type ReasonCode } from 'stay-picker';
import { BookingDemo } from './BookingDemo';
import { REASON_INFO } from './data';
import { ReasonLab } from './ReasonLab';
import { Scene } from './Scene';
import { ServerLab } from './ServerLab';
import { ThemeLab } from './ThemeLab';
import { TimezoneLab } from './TimezoneLab';

const NAV = [
  ['book', 'Book a stay'],
  ['reasons', 'Reasons'],
  ['time', 'Timezones'],
  ['server', 'Server'],
  ['theme', 'Theming'],
  ['a11y', 'Accessibility'],
  ['docs', 'Docs'],
] as const;

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('sp-demo-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage unavailable */
  }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function CopyInstall() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="install"
      onClick={() => {
        navigator.clipboard?.writeText('npm install stay-picker').then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        });
      }}
    >
      <code>
        <span className="dollar">$</span> npm install stay-picker
      </code>
      <span className="copy">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('sp-demo-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  // A real verdict for the hero postcard.
  const hero = checkStay(
    { checkIn: '2026-07-09', checkOut: '2026-07-11' },
    { today: '2026-06-01', seasons: [{ start: '2026-07-01', end: '2026-08-31', minNights: 5, label: 'Summer' }] },
  );

  return (
    <div className="page">
      <header className="topbar">
        <div className="wrap topbar-in">
          <a href="#top" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <TreePalm size={18} strokeWidth={2.2} />
            </span>
            Stay Picker
          </a>
          <nav aria-label="Sections">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
          <div className="topbar-actions">
            <a href="https://github.com/afshinhaghighat/stay-picker" className="gh">
              GitHub
            </a>
            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="wrap hero-in">
          <div className="hero-copy">
            <p className="eyebrow">React · TypeScript · Temporal</p>
            <h1>
              The booking calendar that <em>explains itself.</em>
            </h1>
            <p className="lede">
              Guests shouldn’t have to guess why a date is greyed out. Stay Picker runs every day through a pure,
              timezone-safe rules engine and says why, in plain words, with a typed code your API can enforce too.
            </p>
            <div className="hero-cta">
              <CopyInstall />
              <a className="btn" href="#book">
                Try it
              </a>
              <a className="btn ghost" href="https://github.com/afshinhaghighat/stay-picker#readme">
                Read the docs
              </a>
            </div>
            <ul className="facts">
              <li>
                <strong>11</strong> typed reasons
              </li>
              <li>
                <strong>0</strong> Date objects
              </li>
              <li>
                <strong>1</strong> dependency
              </li>
              <li>
                <strong>ESM + CJS</strong> SSR-safe
              </li>
            </ul>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-card">
              <Scene kind="sea" className="hero-scene" />
              <div className="hero-cal">
                {Array.from({ length: 14 }, (_, i) => {
                  const day = 6 + i;
                  const cls = day === 9 ? 'hc in' : day === 11 ? 'hc bad' : day === 10 ? 'hc mid' : day > 13 && day < 17 ? 'hc booked' : 'hc';
                  return (
                    <span key={i} className={cls}>
                      {day}
                    </span>
                  );
                })}
              </div>
              <div className="bubble">
                <code className="keytag">{hero.reason?.code}</code>
                <p>{hero.reason?.message}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main>
        <section id="book" className="section">
          <div className="wrap">
            <header className="section-head">
              <span className="num">01</span>
              <div>
                <h2>Book a stay</h2>
                <p>
                  Three properties, three sets of house rules. Pick a check-in and the calendar re-judges every later day
                  as a checkout. A failed checkout keeps your check-in; a blocked arrival commits nothing.
                </p>
              </div>
            </header>
            <BookingDemo theme={theme} />
          </div>
        </section>

        <section id="reasons" className="section alt">
          <div className="wrap">
            <header className="section-head">
              <span className="num">02</span>
              <div>
                <h2>Every “no” comes with a reason</h2>
                <p>
                  Eleven reason codes, each with a priority, a default message and structured data for your own copy.
                  Pick one to reproduce it, or let the demo click for you.
                </p>
              </div>
            </header>
            <ReasonLab theme={theme} />
          </div>
        </section>

        <section id="time" className="section">
          <div className="wrap">
            <header className="section-head">
              <span className="num">03</span>
              <div>
                <h2>Timezone-proof by design</h2>
                <p>
                  Stays are property-local calendar dates, never timestamps. “Today” is today at the property, and nights
                  are counted in days, so clock changes can’t add or lose one.
                </p>
              </div>
            </header>
            <TimezoneLab />
          </div>
        </section>

        <section id="server" className="section alt">
          <div className="wrap">
            <header className="section-head">
              <span className="num">04</span>
              <div>
                <h2>The same rules on your server</h2>
                <p>
                  <code>stay-picker/core</code> has no React in it. Validate booking requests with exactly the logic the
                  guest saw, and send back the same reason codes.
                </p>
              </div>
            </header>
            <ServerLab />
          </div>
        </section>

        <section id="theme" className="section">
          <div className="wrap">
            <header className="section-head">
              <span className="num">05</span>
              <div>
                <h2>Make it yours</h2>
                <p>
                  Seventeen CSS custom properties, any locale for month and day names, Monday- or Sunday-first weeks, and
                  your own words for every reason.
                </p>
              </div>
            </header>
            <ThemeLab />
          </div>
        </section>

        <section id="a11y" className="section alt">
          <div className="wrap">
            <header className="section-head">
              <span className="num">06</span>
              <div>
                <h2>Accessible by default</h2>
                <p>
                  An ARIA grid with a roving focus. Unavailable days stay focusable, so keyboard and screen-reader users can
                  find out why too: the reason is part of each day’s accessible name and is announced in a live region.
                </p>
              </div>
            </header>
            <div className="keys">
              {[
                ['← → ↑ ↓', 'Move by day or week'],
                ['Home  End', 'Start or end of the week'],
                ['PgUp  PgDn', 'Previous or next month'],
                ['⇧ + PgUp  PgDn', 'Previous or next year'],
                ['Enter  Space', 'Pick check-in, then checkout'],
                ['Esc', 'Drop the pending check-in'],
              ].map(([k = '', d]) => (
                <div key={k} className="key">
                  <span className="caps">
                    {k.split('  ').map((x) => (
                      <kbd key={x}>{x}</kbd>
                    ))}
                  </span>
                  <span>{d}</span>
                </div>
              ))}
            </div>
            <pre className="aria-sample">
              <code>{`<button aria-label="Sunday, March 8, 2026. Unavailable: Arrivals aren't possible on Sundays."
        aria-disabled="true" aria-describedby="…-status" tabindex="-1" data-date="2026-03-08">8</button>`}</code>
            </pre>
          </div>
        </section>

        <section id="docs" className="section">
          <div className="wrap docs">
            <header className="section-head">
              <span className="num">07</span>
              <div>
                <h2>Get started</h2>
                <p>Install, import the stylesheet once, pass your rules.</p>
              </div>
            </header>
            <div className="docs-grid">
              <div>
                <h3>Quick start</h3>
                <pre>
                  <code>{`import { StayPicker } from 'stay-picker';
import 'stay-picker/styles.css';

const rules = {
  timeZone: 'Europe/Lisbon',
  minNights: 3,
  blockedArrivals: { weekdays: [7] },
  unavailable: [
    { start: '2026-07-10', end: '2026-07-14', label: 'Booked' },
  ],
  seasons: [
    { start: '2026-07-01', end: '2026-08-31', minNights: 7, label: 'Summer' },
  ],
};

<StayPicker
  rules={rules}
  value={stay}
  onChange={(range, { nights }) => setStay(range)}
  onReject={(reason) => track(reason.code)}
/>`}</code>
                </pre>
                <h3>Headless</h3>
                <pre>
                  <code>{`const p = useStayPicker({ rules });
monthGrid('2026-07').flat().map((d) => {
  const s = dayState(d, p.selection, rules);
  return <Day onClick={() => p.select(d)} why={s.verdict.reason?.message} />;
});`}</code>
                </pre>
              </div>
              <div>
                <h3>Rule priority</h3>
                <table className="priority">
                  <tbody>
                    {(Object.entries(REASON_PRIORITY) as Array<[ReasonCode, number]>).map(([code, n]) => (
                      <tr key={code}>
                        <td className="pn">{n}</td>
                        <td>
                          <code className="keytag">{code}</code>
                        </td>
                        <td>{REASON_INFO[code].when}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="doc-links">
                  {[
                    ['API reference', 'docs/api.md'],
                    ['Rules & priority', 'docs/rules.md'],
                    ['Timezones & DST', 'docs/timezones.md'],
                    ['Booking integration', 'docs/integration.md'],
                    ['Acceptance & limitations', 'docs/acceptance.md'],
                  ].map(([label, path]) => (
                    <a key={path} href={`https://github.com/afshinhaghighat/stay-picker/blob/main/${path}`}>
                      {label} <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  ))}
                  <a href="./storybook/">
                    Storybook <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-in">
          <span>
            <strong>Stay Picker</strong> · MIT licensed · made by{' '}
            <a href="https://afshin.dev">Afshin Haghighatnia</a>
          </span>
          <span className="muted">
            Icons by <a href="https://lucide.dev">Lucide</a>. Illustrations and demo properties are fictional.
          </span>
        </div>
      </footer>
    </div>
  );
}
