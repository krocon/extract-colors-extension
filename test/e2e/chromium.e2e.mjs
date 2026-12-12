#!/usr/bin/env node
/**
 * End-to-end smoke test of the Chromium build in a real Chromium (Playwright).
 *
 *   npm run test:e2e
 *
 * See harness.mjs for how the popup is attached to the fixture page.
 *
 * Not covered here (needs a real toolbar click / user gesture): EyeDropper, full-page capture,
 * optional permission prompts (resizer display info, clear cache).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launchWithExtension } from './harness.mjs';

const fixture = readFileSync(new URL('./fixture.html', import.meta.url));
const { context, page, extId, openPopup, close } = await launchWithExtension(fixture);

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(['✓', name]);
  } catch (err) {
    results.push(['✗', name, err.message]);
  }
}

try {
  const popup = await openPopup();
  const consoleErrors = popup.errors;

  await step('popup loads and extracts colors from the page', async () => {
    await popup.waitForSelector('.palette-div > *', { timeout: 10_000 });
    const count = await popup.locator('.palette-div > *').count();
    assert.ok(count >= 4, `expected >= 4 colors, got ${count}`);
    const text = await popup.locator('.palette-div').innerText();
    assert.match(text.toLowerCase(), /#ff0000|255, 0, 0/);
  });

  await step('CSS custom properties are listed', async () => {
    await popup.click('.copy-custom-properties-btn');
    const pre = await popup.locator('.dummy-div pre').innerText();
    assert.match(pre, /--brand/);
    assert.match(pre, /--accent/);
  });

  await step('design mode toggles on the page', async () => {
    await popup.click('.toggle-designmode-btn');
    await popup.waitForFunction(() => document.querySelector('.text-div').textContent.includes('Design mode is on'));
    assert.equal(await page.evaluate(() => document.designMode), 'on');
    await popup.click('.toggle-designmode-btn');
    await popup.waitForFunction(() => document.querySelector('.text-div').textContent.includes('Design mode is off'));
  });

  await step('ruler is added to and removed from the page', async () => {
    const before = await page.evaluate(() => document.querySelectorAll('*').length);
    await popup.click('.ruler-btn');
    await popup.waitForFunction(() => document.querySelector('.text-div').textContent.includes('Ruler added'));
    const during = await page.evaluate(() => document.querySelectorAll('*').length);
    assert.ok(during > before, 'ruler adds elements');
    await popup.click('.ruler-btn');
    await popup.waitForFunction(() => document.querySelector('.text-div').textContent.includes('Ruler removed'));
  });

  await step('clean page removes ad containers', async () => {
    await popup.click('.cleaner-btn');
    await popup.waitForFunction(() => /Items removed: [1-9]/.test(document.querySelector('.text-div').textContent), null, {
      timeout: 10_000
    });
    assert.equal(await page.locator('.ad-banner, ins.adsbygoogle').count(), 0);
    assert.equal(await page.locator('.a').count(), 1, 'content stays');
  });

  await step('window resizer lists sizes', async () => {
    popup.on('dialog', (d) => d.dismiss());
    await popup.click('.resizer-btn');
    await popup.waitForSelector('.resizer-div .resolution-div', { timeout: 10_000 });
  });

  await step('clear cache panel renders options', async () => {
    await popup.click('.show-clear-cache-btn');
    const boxes = await popup.locator('.checkboxes-div input[type=checkbox]').count();
    assert.ok(boxes >= 5);
  });

  await step('no uncaught errors in the popup', async () => {
    assert.deepEqual(consoleErrors, []);
  });

  await step('viewer page loads without a capture id', async () => {
    const viewer = await context.newPage();
    const errs = [];
    viewer.on('pageerror', (e) => errs.push(e.message));
    await viewer.goto(`chrome-extension://${extId}/viewer.html`);
    await viewer.waitForTimeout(500);
    assert.deepEqual(errs, []);
  });
} finally {
  await close();
}

for (const [mark, name, msg] of results) {
  console.log(`${mark} ${name}${msg ? `\n    ${msg}` : ''}`);
}
const failed = results.filter((r) => r[0] === '✗').length;
console.log(`\n${results.length - failed}/${results.length} e2e checks passed`);
process.exit(failed ? 1 : 0);
