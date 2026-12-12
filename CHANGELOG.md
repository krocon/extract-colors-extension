# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.3.0] - 2026-12-12

### Added
- Firefox support (Firefox 140+): own manifest with add-on ID and data collection declaration ("none").
- Opera and Microsoft Edge packages built from the same Chromium source.
- Small browser adapter (`src/js/shared/platform.js`) for the few API differences.
- Reproducible build, packaging and verification pipeline (`npm run build`, `npm run package`) with
  SHA-256 checksums and a build report.
- GitHub Actions for CI, versioned GitHub releases and manual store publishing.
- End-to-end smoke test in Chromium and new unit tests for the adapter and the build.
- Store listing texts, new screenshots and per-store submission checklists.
- Project documents: privacy policy, security policy, contributing guide, feature matrix.

### Changed
- The color picker button is hidden in browsers without the EyeDropper API (Firefox) instead of
  showing an error.
- "Clear cache" for the current site uses host names in Firefox, because Firefox does not support
  origin filters. Data types Firefox cannot clear per site are skipped.
- Shorter extension description, to stay within the Chrome Web Store limit of 132 characters.
- The About panel links to the new repository. Links to the previous store listings were removed.

### Fixed
- The Firefox and Opera add-on stores are now treated like the other store pages and are not
  analyzed (browsers block script injection there).

### Removed
- Old screenshots that showed third-party pages and personal contact data (replaced by new ones).
- `todo.md` (the HSLA output it described is implemented).

## [1.2.0] - 2025

Last version of the original repository
[guiexperttable/extract-colors-chrome-extension](https://github.com/guiexperttable/extract-colors-chrome-extension):
fixed color engine, hardened ruler and screenshot capture, minimized permissions and added tests.
See the Git history for earlier changes.
