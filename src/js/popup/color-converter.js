/**
 * Clamps a numeric value to [min, max].
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Converts a single 0-255 integer channel to a two-character lowercase hex string.
 *
 * @param {number} channel
 * @returns {string}
 */
function channelToHex(channel) {
  return clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0');
}

/**
 * Formats an RGBA tuple as a lowercase hex string (#rrggbb or #rrggbbaa when alpha < 1).
 *
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} [a=1]
 * @returns {string}
 */
export function rgbaToHex(r, g, b, a = 1) {
  const base = `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
  if (a !== undefined && a !== null && a < 1) {
    return `${base}${channelToHex(clamp(a, 0, 1) * 255)}`;
  }
  return base;
}

/**
 * Formats an RGBA tuple as a canonical CSS rgb()/rgba() string.
 *
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} [a=1]
 * @returns {string}
 */
export function formatRgbaString(r, g, b, a = 1) {
  const R = clamp(Math.round(r), 0, 255);
  const G = clamp(Math.round(g), 0, 255);
  const B = clamp(Math.round(b), 0, 255);
  if (a !== undefined && a !== null && a < 1) {
    const A = parseFloat(clamp(a, 0, 1).toFixed(3));
    return `rgba(${R}, ${G}, ${B}, ${A})`;
  }
  return `rgb(${R}, ${G}, ${B})`;
}

/**
 * Parses a hex color string (#rgb, #rgba, #rrggbb, #rrggbbaa) into [r, g, b, a].
 *
 * @param {string} hex
 * @returns {[number, number, number, number] | null}
 */
export function parseHexToRgba(hex) {
  if (typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    return null;
  }

  let rHex;
  let gHex;
  let bHex;
  let aHex = 'ff';

  if (clean.length === 3 || clean.length === 4) {
    rHex = clean[0] + clean[0];
    gHex = clean[1] + clean[1];
    bHex = clean[2] + clean[2];
    if (clean.length === 4) {
      aHex = clean[3] + clean[3];
    }
  } else if (clean.length === 6 || clean.length === 8) {
    rHex = clean.slice(0, 2);
    gHex = clean.slice(2, 4);
    bHex = clean.slice(4, 6);
    if (clean.length === 8) {
      aHex = clean.slice(6, 8);
    }
  } else {
    return null;
  }

  const r = parseInt(rHex, 16);
  const g = parseInt(gHex, 16);
  const b = parseInt(bHex, 16);
  const a = parseFloat((parseInt(aHex, 16) / 255).toFixed(3));
  return [r, g, b, a];
}

/**
 * Converts a hex color string (#rgb, #rgba, #rrggbb, #rrggbbaa) into a CSS rgb()/rgba() string.
 *
 * @param {string} hex
 * @returns {string}
 */
export function convertHexToRGB(hex) {
  const parsed = parseHexToRgba(hex);
  if (!parsed) {
    return hex;
  }
  return formatRgbaString(...parsed);
}

/**
 * Parses alpha values like "0.5", ".5", or "50%".
 *
 * @param {string | undefined} raw
 * @returns {number}
 */
function parseAlpha(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return 1;
  }
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    return clamp(parseFloat(trimmed.slice(0, -1)) / 100, 0, 1);
  }
  return clamp(parseFloat(trimmed), 0, 1);
}

/**
 * Parses a CSS color string (rgb/rgba legacy or CSS Color 4 space syntax, hex, or color(srgb ...))
 * into [r, g, b, a] where r/g/b are 0-255 and a is 0-1.
 * Falls back to canvas 2D resolution in browser environments for exotic CSS Color 4 formats.
 *
 * @param {string} colorString
 * @returns {[number, number, number, number] | null}
 */
export function parseColorToRgba(colorString) {
  if (typeof colorString !== 'string') {
    return null;
  }
  const trimmed = colorString.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('#')) {
    return parseHexToRgba(trimmed);
  }

  // Legacy comma syntax: rgb(r, g, b) or rgba(r, g, b, a)
  const legacyRgb = /^rgba?\(\s*([+-]?\d*\.?\d+%?)\s*,\s*([+-]?\d*\.?\d+%?)\s*,\s*([+-]?\d*\.?\d+%?)(?:\s*,\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(trimmed);
  if (legacyRgb) {
    const parseCh = (v) => v.endsWith('%') ? clamp(Math.round(parseFloat(v) * 2.55), 0, 255) : clamp(Math.round(parseFloat(v)), 0, 255);
    return [
      parseCh(legacyRgb[1]),
      parseCh(legacyRgb[2]),
      parseCh(legacyRgb[3]),
      parseAlpha(legacyRgb[4])
    ];
  }

  // CSS Color 4 space syntax: rgb(r g b / a)
  const modernRgb = /^rgba?\(\s*([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)(?:\s*\/\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(trimmed);
  if (modernRgb) {
    const parseCh = (v) => v.endsWith('%') ? clamp(Math.round(parseFloat(v) * 2.55), 0, 255) : clamp(Math.round(parseFloat(v)), 0, 255);
    return [
      parseCh(modernRgb[1]),
      parseCh(modernRgb[2]),
      parseCh(modernRgb[3]),
      parseAlpha(modernRgb[4])
    ];
  }

  // CSS Color 4 sRGB function: color(srgb r g b / a)
  const colorSrgb = /^color\(\s*srgb\s+([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)(?:\s*\/\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(trimmed);
  if (colorSrgb) {
    const parseUnit = (v) => v.endsWith('%') ? clamp(Math.round(parseFloat(v) * 2.55), 0, 255) : clamp(Math.round(parseFloat(v) * 255), 0, 255);
    return [
      parseUnit(colorSrgb[1]),
      parseUnit(colorSrgb[2]),
      parseUnit(colorSrgb[3]),
      parseAlpha(colorSrgb[4])
    ];
  }

  // Browser fallback using 1x1 canvas pixel rendering for oklch(), lab(), color(display-p3 ...), named colors, etc.
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0)';
      ctx.fillStyle = trimmed;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, alphaByte] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, parseFloat((alphaByte / 255).toFixed(3))];
    }
  }

  return null;
}

/**
 * Calculates perceived luminance (used strictly for sorting palettes, never for deduplication).
 *
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {number}
 */
export function getColorLuminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Convert RGB color values to OKLCH color space.
 *
 * @param {number} r - Red channel (0-255).
 * @param {number} g - Green channel (0-255).
 * @param {number} b - Blue channel (0-255).
 * @param {number} [alpha] - Optional alpha value (0-1).
 * @returns {number[]} The OKLCH color values [L, C, H] or [L, C, H, alpha].
 */
export function rgb2oklch(r, g, b, alpha) {
  const [l, a, b_, _alpha] = rgb2oklab(r, g, b, alpha);
  return lab2lch(l, a, b_, _alpha);
}

/**
 * Converts OKLCH color values to a CSS oklch() string.
 *
 * @param {number} l - Lightness (0-1).
 * @param {number} c - Chroma.
 * @param {number} h - Hue in degrees (0-360).
 * @param {number} [alpha] - Optional alpha (0-1).
 * @returns {string}
 */
export function oklchToString(l, c, h, alpha) {
  const f = (n, d) => parseFloat(n.toFixed(d)).toString();
  const per = (n) => parseFloat((n * 100).toFixed(2)).toString();

  const ls = per(l);
  const cs = f(c, 3);
  const hs = f(h, 2);
  if (alpha !== undefined && alpha < 1) {
    return `oklch(${ls}% ${cs} ${hs} / ${per(alpha)}%)`;
  }
  return `oklch(${ls}% ${cs} ${hs})`;
}

/**
 * Converts an RGBA color to an HSL/HSLA CSS color string.
 *
 * @param {number} r - Red channel (0-255).
 * @param {number} g - Green channel (0-255).
 * @param {number} b - Blue channel (0-255).
 * @param {number} [a=1] - Alpha channel (0-1).
 * @returns {string}
 */
export function rgbaToHslaString(r, g, b, a = 1) {
  const alpha = a === undefined || a === null ? 1 : clamp(a, 0, 1);

  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }

    h /= 6;
  }

  const H = Math.round(h * 360);
  const S = Math.round(s * 100);
  const L = Math.round(l * 100);
  const A = parseFloat(alpha.toFixed(2));

  if (A < 1) {
    return `hsla(${H}, ${S}%, ${L}%, ${A})`;
  }
  return `hsl(${H}, ${S}%, ${L}%)`;
}

/**
 * Converts RGB color values to OKLab color space (https://bottosson.github.io/posts/oklab/).
 */
function rgb2oklab(r, g, b, alpha) {
  const { cbrt } = Math;
  const [lr, lg, lb] = [rgb2lrgb(r / 255), rgb2lrgb(g / 255), rgb2lrgb(b / 255)];
  const l = cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const aVal = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  let bVal = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  if (Number.isNaN(bVal)) {
    bVal = 0;
  }

  if (alpha !== undefined) {
    return [lightness, aVal, bVal, alpha];
  }
  return [lightness, aVal, bVal];
}

/**
 * Converts OKLab to OKLCH.
 */
function lab2lch(l, a, b, alpha) {
  const { sqrt, atan2, round } = Math;
  const c = sqrt(a * a + b * b);
  const RAD2DEG = 180 / Math.PI;
  let h = (atan2(b, a) * RAD2DEG + 360) % 360;
  if (round(c * 10000) === 0) {
    h = 0;
  }
  if (alpha !== undefined) {
    return [l, c, h, alpha];
  }
  return [l, c, h];
}

/**
 * Converts an sRGB channel (0-1) to linear sRGB.
 */
function rgb2lrgb(c) {
  const { abs, pow, sign } = Math;
  if (abs(c) < 0.04045) {
    return c / 12.92;
  }
  return (sign(c) || 1) * pow((abs(c) + 0.055) / 1.055, 2.4);
}

/**
 * Official Tailwind CSS color palette mapped by lowercase 6-digit hex code.
 */
export const TAILWIND_HEX_MAP = {
  '#000000': 'black',
  '#ffffff': 'white',

  // Slate
  '#f8fafc': 'slate-50',
  '#f1f5f9': 'slate-100',
  '#e2e8f0': 'slate-200',
  '#cbd5e1': 'slate-300',
  '#94a3b8': 'slate-400',
  '#64748b': 'slate-500',
  '#475569': 'slate-600',
  '#334155': 'slate-700',
  '#1e293b': 'slate-800',
  '#0f172a': 'slate-900',
  '#020617': 'slate-950',

  // Gray
  '#f9fafb': 'gray-50',
  '#f3f4f6': 'gray-100',
  '#e5e7eb': 'gray-200',
  '#d1d5db': 'gray-300',
  '#9ca3af': 'gray-400',
  '#6b7280': 'gray-500',
  '#4b5563': 'gray-600',
  '#374151': 'gray-700',
  '#1f2937': 'gray-800',
  '#111827': 'gray-900',
  '#030712': 'gray-950',

  // Zinc
  '#fafafa': 'zinc-50',
  '#f4f4f5': 'zinc-100',
  '#e4e4e7': 'zinc-200',
  '#d4d4d8': 'zinc-300',
  '#a1a1aa': 'zinc-400',
  '#71717a': 'zinc-500',
  '#52525b': 'zinc-600',
  '#3f3f46': 'zinc-700',
  '#27272a': 'zinc-800',
  '#18181b': 'zinc-900',
  '#09090b': 'zinc-950',

  // Neutral
  '#f5f5f5': 'neutral-100',
  '#e5e5e5': 'neutral-200',
  '#d4d4d4': 'neutral-300',
  '#a3a3a3': 'neutral-400',
  '#737373': 'neutral-500',
  '#525252': 'neutral-600',
  '#404040': 'neutral-700',
  '#262626': 'neutral-800',
  '#171717': 'neutral-900',
  '#0a0a0a': 'neutral-950',

  // Stone
  '#fafaf9': 'stone-50',
  '#f5f5f4': 'stone-100',
  '#e7e5e4': 'stone-200',
  '#d6d3d1': 'stone-300',
  '#a8a29e': 'stone-400',
  '#78716c': 'stone-500',
  '#57534e': 'stone-600',
  '#44403c': 'stone-700',
  '#292524': 'stone-800',
  '#1c1917': 'stone-900',
  '#0c0a09': 'stone-950',

  // Red
  '#fef2f2': 'red-50',
  '#fee2e2': 'red-100',
  '#fecaca': 'red-200',
  '#fca5a5': 'red-300',
  '#f87171': 'red-400',
  '#ef4444': 'red-500',
  '#dc2626': 'red-600',
  '#b91c1c': 'red-700',
  '#991b1b': 'red-800',
  '#7f1d1d': 'red-900',
  '#450a0a': 'red-950',

  // Orange
  '#fff7ed': 'orange-50',
  '#ffedd5': 'orange-100',
  '#fed7aa': 'orange-200',
  '#fdba74': 'orange-300',
  '#fb923c': 'orange-400',
  '#f97316': 'orange-500',
  '#ea580c': 'orange-600',
  '#c2410c': 'orange-700',
  '#9a3412': 'orange-800',
  '#7c2d12': 'orange-900',
  '#431407': 'orange-950',

  // Amber
  '#fffbeb': 'amber-50',
  '#fef3c7': 'amber-100',
  '#fde68a': 'amber-200',
  '#fcd34d': 'amber-300',
  '#fbbf24': 'amber-400',
  '#f59e0b': 'amber-500',
  '#d97706': 'amber-600',
  '#b45309': 'amber-700',
  '#92400e': 'amber-800',
  '#78350f': 'amber-900',
  '#451a03': 'amber-950',

  // Yellow
  '#fefce8': 'yellow-50',
  '#fef9c3': 'yellow-100',
  '#fef08a': 'yellow-200',
  '#fde047': 'yellow-300',
  '#facc15': 'yellow-400',
  '#eab308': 'yellow-500',
  '#ca8a04': 'yellow-600',
  '#a16207': 'yellow-700',
  '#854d0e': 'yellow-800',
  '#713f12': 'yellow-900',
  '#422006': 'yellow-950',

  // Lime
  '#f7fee7': 'lime-50',
  '#ecfccb': 'lime-100',
  '#d9f99d': 'lime-200',
  '#bef264': 'lime-300',
  '#a3e635': 'lime-400',
  '#84cc16': 'lime-500',
  '#65a30d': 'lime-600',
  '#4d7c0f': 'lime-700',
  '#3f6212': 'lime-800',
  '#365314': 'lime-900',
  '#1a2e05': 'lime-950',

  // Green
  '#f0fdf4': 'green-50',
  '#dcfce7': 'green-100',
  '#bbf7d0': 'green-200',
  '#86efac': 'green-300',
  '#4ade80': 'green-400',
  '#22c55e': 'green-500',
  '#16a34a': 'green-600',
  '#15803d': 'green-700',
  '#166534': 'green-800',
  '#14532d': 'green-900',
  '#052e16': 'green-950',

  // Emerald
  '#ecfdf5': 'emerald-50',
  '#d1fae5': 'emerald-100',
  '#a7f3d0': 'emerald-200',
  '#6ee7b7': 'emerald-300',
  '#34d399': 'emerald-400',
  '#10b981': 'emerald-500',
  '#059669': 'emerald-600',
  '#047857': 'emerald-700',
  '#065f46': 'emerald-800',
  '#064e3b': 'emerald-900',
  '#022c22': 'emerald-950',

  // Teal
  '#f0fdfa': 'teal-50',
  '#ccfbf1': 'teal-100',
  '#99f6e4': 'teal-200',
  '#5eead4': 'teal-300',
  '#2dd4bf': 'teal-400',
  '#14b8a6': 'teal-500',
  '#0d9488': 'teal-600',
  '#0f766e': 'teal-700',
  '#115e59': 'teal-800',
  '#134e4a': 'teal-900',
  '#042f2e': 'teal-950',

  // Cyan
  '#ecfeff': 'cyan-50',
  '#cffafe': 'cyan-100',
  '#a5f3fc': 'cyan-200',
  '#67e8f9': 'cyan-300',
  '#22d3ee': 'cyan-400',
  '#06b6d4': 'cyan-500',
  '#0891b2': 'cyan-600',
  '#0e7490': 'cyan-700',
  '#155e75': 'cyan-800',
  '#164e63': 'cyan-900',
  '#083344': 'cyan-950',

  // Sky
  '#f0f9ff': 'sky-50',
  '#e0f2fe': 'sky-100',
  '#bae6fd': 'sky-200',
  '#7dd3fc': 'sky-300',
  '#38bdf8': 'sky-400',
  '#0ea5e9': 'sky-500',
  '#0284c7': 'sky-600',
  '#0369a1': 'sky-700',
  '#075985': 'sky-800',
  '#0c4a6e': 'sky-900',
  '#082f49': 'sky-950',

  // Blue
  '#eff6ff': 'blue-50',
  '#dbeafe': 'blue-100',
  '#bfdbfe': 'blue-200',
  '#93c5fd': 'blue-300',
  '#60a5fa': 'blue-400',
  '#3b82f6': 'blue-500',
  '#2563eb': 'blue-600',
  '#1d4ed8': 'blue-700',
  '#1e40af': 'blue-800',
  '#1e3a8a': 'blue-900',
  '#172554': 'blue-950',

  // Indigo
  '#eef2ff': 'indigo-50',
  '#e0e7ff': 'indigo-100',
  '#c7d2fe': 'indigo-200',
  '#a5b4fc': 'indigo-300',
  '#818cf8': 'indigo-400',
  '#6366f1': 'indigo-500',
  '#4f46e5': 'indigo-600',
  '#4338ca': 'indigo-700',
  '#3730a3': 'indigo-800',
  '#312e81': 'indigo-900',
  '#1e1b4b': 'indigo-950',

  // Violet
  '#f5f3ff': 'violet-50',
  '#ede9fe': 'violet-100',
  '#ddd6fe': 'violet-200',
  '#c4b5fd': 'violet-300',
  '#a78bfa': 'violet-400',
  '#8b5cf6': 'violet-500',
  '#7c3aed': 'violet-600',
  '#6d28d9': 'violet-700',
  '#5b21b6': 'violet-800',
  '#4c1d95': 'violet-900',
  '#2e1065': 'violet-950',

  // Purple
  '#faf5ff': 'purple-50',
  '#f3e8ff': 'purple-100',
  '#e9d5ff': 'purple-200',
  '#d8b4fe': 'purple-300',
  '#c084fc': 'purple-400',
  '#a855f7': 'purple-500',
  '#9333ea': 'purple-600',
  '#7e22ce': 'purple-700',
  '#6b21a8': 'purple-800',
  '#581c87': 'purple-900',
  '#3b0764': 'purple-950',

  // Fuchsia
  '#fdf4ff': 'fuchsia-50',
  '#fae8ff': 'fuchsia-100',
  '#f5d0fe': 'fuchsia-200',
  '#f0abfc': 'fuchsia-300',
  '#e879f9': 'fuchsia-400',
  '#d946ef': 'fuchsia-500',
  '#c026d3': 'fuchsia-600',
  '#a21caf': 'fuchsia-700',
  '#86198f': 'fuchsia-800',
  '#701a75': 'fuchsia-900',
  '#4a044e': 'fuchsia-950',

  // Pink
  '#fdf2f8': 'pink-50',
  '#fce7f3': 'pink-100',
  '#fbcfe8': 'pink-200',
  '#f9a8d4': 'pink-300',
  '#f472b6': 'pink-400',
  '#ec4899': 'pink-500',
  '#db2777': 'pink-600',
  '#be185d': 'pink-700',
  '#9d174d': 'pink-800',
  '#831843': 'pink-900',
  '#500724': 'pink-950',

  // Rose
  '#fff1f2': 'rose-50',
  '#ffe4e6': 'rose-100',
  '#fecdd3': 'rose-200',
  '#fda4af': 'rose-300',
  '#fb7185': 'rose-400',
  '#f43f5e': 'rose-500',
  '#e11d48': 'rose-600',
  '#be123c': 'rose-700',
  '#9f1239': 'rose-800',
  '#881337': 'rose-900',
  '#4c0519': 'rose-950'
};

/**
 * Converts a hex color code to the matching official Tailwind CSS color token, if exact.
 *
 * @param {string} hex
 * @returns {string | undefined}
 */
export function hexToTailwind(hex) {
  if (typeof hex !== 'string') {
    return undefined;
  }
  const normalized = hex.trim().toLowerCase();
  // Match exact 6-digit hex (ignore alpha suffix for palette match only if fully opaque)
  return TAILWIND_HEX_MAP[normalized];
}
