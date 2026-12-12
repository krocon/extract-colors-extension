/**
 * Small browser adapter: the only place that knows about differences between
 * Chromium-based browsers (Chrome, Edge, Opera) and Firefox.
 *
 * All WebExtension calls in this project use the `chrome.*` namespace, which
 * Firefox also provides (with Promise support in Manifest V3). This module only
 * exposes capability checks and the few API shape differences.
 */

/**
 * Detects the browser family the extension is running in.
 *
 * @param {{ userAgent?: string, userAgentData?: { brands?: { brand: string }[] } }} [nav]
 * @returns {'firefox' | 'edge' | 'opera' | 'chrome'}
 */
export function detectBrowser(nav = globalThis.navigator) {
  const ua = nav?.userAgent || '';
  const brands = nav?.userAgentData?.brands || [];
  if (/\bFirefox\//.test(ua)) {
    return 'firefox';
  }
  if (brands.some((b) => /microsoft edge/i.test(b.brand)) || /\bEdg\//.test(ua)) {
    return 'edge';
  }
  if (brands.some((b) => /opera/i.test(b.brand)) || /\bOPR\//.test(ua)) {
    return 'opera';
  }
  return 'chrome';
}

/**
 * Feature flags based on runtime detection (never on the user agent alone).
 */
export const capabilities = {
  /** EyeDropper API (Chromium only at the time of writing). */
  get eyeDropper() {
    return typeof globalThis.EyeDropper === 'function';
  },
  /** chrome.system.display (Chromium only). */
  get systemDisplay() {
    return Boolean(globalThis.chrome?.system?.display?.getInfo);
  }
};

/**
 * Data types that Firefox can restrict to specific hostnames.
 * See https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/API/browsingData/RemovalOptions
 */
const FIREFOX_HOST_SCOPED_TYPES = new Set(['cookies', 'indexedDB', 'localStorage', 'serviceWorkers']);

/**
 * Builds browsingData.remove() arguments for the current browser.
 * Chromium scopes by `origins`; Firefox scopes by `hostnames` and only for some data types.
 *
 * @param {{ since: number, origin?: string | null, dataTypes: Record<string, boolean>, browser: string }} params
 * @returns {{ options: object, dataTypes: Record<string, boolean>, skipped: string[] }}
 */
export function buildBrowsingDataRemoval({ since, origin, dataTypes, browser }) {
  const options = { since };
  const types = { ...dataTypes };
  const skipped = [];

  if (origin) {
    if (browser === 'firefox') {
      options.hostnames = [new URL(origin).hostname];
      for (const key of Object.keys(types)) {
        if (!FIREFOX_HOST_SCOPED_TYPES.has(key)) {
          delete types[key];
          skipped.push(key);
        }
      }
    } else {
      options.origins = [origin];
    }
  }

  return { options, dataTypes: types, skipped };
}
