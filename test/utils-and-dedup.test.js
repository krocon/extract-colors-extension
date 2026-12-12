import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, isUrlAllowed } from '../src/js/popup/utils.js';
import { buildExportableColorsHtml, getUniqColors } from '../src/js/popup/colors.js';

describe('utils', () => {
  it('allows standard web and file URLs while blocking browser/store URLs', () => {
    assert.equal(isUrlAllowed('https://example.com/page'), true);
    assert.equal(isUrlAllowed('http://localhost:3000'), true);
    assert.equal(isUrlAllowed('file:///Users/test/index.html'), true);

    assert.equal(isUrlAllowed('chrome://extensions'), false);
    assert.equal(isUrlAllowed('edge://settings'), false);
    assert.equal(isUrlAllowed('about:blank'), false);
    assert.equal(isUrlAllowed('https://chrome.google.com/webstore/detail/foo'), false);
    assert.equal(isUrlAllowed('https://chromewebstore.google.com/detail/foo'), false);
    assert.equal(isUrlAllowed('https://microsoftedge.microsoft.com/addons/detail/foo'), false);
    assert.equal(isUrlAllowed(''), false);
  });

  it('escapes HTML special characters to prevent XSS in exports', () => {
    assert.equal(
      escapeHtml('</pre><script>alert("xss")</script>'),
      '&lt;/pre&gt;&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });
});

describe('colors deduplication and export', () => {
  it('keeps distinct colors even if they share the exact same luminance sum', () => {
    const colors = [
      { rgba: 'rgb(200, 0, 0)', hex: '#c80000', sum: 0.2345 },
      { rgba: 'rgb(0, 100, 0)', hex: '#006400', sum: 0.2345 },
      { rgba: 'rgb(200, 0, 0)', hex: '#c80000', sum: 0.2345 }
    ];
    const unique = getUniqColors(colors);
    assert.equal(unique.length, 2);
    assert.deepEqual(unique.map((c) => c.hex), ['#c80000', '#006400']);
  });

  it('filters out fully transparent colors instead of turning them into black', () => {
    const colors = [
      { rgba: 'rgba(0, 0, 0, 0)', hex: '#000000', sum: 0 },
      { rgba: 'rgba(0, 0, 0, 0.5)', hex: '#00000080', sum: 0 },
      { rgba: 'rgb(0, 0, 0)', hex: '#000000', sum: 0 }
    ];
    const unique = getUniqColors(colors);
    assert.equal(unique.length, 2);
    assert.deepEqual(unique.map((c) => c.rgba), ['rgba(0, 0, 0, 0.5)', 'rgb(0, 0, 0)']);
  });

  it('generates valid balanced HTML for clipboard export without stray closing divs', () => {
    const html = buildExportableColorsHtml([
      { rgba: 'rgb(239, 68, 68)', hex: '#ef4444' }
    ]);
    const openDivs = (html.match(/<div\b/g) || []).length;
    const closeDivs = (html.match(/<\/div>/g) || []).length;
    assert.equal(openDivs, closeDivs);
    assert.match(html, /class="color-box-text hsla"/);
    assert.match(html, /red-500/);
  });
});
