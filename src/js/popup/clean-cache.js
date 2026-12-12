import { setStatusMessage } from './utils.js';
import { buildBrowsingDataRemoval, detectBrowser } from '../shared/platform.js';

const STORAGE_KEY = 'clearCache';

// Safer developer-oriented defaults (avoid wiping history, cookies, downloads, or passwords by default)
const dataToRemove = {
  cache: true,
  cacheStorage: true,
  serviceWorkers: true,
  localStorage: true,
  indexedDB: false,
  cookies: false,
  fileSystems: false,
  formData: false,
  downloads: false,
  history: false,
  passwords: false
};

const ORIGIN_SCOPED_KEYS = new Set([
  'cache',
  'cacheStorage',
  'cookies',
  'fileSystems',
  'indexedDB',
  'localStorage',
  'serviceWorkers'
]);

const CHECKBOX_ITEMS = [
  { id: 'cache', label: 'Cache', originScoped: true },
  { id: 'cacheStorage', label: 'Cache Storage', originScoped: true },
  { id: 'serviceWorkers', label: 'Service Workers', originScoped: true },
  { id: 'localStorage', label: 'Local Storage', originScoped: true },
  { id: 'indexedDB', label: 'IndexedDB', originScoped: true },
  { id: 'cookies', label: 'Cookies', originScoped: true },
  { id: 'fileSystems', label: 'File Systems', originScoped: true },
  { id: 'formData', label: 'Form Data', originScoped: false },
  { id: 'downloads', label: 'Downloads', originScoped: false },
  { id: 'history', label: 'History', originScoped: false },
  { id: 'passwords', label: 'Passwords', originScoped: false }
];

const TIME_RANGES_MS = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  all: 0
};

let currentSiteOrigin = null;
let initialized = false;

function getElements() {
  return {
    btnClearCache: document.querySelector('.clear-cache-btn'),
    divClearCache: document.querySelector('.clear-cache-div'),
    checkboxesDiv: document.querySelector('.checkboxes-div'),
    selectTimeRange: document.querySelector('select[name="clearTimeRange"]'),
    checkboxCurrentOrigin: document.querySelector('input[name="clearCurrentOriginOnly"]'),
    confirmDialog: document.querySelector('#clear-cache-confirm-dialog'),
    confirmSummary: document.querySelector('#clear-cache-confirm-summary'),
    confirmAcceptBtn: document.querySelector('#clear-cache-confirm-accept'),
    confirmCancelBtn: document.querySelector('#clear-cache-confirm-cancel')
  };
}

function updateOriginScopeControls() {
  const { checkboxesDiv, checkboxCurrentOrigin } = getElements();
  const siteOnly = Boolean(checkboxCurrentOrigin?.checked && currentSiteOrigin);

  if (!checkboxesDiv) {
    return;
  }

  for (const input of checkboxesDiv.querySelectorAll('input[type="checkbox"]')) {
    const key = input.dataset.id;
    const isOriginScoped = ORIGIN_SCOPED_KEYS.has(key);
    input.disabled = siteOnly && !isOriginScoped;
    input.closest('label')?.classList.toggle('is-disabled', input.disabled);
  }
}

function buildEffectiveRemovalSet() {
  const { checkboxCurrentOrigin } = getElements();
  const siteOnly = Boolean(checkboxCurrentOrigin?.checked && currentSiteOrigin);
  const selected = {};
  const labels = [];

  for (const item of CHECKBOX_ITEMS) {
    const active = Boolean(dataToRemove[item.id]) && (!siteOnly || item.originScoped);
    if (active) {
      selected[item.id] = true;
      labels.push(item.label);
    }
  }

  return { selected, labels, siteOnly };
}

function initListenersOnce() {
  if (initialized) {
    return;
  }
  initialized = true;

  const {
    btnClearCache,
    checkboxCurrentOrigin,
    confirmDialog,
    confirmAcceptBtn,
    confirmCancelBtn
  } = getElements();

  checkboxCurrentOrigin?.addEventListener('change', updateOriginScopeControls);

  btnClearCache?.addEventListener('click', () => {
    const { labels, siteOnly } = buildEffectiveRemovalSet();
    if (!labels.length) {
      setStatusMessage('Select at least one data type to clear.', { isError: true });
      return;
    }

    const { confirmSummary, selectTimeRange } = getElements();
    const rangeLabel = selectTimeRange?.selectedOptions?.[0]?.textContent || 'Selected range';
    const scopeLabel = siteOnly ? `for ${currentSiteOrigin}` : 'across all sites';
    if (confirmSummary) {
      confirmSummary.textContent = `Clear ${labels.join(', ')} (${rangeLabel}, ${scopeLabel})?`;
    }

    if (confirmDialog && typeof confirmDialog.showModal === 'function') {
      confirmDialog.showModal();
    } else {
      executeClear();
    }
  });

  confirmCancelBtn?.addEventListener('click', () => {
    confirmDialog?.close();
  });

  confirmAcceptBtn?.addEventListener('click', () => {
    // Request optional browsingData permission synchronously inside the user gesture before any await
    const permPromise = chrome.permissions.request({ permissions: ['browsingData'] });
    confirmDialog?.close();
    executeClear(permPromise);
  });
}

