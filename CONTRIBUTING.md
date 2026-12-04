# Contributing

Thanks for helping improve Stay Picker!

## Setup

```bash
git clone https://github.com/afshinhaghighat/stay-picker.git
cd stay-picker
npm install
npm run dev        # demo with hot reload
npm run storybook  # isolated component stories
```

## Before you open a pull request

```bash
npm run typecheck
npm test
npm run build && npm run smoke
```

- Keep the engine (`src/core`) free of React and of `Date` arithmetic; use `Temporal.PlainDate`.
- New rules need a reason code, a place in `REASON_PRIORITY`, a default message, tests and a row in
  [`docs/rules.md`](./docs/rules.md).
- User-visible changes go under **Unreleased** in [`CHANGELOG.md`](./CHANGELOG.md).

## Releasing (maintainers)

1. Move the **Unreleased** notes under a new version heading in `CHANGELOG.md`.
2. `npm version <patch|minor|major>` (updates `package.json` and creates the tag).
3. `git push --follow-tags`. The `Release to npm` workflow tests, builds, smoke-tests and publishes
   with provenance, then creates the GitHub release. It needs an `NPM_TOKEN` repository secret.
