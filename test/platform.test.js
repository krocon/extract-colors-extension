import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildBrowsingDataRemoval, detectBrowser } from '../src/js/shared/platform.js';
import { isUrlAllowed } from '../src/js/popup/utils.js';

describe('platform adapter', () => {
  it('detects the browser family', () => {
    assert.equal(detectBrowser({ userAgent: 'Mozilla/5.0 (X11; Linux) Gecko/20100101 Firefox/140.0' }), 'firefox');
    assert.equal(detectBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0 Safari/537.36 Edg/131.0' }), 'edge');
    assert.equal(detectBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0 Safari/537.36 OPR/115.0' }), 'opera');
    assert.equal(
      detectBrowser({ userAgent: 'x', userAgentData: { brands: [{ brand: 'Microsoft Edge' }] } }),
      'edge'
    );
    assert.equal(detectBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0 Safari/537.36' }), 'chrome');
    assert.equal(detectBrowser({}), 'chrome');
  });

  it('scopes browsingData removal by origin on Chromium', () => {
    const r = buildBrowsingDataRemoval({
      since: 5,
      origin: 'https://example.com',
      dataTypes: { cache: true, cookies: true },
      browser: 'chrome'
    });
    assert.deepEqual(r.options, { since: 5, origins: ['https://example.com'] });
    assert.deepEqual(r.dataTypes, { cache: true, cookies: true });
    assert.deepEqual(r.skipped, []);
  });

  it('scopes browsingData removal by hostname on Firefox and skips unsupported types', () => {
    const r = buildBrowsingDataRemoval({
      since: 0,
      origin: 'https://example.com:8443',
      dataTypes: { cache: true, cookies: true, localStorage: true },
      browser: 'firefox'
    });
    assert.deepEqual(r.options, { since: 0, hostnames: ['example.com'] });
    assert.deepEqual(r.dataTypes, { cookies: true, localStorage: true });
    assert.deepEqual(r.skipped, ['cache']);
  });

  it('does not scope removal when no origin is given', () => {
    const r = buildBrowsingDataRemoval({ since: 1, origin: null, dataTypes: { history: true }, browser: 'firefox' });
    assert.deepEqual(r.options, { since: 1 });
    assert.deepEqual(r.dataTypes, { history: true });
  });

  it('blocks all extension store pages', () => {
    assert.equal(isUrlAllowed('https://addons.mozilla.org/firefox/addon/x/'), false);
    assert.equal(isUrlAllowed('https://addons.opera.com/extensions/details/x/'), false);
    assert.equal(isUrlAllowed('https://microsoftedge.microsoft.com/addons/detail/x'), false);
    assert.equal(isUrlAllowed('about:debugging'), false);
    assert.equal(isUrlAllowed('moz-extension://abc/popup.html'), false);
  });
});
