# Extract Colors

<img src="store-assets/common/icon-128.png" width="64" height="64" alt="Extract Colors icon" align="right">

**Extract Colors** (store name: *Extract Colors DevTool*) is a browser extension for designers and
front-end developers. It extracts the color system of any website you open, lists its CSS custom
properties and adds a few practical layout tools, all locally in your browser.

[![CI](https://github.com/krocon/extract-colors-extension/actions/workflows/ci.yml/badge.svg)](https://github.com/krocon/extract-colors-extension/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![Extract colors from a page](store-assets/common/screenshots/01-extract-colors.png)

## Features

| Feature | What it does |
| --- | --- |
| **Extract colors** | Collects the colors used by the visible elements of the page and shows them as HEX, RGB(A), HSL(A) and OKLCH, plus the matching Tailwind color name where there is one. |
| **CSS custom properties** | Lists the color custom properties (`--*`) defined on the page and copies them as CSS. |
| **Color report / export** | Copies the palette as plain values, as an HTML report (palette and custom properties), as a PNG image, or downloads it as PNG. |
| **Color picker** | Picks any color on screen with the EyeDropper API and keeps a picker history for the browser session. *Chromium browsers only.* |
| **Full-page screen capture** | Scrolls the page, stitches a full-page screenshot (PNG or JPEG, configurable maximum height) and opens it in a built-in viewer for download or copy. |
| **Window resizer** | Resizes the browser window to common screen sizes. |
| **Window ruler** | Adds pixel rulers, snap lines and free guide lines to the page. |
| **Clean page / remove ads** | Removes common ad containers from the page, for clean screenshots. |
| **Design mode** | Toggles `document.designMode`, so you can edit page text in place. |
| **Clear cache** | Clears selected browsing data (cache, storage, cookies, ...) for the current site or everything, with confirmation. |

The detailed, code-verified status per browser is in [docs/feature-matrix.md](docs/feature-matrix.md).

## Supported browsers

| Browser | Package | Store |
| --- | --- | --- |
| Google Chrome (102+) | `extract-colors-chrome-vX.Y.Z.zip` | Chrome Web Store: *link follows after publication* |
| Microsoft Edge | `extract-colors-edge-vX.Y.Z.zip` | Edge Add-ons: *link follows after publication* |
| Opera | `extract-colors-opera-vX.Y.Z.zip` | Opera Add-ons: *link follows after publication* |
| Firefox (140+) | `extract-colors-firefox-vX.Y.Z.zip` | Firefox Add-ons: *link follows after publication* |

Every [GitHub release](https://github.com/krocon/extract-colors-extension/releases) contains all four packages
plus SHA-256 checksums.

## Privacy and permissions

Extract Colors does not collect, send or sell any data. It makes no network requests, contains no
analytics or tracking and runs no remote code. Details: [PRIVACY.md](PRIVACY.md).

| Permission | Why |
| --- | --- |
| `activeTab` | Access the tab you opened the popup on, only after you click the toolbar button. |
| `scripting` | Run the color extractor, ruler, cleaner and capture helpers in that tab. |
| `storage` | Remember your settings (theme, capture options, clear-cache selection) and the picker history. |
| `browsingData` *(optional)* | Only requested when you confirm *Clear cache*. |
| `system.display` *(optional, Chromium)* | Only requested when you open the window resizer, to read the screen's work area. |

## Development

Requirements: Node.js 22.12 or newer (see `.nvmrc`).

```bash
npm ci                 # install exact dev dependencies from the lockfile
npm test               # unit tests (node:test)
npm run lint           # ESLint + manifest validation + Mozilla's addons-linter (web-ext lint)
npm run build          # unpacked builds in dist/<browser>/
npm run package        # all ZIPs + checksums + build report in artifacts/
npm run test:e2e       # end-to-end smoke test in Chromium (Playwright)
npm run check          # lint + test + package
```

Single targets: `npm run build:<browser>` and `npm run package:<browser>` with `chrome`, `firefox`,
`edge` or `opera`.

### Load the extension locally

- **Chrome / Edge / Opera:** `npm run build:chrome`, open `chrome://extensions` (or `edge://extensions`,
  `opera://extensions`), enable developer mode, *Load unpacked* and select `dist/chrome`.
- **Firefox:** `npm run start:firefox` starts a Firefox with the extension, or open `about:debugging`,
  *This Firefox*, *Load Temporary Add-on* and select `dist/firefox/manifest.json`.

### Project layout

```text
src/                 extension source shared by all browsers (popup, viewer, injected scripts)
  js/shared/platform.js   the only place that knows about browser differences
manifests/           base.json + chromium.json / firefox.json overrides, merged at build time
scripts/             build, package, verify, release notes, store upload scripts
test/                unit tests, build tests, e2e smoke test (test/e2e)
store-assets/        store texts, screenshots, promo images, per-store checklists
docs/                feature matrix, store publishing guide, security review, test pages
.github/workflows/   CI, release and (manual) store publishing
```

The version lives only in `package.json`; the build writes it into every manifest and the release
workflow checks that the tag matches.

### Releases

1. Update the version in `package.json` (`npm version X.Y.Z --no-git-tag-version`) and add a
   `## [X.Y.Z]` section to [CHANGELOG.md](CHANGELOG.md).
2. Commit, then tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. The **Release** workflow tests, packages and creates the GitHub release with all ZIPs.
4. Store uploads are a separate, manual step: see [docs/store-publishing.md](docs/store-publishing.md).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see
[SECURITY.md](SECURITY.md).

## Origin

This project continues the extension originally published at
[guiexperttable/extract-colors-chrome-extension](https://github.com/guiexperttable/extract-colors-chrome-extension).
Its full Git history is part of this repository.

## License

[MIT](LICENSE)
