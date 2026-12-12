# Store listing texts (English)

Use these texts in every store. Only claim what the extension does (see docs/feature-matrix.md).

## Name

Extract Colors DevTool

## Short description (≤ 132 characters, Chrome "summary", AMO "summary", Edge "short description")

Extract color palettes, inspect CSS custom properties, pick colors, measure layouts and capture full-page screenshots of webpages.

## Detailed description

Extract Colors DevTool shows you the color system of any website in one click.

Open the extension on a page and it lists every color used by the visible elements, with HEX, RGB,
HSL and OKLCH values and the matching Tailwind color name where there is one. Click a value to copy
it. All processing happens locally in your browser: no account, no tracking, no data leaves your
computer.

COLOR TOOLS
• Extract colors: the color palette of the current page, sorted from dark to light
• CSS custom properties: list and copy the color variables (--*) defined by the page
• Export: copy the palette as plain values, as an HTML report or as an image, or download it as PNG
• Color picker: pick any color on screen and keep a history for the session (Chrome, Edge, Opera)

LAYOUT AND SCREENSHOT TOOLS
• Full-page screen capture: PNG or JPEG of the whole scrollable page, with a built-in viewer
• Window resizer: switch the window to common screen sizes
• Ruler: pixel rulers, snap lines and guide lines on top of the page
• Clean page: remove common ad containers from the current page before taking a screenshot
• Design mode: edit the page's text in place
• Clear cache: remove selected browsing data for the current site or all sites

PRIVACY
The extension only accesses the tab you open it on. It makes no network requests and runs no remote
code. Optional permissions (clear browsing data, display information) are requested only when you
use the matching tool.

Open source (MIT): https://github.com/krocon/extract-colors-extension

## Keywords / tags

color picker, color palette, extract colors, css variables, css custom properties, design tokens,
web developer, designer tools, eyedropper, hex, rgb, hsl, oklch, tailwind, full page screenshot,
ruler, window resizer

## Categories

- Chrome Web Store: Developer Tools
- Edge Add-ons: Developer tools
- Firefox (AMO): Web Development
- Opera Add-ons: Developer Tools (or "Productivity" if not available)

## Support and privacy URLs

- Homepage / support: https://github.com/krocon/extract-colors-extension
- Support (issues): https://github.com/krocon/extract-colors-extension/issues
- Privacy policy: https://github.com/krocon/extract-colors-extension/blob/main/PRIVACY.md
- Support e-mail: TODO(Marc): decide which address to publish, or leave empty where optional

## Permission justifications (Chrome "Privacy practices" tab, Edge, AMO reviewer notes)

- **Single purpose:** Inspect and extract the visual design of web pages (colors, CSS custom
  properties, layout measurements, screenshots) for designers and front-end developers.
- **activeTab:** Access the page the user opened the popup on, to read its colors and run the tools
  the user starts.
- **scripting:** Inject the bundled color extractor, ruler, ad-container cleaner, design-mode toggle
  and screenshot helper into the active tab when the user clicks the matching button.
- **storage:** Save user settings (theme, screenshot options, clear-cache selection) and the color
  picker history.
- **browsingData (optional):** Requested only when the user confirms "Clear cache", to remove the data
  types the user selected.
- **system.display (optional, Chromium):** Requested only when the user opens the window resizer, to
  read the screen's work area.
- **Remote code:** No, the extension does not use remote code.
- **Data usage:** The extension does not collect or transmit any user data. (Chrome: tick no data
  categories; certify the three disclosures.)

## Test instructions for reviewers

No account or setup needed.
1. Open any website, e.g. https://developer.mozilla.org/.
2. Click the toolbar icon: the palette appears.
3. Try the buttons in the toolbar of the popup (custom properties, ruler, screen capture,
   clean page, design mode, resizer, clear cache).
Store pages and internal browser pages cannot be analyzed; the popup shows a message there.

## Release notes 1.3.0

- New: Firefox, Microsoft Edge and Opera packages from one code base.
- Color picker is hidden where the browser has no EyeDropper support.
- Clear cache for the current site works in Firefox.
- Updated listing images and privacy policy.
