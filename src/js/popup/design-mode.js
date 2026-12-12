/**
 * Reads the current document.designMode state ('on' | 'off') of the given tab.
 *
 * @param {number} tabId
 * @returns {Promise<'on' | 'off'>}
 */
export async function getDesignMode(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => (document.designMode === 'on' ? 'on' : 'off')
    });
    return results?.[0]?.result ?? 'off';
  } catch (err) {
    console.warn('Failed to query designMode:', err);
    return 'off';
  }
}

/**
 * Toggles document.designMode on the given tab.
 *
 * @param {number} tabId
 * @returns {Promise<'on' | 'off' | null>}
 */
export async function toggleDesignMode(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const value = document.designMode === 'on' ? 'off' : 'on';
        document.designMode = value;
        return value;
      }
    });
    return results?.[0]?.result ?? null;
  } catch (err) {
    console.error('Failed to toggle designMode:', err);
    return null;
  }
}
