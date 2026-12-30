import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { chromium, expect, type Page, test } from '@playwright/test';
import { expectStageMap, playAsNewPlayer } from './steps.ts';

const PORT = 9222;
const ADDRESS = `http://127.0.0.1:${PORT}`;

let running: ChildProcess | null = null;

const isAnswering = (): Promise<boolean> =>
  fetch(`${ADDRESS}/json/version`).then(
    ({ ok }) => ok,
    () => false,
  );

/** Opens an app and connects to the web view inside it. */
const openApp = async (file: string): Promise<Page> => {
  const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` };
  running = spawn(file, { env });
  await expect.poll(isAnswering, { timeout: 60_000 }).toBe(true);
  const browser = await chromium.connectOverCDP(ADDRESS);
  const page = browser.contexts()[0]?.pages()[0];
  if (!page) throw new Error('The app has no window');
  return page;
};

/** Asks the window to close, the way its close button does. */
const closeApp = async (page: Page): Promise<void> => {
  if (!running) return;
  const isClosed = once(running, 'exit');
  await page.context().browser()?.close();
  spawnSync('taskkill', ['/PID', String(running.pid)]);
  await isClosed;
  running = null;
  await expect.poll(isAnswering, { timeout: 30_000 }).toBe(false);
};

test.afterEach(() => {
  running?.kill();
  running = null;
});

test('the portable app works and remembers the player', async () => {
  const app = resolve('JCBkiKhudai-portable.exe');
  const page = await openApp(app);
  await playAsNewPlayer(page);
  await page.screenshot({ path: test.info().outputPath('windows-app.png') });
  await closeApp(page);

  const again = await openApp(app);
  await expectStageMap(again);
  await closeApp(again);
});

test('the installer installs an app that opens', async () => {
  // "/S" installs without asking anything.
  const { status, error } = spawnSync(resolve('JCBkiKhudai-setup.exe'), ['/S']);
  expect({ status, error }).toEqual({ status: 0, error: undefined });
  const page = await openApp(join(process.env.LOCALAPPDATA ?? '', 'JCBkiKhudai', 'jcbkikhudai.exe'));
  await expect(page.getByRole('heading').first()).toBeVisible();
  await closeApp(page);
});
