import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  convertHexToRGB,
  formatRgbaString,
  getColorLuminance,
  hexToTailwind,
  oklchToString,
  parseColorToRgba,
  parseHexToRgba,
  rgb2oklch,
  rgbaToHex,
  rgbaToHslaString
} from '../src/js/popup/color-converter.js';

describe('color-converter', () => {
  it('parses 3, 4, 6, and 8 digit hex codes accurately', () => {
    assert.deepEqual(parseHexToRgba('#fff'), [255, 255, 255, 1]);
    assert.deepEqual(parseHexToRgba('#f0a'), [255, 0, 170, 1]);
    assert.deepEqual(parseHexToRgba('#f008'), [255, 0, 0, 0.533]);
    assert.deepEqual(parseHexToRgba('#ef4444'), [239, 68, 68, 1]);
    assert.deepEqual(parseHexToRgba('#00000000'), [0, 0, 0, 0]);
    assert.equal(parseHexToRgba('#12345'), null);
  });

  it('converts hex to rgb/rgba strings including shorthand hex', () => {
    assert.equal(convertHexToRGB('#fff'), 'rgb(255, 255, 255)');
    assert.equal(convertHexToRGB('#0f8'), 'rgb(0, 255, 136)');
    assert.equal(convertHexToRGB('#00000080'), 'rgba(0, 0, 0, 0.502)');
  });

  it('parses legacy rgb/rgba, CSS Color 4 space syntax, and color(srgb ...)', () => {
    assert.deepEqual(parseColorToRgba('rgb(10, 20, 30)'), [10, 20, 30, 1]);
    assert.deepEqual(parseColorToRgba('rgba(200, 100, 88, 0.5)'), [200, 100, 88, 0.5]);
    assert.deepEqual(parseColorToRgba('rgb(255 0 128 / 50%)'), [255, 0, 128, 0.5]);
    assert.deepEqual(parseColorToRgba('color(srgb 1 0.5 0 / 0.25)'), [255, 128, 0, 0.25]);
  });

  it('formats rgba and hex strings consistently', () => {
    assert.equal(rgbaToHex(239, 68, 68, 1), '#ef4444');
    assert.equal(rgbaToHex(0, 0, 0, 0.5), '#00000080');
    assert.equal(formatRgbaString(239, 68, 68, 1), 'rgb(239, 68, 68)');
    assert.equal(formatRgbaString(239, 68, 68, 0.5), 'rgba(239, 68, 68, 0.5)');
  });

  it('converts RGB to OKLCH and HSLA accurately', () => {
    assert.equal(oklchToString(...rgb2oklch(0, 0, 0)), 'oklch(0% 0 0)');
    assert.equal(oklchToString(...rgb2oklch(255, 255, 255)), 'oklch(100% 0 0)');
    assert.equal(oklchToString(...rgb2oklch(200, 100, 88, 0.5)), 'oklch(61.93% 0.13 28.41 / 50%)');

    assert.equal(rgbaToHslaString(255, 0, 0, 1), 'hsl(0, 100%, 50%)');
    assert.equal(rgbaToHslaString(255, 0, 0, 0.5), 'hsla(0, 100%, 50%, 0.5)');
  });

  it('maps genuine Tailwind CSS colors (not Material Design)', () => {
    assert.equal(hexToTailwind('#ef4444'), 'red-500');
    assert.equal(hexToTailwind('#3b82f6'), 'blue-500');
    assert.equal(hexToTailwind('#0f172a'), 'slate-900');
    assert.equal(hexToTailwind('#10B981'), 'emerald-500');
    // Material Design red-500 should NOT match Tailwind
    assert.equal(hexToTailwind('#f44336'), undefined);
  });

  it('computes luminance for sorting', () => {
    assert.equal(getColorLuminance(0, 0, 0), 0);
    assert.equal(getColorLuminance(255, 255, 255), 1);
  });
});
