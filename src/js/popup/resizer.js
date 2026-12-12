export const windowSizes = [
  { width: 320, height: 480, label: 'HVGA' },
  { width: 480, height: 800, label: 'WVGA' },
  { width: 768, height: 1024, label: 'XGA Portrait' },
  { width: 1024, height: 768, label: 'XGA' },
  { width: 1080, height: 1920, label: 'FHD Portrait' },
  { width: 1200, height: 1920, label: 'WUXGA Portrait' },
  { width: 1280, height: 800, label: '13.3" Wide' },
  { width: 1366, height: 768, label: 'HD' },
  { width: 1440, height: 900, label: 'WXGA+' },
  { width: 1600, height: 900, label: 'HD+' },
  { width: 1680, height: 1050, label: 'WSXGA+' },
  { width: 1920, height: 1080, label: 'FHD (1080p)' },
  { width: 1920, height: 1200, label: 'WUXGA' },
  { width: 2560, height: 1440, label: 'QHD (1440p)' },
  { width: 2560, height: 1600, label: 'WQXGA' },
  { width: 2880, height: 1800, label: 'QHD+' },
  { width: 3840, height: 2160, label: 'UHD (4K)' },
  { width: 4096, height: 2160, label: '4K DCI' },
  { width: 5120, height: 2880, label: '5K' },
  { width: 7680, height: 4320, label: '8K UHD' },
  { width: 10240, height: 4320, label: '10K' }
];

/**
 * Updates a browser window's bounds using MV3 Promise-based chrome.windows.update.
 *
 * @param {number} winId
 * @param {chrome.windows.UpdateInfo} config
 * @returns {Promise<chrome.windows.Window>}
 */
export async function updateWindow(winId, config) {
  return await chrome.windows.update(winId, config);
}

/**
 * Returns the active display's workArea dimensions directly from the popup
 * (using optional system.display permission when granted, with screen.availWidth/Height fallback).
 *
 * @param {Promise<boolean>} [permissionPromise] - Optional chrome.permissions.request() started in a user gesture
 * @returns {Promise<{ width: number, height: number }>}
 */
export async function getActiveDisplayWorkArea(permissionPromise) {
  try {
    const granted = permissionPromise
      ? await permissionPromise
      : await chrome.permissions.contains({ permissions: ['system.display'] });

    if (granted && chrome.system?.display?.getInfo) {
      const displays = await chrome.system.display.getInfo();
      const active = displays.find((d) => d.activeState === 'active') || displays[0];
      if (active?.workArea?.width && active?.workArea?.height) {
        return {
          width: active.workArea.width,
          height: active.workArea.height
        };
      }
    }
  } catch (err) {
    console.warn('Could not read system.display info; falling back to window.screen:', err);
  }

  return {
    width: window.screen?.availWidth || 1920,
    height: window.screen?.availHeight || 1080
  };
}
