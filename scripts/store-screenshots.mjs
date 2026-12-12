#!/usr/bin/env node
/**
 * Regenerates the store screenshots (1280x800 PNG) from the current build and a neutral demo page.
 *
 *   npm run screenshots
 *
 * Output: store-assets/common/screenshots/*.png
 * Each screenshot shows the demo page with the real popup UI rendered on top, the way it
 * appears below the toolbar button. Uses Playwright's Chromium (see test/e2e/harness.mjs).
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchWithExtension } from '../test/e2e/harness.mjs';
import { ROOT } from './lib/config.mjs';

const OUT = join(ROOT, 'store-assets', 'common', 'screenshots');
const SIZE = { width: 1280, height: 800 };
const POPUP = { width: 700, height: 600 };
mkdirSync(OUT, { recursive: true });

const html = readFileSync(join(ROOT, 'store-assets', 'demo', 'demo-page.html'));

const scenes = [
  { file: '01-extract-colors.png', title: 'Extract every color used on a page', run: async () => {} },
  {
    file: '02-css-custom-properties.png',
    title: 'Inspect CSS custom properties',
    run: async (popup) => popup.click('.copy-custom-properties-btn')
  },
  {
    file: '03-window-resizer.png',
    title: 'Resize the window to common breakpoints',
    run: async (popup) => {
      popup.on('dialog', (d) => d.dismiss());
      await popup.click('.resizer-btn');
      await popup.waitForSelector('.resizer-div .resolution-div');
    }
  },
  {
    file: '04-ruler.png',
    title: 'Measure layouts with an on-page ruler',
    run: async (popup) => popup.click('.ruler-btn')
  },
  {
    file: '05-full-page-capture.png',
    title: 'Capture full-page screenshots',
    run: async (popup) => popup.click('.show-capture-screen-btn')
  }
];

for (const scene of scenes) {
  const { page, openPopup, close } = await launchWithExtension(html, { viewport: SIZE });
  try {
    const popup = await openPopup(POPUP);
    await popup.waitForSelector('.palette-div > *', { timeout: 10_000 });
    await scene.run(popup);
    await popup.waitForTimeout(1200); // let animations settle

    const box = await popup.evaluate(() => {
      const r = document.body.getBoundingClientRect();
      return { width: Math.ceil(r.width), height: Math.ceil(Math.max(r.height, document.body.scrollHeight)) };
    });
    const clip = { x: 0, y: 0, width: Math.min(box.width, POPUP.width), height: Math.min(box.height, 560) };
    const popupPng = (await popup.screenshot({ clip })).toString('base64');

    await page.bringToFront();
    await page.evaluate(
      ({ png, title, w, h }) => {
        const wrap = document.createElement('div');
        wrap.style.cssText =
          'position:fixed;top:8px;right:24px;z-index:2147483647;background:#fff;border-radius:10px;' +
          'box-shadow:0 12px 40px rgba(0,0,0,.35);overflow:hidden;';
        const img = document.createElement('img');
        img.src = `data:image/png;base64,${png}`;
        img.width = w;
        img.height = h;
        img.style.display = 'block';
        wrap.appendChild(img);
        const caption = document.createElement('div');
        caption.textContent = title;
        caption.style.cssText =
          'position:fixed;left:24px;bottom:20px;z-index:2147483647;padding:12px 20px;border-radius:999px;' +
          'background:rgba(17,17,17,.85);color:#fff;font:600 20px -apple-system,Segoe UI,Roboto,sans-serif;';
        document.body.append(wrap, caption);
      },
      { png: popupPng, title: scene.title, w: clip.width, h: clip.height }
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, scene.file) });
    console.log(`wrote store-assets/common/screenshots/${scene.file}`);
  } finally {
    await close();
  }
}
