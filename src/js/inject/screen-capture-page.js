if (!window.__extractColorsScreenCaptureLoaded) {
  window.__extractColorsScreenCaptureLoaded = true;

  const SCREEN_CAPTURE_DELAY = 350;
  const MSG_TYPE_CAPTURE = 'capture';
  const MSG_TYPE_SCROLLPAGE = 'scrollPage';

  let scrollTarget = document.documentElement;

  function scrollToXY(x, y) {
    window.scrollTo(x, y);
    if (scrollTarget && scrollTarget !== document.documentElement) {
      scrollTarget.scrollTo(x, y);
    }
  }

  function getScrollY() {
    if (window.scrollY > 0) {
      return window.scrollY;
    }
    return scrollTarget?.scrollTop ?? document.documentElement.scrollTop ?? 0;
  }

  function getScrollX() {
    if (window.scrollX > 0) {
      return window.scrollX;
    }
    return scrollTarget?.scrollLeft ?? document.documentElement.scrollLeft ?? 0;
  }

  function findScrollableContainer() {
    // Prefer standard document scrolling when the document itself scrolls
    if (document.documentElement.scrollHeight > window.innerHeight + 10) {
      return document.documentElement;
    }

    // Fallback for SPA layouts that scroll inside a single wrapper container
    let best = document.documentElement;
    let bestHeight = document.documentElement.scrollHeight;
    const candidates = document.querySelectorAll('main, [role="main"], #app, #root, body > div');
    for (const el of candidates) {
      if (el.scrollHeight > bestHeight) {
        const overflowY = getComputedStyle(el).overflowY;
        if (overflowY === 'auto' || overflowY === 'scroll') {
          bestHeight = el.scrollHeight;
          best = el;
        }
      }
    }
    return best;
  }

  function findMax(nums) {
    return Math.max(0, ...nums.filter((n) => Number.isFinite(n) && n > 0));
  }

  function getDimensions(dimension) {
    const body = document.body;
    return [
      document.documentElement[`client${dimension}`],
      body ? body[`scroll${dimension}`] : 0,
      document.documentElement[`scroll${dimension}`],
      body ? body[`offset${dimension}`] : 0,
      document.documentElement[`offset${dimension}`]
    ];
  }

  function calculateScrollArrangements(totalWidth, totalHeight, windowWidth, windowHeight, scrollPads) {
    if (totalWidth <= windowWidth && totalHeight <= windowHeight) {
      return [{
        scrollToX: 0,
        scrollToY: 0,
        sx: 0,
        sy: 0,
        sw: windowWidth,
        sh: windowHeight,
        dx: 0,
        dy: 0,
        dw: windowWidth,
        dh: windowHeight
      }];
    }

    const sumPad = scrollPads.top + scrollPads.bottom;
    const dy = windowHeight <= sumPad ? windowHeight : windowHeight - sumPad;
    const dx = windowWidth;
    const arrangements = [];

    const topShot = {
      scrollToX: 0,
      scrollToY: 0,
      sx: 0,
      sy: 0,
      sw: windowWidth,
      sh: Math.max(1, windowHeight - scrollPads.bottom),
      dx: 0,
      dy: 0,
      dw: windowWidth,
      dh: Math.max(1, windowHeight - scrollPads.bottom)
    };

    const bottomShot = {
      scrollToX: 0,
      scrollToY: Math.max(0, totalHeight - windowHeight),
      sx: 0,
      sy: scrollPads.top,
      sw: windowWidth,
      sh: Math.max(1, windowHeight - scrollPads.top),
      dx: 0,
      dy: Math.max(0, totalHeight - windowHeight + scrollPads.top),
      dw: windowWidth,
      dh: Math.max(1, windowHeight - scrollPads.top)
    };

    let y = dy;
    while (y <= totalHeight - dy) {
      let x = 0;
      while (x <= totalWidth - dx) {
        arrangements.push({
          scrollToX: x,
          scrollToY: y,
          sx: 0,
          sy: scrollPads.top,
          sw: dx,
          sh: dy,
          dx: x,
          dy: y,
          dw: dx,
          dh: dy
        });
        x += dx;
      }
      y += dy;
    }

    arrangements.push(bottomShot);
    arrangements.push(topShot);
    return arrangements;
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function nextCapture(arrangement, complete, windowWidth, totalWidth, totalHeight) {
    scrollToXY(arrangement.scrollToX, arrangement.scrollToY);
    await wait(SCREEN_CAPTURE_DELAY);

    const response = await chrome.runtime.sendMessage({
      messageType: MSG_TYPE_CAPTURE,
      arrangement,
      x: arrangement.scrollToX,
      y: arrangement.scrollToY,
      complete,
      windowWidth,
      totalWidth,
      totalHeight,
      devicePixelRatio: window.devicePixelRatio
    });

    if (!response?.ok) {
      throw new Error(response?.error || 'Frame capture failed');
    }
  }

  async function takeFullPageScreenshot() {
    scrollTarget = findScrollableContainer();

    const originalX = getScrollX();
    const originalY = getScrollY();

    try {
      scrollToXY(0, 0);
      await wait(SCREEN_CAPTURE_DELAY);

      const totalWidth = findMax([scrollTarget.scrollWidth, ...getDimensions('Width')]);
      const totalHeight = findMax([scrollTarget.scrollHeight, ...getDimensions('Height')]);

      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      const scrollPads = {
        top: Math.min(200, Math.floor(windowHeight * 0.2)),
        bottom: Math.min(100, Math.floor(windowHeight * 0.1))
      };

      const arrangements = calculateScrollArrangements(
        totalWidth,
        totalHeight,
        windowWidth,
        windowHeight,
        scrollPads
      );

      for (let i = 0; i < arrangements.length; i++) {
        await nextCapture(arrangements[i], i / arrangements.length, windowWidth, totalWidth, totalHeight);
      }

      return { ok: true };
    } finally {
      scrollToXY(originalX, originalY);
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.messageType !== MSG_TYPE_SCROLLPAGE) {
      return false;
    }

    (async () => {
      try {
        const result = await takeFullPageScreenshot();
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();

    return true;
  });
}
