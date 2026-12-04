# API reference

Stay Picker ships two entry points:

| Import | Contains | Needs React |
| --- | --- | --- |
| `stay-picker` | Everything below: component, hook and engine | yes |
| `stay-picker/core` | The rules engine and date helpers only | no |
| `stay-picker/styles.css` | Default theme | – |

All dates in the public API are ISO strings (`"2026-03-07"`) or `Temporal.PlainDate`. Results are
always ISO strings, so they serialize to JSON as-is.

---

## `<StayPicker>`

```tsx
<StayPicker rules={rules} value={stay} onChange={(range, { nights }) => setStay(range)} />
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `rules` | `StayRules` | – | Booking rules. Memoize it so it isn't rebuilt each render. |
| `value` | `StayRange \| null` | – | Controlled committed stay. |
| `defaultValue` | `StayRange \| null` | `null` | Initial stay when uncontrolled. |
| `onChange` | `(range: StayRange \| null, info: { nights: number }) => void` | – | Fires with a complete **valid** range, or `null` when cleared. |
| `onCheckInChange` | `(checkIn: string \| null) => void` | – | The pending check-in changed (before a checkout is picked). |
| `onReject` | `(reason: Reason, info: { date: string; role: 'arrival' \| 'departure' }) => void` | – | A guest picked a date the rules reject. Nothing is committed. |
| `months` | `number` | `2` | Months side by side on wide screens. |
| `mobileBreakpoint` | `number` | `640` | Below this viewport width (px) one month is shown. `0` disables. |
| `weekStartsOn` | `1–7` | `1` | ISO weekday the week starts on (1 = Monday, 7 = Sunday). |
| `locale` | `string` | `"en-US"` | BCP 47 locale for month and weekday names. |
| `initialMonth` | `string` | check-in or today | First visible month, `"YYYY-MM"`. |
| `formatReason` | `(reason: Reason) => string` | `r => r.message` | Custom or translated reason text. |
| `labels` | `Partial<StayPickerLabels>` | English | UI strings (navigation, clear, status words, night count). |
| `className` | `string` | – | Extra class on the root. Add `sp-dark` or `sp-light` to force a theme. |
| `aria-label` | `string` | `"Choose your stay"` | Accessible name of the group. |

### Interaction model

| Guest action | Result |
| --- | --- |
| Picks a valid arrival | It becomes the pending check-in; later days are now judged as checkouts. |
| Picks an invalid arrival | Reason shown, `onReject` fires, nothing changes. |
| Picks a valid checkout | `onChange(range, { nights })`, pending check-in cleared. |
| Picks an invalid checkout | Reason shown, `onReject` fires, **the check-in is kept**. |
| Picks a day on or before the pending check-in | Treated as a new arrival attempt. |
| Presses Esc | Drops the pending check-in. |
| Clicks "Clear dates" | Drops the pending check-in, or calls `onChange(null, { nights: 0 })`. |

### Keyboard

| Key | Moves focus to |
| --- | --- |
| ← / → | Previous / next day |
| ↑ / ↓ | Same weekday, previous / next week |
| Home / End | First / last day of the week |
| PageUp / PageDown | Same day, previous / next month |
| Shift + PageUp / PageDown | Same day, previous / next year |
| Enter / Space | Select the focused day |
| Esc | Drop the pending check-in |

### CSS classes

`sp-root`, `sp-narrow`, `sp-month`, `sp-grid`, `sp-day` plus state classes `is-available`,
`is-unavailable`, `is-departure` (judged as a checkout), `is-booked` (the night is unavailable), `is-past`, `is-today`, `is-checkin`, `is-checkout`, `in-range`, `in-preview`,
`is-preview-invalid`, `is-rejected`; `sp-status`, `sp-status-{info|success|error}`,
`sp-status-code`, `sp-hint`, `sp-summary`, `sp-clear`. Each day button has `data-date="YYYY-MM-DD"`.

Theme tokens (set on `.sp-root` or any ancestor): `--sp-font`, `--sp-bg`, `--sp-fg`, `--sp-muted`,
`--sp-border`, `--sp-accent`, `--sp-accent-fg`, `--sp-range`, `--sp-range-fg`, `--sp-unavailable`,
`--sp-error`, `--sp-error-bg`, `--sp-success`, `--sp-focus`, `--sp-radius`, `--sp-cell`, `--sp-gap`.

---

## `useStayPicker(options)`

Headless state machine behind the component, for building your own markup.

```ts
const { value, pending, selection, message, today, select, clear, setMessage } = useStayPicker({
  rules, value, defaultValue, onChange, onCheckInChange, onReject, formatReason, formatDate,
});
```

| Returned | Type | Description |
| --- | --- | --- |
| `value` | `StayRange \| null` | Committed range. |
| `pending` | `string \| null` | Check-in picked, checkout not yet. |
| `selection` | `{ checkIn, checkOut }` | What to highlight: the pending check-in or the committed range. |
| `message` | `StayPickerMessage \| null` | Last outcome: `{ tone: 'info' \| 'success', text }` or `{ tone: 'error', text, reason, date }`. |
| `today` | `Temporal.PlainDate` | Today at the property. |
| `select(date)` | `(date: string \| PlainDate) => void` | The core interaction (click / Enter). |
| `clear()` | `() => void` | Drop the pending check-in, else clear the value. |

Pair it with [`dayState`](#daystatedate-selection-rules) and [`monthGrid`](#monthgridmonth-weekstartson)
to render each cell.

---

## Engine (`stay-picker/core`)

### `checkArrival(date, rules): Verdict`

Can a guest arrive on `date`? Checks the arrival-day rules **and looks ahead**: if no checkout could
satisfy every rule (e.g. a 3-night minimum with 2 free nights before the next booking), returns
`no-valid-checkout`.

### `checkStay({ checkIn, checkOut }, rules): StayVerdict`

Checks a whole stay. Returns `{ ok, nights, reasons, reason }`, where `reasons` holds every failing
rule sorted by priority and `reason` is the first.

### `eligibleCheckouts(checkIn, rules, { limit? }): string[]`

Every valid checkout for an arrival, earliest first. Stops at the next booked night, the max stay,
the max date, or two years.

### `minNightsFor(checkIn, rules): { nights, label? }`

The minimum stay that applies to an arrival on `checkIn` (seasonal or default).

### `nightStatus(date, rules): { unavailable, label? }`

Whether the night starting on `date` is booked or blacked out, and the label of its range.

### `toValidStay(range, rules): (StayRange & { nights }) | null`

Normalizes a valid range (ISO strings + night count) or returns `null`.

### `dayState(date, selection, rules): DayState`

Everything needed to render one cell: `role` (`'arrival'` or `'departure'`), `verdict`, `nights`,
`isCheckIn`, `isCheckOut`, `inRange`, `nightUnavailable`.

### `monthGrid(month, weekStartsOn = 1): (PlainDate | null)[][]`

A month as weeks of seven cells; days outside the month are `null`.

### Date helpers

| Function | Description |
| --- | --- |
| `parseDate(input)` | `PlainDate` or `null` for anything that isn't a real `YYYY-MM-DD` date (e.g. `2026-02-30`). |
| `toPlainDate(input)` | Like `parseDate`, but throws `RangeError`. |
| `toISODate(input)` | ISO string. |
| `countNights(checkIn, checkOut)` | Calendar nights. |
| `daysBetween(a, b)` | Signed day difference. |
| `compareDates(a, b)` | `-1`, `0` or `1`. |
| `todayIn(timeZone?, now?)` | Today at the property. |
| `stayToInstants(range, timeZone, { checkInTime?, checkOutTime? })` | Exact zoned moments, elapsed hours and nights. |
| `REASON_PRIORITY` | `Record<ReasonCode, number>`; lower is more important. |
| `Temporal` | Re-export of the polyfill's `Temporal`, so you don't need a second copy. |

---

## Types

```ts
type DateInput = string | Temporal.PlainDate;

