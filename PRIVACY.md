# Privacy Policy: Extract Colors

_Last updated: 2026-12-12 · applies to version 1.3.0 and later_

Extract Colors is a browser extension that helps designers and developers extract and inspect colors
of web pages they choose. **All processing happens locally in your browser.**

## What the extension does not do

- It does not collect, transmit, sell or share personal data or browsing data.
- It makes no network requests of its own. There is no server, no analytics, no telemetry, no ads.
- It does not load or execute remote code.
- It does not track browsing behavior or build profiles.

## Data processed locally

| Data | Where | How long |
| --- | --- | --- |
| Colors and CSS custom properties of the current page | In memory of the popup | Until the popup closes |
| Picked colors (color picker history) | `storage.session` | Until the browser is closed |
| Settings: theme, "visible only", capture options, clear-cache selection | `storage.sync` | Until you remove the extension. If you use browser sync, your browser vendor syncs these settings between your devices; the extension does not send them anywhere itself. |
| Full-page screenshots, with page title and URL | IndexedDB of the extension | The last 5 captures are kept; older ones are deleted automatically. Removing the extension deletes them. |
| Copied colors, HTML reports, images | Your system clipboard | Only when you click a copy button |

## Page access

The extension reads a page only after you click its toolbar button on that page (`activeTab`).
Tools you start (color extraction, ruler, clean page, design mode, screen capture) run in that tab.
Clean page and design mode change the page only in your browser until you reload it.

## Optional permissions

- **Browsing data** is requested only when you confirm *Clear cache*. It deletes the data types you
  selected, for the current site or for all sites, in the chosen time range.
- **Display information** (Chromium only) is requested only when you open the window resizer, to
  read your screen size.

## Links

The popup contains links to the project's GitHub page (About) and to a help video (screen capture panel). They open only when
you click them; the extension sends nothing to these sites.

## Contact

Questions or concerns: please open an issue at
<https://github.com/krocon/extract-colors-extension/issues>.

<!-- TODO(Marc): add a contact e-mail address here if a store requires one. -->

## Changes

Changes to this policy are published in this file and noted in the [changelog](CHANGELOG.md).
