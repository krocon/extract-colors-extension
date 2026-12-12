import {
  formatRgbaString,
  getColorLuminance,
  hexToTailwind,
  oklchToString,
  parseColorToRgba,
  rgb2oklch,
  rgbaToHex,
  rgbaToHslaString
} from './color-converter.js';
import { copyTextWithFeedback, escapeHtml } from './utils.js';

/**
 * Scrapes colors and CSS custom properties from the given tab.
 *
 * @param {number} tabId
 * @returns {Promise<{ cssCustomProperties: Record<string, Record<string, string>>, extractedColors: Array<object> }>}
 */
export async function scrapColors(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: getColors
    });
    return results?.[0]?.result ?? { cssCustomProperties: {}, extractedColors: [] };
  } catch (err) {
    console.error('Failed to extract colors from tab:', err);
    throw err;
  }
}

/**
 * Self-contained page-context extractor injected via chrome.scripting.executeScript.
 * Must not reference any outer module symbols.
 */
const getColors = () => {
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'BR', 'WBR'
  ]);
  const NON_COLOR_KEYWORDS = new Set([
    '', 'none', 'transparent', 'inherit', 'initial', 'unset', 'revert', 'revert-layer', 'currentcolor'
  ]);

  // Shared 1x1 canvas for normalizing exotic CSS Color 4 formats (oklch, lab, color(display-p3 ...), etc.)
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
  const parsedColorCache = new Map();

  function channelToHex(n) {
    return Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
  }

  function parseComputedColor(raw) {
    if (!raw || typeof raw !== 'string') {
      return null;
    }
    const key = raw.trim();
    if (parsedColorCache.has(key)) {
      return parsedColorCache.get(key);
    }
    if (NON_COLOR_KEYWORDS.has(key.toLowerCase())) {
      parsedColorCache.set(key, null);
      return null;
    }

    let r;
    let g;
    let b;
    let a = 1;

    const rgbMatch = /^rgba?\(\s*([+-]?\d*\.?\d+)\s*[,\s]\s*([+-]?\d*\.?\d+)\s*[,\s]\s*([+-]?\d*\.?\d+)(?:\s*[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(key);
    if (rgbMatch) {
      r = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[1]))));
      g = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[2]))));
      b = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[3]))));
      if (rgbMatch[4] !== undefined) {
        a = rgbMatch[4].endsWith('%')
          ? parseFloat(rgbMatch[4]) / 100
          : parseFloat(rgbMatch[4]);
        a = Math.min(1, Math.max(0, a));
      }
    } else if (probeCtx) {
      probeCtx.clearRect(0, 0, 1, 1);
      probeCtx.fillStyle = 'rgba(0, 0, 0, 0)';
      probeCtx.fillStyle = key;
      probeCtx.fillRect(0, 0, 1, 1);
      const [pr, pg, pb, pa] = probeCtx.getImageData(0, 0, 1, 1).data;
      r = pr;
      g = pg;
      b = pb;
      a = parseFloat((pa / 255).toFixed(3));
    } else {
      parsedColorCache.set(key, null);
      return null;
    }

    // Ignore fully transparent colors so rgba(0, 0, 0, 0) never appears as #000000
    if (a === 0) {
      parsedColorCache.set(key, null);
      return null;
    }

    const alphaRounded = parseFloat(a.toFixed(3));
    const rgba = alphaRounded < 1
      ? `rgba(${r}, ${g}, ${b}, ${alphaRounded})`
      : `rgb(${r}, ${g}, ${b})`;
    const hex = alphaRounded < 1
      ? `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}${channelToHex(alphaRounded * 255)}`
      : `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
    const sum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    const entry = { r, g, b, a: alphaRounded, rgba, hex, sum };
    parsedColorCache.set(key, entry);
    return entry;
  }

  function isElementVisible(el) {
    if (typeof el.checkVisibility === 'function') {
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    }
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity) > 0;
  }

  function extractColors() {
    const colorMap = new Map();

    function recordColor(rawValue, visible) {
      const parsed = parseComputedColor(rawValue);
      if (!parsed) {
        return;
      }
      const existing = colorMap.get(parsed.rgba);
      if (existing) {
        existing.count += 1;
        if (visible) {
          existing.visible = true;
        }
      } else {
        colorMap.set(parsed.rgba, {
          ...parsed,
          visible,
          count: 1
        });
      }
    }

    function walkRoot(root) {
      if (!root) {
        return;
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      let el = root instanceof Element ? root : walker.nextNode();

      while (el) {
        if (SKIP_TAGS.has(el.tagName)) {
          el = walker.nextNode();
          continue;
        }

        const visible = isElementVisible(el);
        const style = getComputedStyle(el);

        recordColor(style.color, visible);
        recordColor(style.backgroundColor, visible);

        if (parseFloat(style.borderTopWidth) > 0) {
          recordColor(style.borderTopColor, visible);
        }
        if (parseFloat(style.borderBottomWidth) > 0) {
          recordColor(style.borderBottomColor, visible);
        }

        if (el instanceof SVGElement) {
          recordColor(style.fill, visible);
          recordColor(style.stroke, visible);
        }

        if (el.shadowRoot) {
          walkRoot(el.shadowRoot);
        }

        el = walker.nextNode();
      }
    }

    walkRoot(document.documentElement);
    return Array.from(colorMap.values()).sort((a, b) => a.sum - b.sum);
  }

  function isCssColorValue(value) {
    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }
    const lower = trimmed.toLowerCase();
    if (NON_COLOR_KEYWORDS.has(lower)) {
      return false;
    }
    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
      return CSS.supports('color', trimmed);
    }
    return /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed);
  }

  function getCSSCustomPropertiesAsMap() {
    const map = {};

    function addProperty(selector, propertyName, propertyValue) {
      if (!map[selector]) {
        map[selector] = {};
      }
      map[selector][propertyName] = propertyValue;
    }

    function handleStyleDeclaration(selector, style) {
      if (!style) {
        return;
      }
      for (let i = 0; i < style.length; i++) {
        const propertyName = style[i];
        if (propertyName.startsWith('--')) {
          const propertyValue = style.getPropertyValue(propertyName).trim();
          if (isCssColorValue(propertyValue)) {
            addProperty(selector, propertyName, propertyValue);
          }
        }
      }
    }

    function walkRuleList(rules, contextPrefix = '') {
      if (!rules) {
        return;
      }
      for (const rule of rules) {
        if (rule.style && rule.selectorText) {
          const selector = contextPrefix ? `${contextPrefix} > ${rule.selectorText}` : rule.selectorText;
          handleStyleDeclaration(selector, rule.style);
        }
        // Recurse into @layer, @media, @supports, @container, and nested CSSStyleRule
        if (rule.cssRules && rule.cssRules.length > 0) {
          let label = contextPrefix;
          if (rule instanceof CSSMediaRule) {
            label = contextPrefix ? `${contextPrefix} @media ${rule.conditionText}` : `@media ${rule.conditionText}`;
          } else if (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) {
            const layerName = rule.name ? ` ${rule.name}` : '';
            label = contextPrefix ? `${contextPrefix} @layer${layerName}` : `@layer${layerName}`;
          } else if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) {
            label = contextPrefix ? `${contextPrefix} @supports ${rule.conditionText}` : `@supports ${rule.conditionText}`;
          } else if (rule.selectorText) {
            label = contextPrefix ? `${contextPrefix} ${rule.selectorText}` : rule.selectorText;
          }
          walkRuleList(rule.cssRules, label);
        }
      }
    }

    const allSheets = [
      ...Array.from(document.styleSheets || []),
      ...Array.from(document.adoptedStyleSheets || [])
    ];

    for (const styleSheet of allSheets) {
      try {
        walkRuleList(styleSheet.cssRules);
      } catch {
        // Cross-origin stylesheet without CORS headers; skip safely
      }
    }

    return map;
  }

  return {
    cssCustomProperties: getCSSCustomPropertiesAsMap(),
    extractedColors: extractColors()
  };
};

/**
 * Deduplicates an array of color objects in O(N) by actual normalized RGBA value
 * (NOT by luminance sum, so distinct colors with identical luminance are preserved).
 *
 * @param {Array<{ rgba?: string, hex?: string, r?: number, g?: number, b?: number, a?: number, sum?: number }>} colors
 * @returns {Array<object>}
 */
export function getUniqColors(colors) {
  const seen = new Map();
  for (const color of colors) {
    if (!color) {
      continue;
    }
    const parsed = (color.r !== undefined && color.g !== undefined && color.b !== undefined)
      ? [color.r, color.g, color.b, color.a ?? 1]
      : parseColorToRgba(color.rgba || color.hex || '');

    if (!parsed || parsed[3] === 0) {
      continue;
    }

    const [r, g, b, a] = parsed;
    const canonicalRgba = formatRgbaString(r, g, b, a);
    if (!seen.has(canonicalRgba)) {
      seen.set(canonicalRgba, {
        ...color,
        r,
        g,
        b,
        a,
        rgba: canonicalRgba,
        hex: rgbaToHex(r, g, b, a),
        sum: color.sum ?? getColorLuminance(r, g, b)
      });
    }
  }
  return Array.from(seen.values());
}

/**
 * Builds enriched format strings for a color object.
 *
 * @param {object} color
 */
export function formatColorTokens(color) {
  const parsed = (color.r !== undefined && color.g !== undefined && color.b !== undefined)
    ? [color.r, color.g, color.b, color.a ?? 1]
    : (parseColorToRgba(color.rgba || color.hex || '') ?? [0, 0, 0, 1]);

  const [r, g, b, a] = parsed;
  const rgba = formatRgbaString(r, g, b, a);
  const hex = rgbaToHex(r, g, b, a);
  const oklch = rgb2oklch(r, g, b, a);
  const oklchStr = oklchToString(...oklch);
  const hslaStr = rgbaToHslaString(r, g, b, a);
  const tailwind = hexToTailwind(hex);

  return { r, g, b, a, rgba, hex, oklchStr, hslaStr, tailwind };
}

/**
 * Generates an escaped HTML snippet of color cards for clipboard HTML export.
 *
 * @param {Array<object>} colors
 * @returns {string}
 */
export function buildExportableColorsHtml(colors) {
  return colors.map((color) => {
    const t = formatColorTokens(color);
    const twHtml = t.tailwind ? `<div class="color-box-text tailwind">${escapeHtml(t.tailwind)}</div>` : '';
    return `<div class="chip">
  <div class="colored-div" style="background-color: ${escapeHtml(t.rgba)}"></div>
  <div class="color-box-text hex">${escapeHtml(t.hex)}</div>
  <div class="color-box-text rgb">${escapeHtml(t.rgba)}</div>
  <div class="color-box-text oklch">${escapeHtml(t.oklchStr)}</div>
  <div class="color-box-text hsla">${escapeHtml(t.hslaStr)}</div>
  ${twHtml}
