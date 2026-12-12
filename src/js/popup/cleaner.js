/**
 * Removes common ad containers from the active tab without destroying legitimate videos or iframes.
 *
 * @param {number} tabId
 * @returns {Promise<number>}
 */
export async function cleanPage(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: fnClean
    });
    return results?.[0]?.result ?? 0;
  } catch (err) {
    console.error('Failed to clean page:', err);
    return 0;
  }
}

/**
 * Targeted ad-container cleaner injected into the active tab.
 * Preserves normal <video> and non-ad <iframe> embeds and restores scroll position.
 */
const fnClean = async () => {
  const AD_SELECTORS = [
    'ins.adsbygoogle',
    '[id^="google_ads"]',
    '[id*="google_ads_iframe"]',
    '[data-ad]',
    '[data-ad-slot]',
    '[data-ad-client]',
    '[class^="ad-"]',
    '[class*="-ad-"]',
    '[class*="advertisement"]',
    '[class^="promo-"]',
    '[class*="StickyFooter"]',
    '#ad',
    '.ad',
    '.ad-banner',
    '.sponsor',
    '.sponsored',
    '.promo',
    '.promoted',
    '.promotion',
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    'iframe[src*="adservice.google"]',
    'iframe[src*="amazon-adsystem"]',
    'iframe[src*="adnxs.com"]',
    'iframe[id^="google_ads"]'
  ];

  const combinedSelector = AD_SELECTORS.join(', ');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function removeMatches() {
    let removed = 0;
    for (const el of document.querySelectorAll(combinedSelector)) {
      if (el.isConnected) {
        el.remove();
        removed += 1;
      }
    }
    return removed;
  }

  const origX = window.scrollX;
  const origY = window.scrollY;
  let count = 0;

  try {
    count += removeMatches();
    const maxY = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);
    window.scrollTo(0, maxY);
    await wait(500);
    count += removeMatches();
  } finally {
    window.scrollTo(origX, origY);
  }

  return count;
};
