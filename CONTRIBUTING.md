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
- Add a changeset with `npx changeset`: `patch` for fixes, docs and demo changes, `minor` for new features. Write one line for the changelog.

## Releasing (maintainers)

Merging to `main` keeps a **Version packages** pull request up to date; merging that pull request tags the version and publishes the GitHub Release. See [RELEASING.md](./RELEASING.md).
