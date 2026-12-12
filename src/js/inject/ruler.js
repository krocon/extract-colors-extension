if (!window.__extractColorsRulerLoaded) {
  window.__extractColorsRulerLoaded = true;
  window.__extractColorsRulerActive = false;

  const COUNTER_INCREMENT = 50;
  const FREELINE_SIZE = 10;
  const RULER_SIZE = 20;
  const DELETE_KEYS = new Set(['Delete', 'Backspace']);

  const RULER_CSS = `
:host {
  all: initial;
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: system-ui, -apple-system, sans-serif;
}

.extract-colors-devtool {
  --ruler-border-color: rgba(0, 0, 0, 0.15);
  --ruler-bg: rgba(255, 255, 255, 0.88);
  --ruler-numbers: #111;
  --ruler-num-fontsize: 10px;
  --ruler-num-padding-line-start: 0.75ch;
  --ruler-unit: 1px;
  --ruler-x: 1;
  --ruler-y: 1;

  --ruler1-bdw: 1px;
  --ruler-hash-mark-fraction-line: #333;
  --ruler1-h: 8px;
  --ruler1-space: 5;

  --ruler2-bdw: 1px;
  --ruler-hash-mark-main-line: #000;
  --ruler2-h: 20px;
  --ruler2-space: ${COUNTER_INCREMENT};

  --lineColor: rgba(0, 102, 255, 0.65);
  --lineWidth: 1px;

  --line-marker-bg: rgba(0, 0, 0, 0.88);
  --line-marker-color: #fff;
  --line-marker-delete-btn-bg: #222;
  --line-marker-delete-btn-color: #67e8f9;
  --line-marker-delete-btn-hover-bg: #fff;
  --line-marker-delete-btn-hover-color: #b91c1c;

  --snap-line-color: rgba(239, 68, 68, 0.65);
  --counter-x-start: 0;
  --counter-y-start: 0;
  --ruler-margin-top: 0px;
}

.hidden {
  display: none !important;
}

.ruler-main-div {
  display: none;
}

.snap-line-div {
  display: block;
  position: fixed;
  background-color: var(--snap-line-color);
  z-index: 2147483646;
  pointer-events: none;
}

.snap-line-horizontal {
  left: 0;
  width: 100vw;
  height: 1px;
}

.snap-line-vertical {
  top: 0;
  width: 1px;
  height: 100vh;
}

.single-ruler-div {
  z-index: 2147483647;
  box-sizing: border-box;
  pointer-events: auto;
  background-color: var(--ruler-bg);
}

.ruler-container-horizontal-top {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 20px;
  border-bottom: 1px solid var(--ruler-border-color);
  background-image:
    linear-gradient(90deg, var(--ruler-hash-mark-fraction-line) 0 var(--ruler1-bdw), transparent 0),
    linear-gradient(90deg, var(--ruler-hash-mark-main-line) 0 var(--ruler2-bdw), transparent 0);
  background-repeat: repeat-x, repeat-x;
  background-size:
    calc(var(--ruler-unit) * var(--ruler1-space) * var(--ruler-x)) var(--ruler1-h),
    calc(var(--ruler-unit) * var(--ruler2-space) * var(--ruler-x)) var(--ruler2-h);
}

.ruler-container-vertical-left-outer-div {
  position: fixed;
  top: 0;
  left: 0;
  width: 22px;
  height: 100vh;
  overflow: clip;
  pointer-events: none;
}

.ruler-container-vertical-left {
  overflow: clip;
  position: relative;
  top: var(--ruler-margin-top);
  left: 0;
  width: 22px;
  height: calc(100vh + 100px);
  border-right: 1px solid var(--ruler-border-color);
  background-image:
    linear-gradient(0deg, var(--ruler-hash-mark-fraction-line) 0 var(--ruler1-bdw), transparent 0),
    linear-gradient(0deg, var(--ruler-hash-mark-main-line) 0 var(--ruler2-bdw), transparent 0);
  background-repeat: repeat-y, repeat-y;
  background-size:
    var(--ruler1-h) calc(var(--ruler-unit) * var(--ruler1-space) * var(--ruler-y)),
    var(--ruler2-h) calc(var(--ruler-unit) * var(--ruler2-space) * var(--ruler-y));
}

.ruler-x-ul,
.ruler-y-ul {
  color: var(--ruler-numbers);
  display: flex;
  font-size: var(--ruler-num-fontsize);
  line-height: 1;
  list-style: none;
  margin: 0;
  overflow: hidden;
  padding: 0;
  position: fixed;
  user-select: none;
}

.ruler-x-ul {
  counter-reset: counter-x var(--counter-x-start);
  height: var(--ruler2-h);
  inset-block-start: 0;
  inset-inline-start: calc(var(--ruler-unit) * var(--ruler2-space));
  opacity: var(--ruler-x);
  width: 100%;
  cursor: row-resize;
}

.ruler-y-ul {
  counter-reset: counter-y var(--counter-y-start);
  flex-direction: column;
  height: 100%;
  inset-block-start: calc(var(--ruler-unit) * var(--ruler2-space));
  inset-inline-start: 0;
  opacity: var(--ruler-y);
  width: var(--ruler2-h);
  margin-top: var(--ruler-margin-top);
  cursor: col-resize;
}

.ruler-x-ul li {
  align-self: flex-end;
  counter-increment: counter-x var(--ruler2-space);
}

.ruler-x-ul li,
.ruler-y-ul li {
  flex: 0 0 calc(var(--ruler-unit) * var(--ruler2-space));
  box-sizing: initial;
}

.ruler-y-ul li {
  counter-increment: counter-y var(--ruler2-space);
  margin-left: 3px;
}

.ruler-x-ul li::after {
  content: counter(counter-x) '';
  line-height: 1;
  padding-inline-start: var(--ruler-num-padding-line-start);
}

.ruler-y-ul li::after {
  content: counter(counter-y) '';
  display: block;
  padding-inline-end: var(--ruler-num-padding-line-start);
  transform: rotate(-90deg) translateY(-44px);
  transform-origin: 100% 0;
  text-align: end;
  width: 47px;
}

.ruler-free-horizontal-line {
  left: 0;
  width: 100%;
  height: 10px;
  background: transparent;
  position: absolute;
  cursor: row-resize;
  z-index: 2147483647;
  pointer-events: auto;
}

.ruler-free-vertical-line {
  width: 10px;
  height: 100vh;
  background: transparent;
  position: fixed;
  z-index: 2147483647;
  cursor: col-resize;
  top: 0;
  pointer-events: auto;
}

.ruler-free-horizontal-line::after {
  content: '';
  position: absolute;
  background: var(--lineColor);
  width: 100%;
  height: var(--lineWidth);
  top: 5px;
}

.ruler-free-vertical-line::before {
  content: '';
  position: absolute;
  background: var(--lineColor);
  width: var(--lineWidth);
  height: 100vh;
  top: 0;
  left: 5px;
}

.line-marker {
  border: 0;
  text-align: center;
  display: none;
  font-size: 12px;
  background: var(--line-marker-bg);
  color: var(--line-marker-color);
  border-radius: 15px;
  padding: 2px 6px;
  min-width: 72px;
  gap: 0.4em;
  justify-content: center;
  align-items: center;
  user-select: none;
}

.ruler-free-horizontal-line .line-marker {
  margin: 9px 0 0 20px;
  position: relative;
  width: fit-content;
  top: -2px;
  left: 5px;
}

.ruler-free-vertical-line .line-marker {
  margin: 9px 0 0 3px;
  position: absolute;
  bottom: 40px;
  left: 4px;
}

.ruler-delete-line-btn {
  border: 0;
  width: 18px;
  height: 18px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  background: var(--line-marker-delete-btn-bg);
  color: var(--line-marker-delete-btn-color);
  cursor: pointer;
  padding: 0;
  font-size: 11px;
  line-height: 1;
}

.ruler-delete-line-btn:hover,
.ruler-delete-line-btn:focus-visible {
  background: var(--line-marker-delete-btn-hover-bg);
  color: var(--line-marker-delete-btn-hover-color);
  outline: 2px solid var(--line-marker-delete-btn-color);
}

.marker-always-visible .line-marker,
.ruler-free-horizontal-line:hover .line-marker,
.ruler-free-vertical-line:hover .line-marker {
  display: flex;
}
`;

  let hostElement = null;
  let shadowRoot = null;
  let mainElement = null;
  let rulerMainElement = null;
  let linesMainElement = null;
  let rulerUlX = null;
  let rulerUlY = null;
  let snapLineTopDiv = null;
  let snapLineRightDiv = null;
  let snapLineBottomDiv = null;
  let snapLineLeftDiv = null;

  let listenersAttached = false;
  let snapLinesVisible = true;
  let scrollY = window.scrollY;
  let clickedOnTopRuler = false;
  let clickedOnLeftRuler = false;
  let mouseDown = false;
  let targetElement = null;
  let prevBodyUserSelect = null;

  const mouse = { x: 0, y: 0 };

  function isEditableTarget(target) {
    if (!(target instanceof Element)) {
      return false;
    }
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return true;
    }
    return target.isContentEditable;
  }

  function createEl(tag, classes = []) {
    const el = document.createElement(tag);
    for (const cls of classes) {
      if (cls) {
        el.classList.add(cls);
      }
    }
    return el;
  }

  function populateTicks(ul, length) {
    ul.replaceChildren();
    const count = Math.max(1, Math.floor(length / COUNTER_INCREMENT));
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      frag.appendChild(document.createElement('li'));
    }
    ul.appendChild(frag);
  }

  function onResize() {
    if (!rulerUlX || !rulerUlY) {
      return;
    }
    populateTicks(rulerUlX, window.innerWidth);
    populateTicks(rulerUlY, window.innerHeight);
  }

  function setSnapperVisible(visible) {
    snapLinesVisible = visible;
    const lines = [snapLineTopDiv, snapLineBottomDiv, snapLineLeftDiv, snapLineRightDiv];
    for (const line of lines) {
      if (line) {
        line.classList.toggle('hidden', !visible);
      }
    }
  }

  function updateRulerMarkerValue(lineEl, value) {
    const valueEl = lineEl?.querySelector('.value');
    if (valueEl) {
      valueEl.textContent = String(Math.round(value));
    }
  }

  function createLineMarker(lineEl, indicator, value) {
    const marker = createEl('div', ['line-marker']);
    const labelSpan = document.createElement('span');
    labelSpan.textContent = `${indicator}: `;
    const valueSpan = createEl('span', ['value']);
    valueSpan.textContent = String(Math.round(value));

    const deleteBtn = createEl('button', ['ruler-delete-line-btn']);
    deleteBtn.type = 'button';
    deleteBtn.title = 'Delete / Backspace + Click';
    deleteBtn.setAttribute('aria-label', `Remove ${indicator === 'Y' ? 'horizontal' : 'vertical'} guide line`);
    deleteBtn.textContent = '\u2715';
    deleteBtn.addEventListener('mousedown', (evt) => {
      evt.stopPropagation();
    });
    deleteBtn.addEventListener('click', (evt) => {
      evt.stopPropagation();
      lineEl.remove();
    });

    marker.append(labelSpan, valueSpan, deleteBtn);
    lineEl.replaceChildren(marker);
  }

  function createVerticalFreeLine(x) {
    const lineEl = createEl('div', ['ruler-free-vertical-line', '__ext_ruler_line']);
    lineEl.style.left = `${x}px`;

    lineEl.addEventListener('mousedown', (evt) => {
      evt.stopPropagation();
      targetElement = lineEl;
      clickedOnLeftRuler = true;
      clickedOnTopRuler = false;
      mouseDown = true;
    });

    createLineMarker(lineEl, 'X', x + FREELINE_SIZE / 2);
    linesMainElement.appendChild(lineEl);
    targetElement = lineEl;
    return lineEl;
  }

  function createHorizontalFreeLine(y) {
    const lineEl = createEl('div', ['ruler-free-horizontal-line', '__ext_ruler_line']);
    lineEl.style.top = `${y}px`;

    lineEl.addEventListener('mousedown', (evt) => {
      evt.stopPropagation();
      targetElement = lineEl;
      clickedOnTopRuler = true;
      clickedOnLeftRuler = false;
      mouseDown = true;
    });

    createLineMarker(lineEl, 'Y', y + FREELINE_SIZE / 2);
    linesMainElement.appendChild(lineEl);
    targetElement = lineEl;
    return lineEl;
  }

  function convertSnapToRulerLine() {
    if (!snapLineTopDiv || !snapLineBottomDiv || !snapLineLeftDiv || !snapLineRightDiv) {
      return;
    }
    const offset = FREELINE_SIZE / 2;
    createHorizontalFreeLine(snapLineTopDiv.getBoundingClientRect().top - offset + scrollY);
    createHorizontalFreeLine(snapLineBottomDiv.getBoundingClientRect().top - offset + scrollY);
    createVerticalFreeLine(snapLineLeftDiv.getBoundingClientRect().left - offset);
    createVerticalFreeLine(snapLineRightDiv.getBoundingClientRect().left - offset);
    targetElement = null;
    setSnapperVisible(false);
  }

  function moveSnapLines(target) {
    if (!snapLinesVisible || !(target instanceof Element)) {
      return;
    }
    if (target === hostElement || hostElement.contains(target)) {
      return;
    }
    const { left, top, width, height } = target.getBoundingClientRect();
    snapLineLeftDiv.style.left = `${left}px`;
    snapLineRightDiv.style.left = `${left + width}px`;
    snapLineTopDiv.style.top = `${top}px`;
    snapLineBottomDiv.style.top = `${top + height}px`;
  }

  function saveMousePosition(evt) {
    mouse.x = Math.round(evt.clientX);
    mouse.y = Math.round(evt.clientY);
  }

  function onMouseDown(evt) {
    if (evt.button !== 0) {
      return;
    }
    saveMousePosition(evt);
    mouseDown = true;

    if (evt.clientY <= RULER_SIZE) {
      evt.preventDefault();
      clickedOnTopRuler = true;
      clickedOnLeftRuler = false;
      if (prevBodyUserSelect === null) {
        prevBodyUserSelect = document.body.style.userSelect;
        document.body.style.userSelect = 'none';
      }
      createHorizontalFreeLine(mouse.y + scrollY - FREELINE_SIZE / 2);
    } else if (evt.clientX <= RULER_SIZE) {
      evt.preventDefault();
      clickedOnLeftRuler = true;
      clickedOnTopRuler = false;
      if (prevBodyUserSelect === null) {
        prevBodyUserSelect = document.body.style.userSelect;
        document.body.style.userSelect = 'none';
      }
      createVerticalFreeLine(mouse.x - FREELINE_SIZE / 2);
    } else if (snapLinesVisible && evt.target !== hostElement) {
      convertSnapToRulerLine();
    }
  }

  function onMouseMove(evt) {
    saveMousePosition(evt);
    if (targetElement) {
      if (clickedOnTopRuler) {
        const y = Math.round(mouse.y + scrollY - FREELINE_SIZE / 2);
        targetElement.style.top = `${y}px`;
        updateRulerMarkerValue(targetElement, y + FREELINE_SIZE / 2);
      } else if (clickedOnLeftRuler) {
        const x = Math.round(mouse.x - FREELINE_SIZE / 2);
        targetElement.style.left = `${x}px`;
        updateRulerMarkerValue(targetElement, x + FREELINE_SIZE / 2);
      }
    } else {
      moveSnapLines(evt.target);
    }
  }

  function resetDragState() {
    clickedOnTopRuler = false;
    clickedOnLeftRuler = false;
    mouseDown = false;
    targetElement = null;
    if (prevBodyUserSelect !== null) {
      document.body.style.userSelect = prevBodyUserSelect;
      prevBodyUserSelect = null;
    }
  }

  function onMouseUp() {
    resetDragState();
  }

  function onScroll() {
    scrollY = window.scrollY;
    const modY = scrollY % COUNTER_INCREMENT;
    const startY = Math.floor(scrollY / COUNTER_INCREMENT);
    mainElement.style.setProperty('--counter-y-start', String(startY * COUNTER_INCREMENT));
    mainElement.style.setProperty('--ruler-margin-top', `${-modY}px`);
  }

  function onKeyDown(evt) {
    if (isEditableTarget(evt.target)) {
      return;
    }
    const { key, code } = evt;

    if (DELETE_KEYS.has(key) && targetElement) {
      targetElement.remove();
      targetElement = null;
      evt.stopPropagation();
      return;
    }
    if (snapLinesVisible && code === 'Enter') {
      convertSnapToRulerLine();
      evt.stopPropagation();
      return;
    }
    if (key === 'Escape' && snapLinesVisible) {
      setSnapperVisible(false);
      evt.stopPropagation();
      return;
    }
    if (key === 's') {
      setSnapperVisible(!snapLinesVisible);
      evt.stopPropagation();
      return;
    }
    if (key === 'h') {
      createHorizontalFreeLine(mouse.y + scrollY - FREELINE_SIZE / 2);
      targetElement = null;
      evt.stopPropagation();
      return;
    }
    if (key === 'v') {
      createVerticalFreeLine(mouse.x - FREELINE_SIZE / 2);
      targetElement = null;
      evt.stopPropagation();
      return;
    }
    if (key === 'm') {
      mainElement.classList.toggle('marker-always-visible');
      evt.stopPropagation();
    }
  }

  function attachListeners() {
    if (listenersAttached) {
      return;
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    listenersAttached = true;
  }

  function detachListeners() {
    if (!listenersAttached) {
      return;
    }
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    listenersAttached = false;
    resetDragState();
  }

  function enableRuler(enabled) {
    const active = Boolean(enabled);
    window.__extractColorsRulerActive = active;
    if (rulerMainElement) {
      rulerMainElement.style.display = active ? 'block' : 'none';
    }
    if (linesMainElement) {
      linesMainElement.style.display = active ? 'block' : 'none';
    }
    if (active) {
      onScroll();
      onResize();
      attachListeners();
    } else {
      detachListeners();
    }
  }

  function removeRulerLines() {
    if (linesMainElement) {
      linesMainElement.replaceChildren();
    }
  }

  function init() {
    hostElement = document.createElement('div');
    hostElement.id = 'extract-colors-devtool-ruler-host';
    shadowRoot = hostElement.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = RULER_CSS;
    shadowRoot.appendChild(styleEl);

    mainElement = createEl('div', ['extract-colors-devtool']);
    rulerMainElement = createEl('div', ['ruler-main-div']);
    linesMainElement = createEl('div', ['lines-main-div']);

    const rulerContainerHorizontalTop = createEl('div', ['ruler-container-horizontal-top', 'single-ruler-div']);
    const rulerContainerOuterY = createEl('div', ['ruler-container-vertical-left-outer-div']);
    const rulerContainerVerticalLeft = createEl('div', ['ruler-container-vertical-left', 'single-ruler-div']);

    rulerUlX = createEl('ul', ['ruler-x-ul']);
    rulerUlY = createEl('ul', ['ruler-y-ul']);

    populateTicks(rulerUlX, window.innerWidth);
    populateTicks(rulerUlY, window.innerHeight);

    rulerContainerHorizontalTop.appendChild(rulerUlX);
    rulerContainerVerticalLeft.appendChild(rulerUlY);
    rulerContainerOuterY.appendChild(rulerContainerVerticalLeft);

    snapLineTopDiv = createEl('div', ['snap-line-horizontal', 'snap-line-top', 'snap-line-div']);
    snapLineBottomDiv = createEl('div', ['snap-line-horizontal', 'snap-line-bottom', 'snap-line-div']);
    snapLineLeftDiv = createEl('div', ['snap-line-vertical', 'snap-line-left', 'snap-line-div']);
    snapLineRightDiv = createEl('div', ['snap-line-vertical', 'snap-line-right', 'snap-line-div']);

    rulerMainElement.append(
      rulerContainerHorizontalTop,
      rulerContainerOuterY,
      snapLineTopDiv,
      snapLineBottomDiv,
      snapLineLeftDiv,
      snapLineRightDiv
    );

    mainElement.append(rulerMainElement, linesMainElement);
    shadowRoot.appendChild(mainElement);
    document.documentElement.appendChild(hostElement);

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== 'object') {
        return false;
      }
      if (message.type === 'ENABLE') {
        enableRuler(message.value);
        sendResponse({ active: window.__extractColorsRulerActive });
        return false;
      }
      if (message.type === 'CLEAR') {
        removeRulerLines();
        sendResponse({ cleared: true });
        return false;
      }
      if (message.type === 'CHANGE_COLOR' && typeof message.value === 'string') {
        mainElement.style.setProperty('--lineColor', message.value);
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === 'CHANGE_WIDTH' && Number.isFinite(Number(message.value))) {
        mainElement.style.setProperty('--lineWidth', `${Number(message.value)}px`);
        sendResponse({ ok: true });
        return false;
      }
      return false;
    });

    enableRuler(true);
  }

  if (document?.documentElement) {
    init();
  }
}