interface StayRange { checkIn: string; checkOut: string } // half-open [checkIn, checkOut)

interface StayRules {
  timeZone?: string;            // IANA zone of the property; used for "today"
  today?: DateInput;            // override today (tests, previews, SSR)
  minAdvanceDays?: number;      // notice; 0 = same-day arrival allowed
  maxDate?: DateInput;          // latest checkout (inclusive)
  bookingHorizonDays?: number;  // latest checkout = today + n (earlier of this and maxDate wins)
  minNights?: number;           // default 1
  maxNights?: number;
  seasons?: Array<{ start: DateInput; end: DateInput; minNights: number; label?: string }>;
  unavailable?: Array<DateInput | { start: DateInput; end: DateInput; label?: string }>;
  blockedArrivals?: { weekdays?: IsoWeekday[]; dates?: DateInput[] };
  blockedDepartures?: { weekdays?: IsoWeekday[]; dates?: DateInput[] };
}

type ReasonCode =
  | 'invalid-date' | 'checkout-not-after-checkin' | 'before-earliest-arrival' | 'beyond-max-date'
  | 'unavailable-night' | 'blocked-arrival' | 'no-valid-checkout' | 'crosses-unavailable'
  | 'blocked-departure' | 'min-stay' | 'max-stay';

interface Reason { code: ReasonCode; message: string; date?: string; nights?: number; label?: string }
interface Verdict { ok: boolean; reasons: Reason[]; reason?: Reason }
interface StayVerdict extends Verdict { nights: number }
```
