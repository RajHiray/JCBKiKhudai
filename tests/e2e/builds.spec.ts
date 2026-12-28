import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, readGauge, startAsKnownPlayer, test } from './support.ts';

const SINGLE_FILE = pathToFileURL(resolve('dist/single/JCBkiKhudai.html')).href;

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
