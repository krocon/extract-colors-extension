import { initRuler, toggleRulerVisibility } from './ruler.js';
import {
  buildExportableColorsHtml,
  createColorImage,
  createColorImageCanvas,
  getUniqColors,
  renderColorsOnDiv,
  scrapColors
} from './colors.js';
import { convertHexToRGB } from './color-converter.js';
import { cleanPage } from './cleaner.js';
import { getDesignMode, toggleDesignMode } from './design-mode.js';
import { getActiveDisplayWorkArea, updateWindow, windowSizes } from './resizer.js';
import { CaptureUtil } from './screen-capture.js';
import { prepareClearCachePanel } from './clean-cache.js';
import {
  copyTextWithFeedback,
  escapeHtml,
  isUrlAllowed,
  setStatusMessage
} from './utils.js';

// Main tool buttons
const btnRescan = document.querySelector('.rescan-btn');
const btnEyeDropper = document.querySelector('.eyedropper-btn');
const btnCopyCustomProperties = document.querySelector('.copy-custom-properties-btn');
const btnRuler = document.querySelector('.ruler-btn');
const btnShowCaptureScreen = document.querySelector('.show-capture-screen-btn');
const btnCleaner = document.querySelector('.cleaner-btn');
const btnToggleDesignMode = document.querySelector('.toggle-designmode-btn');
const btnResizer = document.querySelector('.resizer-btn');
const btnShowClearCache = document.querySelector('.show-clear-cache-btn');
const btnToggleTheme = document.querySelector('.toggle-theme-btn');
const btnAbout = document.querySelector('.show-about-btn');

// Color action buttons
const btnCopyImage = document.querySelector('.copy-img-btn');
const btnCopyValues = document.querySelector('.copy-values-btn');
const btnCopyHtml = document.querySelector('.copy-html-btn');
const downLoadImgLink = document.querySelector('.download-img-a');

// Panels
const divActions = document.querySelector('.actions-div');
const divPalette = document.querySelector('.palette-div');
const divResizer = document.querySelector('.resizer-div');
const divClearCache = document.querySelector('.clear-cache-div');
const divAbout = document.querySelector('.about-div');
const divPickerHistory = document.querySelector('.picker-div');
const divRuler = document.querySelector('.ruler-div');
const divScreenCapture = document.querySelector('.screen-capture-div');
const divDummy = document.querySelector('.dummy-div');

const mainDivs = [
  divPalette,
  divResizer,
  divPickerHistory,
  divDummy,
  divRuler,
  divClearCache,
  divScreenCapture,
  divAbout
];

// Screen capture controls
const inputRemoveAds = document.querySelector('input[name="removeAds"]');
const selectMaxHeight = document.querySelector('select[name="maxHeight"]');
const selectFormat = document.querySelector('select[name="format"]');
const selectQuality = document.querySelector('select[name="quality"]');
const inputQuality = document.querySelector('.input-quality');
const btnCaptureScreen = document.querySelector('.do-capture-btn');

const PICKER_SESSION_KEY = 'pickerHistory';
const systemThemeMedia = window.matchMedia('(prefers-color-scheme: dark)');

const settings = {
  currentTheme: null,
  visibleOnly: true
};

const capturingOptions = {
  removeAds: false,
  maxHeight: 29696,
  format: 'png',
  quality: 92
};

let pickerHistory = [];
let windowId = null;
let currentTab = null;
let grabbedData = { cssCustomProperties: {}, extractedColors: [] };
let currentColors = [];
let boundsListenerRegistered = false;

async function saveSettings() {
  try {
    await chrome.storage.sync.set({
      currentTheme: settings.currentTheme,
      visibleOnly: settings.visibleOnly
    });
  } catch (err) {
    console.warn('Could not save settings:', err);
  }
}

async function savePickerHistory() {
  try {
    if (chrome.storage?.session) {
      await chrome.storage.session.set({ [PICKER_SESSION_KEY]: pickerHistory });
    }
  } catch (err) {
    console.warn('Could not persist picker history:', err);
  }
}

