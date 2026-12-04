# Timezones and daylight saving

## Stays are calendar dates, not timestamps

A booking for "March 7 to March 10" means the same three nights to the property, the guest in
Tokyo and the server in UTC. Representing it as `Date` objects or Unix timestamps breaks that:

```js
// The classic bug: a guest in Los Angeles picks March 7 in a Date-based picker.
new Date('2026-03-07').toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles' });
// → "3/6/2026"  (the stay moved a day)
```

Stay Picker stores check-in and checkout as **property-local calendar dates**
(`Temporal.PlainDate`, serialized as `"YYYY-MM-DD"`). There is no time and no zone attached, so
nothing can shift.

## Nights are counted in days

```ts
countNights('2026-03-07', '2026-03-10'); // 3
```

This is `checkIn.until(checkOut).days`, not `(checkOut - checkIn) / 86_400_000`. The hour
arithmetic is the second classic bug: across the spring-forward change a stay is one hour shorter,
and `Math.floor(71 / 24)` is 2.

## "Today" is today at the property

The only time a timezone matters is deciding what "today" is, because that's when arrivals close.
Pass the property's IANA zone:

```ts
const rules = { timeZone: 'Europe/Lisbon', minAdvanceDays: 0 };
```

At 2026-03-02 03:30 UTC it's still March 1 in New York but already March 2 in Tokyo:

```ts
const now = Temporal.Instant.from('2026-03-02T03:30:00Z');
todayIn('America/New_York', now).toString(); // "2026-03-01"
todayIn('Asia/Tokyo', now).toString();       // "2026-03-02"
```

A guest browsing a New York listing from Tokyo can still book March 1 arrival; one browsing a
Tokyo listing from New York can't.

Without `timeZone`, the runtime's zone is used: fine for a single-property site where the server
and guests share a zone, wrong for a marketplace. For tests, SSR and previews, pin it with
`today: '2026-03-01'`.

## Daylight-saving examples

US clocks spring forward on **2026-03-08** and fall back on **2026-11-01** (America/New_York).

| Stay | Nights | Check-in 15:00 → checkout 11:00 | Elapsed hours |
| --- | --: | --- | --: |
| 2026-03-07 → 2026-03-10 | 3 | `15:00-05:00` → `11:00-04:00` | 67 |
| 2026-03-14 → 2026-03-17 | 3 | `15:00-04:00` → `11:00-04:00` | 68 |
| 2026-10-31 → 2026-11-03 | 3 | `15:00-04:00` → `11:00-05:00` | 69 |

```ts
stayToInstants({ checkIn: '2026-03-07', checkOut: '2026-03-10' }, 'America/New_York');
// {
//   checkIn:  '2026-03-07T15:00:00-05:00[America/New_York]',
//   checkOut: '2026-03-10T11:00:00-04:00[America/New_York]',
//   hours: 67,
//   nights: 3
// }
```

Use `stayToInstants` when something downstream needs real moments: a calendar invite, a smart-lock
code window, a payment hold. Pass your own times with `{ checkInTime: '16:00', checkOutTime: '10:00' }`.

## Server and database

- Store `check_in` and `check_out` as SQL `DATE` columns (no time zone).
- Store the property's zone once, on the property.
- Validate requests with `checkStay` from `stay-picker/core`, using the same `rules` object.
- Convert to instants only at the edges (emails, locks, payments) with `stayToInstants`.