/**
 * Prepares the Clear Cache panel UI and loads saved checkbox preferences.
 *
 * @param {string} [tabUrl]
 */
export async function prepareClearCachePanel(tabUrl) {
  initListenersOnce();
  setStatusMessage('');

  currentSiteOrigin = null;
  if (tabUrl) {
    try {
      const parsed = new URL(tabUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        currentSiteOrigin = parsed.origin;
      }
    } catch {
      currentSiteOrigin = null;
    }
  }

  try {
    const result = await chrome.storage.sync.get(STORAGE_KEY);
    if (result?.[STORAGE_KEY]) {
      for (const key of Object.keys(dataToRemove)) {
        if (typeof result[STORAGE_KEY][key] === 'boolean') {
          dataToRemove[key] = result[STORAGE_KEY][key];
        }
      }
    }
  } catch (err) {
    console.warn('Could not load clearCache preferences:', err);
  }

  const { checkboxesDiv, checkboxCurrentOrigin } = getElements();
  if (checkboxCurrentOrigin) {
    checkboxCurrentOrigin.disabled = !currentSiteOrigin;
    checkboxCurrentOrigin.checked = Boolean(currentSiteOrigin);
  }

  if (checkboxesDiv) {
    const fragment = document.createDocumentFragment();

    for (const item of CHECKBOX_ITEMS) {
      const inputId = `clear-cache-${item.id}`;
      const label = document.createElement('label');
      label.className = 'checkbox-label';
      label.setAttribute('for', inputId);

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = inputId;
      input.dataset.id = item.id;
      input.checked = Boolean(dataToRemove[item.id]);
      input.addEventListener('change', () => {
        dataToRemove[item.id] = input.checked;
      });

      const span = document.createElement('span');
      span.textContent = item.label;

      label.append(input, span);
      fragment.appendChild(label);
    }

    checkboxesDiv.replaceChildren(fragment);
  }

  updateOriginScopeControls();
}

async function executeClear(permissionPromise) {
  const { btnClearCache, divClearCache, selectTimeRange } = getElements();
  if (btnClearCache) {
    btnClearCache.disabled = true;
  }

  try {
    const granted = permissionPromise
      ? await permissionPromise
      : await chrome.permissions.contains({ permissions: ['browsingData'] });

    if (!granted) {
      setStatusMessage('Permission to clear browsing data was declined.', { isError: true });
      return;
    }

    const { selected, siteOnly } = buildEffectiveRemovalSet();
    if (!Object.keys(selected).length) {
      setStatusMessage('Select at least one data type to clear.', { isError: true });
      return;
    }

    const rangeKey = selectTimeRange?.value || '1h';
    const rangeMs = TIME_RANGES_MS[rangeKey] ?? TIME_RANGES_MS['1h'];
    const since = rangeMs === 0 ? 0 : Date.now() - rangeMs;

    const { options: removalOptions, dataTypes, skipped } = buildBrowsingDataRemoval({
      since,
      origin: siteOnly ? currentSiteOrigin : null,
      dataTypes: selected,
      browser: detectBrowser()
    });
    if (!Object.keys(dataTypes).length) {
      setStatusMessage('The selected data types cannot be cleared per site in this browser.', { isError: true });
      return;
    }

    await chrome.browsingData.remove(removalOptions, dataTypes);
    if (skipped.length) {
      console.info('Not supported per site in this browser, skipped:', skipped);
    }
    await chrome.storage.sync.set({ [STORAGE_KEY]: { ...dataToRemove } });

    setStatusMessage(
      siteOnly && currentSiteOrigin
        ? `Cleared selected data for ${currentSiteOrigin}.`
        : 'Selected browsing data cleared.'
    );
    divClearCache?.classList.add('hidden');
  } catch (err) {
    console.error('Failed to clear browsing data:', err);
    setStatusMessage(`Could not clear data: ${err?.message || err}`, { isError: true });
  } finally {
    if (btnClearCache) {
      btnClearCache.disabled = false;
    }
  }
}
