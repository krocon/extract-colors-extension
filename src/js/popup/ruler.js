let rulerVisible = false;

/**
 * Synchronizes the ruler icon and active state with the tab's current ruler visibility.
 *
 * @param {number} tabId
 * @returns {Promise<boolean>}
 */
export async function initRuler(tabId) {
  try {
    const visible = await chrome.tabs.sendMessage(tabId, 'requestRulerInfo');
    rulerVisible = Boolean(visible);
    syncRulerIcon(rulerVisible);
    return rulerVisible;
  } catch (err) {
    console.warn('Could not query ruler state:', err);
    rulerVisible = false;
    syncRulerIcon(false);
    return false;
  }
}

/**
 * Toggles the visibility of the page ruler overlay.
 *
 * @param {number} tabId
 * @returns {Promise<boolean>}
 */
export async function toggleRulerVisibility(tabId) {
  const nextVisible = !rulerVisible;
  const ok = await showRuler(nextVisible, tabId);
  if (ok) {
    rulerVisible = nextVisible;
  }
  syncRulerIcon(rulerVisible);
  return rulerVisible;
}

/**
 * Synchronizes the strikethrough path on the ruler toolbar icon.
 *
 * @param {boolean} active
 */
function syncRulerIcon(active) {
  const path = document.querySelector('.rule-hidden-stroke-path');
  if (path) {
    path.classList.toggle('hidden', !active);
  }
  const btn = document.querySelector('.ruler-btn');
  if (btn) {
    btn.setAttribute('aria-pressed', String(active));
  }
}

/**
 * Injects (if needed) and enables/disables the ruler overlay in the target tab.
 *
 * @param {boolean} show
 * @param {number} tabId
 * @returns {Promise<boolean>}
 */
async function showRuler(show, tabId) {
  try {
    if (show) {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['js/inject/ruler.js']
      });
    }
    await chrome.tabs.sendMessage(tabId, { type: 'ENABLE', value: show });
    return true;
  } catch (err) {
    console.error('Failed to toggle ruler:', err);
    return false;
  }
}