async function loadPickerHistory() {
  try {
    if (chrome.storage?.session) {
      const res = await chrome.storage.session.get(PICKER_SESSION_KEY);
      if (Array.isArray(res?.[PICKER_SESSION_KEY])) {
        pickerHistory = res[PICKER_SESSION_KEY];
      }
    }
  } catch (err) {
    console.warn('Could not load picker history:', err);
  }
}

function getEffectiveTheme() {
  if (settings.currentTheme === 'light' || settings.currentTheme === 'dark') {
    return settings.currentTheme;
  }
  return systemThemeMedia.matches ? 'dark' : 'light';
}

function updateThemeUi() {
  const effectiveTheme = getEffectiveTheme();
  btnToggleTheme.classList.toggle('if', effectiveTheme === 'dark');
  btnToggleTheme.classList.toggle('else', effectiveTheme !== 'dark');

  if (settings.currentTheme === 'light' || settings.currentTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', settings.currentTheme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

function renderCSSCustomPropertyMap() {
  const map = grabbedData?.cssCustomProperties || {};
  const keys = Object.keys(map).sort();
  const buf = [];
  for (const key of keys) {
    const rules = map[key];
    buf.push(`${key} {`);
    for (const rk of Object.keys(rules).sort()) {
      buf.push(`  ${rk}: ${rules[rk]};`);
    }
    buf.push('}');
  }
  return buf.join('\n');
}

function setColorActionsVisibility(activeDiv) {
  const show = activeDiv === divPickerHistory || activeDiv === divPalette;
  document.querySelectorAll('.color-action').forEach((el) => {
    el.classList.toggle('hidden', !show);
  });
}

function showDiv(div) {
  if (div === divDummy) {
    divDummy.replaceChildren();
  }
  mainDivs.forEach((d) => d.classList.add('hidden'));
  div.classList.remove('hidden');
  setColorActionsVisibility(div);
}

function isPaletteVisible() {
  return !divPalette.classList.contains('hidden');
}

function isPickerHistoryVisible() {
  return !divPickerHistory.classList.contains('hidden');
}

function isPaletteOrPickerVisible() {
  return isPaletteVisible() || isPickerHistoryVisible();
}

function updateDownloadLink(colors) {
  if (!downLoadImgLink) {
    return;
  }
  if (!colors.length) {
    downLoadImgLink.setAttribute('href', '#');
    return;
  }
  downLoadImgLink.setAttribute('href', createColorImage(colors));
}

function replayBounceAnimation(el) {
  el.classList.remove('animate__animated', 'animate__bounce');
  void el.offsetWidth;
  el.classList.add('animate__animated', 'animate__bounce');
}

function renderFilteredPalette() {
  const raw = grabbedData?.extractedColors || [];
  const filtered = settings.visibleOnly ? raw.filter((item) => item.visible) : raw;
  const unique = getUniqColors(filtered).sort((a, b) => a.sum - b.sum);

  currentColors = unique;
  renderColorsOnDiv(currentColors, divPalette);
  replayBounceAnimation(divPalette);
  updateDownloadLink(currentColors);
}

async function onGrabColorsButtonClicked() {
  setStatusMessage('');
  showDiv(divPalette);

  try {
    const result = await scrapColors(currentTab.id);
    grabbedData = result || { cssCustomProperties: {}, extractedColors: [] };
    renderFilteredPalette();
  } catch (err) {
    console.error('Color extraction failed:', err);
    setStatusMessage('Could not extract colors from this page.', { isError: true });
  }
}

async function onRulerButtonClicked() {
  const visible = await toggleRulerVisibility(currentTab.id);
  if (visible) {
    showDiv(divRuler);
    setStatusMessage('Ruler added.');
  } else {
    showDiv(divDummy);
    setStatusMessage('Ruler removed.');
  }
}

function syncDesignModeButton(mode) {
  const isOn = mode === 'on';
  btnToggleDesignMode.classList.toggle('editable', isOn);
  btnToggleDesignMode.classList.toggle('not-editable', !isOn);
  btnToggleDesignMode.setAttribute('aria-pressed', String(isOn));
}

async function onToggleDesignModeButtonClicked() {
  showDiv(divDummy);
  const res = await toggleDesignMode(currentTab.id);
  if (res) {
    setStatusMessage(`Design mode is ${res}`);
    syncDesignModeButton(res);
  } else {
    setStatusMessage('Could not toggle design mode on this page.', { isError: true });
  }
}

async function onResizerButtonClicked() {
  // Request optional system.display permission synchronously inside the click gesture
  let permPromise;
  try {
    permPromise = chrome.permissions.request({ permissions: ['system.display'] });
  } catch {
    permPromise = Promise.resolve(false);
  }

  const workArea = await getActiveDisplayWorkArea(permPromise);
  initDivResizer(workArea.width, workArea.height);
  showDiv(divResizer);
}

async function onShowClearCacheButtonClicked() {
  await prepareClearCachePanel(currentTab?.url);
  showDiv(divClearCache);
}

function onAboutButtonClicked() {
  showDiv(divAbout);
}

async function onCleanerButtonClicked() {
  showDiv(divDummy);
  setStatusMessage('Cleaning...', { animate: false });
  const count = await cleanPage(currentTab.id);
  setStatusMessage(`Items removed: ${count}`);
}

async function onShowCaptureScreenButtonClicked() {
  try {
    const result = await chrome.storage.sync.get('capturing');
    if (result?.capturing) {
      Object.assign(capturingOptions, result.capturing);
    }
  } catch (err) {
    console.warn('Could not read capture options:', err);
  }

  inputRemoveAds.checked = Boolean(capturingOptions.removeAds);
  selectMaxHeight.value = String(capturingOptions.maxHeight);
  selectFormat.value = capturingOptions.format;
  selectQuality.value = String(capturingOptions.quality);
  inputQuality.classList.toggle('hidden', selectFormat.value === 'png');

  showDiv(divScreenCapture);
}

async function onCaptureScreenButtonClicked() {
  capturingOptions.removeAds = inputRemoveAds.checked;
  capturingOptions.maxHeight = parseInt(selectMaxHeight.value, 10);
  capturingOptions.format = selectFormat.value;
  capturingOptions.quality = parseInt(selectQuality.value, 10);
  await chrome.storage.sync.set({ capturing: capturingOptions });

  if (capturingOptions.removeAds) {
    setStatusMessage('Cleaning...', { animate: false });
    const count = await cleanPage(currentTab.id);
    setStatusMessage(`Items removed: ${count}`, { animate: false });
  }

  await CaptureUtil.captureToFiles(currentTab, capturingOptions);
}

async function onToggleThemeButtonClicked() {
  settings.currentTheme = getEffectiveTheme() === 'light' ? 'dark' : 'light';
  updateThemeUi();
  await saveSettings();
}

async function onCopyValuesButtonClicked() {
  if (!isPaletteOrPickerVisible()) {
    showDiv(divPalette);
  }
  const colorArr = isPaletteVisible() ? currentColors : pickerHistory;
  const text = colorArr.map((color) => color.rgba).join('\n');
  if (!text) {
    setStatusMessage('No colors to copy.', { isError: true });
    return;
  }
  await copyTextWithFeedback(text, 'Data copied to clipboard.');
}

async function onCopyCustomPropertiesClicked() {
  const cssText = renderCSSCustomPropertyMap();
  showDiv(divDummy);

  if (cssText) {
    const wrapper = document.createElement('div');
    wrapper.className = 'overflow-x-clip';
    const pre = document.createElement('pre');
    pre.textContent = cssText;
    wrapper.appendChild(pre);
    divDummy.replaceChildren(wrapper);

    await copyTextWithFeedback(cssText, 'CSS color custom properties copied to clipboard.');
  } else {
    setStatusMessage('No CSS color custom properties found.');
  }
}

async function onCopyHtmlButtonClicked() {
  if (!isPaletteOrPickerVisible()) {
    showDiv(divPalette);
  }
  const colorArr = isPaletteVisible() ? currentColors : pickerHistory;
  const cardsHtml = buildExportableColorsHtml(colorArr);
  const customPropsHtml = escapeHtml(renderCSSCustomPropertyMap());

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <style>
      html, body { width: 600px; }
      .palette-div { width: 600px; display: grid; grid-gap: 16px; grid-template-columns: repeat(auto-fit, 100px); }
      .colored-div { width: 70px; height: 70px; border: 1px solid #000; border-radius: 2px; }
    </style>
  </head>
  <body>
    <div class="palette-div">
      ${cardsHtml}
    </div>
    <hr>
    <pre>${customPropsHtml}</pre>
  </body>
</html>`;

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([html], { type: 'text/plain' })
      })
    ]);
    setStatusMessage('HTML copied to clipboard.');
  } catch (err) {
    console.error('Failed to copy HTML:', err);
    setStatusMessage('Could not copy HTML to clipboard.', { isError: true });
  }
}

async function onCopyImageButtonClicked() {
  if (!isPaletteOrPickerVisible()) {
    showDiv(divPalette);
  }
  const colorArr = isPaletteVisible() ? currentColors : pickerHistory;
  if (!colorArr.length) {
    setStatusMessage('No colors to render as image.', { isError: true });
    return;
  }

  const canvas = createColorImageCanvas(colorArr);
  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    setStatusMessage('Image copied to clipboard.');
  } catch (err) {
    console.error('Failed to copy image:', err);
    setStatusMessage('Could not copy image to clipboard.', { isError: true });
  }
}

async function onEyeDropperButtonClicked() {
  if (typeof EyeDropper === 'undefined') {
    setStatusMessage('EyeDropper API is not supported in this browser.', { isError: true });
    return;
  }

  showDiv(divPickerHistory);
  renderColorsOnDiv(pickerHistory, divPickerHistory);
  updateDownloadLink(pickerHistory);

  try {
    const eyeDropper = new EyeDropper();
    const result = await eyeDropper.open();
    const hex = result.sRGBHex.toLowerCase();
    const alreadyPicked = pickerHistory.some((c) => c.hex?.toLowerCase() === hex);
    if (!alreadyPicked) {
      pickerHistory.push({ hex, rgba: convertHexToRGB(hex) });
      await savePickerHistory();
    }

    renderColorsOnDiv(pickerHistory, divPickerHistory);
    updateDownloadLink(pickerHistory);
    await copyTextWithFeedback(hex, `${hex} copied to clipboard.`);
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error('EyeDropper failed:', err);
      setStatusMessage('Color picker cancelled or unavailable.', { isError: true });
    }
  }
}

async function resizeWindow(width, height) {
  try {
    await updateWindow(windowId, { width, height, top: 0, left: 0 });
  } catch (err) {
    console.error('Window resize failed:', err);
    setStatusMessage('Could not resize window.', { isError: true });
  }
}

function initDivResizer(maxWidth, maxHeight) {
  const hasScreenSize = windowSizes.some((ws) => ws.height === maxHeight && ws.width === maxWidth);
  const sizes = hasScreenSize
    ? windowSizes
    : [...windowSizes, { width: maxWidth, height: maxHeight, label: 'Your screen' }];

  const fragment = document.createDocumentFragment();
  for (const ws of sizes) {
    if (ws.width <= maxWidth && ws.height <= maxHeight) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'resolution-div';
      btn.setAttribute('aria-label', `Resize window to ${ws.width} by ${ws.height} (${ws.label})`);

      const resEl = document.createElement('span');
      resEl.className = 'resolution';
      resEl.textContent = `${ws.width} \u00d7 ${ws.height}`;

      const labelEl = document.createElement('span');
      labelEl.className = 'label';
      labelEl.textContent = ws.label;

      btn.append(resEl, labelEl);
      btn.addEventListener('click', () => resizeWindow(ws.width, ws.height));
      fragment.appendChild(btn);
    }
  }

  divResizer.replaceChildren(fragment);

  if (!boundsListenerRegistered && chrome.windows?.onBoundsChanged) {
    boundsListenerRegistered = true;
    chrome.windows.onBoundsChanged.addListener((win) => {
      if (win.id === windowId) {
        setStatusMessage(`Current size: ${win.width} \u00d7 ${win.height}`, { animate: false });
      }
    });
  }
}

export async function initRulerListener(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      files: ['js/inject/ruler-listener.js']
    });
    return results?.[0]?.result;
  } catch (err) {
    console.warn('Failed to initialize ruler listener:', err);
    return false;
  }
}

function detectBrowserClass() {
  const brands = navigator.userAgentData?.brands || [];
  if (brands.some((b) => /microsoft edge/i.test(b.brand)) || /\bEdg\//.test(navigator.userAgent)) {
    document.body.classList.add('browser-edge');
  } else {
    document.body.classList.add('browser-chrome');
  }
}

function initListeners() {
  btnRescan.addEventListener('click', onGrabColorsButtonClicked);
  btnRuler.addEventListener('click', onRulerButtonClicked);
  btnToggleDesignMode.addEventListener('click', onToggleDesignModeButtonClicked);
  btnResizer.addEventListener('click', onResizerButtonClicked);
  btnShowClearCache.addEventListener('click', onShowClearCacheButtonClicked);
  btnCleaner.addEventListener('click', onCleanerButtonClicked);
  btnShowCaptureScreen.addEventListener('click', onShowCaptureScreenButtonClicked);
  btnCaptureScreen.addEventListener('click', onCaptureScreenButtonClicked);
  btnToggleTheme.addEventListener('click', onToggleThemeButtonClicked);
  btnCopyValues.addEventListener('click', onCopyValuesButtonClicked);
  btnCopyCustomProperties.addEventListener('click', onCopyCustomPropertiesClicked);
  btnCopyHtml.addEventListener('click', onCopyHtmlButtonClicked);
  btnCopyImage.addEventListener('click', onCopyImageButtonClicked);
  btnEyeDropper.addEventListener('click', onEyeDropperButtonClicked);
  btnAbout.addEventListener('click', onAboutButtonClicked);

  document.querySelectorAll('.activable').forEach((ele) => {
    ele.addEventListener('click', () => {
      document.querySelectorAll('.activable').forEach((e) => e.classList.remove('active'));
      ele.classList.add('active');
    });
  });

  selectFormat.addEventListener('change', () => {
    inputQuality.classList.toggle('hidden', selectFormat.value === 'png');
  });

  systemThemeMedia.addEventListener('change', () => {
    if (!settings.currentTheme) {
      updateThemeUi();
    }
  });

  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape') {
      document.body.classList.add('tooltips-dismissed');
    }
  });
  document.addEventListener('pointermove', () => {
    document.body.classList.remove('tooltips-dismissed');
  }, { passive: true });
  document.addEventListener('focusin', () => {
    document.body.classList.remove('tooltips-dismissed');
  });
}

async function init() {
  detectBrowserClass();

  try {
    const stored = await chrome.storage.sync.get(['currentTheme', 'visibleOnly']);
    if (stored?.currentTheme === 'light' || stored?.currentTheme === 'dark') {
      settings.currentTheme = stored.currentTheme;
    }
    if (typeof stored?.visibleOnly === 'boolean') {
      settings.visibleOnly = stored.visibleOnly;
    }
  } catch (err) {
    console.warn('Could not read synced settings:', err);
  }

  updateThemeUi();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !isUrlAllowed(tab.url)) {
      setStatusMessage('Oops! It seems that this page is not allowed to be analyzed.', { isError: true });
      divPalette.replaceChildren();
      divActions.classList.add('hidden');
      return;
    }

    currentTab = tab;
    const currentWindow = await chrome.windows.getCurrent();
    windowId = currentWindow.id;

    await loadPickerHistory();
    initListeners();

    await Promise.all([
      onGrabColorsButtonClicked(),
      (async () => {
        await initRulerListener(currentTab.id);
        await initRuler(currentTab.id);
      })(),
      (async () => {
        const mode = await getDesignMode(currentTab.id);
        syncDesignModeButton(mode);
      })()
    ]);
  } catch (err) {
    console.error('Popup initialization failed:', err);
    setStatusMessage('Oops! It seems that this page is not allowed to be analyzed.', { isError: true });
    divPalette.replaceChildren();
    divActions.classList.add('hidden');
  }
}

init();
