if (!window.__extractColorsRulerListenerLoaded) {
  window.__extractColorsRulerListenerLoaded = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message === 'requestRulerInfo') {
      sendResponse(Boolean(window.__extractColorsRulerActive));
      return false;
    }
    return false;
  });
}
