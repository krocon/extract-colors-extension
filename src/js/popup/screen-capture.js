import { saveCaptureSession } from '../shared/capture-db.js';
import { isUrlAllowed, setStatusMessage, wait } from './utils.js';

const MSG_TYPE_CAPTURE = 'capture';
const MSG_TYPE_SCROLLPAGE = 'scrollPage';
const CAPTURE_STEP_DELAY = 500;
const MAXIMUM_WIDTH = 4096;

const progressNumberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to decode captured frame.'));
    image.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode screenshot image.'));
        }
      },
      mimeType,
      quality
    );
  });
}

function createSplitCanvases(numRows, numCols, maxWidth, maxHeight, totalWidth, totalHeight) {
  const splitCanvases = [];
  let canvasIndex = 0;

  for (let row = 0; row < numRows; row++) {
    for (let col = 0; col < numCols; col++) {
      const canvas = document.createElement('canvas');
      canvas.width = col === numCols - 1 ? totalWidth % maxWidth || maxWidth : maxWidth;
      canvas.height = row === numRows - 1 ? totalHeight % maxHeight || maxHeight : maxHeight;
      const left = col * maxWidth;
      const top = row * maxHeight;
      splitCanvases.push({
        canvas,
        ctx: canvas.getContext('2d'),
        index: canvasIndex,
        left,
        right: left + canvas.width,
        top,
        bottom: top + canvas.height
      });
      canvasIndex++;
    }
  }
  return splitCanvases;
}

function initCanvases(totalWidth, totalHeight, maximumHeight) {
  const maximumArea = maximumHeight * MAXIMUM_WIDTH;
  const badSize =
    totalHeight > maximumHeight ||
    totalWidth > maximumHeight ||
    totalHeight * totalWidth > maximumArea;
  const biggerWidth = totalWidth > totalHeight;

  const maxWidth = !badSize ? totalWidth : biggerWidth ? maximumHeight : MAXIMUM_WIDTH;
  const maxHeight = !badSize ? totalHeight : biggerWidth ? MAXIMUM_WIDTH : maximumHeight;

  const numCols = Math.ceil(totalWidth / maxWidth);
  const numRows = Math.ceil(totalHeight / maxHeight);

  return createSplitCanvases(numRows, numCols, maxWidth, maxHeight, totalWidth, totalHeight);
}

function getScreenshotsInBounds(imgLeft, imgTop, imgWidth, imgHeight, screenshots) {
  const imgRight = imgLeft + imgWidth;
  const imgBottom = imgTop + imgHeight;
  return screenshots.filter(
    (s) => imgLeft < s.right && imgRight > s.left && imgTop < s.bottom && imgBottom > s.top
  );
}

function setProgressbarVisible(visible) {
  const progressbar = document.querySelector('progress');
  if (!progressbar) {
    return;
  }
  progressbar.value = 0;
  progressbar.classList.toggle('hidden', !visible);
}

function updateProgress(fraction) {
  const progressbar = document.querySelector('progress');
  if (fraction >= 1) {
    if (progressbar) {
      progressbar.value = 100;
    }
    setStatusMessage('Capturing... done', { animate: false });
  } else {
    const pct = Math.min(99, Math.max(0, fraction * 100));
    if (progressbar) {
      progressbar.value = pct;
    }
    setStatusMessage(`Capturing... ${progressNumberFormat.format(pct)}%`, { animate: false });
  }
}

async function captureFrame(data, capturingOptions, screenshots, maximumHeight) {
  await wait(CAPTURE_STEP_DELAY);
  const captureOpts = capturingOptions.format === 'jpeg'
    ? { format: 'jpeg', quality: capturingOptions.quality }
    : { format: 'png' };

  const dataURI = await chrome.tabs.captureVisibleTab(null, captureOpts);
  if (!dataURI) {
    throw new Error('Could not capture visible tab.');
  }

  const image = await loadImage(dataURI);
  let { sx, sy, sw, sh, dx, dy, dw, dh } = data.arrangement;

  if (data.windowWidth !== image.width) {
    const scale = image.width / data.windowWidth;
    sw *= scale;
    sh *= scale;
    sx *= scale;
    sy *= scale;
  }

  if (!screenshots.length) {
    screenshots.push(...initCanvases(data.totalWidth, data.totalHeight, maximumHeight));
  }

  const matchingCanvases = getScreenshotsInBounds(dx, dy, dw, dh, screenshots);
  for (const screenshot of matchingCanvases) {
    screenshot.ctx.drawImage(
      image,
      sx,
      sy,
      sw,
      sh,
      dx - screenshot.left,
      dy - screenshot.top,
      dw,
      dh
    );
  }
}

export const CaptureUtil = {
  /**
   * Captures the full scrollable page of the given tab, encodes it in the requested format/quality,
   * saves the blobs in IndexedDB, and opens the built-in viewer page.
   *
   * @param {chrome.tabs.Tab} tab
   * @param {{ maxHeight: number, format: 'png' | 'jpeg', quality: number }} capturingOptions
   */
  async captureToFiles(tab, capturingOptions) {
    const captureBtn = document.querySelector('.do-capture-btn');

    if (!isUrlAllowed(tab.url)) {
      setStatusMessage('Oops! It seems that this page is not allowed to be captured.', { isError: true });
      return;
    }

    if (captureBtn) {
      captureBtn.disabled = true;
    }
    setProgressbarVisible(true);
    updateProgress(0);

    const screenshots = [];
    const maximumHeight = Number(capturingOptions.maxHeight) || 29696;
    let captureError = null;

    const onMessage = (message, sender, sendResponse) => {
      if (!message || message.messageType !== MSG_TYPE_CAPTURE || sender.tab?.id !== tab.id) {
        return false;
      }

      (async () => {
        try {
          updateProgress(message.complete ?? 0);
          await captureFrame(message, capturingOptions, screenshots, maximumHeight);
          sendResponse({ ok: true });
        } catch (err) {
          captureError = err;
          sendResponse({ ok: false, error: err.message });
        }
      })();

      return true;
    };

    chrome.runtime.onMessage.addListener(onMessage);

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['js/inject/screen-capture-page.js']
      });

      await chrome.tabs.sendMessage(tab.id, { messageType: MSG_TYPE_SCROLLPAGE });

      if (captureError) {
        throw captureError;
      }
      if (!screenshots.length) {
        throw new Error('No screen area could be captured.');
      }

      const format = capturingOptions.format === 'jpeg' ? 'jpeg' : 'png';
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const quality = format === 'jpeg' ? Math.min(1, Math.max(0.1, capturingOptions.quality / 100)) : undefined;

      const blobs = await Promise.all(
        screenshots.map((s) => canvasToBlob(s.canvas, mimeType, quality))
      );

      const id = `capture-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await saveCaptureSession({
        id,
        createdAt: Date.now(),
        format,
        pageTitle: tab.title || 'Screenshot',
        pageUrl: tab.url || '',
        blobs
      });

      updateProgress(1);

      const viewerUrl = chrome.runtime.getURL(`viewer.html?id=${encodeURIComponent(id)}`);
      await chrome.tabs.create({
        url: viewerUrl,
        active: true,
        openerTabId: tab.id,
        index: tab.index + 1
      });
    } catch (err) {
      console.error('Screen capture failed:', err);
      setStatusMessage(`Screen capture failed: ${err?.message || err}`, { isError: true });
    } finally {
      chrome.runtime.onMessage.removeListener(onMessage);
      setProgressbarVisible(false);
      if (captureBtn) {
        captureBtn.disabled = false;
      }
    }
  }
};
