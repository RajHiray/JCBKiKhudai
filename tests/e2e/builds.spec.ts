import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, readGauge, startAsKnownPlayer, test } from './support.ts';

const SINGLE_FILE = pathToFileURL(resolve('dist/single/JCBkiKhudai.html')).href;
const WEB_FOLDER = resolve('dist/web');

const FILE_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

test('the single file plays when it is opened with a double-click', async ({ page }) => {
  await page.goto(SINGLE_FILE);
  await page.getByRole('button', { name: 'Left stick' }).click();
  await page.getByRole('button', { name: 'Yes, this matches my machine' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Stage 0' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'What is this part called?' })).toBeVisible();
  await expect(page.locator('.site canvas')).toBeVisible();
});

test('the single file needs nothing from the network', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('data:') && request.url() !== SINGLE_FILE) requests.push(request.url());
  });
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  await page.goto(`${SINGLE_FILE}#/stage/1/watch`);
  const start = (await readGauge(page)).value;
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(start + 2);
  expect(requests).toEqual([]);
});

test('the web version opens without a connection after the first visit', async ({ page, context }) => {
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.goto('/#/stage/1/watch');
  await page.reload();
  const start = (await readGauge(page)).value;
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(start + 2);
});

test('a new release replaces the old one, even while the browser remembers the old files', async ({
  page,
}) => {
  const script = /src="\.\/(assets\/[^"]+\.js)"/.exec(
    await readFile(`${WEB_FOLDER}/index.html`, 'utf8'),
  )?.[1];
  if (!script) throw new Error('The web version has no script');
  const newScript = 'assets/new-release.js';
  let isReleased = false;

  // Like GitHub Pages, this lets browsers keep files for ten minutes. A release gives the script a new name.
  const server = createServer(async (request, response) => {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1) || 'index.html';
    const isGone = name === (isReleased ? script : newScript);
    const file = await readFile(`${WEB_FOLDER}/${name === newScript ? script : name}`).catch(() => null);
    if (!file || isGone) {
      response.writeHead(404).end();
      return;
    }
    const isRewritten = isReleased && ['index.html', 'sw.js'].includes(name);
    const body = isRewritten
      ? file
          .toString()
          .replaceAll(script, newScript)
          .replace(/(\$\{PREFIX\})\w+/, '$1new')
      : file;
    const type = FILE_TYPES[extname(name)] ?? 'application/octet-stream';
    response.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=600' }).end(body);
  });
  await once(server.listen(0), 'listening');

  try {
    await startAsKnownPlayer(page);
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    isReleased = true;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const isReplaced = new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
      });
      await registration.update();
      await isReplaced;
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Stage 0' })).toBeVisible();
    await expect(page.locator('script[src]')).toHaveAttribute('src', `./${newScript}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
