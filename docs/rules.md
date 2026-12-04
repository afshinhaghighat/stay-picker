# Rules, reasons and priority

Every rule is optional. `{}` allows any stay that starts today or later.

## The rules

| Rule | Example | Effect |
| --- | --- | --- |
| `minNights` | `3` | Stays shorter than 3 nights fail with `min-stay`. |
| `seasons` | `[{ start: '2026-07-01', end: '2026-08-31', minNights: 7, label: 'Summer' }]` | Arrivals between the dates (inclusive) need 7 nights. The first matching season wins; otherwise `minNights`. |
| `maxNights` | `14` | Longer stays fail with `max-stay`. |
| `unavailable` | `['2026-03-20', { start: '2026-03-10', end: '2026-03-13', label: 'Owner stay' }]` | Nights that can't be sold. A string is one night; a range is half-open, so `{ start: '03-10', end: '03-13' }` blocks the nights of the 10th, 11th and 12th, and a guest can still **check out** on the 10th or **check in** on the 13th. |
| `blockedArrivals` | `{ weekdays: [7], dates: ['2026-12-25'] }` | No arrivals on Sundays or Christmas Day. |
| `blockedDepartures` | `{ weekdays: [6] }` | No departures on Saturdays. |
| `minAdvanceDays` | `2` | Earliest arrival is today + 2 at the property. |
| `bookingHorizonDays` | `365` | Stays must end within a year of today. |
| `maxDate` | `'2027-10-31'` | Stays must end on or before this date. With `bookingHorizonDays`, the earlier wins. |
| `timeZone` | `'Europe/Lisbon'` | Where "today" is computed. See [timezones](./timezones.md). |
| `today` | `'2026-03-01'` | Fixes "today" for tests, previews and SSR. |

Weekdays use ISO numbers: **1 = Monday … 7 = Sunday**.

### "Saturday to Saturday only"

```ts
const rules: StayRules = {
  minNights: 7,
  blockedArrivals: { weekdays: [1, 2, 3, 4, 5, 7] },
  blockedDepartures: { weekdays: [1, 2, 3, 4, 5, 7] },
};
```

## Rule priority

When several rules fail, all reasons are returned in this order and the first one is shown.
The table is exported as `REASON_PRIORITY`.

| # | Code | Checked on | When | Default message |
| --: | --- | --- | --- | --- |
| 1 | `invalid-date` | arrival, stay | Input isn't a real `YYYY-MM-DD` date (e.g. `2026-02-30`). | `"2026-02-30" is not a valid date.` |
| 2 | `checkout-not-after-checkin` | stay | Checkout is on or before check-in. | `Checkout must be after check-in.` |
| 3 | `before-earliest-arrival` | arrival, stay | Arrival is before today + `minAdvanceDays`. | `The earliest possible arrival is Mar 3.` |
| 4 | `beyond-max-date` | arrival, stay | Stay would end after the horizon / `maxDate`. | `Bookings must end by Mar 31.` |
| 5 | `unavailable-night` | arrival, stay | The arrival night itself is unavailable. | `The night of Mar 12 is already booked.` / `… is unavailable (Owner stay).` |
| 6 | `blocked-arrival` | arrival, stay | Arrival weekday/date is blocked. | `Arrivals aren't possible on Sundays.` |
| 7 | `no-valid-checkout` | arrival | Arrival is fine on its own but no checkout satisfies every rule. | `No checkout date works from Mar 10: the minimum stay is 3 nights.` |
| 8 | `crosses-unavailable` | stay | A later night of the stay is unavailable (only the first is reported). | `This stay overlaps a booked night on Mar 20.` |
| 9 | `blocked-departure` | stay | Checkout weekday/date is blocked. | `Departures aren't possible on Saturdays.` |
| 10 | `min-stay` | stay | Fewer nights than the (seasonal) minimum. | `The minimum stay is 3 nights (this one is 2 nights).` |
| 11 | `max-stay` | stay | More nights than `maxNights`. | `The maximum stay is 14 nights (this one is 20 nights).` |

**Why this order?** Hard facts about the input come first (1–2), then facts the guest can't change
by picking a different checkout (3–7), then problems with the chosen checkout (8–11). That way the
message always points at the thing the guest should change.

## Reason objects

```ts
{ code: 'min-stay', message: 'Summer stays need at least 7 nights (this one is 4 nights).',
  date: '2026-07-08', nights: 7, label: 'Summer' }
```

| Field | Present for |
| --- | --- |
| `date` | The date the reason is about: the blocked day, the first booked night, the earliest arrival or the horizon. |
| `nights` | `min-stay`, `max-stay`, `no-valid-checkout`: the limit. |
| `label` | The `label` of the matching unavailable range or season. |

## Custom and translated messages

Messages are English defaults. Use the structured fields to write your own:

```tsx
const de: Partial<Record<ReasonCode, (r: Reason) => string>> = {
  'min-stay': (r) => `Mindestaufenthalt: ${r.nights} Nächte.`,
  'blocked-arrival': () => 'An diesem Tag ist keine Anreise möglich.',
  'crosses-unavailable': (r) => `Am ${r.date} ist bereits gebucht.`,
};

<StayPicker rules={rules} locale="de-DE" formatReason={(r) => de[r.code]?.(r) ?? r.message} />
```