</div>`;
  }).join('\n');
}

/**
 * Renders color chips safely into a container using DOM APIs (no innerHTML interpolation).
 * Each swatch and value text is keyboard-focusable and copies its value on click.
 *
 * @param {Array<object>} colors
 * @param {HTMLElement} container
 */
export function renderColorsOnDiv(colors, container) {
  container.replaceChildren();

  if (!colors.length) {
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'empty-state';
    emptyMsg.textContent = 'No colors found.';
    container.appendChild(emptyMsg);
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const color of colors) {
    const tokens = formatColorTokens(color);

    const chip = document.createElement('div');
    chip.className = 'chip';

    const swatchBtn = document.createElement('button');
    swatchBtn.type = 'button';
    swatchBtn.className = 'colored-div';
    swatchBtn.style.backgroundColor = tokens.rgba;
    swatchBtn.title = 'Click: RGB · Shift+Click: Hex · Alt+Click: OKLCH';
    swatchBtn.setAttribute('aria-label', `Copy color ${tokens.hex} (${tokens.rgba})`);
    swatchBtn.addEventListener('click', (evt) => {
      const value = evt.shiftKey ? tokens.hex : evt.altKey ? tokens.oklchStr : tokens.rgba;
      copyTextWithFeedback(value, `"${value}" copied to clipboard.`);
    });
    chip.appendChild(swatchBtn);

    const valueRows = [
      { cls: 'hex', text: tokens.hex },
      { cls: 'rgb', text: tokens.rgba },
      { cls: 'oklch', text: tokens.oklchStr },
      { cls: 'hsla', text: tokens.hslaStr }
    ];
    if (tokens.tailwind) {
      valueRows.push({ cls: 'tailwind', text: tokens.tailwind });
    }

    for (const row of valueRows) {
      const valueBtn = document.createElement('button');
      valueBtn.type = 'button';
      valueBtn.className = `color-box-text ${row.cls}`;
      valueBtn.textContent = row.text;
      valueBtn.title = `Copy ${row.text}`;
      valueBtn.addEventListener('click', () => {
        copyTextWithFeedback(row.text, `"${row.text}" copied to clipboard.`);
      });
      chip.appendChild(valueBtn);
    }

    fragment.appendChild(chip);
  }

  container.appendChild(fragment);
}

/**
 * Creates a PNG data URL of the extracted color palette.
 *
 * @param {Array<object>} colors
 * @returns {string}
 */
export function createColorImage(colors) {
  return createColorImageCanvas(colors).toDataURL('image/png');
}

/**
 * Creates a HiDPI canvas displaying all colors and their formatted values
 * without mutating window.devicePixelRatio.
 *
 * @param {Array<object>} colors
 * @returns {HTMLCanvasElement}
 */
export function createColorImageCanvas(colors) {
  const canvas = document.createElement('canvas');
  const cols = 3;
  const boxWidth = 100;
  const boxHeight = 100;
  const paddingX = 400;
  const paddingY = 72;
  const margin = 24;
  const scale = 2;

  const totalRows = Math.max(1, Math.ceil(colors.length / cols));
  const logicalWidth = margin * 2 + (boxWidth + paddingX) * cols;
  const logicalHeight = margin * 2 + (boxHeight + paddingY) * totalRows;

  canvas.width = logicalWidth * scale;
  canvas.height = logicalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);
  ctx.font = 'normal 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';

  colors.forEach((color, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = margin + (boxWidth + paddingX) * c;
    const y = margin + (boxHeight + paddingY) * r;
    drawColorBox(ctx, color, x, y, boxWidth, boxHeight);
  });

  return canvas;
}

function drawColorBox(ctx, color, x, y, width, height) {
  const tokens = formatColorTokens(color);

  ctx.save();
  ctx.shadowBlur = 4;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.fillStyle = tokens.rgba;
  ctx.fillRect(x, y, width, height);
  ctx.restore();

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.strokeRect(x, y, width, height);

  const textX = x + width + 18;
  ctx.fillStyle = '#111111';
  ctx.fillText(tokens.hex, textX, y + 20);
  ctx.fillText(tokens.rgba, textX, y + 44);
  ctx.fillText(tokens.oklchStr, textX, y + 68);
  ctx.fillText(tokens.hslaStr, textX, y + 92);
  if (tokens.tailwind) {
    ctx.fillText(`tw: ${tokens.tailwind}`, textX, y + 116);
  }
}
