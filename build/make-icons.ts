import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

/* Draws the PNG icons from public/icon.svg. Run "npm run icons" after changing the drawing. */

const SIZES = [192, 512];

const drawing = await readFile('public/icon.svg', 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
for (const size of SIZES) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${drawing}`);
  await page.screenshot({ path: `public/icon-${size}.png` });
}
await browser.close();
