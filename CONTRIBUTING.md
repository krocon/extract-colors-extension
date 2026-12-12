# Contributing

Thanks for helping to improve Extract Colors!

## Setup

```bash
nvm use        # Node.js 22 (see .nvmrc)
npm ci
npm run check  # lint + unit tests + all packages
```

Load the unpacked build from `dist/<browser>/` as described in the [README](README.md#load-the-extension-locally).
Manual test pages for the ruler and the screen capture are in [docs/testpages](docs/testpages).

## Guidelines

- **One code base.** Code in `src/` runs in every browser. Put browser differences only into
  `src/js/shared/platform.js` (feature detection first, user agent only as a last resort) and
  manifest differences only into `manifests/chromium.json` or `manifests/firefox.json`.
- **Use `chrome.*` with Promises.** Firefox supports the `chrome` namespace in Manifest V3.
- **Permissions:** new permissions need a good reason, an entry in the allow list in
  `scripts/lib/manifest.mjs`, and updates to `PRIVACY.md`, the README and the store checklists.
- **No remote code, no tracking, no network requests.** Store policies forbid remote code, and the
  privacy promise of this project depends on it.
- **Safe DOM:** build UI with DOM APIs or `textContent`, never `innerHTML` with page data.
- **Tests:** add or update tests in `test/` for every change in logic. Run `npm run test:e2e` for
  changes in the popup or injected scripts.
- **Changelog:** add a line under the next version in `CHANGELOG.md`.

## Pull requests

1. Fork and create a branch.
2. Make sure `npm run check` passes.
3. Describe what you changed and how you tested it (browser and version).

CI runs lint, tests, packaging and the Chromium e2e test for every pull request. Pull requests from
forks never get access to store secrets.

## License

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
