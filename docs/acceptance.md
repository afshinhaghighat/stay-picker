# Acceptance checks and known limitations

## Reproducing the acceptance checks

Every check runs from a clean checkout:

```bash
git clone https://github.com/afshinhaghighat/stay-picker.git
cd stay-picker
npm ci
npm test         # unit + component tests
npm run build
npm run smoke    # pack → install into an empty project → ESM, CJS, SSR, TypeScript
```

| Acceptance criterion | Where it's verified |
| --- | --- |
| A three-night stay across a daylight-saving change counts as three nights | `test/core.test.ts` → _"ACC 1: daylight-saving change"_ (spring-forward and fall-back, 67 h and 69 h stays, both 3 nights) and the smoke test's expected output line `(67 h, 3 nights)`. |
| Invalid dates expose the right reason | Same block: `invalid-date`, `checkout-not-after-checkin`, `crosses-unavailable`, `min-stay`, `max-stay`. |
| A blocked arrival gives an explanation without committing a new range | `test/StayPicker.test.tsx` → _"ACC 2: a blocked arrival explains itself without committing a range"_: `onChange` is not called, `onReject` gets `blocked-arrival`, the status line shows the reason and code, no day is marked as check-in. |
| A failed checkout keeps the first date | `test/StayPicker.test.tsx` → _"keeps the check-in when a proposed checkout fails"_. |
| Documented quickstart and main workflow work from a clean install | `scripts/smoke-test.mjs` runs `examples/validate-booking.mjs` (the README worked example) against the packed tarball and compares its output line by line; it also server-renders `<StayPicker>` from CommonJS and type-checks the README's TSX usage under `strict`. |
| Keyboard movement and one-month mobile layout | Keyboard tests in `test/StayPicker.test.tsx`; mobile layout in the [demo](https://afshinhaghighat.github.io/stay-picker/) at < 640 px and the "Single month" Storybook story. |

CI runs all of the above on Node 20, 22 and 24 for every push and pull request.

## Known limitations

- **Gregorian ISO calendar only.** Dates are ISO 8601; other calendars (Hijri, Hebrew, Japanese era)
  aren't supported for selection, although `locale` localizes month and weekday names.
- **Default messages are English.** Translate with `formatReason` and `labels`
  (see [rules.md](./rules.md#custom-and-translated-messages)).
- **Night-based stays only.** Hourly or half-day bookings (meeting rooms, day passes) are out of scope.
- **No prices.** The picker doesn't price or show per-night rates; use the `nights` from `onChange`.
- **One unit at a time.** Inventory across several identical units (e.g. "3 of 5 rooms left") must be
  reduced to booked nights before passing `unavailable`.
- **Seasonal rules match on arrival.** A season's minimum applies to stays that _start_ in the season,
  which is the common industry convention; stays that only overlap it use the default.
- **Long scans.** `eligibleCheckouts` (and the `no-valid-checkout` look-ahead) scan at most 731 nights.
- **Client checks are advisory.** Always re-validate on the server; another guest may book the same
  nights between page load and submit.
