# Security, privacy and store compliance review

Review date: 2026-12-12, version 1.3.0.

## Permissions

| Permission | Type | Used in | Needed? |
| --- | --- | --- | --- |
| `activeTab` | required | all page tools | Yes. Gives temporary access to the current tab after the user clicks the toolbar button. Replaces host permissions. |
| `scripting` | required | colors, ruler, cleaner, design mode, capture | Yes. `chrome.scripting.executeScript` into the active tab. |
| `storage` | required | settings (`sync`), picker history (`session`) | Yes. |
| `browsingData` | optional | clear cache | Yes, requested in the click handler of *Confirm Clear*. |
| `system.display` | optional, Chromium only | resizer | Nice to have; fallback `window.screen` exists. Not in the Firefox manifest (unsupported there). |
| host permissions | none | | Not needed. |

The build fails if a manifest contains any other permission, host permissions, a background script
or a custom CSP (`scripts/lib/manifest.mjs`).

## Code checks

- No `eval`, `new Function`, `setTimeout(string)`; ESLint enforces `no-eval`, `no-implied-eval`,
  `no-new-func`.
- No `fetch`/`XMLHttpRequest`/WebSocket: the extension makes no network requests.
- No remote scripts; all scripts are packaged. Default MV3 CSP applies.
- UI is built with DOM APIs and `textContent`; the HTML export escapes page data (`escapeHtml`, tested).
- Script injection is refused on browser pages and store pages (`isUrlAllowed`, tested).
- Screenshots in IndexedDB are limited to the last 5 captures.

## Dependency and secret scans

- Runtime dependencies: **none** (the extension ships only its own files).
- Dev dependencies: ESLint, web-ext, Playwright, all exact versions in `package-lock.json`.
  `npm audit` (2026-12-12) reports 8 moderate findings, all in transitive dependencies of `web-ext`
  (`minimatch`, `css-what`/`css-select`). They affect only local tooling, not the packages.
  Re-check when web-ext publishes an update.
- Every package is scanned for private keys and common token formats during `npm run package`.
- Git history: no credentials found by a search for key/token patterns.

## Store policy risks

| Risk | Store | Mitigation |
| --- | --- | --- |
| Duplicate listing (old listings under the GUI Expert account) | Chrome, Edge | Unpublish/transfer the old listings before publishing the new ones. |
| "Clean page / remove ads" may be read as an ad blocker | Chrome, AMO | Describe it as a screenshot helper that removes ad containers on the current page on demand; no network blocking. |
| `browsingData` is a sensitive permission | all | Optional, requested only on explicit confirmation, data types and scope shown before removal. |
| Screenshots may contain personal data of the user's pages | all | Stored only locally, limited to 5, described in PRIVACY.md. |
| Firefox data collection declaration | AMO | `data_collection_permissions.required = ["none"]` matches the code. |
| Single purpose | Chrome | Purpose: "inspect and extract the visual design (colors, layout) of web pages". All tools serve that purpose. |
