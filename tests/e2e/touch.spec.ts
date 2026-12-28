import type { CDPSession, Locator, Page } from '@playwright/test';
import { expect, readGauge, startAsKnownPlayer, test } from './support.ts';

/* Everything here uses taps and drags only. The same tests run as a touch laptop and as a phone. */

interface Finger {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

const centreOf = async (target: Locator): Promise<{ x: number; y: number }> => {
  const box = await target.boundingBox();
  if (!box) throw new Error('The stick is not on the screen');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Real touch events with several fingers, which ordinary taps cannot make. */
class Hands {
  readonly #session: CDPSession;

  constructor(session: CDPSession) {
    this.#session = session;
  }

  static async on(page: Page): Promise<Hands> {
    return new Hands(await page.context().newCDPSession(page));
  }

  async press(...fingers: readonly Finger[]): Promise<void> {
    await this.#send('touchStart', fingers);
  }

  async drag(...fingers: readonly Finger[]): Promise<void> {
    await this.#send('touchMove', fingers);
  }

  /** Lifts the given fingers, or every finger. */
  async lift(...fingers: readonly Finger[]): Promise<void> {
    await this.#send('touchEnd', fingers);
  }

  async #send(type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: readonly Finger[]): Promise<void> {
    await this.#session.send('Input.dispatchTouchEvent', { type, touchPoints: [...touchPoints] });
  }
}

const stick = (page: Page, side: 'left' | 'right'): Locator =>
  page.locator(`[data-stick="${side}"] .pad-base`);

test('a new player gets to the first lesson by touch alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Left stick' }).tap();
  await page.getByRole('button', { name: 'Yes, this matches my machine' }).tap();

  const hands = await Hands.on(page);
  const left = { id: 1, ...(await centreOf(stick(page, 'left'))) };
  const right = { id: 2, ...(await centreOf(stick(page, 'right'))) };
  await hands.press(left, right);
  await hands.drag({ ...left, y: left.y - 45 }, { ...right, x: right.x + 45 });
  await expect(page.getByText('Both sticks work together.')).toBeVisible();
  await expect(page.getByText('You are using: touch')).toBeVisible();
  await hands.lift();

  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Stage 0' }).tap();
  await page.getByRole('button', { name: 'Start' }).tap();
  await expect(page.getByRole('heading', { name: 'What is this part called?' })).toBeVisible();
});

test('two fingers move two parts of the arm together, and letting go stops it', async ({ page }) => {
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  await page.goto('/#/stage/7/test');
  // The first touch anywhere brings up the sticks.
  await page.locator('.site').tap({ position: { x: 300, y: 200 } });
  await expect(stick(page, 'left')).toBeVisible();

  const hands = await Hands.on(page);
  const left = { id: 1, ...(await centreOf(stick(page, 'left'))) };
  const right = { id: 2, ...(await centreOf(stick(page, 'right'))) };
  const start = (await readGauge(page)).value;
  await hands.press(left, right);
  // A small pull is slow, so the boom does not reach its upper limit during the test.
  const pulledLeft = { ...left, y: left.y + 18 };
  const pulledRight = { ...right, y: right.y - 18 };
  await hands.drag(pulledLeft, pulledRight);
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(start + 2);
  const knobs = page.locator('.pad-knob');
  for (const index of [0, 1]) await expect(knobs.nth(index)).not.toHaveCSS('translate', '0px');

  // One hand lets go. The other keeps working.
  await hands.lift(pulledRight);
  await expect(knobs.nth(1)).toHaveCSS('translate', '0px');
  const oneHand = (await readGauge(page)).value;
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(oneHand + 2);
  await hands.lift();
  await page.waitForTimeout(900);
  const stopped = (await readGauge(page)).value;
  await page.waitForTimeout(400);
  expect((await readGauge(page)).value).toBeCloseTo(stopped, 1);
});

test('buttons work while the other thumb holds a stick', async ({ page }) => {
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  await page.goto('/#/stage/9/practise');
  const hands = await Hands.on(page);
  const thumb = { id: 1, ...(await centreOf(stick(page, 'left'))) };
  const top = page.getByRole('button', { name: 'Top' });
  const tap = async (target: Locator): Promise<void> => {
    const finger = { id: 2, ...(await centreOf(target)) };
    await hands.press(thumb, finger);
    await hands.lift(finger);
  };
  await hands.press(thumb);
  await tap(top);
  await expect(top).toHaveAttribute('aria-pressed', 'true');
  await tap(page.getByRole('button', { name: 'Pause' }));
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await tap(page.getByRole('button', { name: 'Resume' }));
  await expect(page.getByRole('dialog')).toBeHidden();
  await hands.lift();
});

test('every button is big enough for a finger', async ({ page }) => {
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  for (const place of [
    'controls',
    'input',
    'stages',
    'settings',
    'stage/1',
    'stage/0/test',
    'stage/9/practise',
  ]) {
    await page.goto(`/#/${place}`);
    const targets = page.locator(
      'button:visible, select:visible, input[type=range]:visible, label.check:visible',
    );
    await expect(targets.first()).toBeVisible();
    for (const target of await targets.all()) {
      const box = await target.boundingBox();
      const name = `"${(await target.textContent())?.trim()}" on ${place}`;
      expect(box?.height, `height of ${name}`).toBeGreaterThanOrEqual(48);
      expect(box?.width, `width of ${name}`).toBeGreaterThanOrEqual(48);
    }
  }
});

test('stick size and place can be changed in settings and are kept', async ({ page }) => {
  await startAsKnownPlayer(page);
  await page.goto('/#/settings');
  const before = await stick(page, 'left').boundingBox();
  await page.getByLabel('Size').fill('228');
  await page.getByLabel('Distance from the bottom').fill('24');
  const after = await stick(page, 'left').boundingBox();
  expect(after?.width).toBeGreaterThan((before?.width ?? 0) + 40);
  await page.reload();
  expect((await stick(page, 'left').boundingBox())?.width).toBeCloseTo(after?.width ?? 0, 0);
});

/** Whether a tap on the middle of the element reaches it, and not something lying over it. */
const isOnTop = (target: Locator): Promise<boolean> =>
  target.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });

test('settings and the input check stay usable with the largest sticks', async ({ page }) => {
  await startAsKnownPlayer(page);
  await page.goto('/#/settings');
  const size = page.getByLabel('Size');
  await size.fill('260');
  await page.getByLabel('Distance from the side').fill('240');
  await page.reload();
  expect((await size.boundingBox())?.width).toBeGreaterThan(200);
  expect(await isOnTop(size)).toBe(true);

  await page.goto('/#/input');
  const card = await page.locator('.card').boundingBox();
  const left = await stick(page, 'left').boundingBox();
  const right = await stick(page, 'right').boundingBox();
  if (!card || !left || !right) throw new Error('Something is missing from the input check');
  expect(left.x + left.width).toBeLessThanOrEqual(card.x);
  expect(right.x).toBeGreaterThanOrEqual(card.x + card.width);
  expect(left.width).toBeGreaterThan(120);
});

test('the page does not scroll or zoom while playing', async ({ page }) => {
  await startAsKnownPlayer(page, { isEverythingOpen: true });
  await page.goto('/#/stage/9/practise');
  const hands = await Hands.on(page);
  await hands.press({ id: 1, x: 400, y: 250 });
  await hands.drag({ id: 1, x: 400, y: 60 });
  await hands.lift();
  expect(await page.evaluate(() => [window.scrollY, window.visualViewport?.scale])).toEqual([0, 1]);
});
