/**
 * Loads the Chromium build into Playwright's Chromium and opens the popup for a served page.
 *
 * The popup normally works on the tab where the toolbar button was clicked (activeTab).
 * Automation cannot click the browser toolbar, so this harness loads a copy of dist/chrome with
 * a host permission for the local server and opens popup.html in its own tab, with
 * chrome.tabs.query pointed at the page tab. The shipped packages are not changed by this.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { buildTarget } from '../../scripts/build.mjs';
import { readPackageJson } from '../../scripts/lib/config.mjs';

export async function launchWithExtension(html, { viewport = { width: 1280, height: 800 }, colorScheme = 'light' } = {}) {
  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const pageUrl = `http://127.0.0.1:${server.address().port}/page.html`;

  const extDir = mkdtempSync(join(tmpdir(), 'extract-colors-e2e-'));
  cpSync(buildTarget('chrome', readPackageJson().version), extDir, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(extDir, 'manifest.json'), 'utf8'));
  manifest.host_permissions = ['http://127.0.0.1/*'];
  manifest.background = { service_worker: 'e2e-sw.js' };
  writeFileSync(join(extDir, 'manifest.json'), JSON.stringify(manifest));
  writeFileSync(join(extDir, 'e2e-sw.js'), '// test only\n');

  const userDataDir = mkdtempSync(join(tmpdir(), 'extract-colors-profile-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport,
    colorScheme,
    // Full Chromium in new headless mode; the headless shell cannot load extensions.
    channel: process.env.CHROMIUM_PATH ? undefined : 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`]
  });

  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extId = new URL(sw.url()).host;

  const page = await context.newPage();
  await page.goto(pageUrl);
  const targetTab = await sw.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], pageUrl);
  if (!targetTab?.id) throw new Error('page tab not found');

  async function openPopup(popupViewport) {
    const popup = await context.newPage();
    if (popupViewport) await popup.setViewportSize(popupViewport);
    popup.errors = [];
    popup.on('pageerror', (e) => popup.errors.push(e.message));
    await popup.addInitScript((tab) => {
      const original = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async (q) => (q?.active && q?.currentWindow ? [tab] : original(q));
    }, targetTab);
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    return popup;
  }

  async function close() {
    await context.close();
    server.close();
    rmSync(extDir, { recursive: true, force: true });
    rmSync(userDataDir, { recursive: true, force: true });
  }

  return { context, page, extId, openPopup, close };
}
