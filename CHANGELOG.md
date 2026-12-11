# Changelog

All notable changes to this project are recorded here, one entry per release. Versions follow [Semantic Versioning](https://semver.org): fixes are patch releases and new features are minor releases. While the version is 0.x, breaking changes bump the minor version and are marked **Breaking:**. How releases are made is described in [RELEASING.md](RELEASING.md).

## [0.1.1](https://github.com/afshinhaghighat/stay-picker/releases/tag/v0.1.1) - 2026-12-11

### Fixes and improvements

- Demo: refreshed color palette (lagoon teal and sun yellow) and typography (Poppins headings). ([#4](https://github.com/afshinhaghighat/stay-picker/pull/4))

## [0.1.0](https://github.com/afshinhaghighat/stay-picker/releases/tag/v0.1.0) - 2026-12-04

### Added

- Pure, framework-free rules engine (`stay-picker/core`) built on Temporal `PlainDate`:
  `checkArrival`, `checkStay`, `eligibleCheckouts`, `minNightsFor`, `toValidStay`.
- Stays as half-open, property-local date intervals; night counts are calendar days, so
  stays across daylight-saving changes count correctly.
- Rules: minimum and maximum nights, seasonal minimums, booked/blackout nights with labels,
  blocked arrival and departure weekdays or dates, notice period, booking horizon.
- Eleven typed reason codes with a published priority (`REASON_PRIORITY`) and default English messages.
- `stayToInstants` to turn a stay into exact check-in/checkout moments in the property timezone.
- `<StayPicker>` React component: two-month range selection, one-month layout on narrow screens,
  full keyboard support, ARIA grid, reasons in a live status region and in each day's accessible name.
- `useStayPicker` headless hook for custom markup.
- Themeable stylesheet (`stay-picker/styles.css`) with CSS custom properties and dark mode.
- Storybook stories, live demo, runnable examples and an install smoke test.
