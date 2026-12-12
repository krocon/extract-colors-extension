# Feature matrix

Status as of version 1.3.0 (2026-12-12). Every feature was checked in the source code.

Legend: **present** = implemented · **tested** = covered by automated tests · **fixed** = repaired in
this version · **browser-dependent** = differs per browser · **open** = still to do

| Feature | Code | Status | Chrome / Edge / Opera | Firefox | Automated tests |
| --- | --- | --- | --- | --- | --- |
| Extract colors (HEX, RGB(A), HSL(A), OKLCH, Tailwind names) | `src/js/popup/colors.js`, `color-converter.js` | present, tested | yes | yes (expected, see note 1) | unit (converter, dedup, export), e2e |
| CSS custom properties | `colors.js` (`getColors`), `popup.js` | present, tested | yes | yes (expected) | e2e |
| Color report: copy values / HTML / image, download PNG | `popup.js`, `colors.js` | present, tested (HTML export unit-tested) | yes | yes (Clipboard API 127+) | unit |
| Color picker (EyeDropper) with session history | `popup.js` | present, browser-dependent | yes | **no**: EyeDropper API does not exist in Firefox; the button is hidden | manual only (needs user gesture) |
| Full-page screen capture + viewer | `screen-capture.js`, `inject/screen-capture-page.js`, `viewer/*`, `shared/capture-db.js` | present | yes | expected (`captureVisibleTab` with `activeTab`) | viewer load (e2e); capture manual only |
| Window resizer | `resizer.js`, `popup.js` | present, tested, browser-dependent | yes, screen size via optional `system.display` | yes, screen size via `window.screen` fallback; live size display not available (`windows.onBoundsChanged` missing) | e2e |
| Window ruler | `ruler.js`, `inject/ruler*.js` | present, tested | yes | yes (expected) | e2e |
| Clean page / remove ads | `cleaner.js` | present, tested | yes | yes (expected) | e2e |
| Design mode | `design-mode.js` | present, tested | yes | yes (expected) | e2e |
| Clear cache (browsing data) | `clean-cache.js`, `shared/platform.js` | present, fixed for Firefox, browser-dependent | yes, per origin | per host name, only cookies, local storage, IndexedDB, service workers; other types are skipped for "current site" | unit (adapter), e2e (panel) |
| Dark / light theme | `popup.js`, CSS | present | yes | yes | manual |

**Note 1, Firefox:** the Firefox package was validated with Mozilla's addons-linter (0 errors, 4 expected
warnings for feature-detected Chromium APIs) and installed in Firefox 161 without errors. The popup
features are not yet automated in Firefox, because Playwright cannot load extensions into Firefox.
Please run the manual check list below before the first AMO submission.

## Manual test checklist (per browser, before a store release)

Use [docs/testpages](testpages) or any public site.

1. Open the popup: palette appears; custom properties button lists `--*` variables.
2. Copy values, HTML and image; paste into an editor / image program.
3. Color picker (Chromium): pick a color, history persists while the browser is open.
4. Screen capture: PNG and JPEG, with and without "Remove ads", on a long page
   (`testpage-screenshot-long.html`); viewer downloads and copies.
5. Resizer: grant / deny the display permission, choose a size.
6. Ruler: add, keyboard shortcuts `s`, `h`, `v`, `m`, remove.
7. Clean page and design mode.
8. Clear cache: deny the permission once, then allow; "current site" and "all sites".
9. Restricted pages (`chrome://`, `about:`, store pages) show the "not allowed" message.

## Known limitations / open items

- Firefox: no color picker (no EyeDropper API in Firefox).
- Firefox: per-site clearing supports fewer data types.
- Opera: has no publishing API, uploads are manual.
- Firefox popup features need a manual test run (see above).
