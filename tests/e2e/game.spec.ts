import type { Page } from '@playwright/test';
import { expect, readGauge, startAsKnownPlayer, test } from './support.ts';

test('a new player answers the control check, then checks both sticks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Which stick raises the boom' })).toBeVisible();

  await page.getByRole('button', { name: 'Right stick' }).click();
  await expect(page.getByRole('row', { name: 'Boom up' })).toContainText('Right stick back');
  await expect(page.getByRole('row', { name: 'Dipper out' })).toContainText('Left stick forward');
  await page.getByRole('button', { name: 'Yes, this matches my machine' }).click();

  await expect(page.getByRole('heading', { name: 'Check your controls' })).toBeVisible();
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ArrowLeft');
  await expect(page.getByText('Both sticks work together.')).toBeVisible();
  await expect(page.getByText('You are using: keyboard')).toBeVisible();
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ArrowLeft');

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: /^Stage 0/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Stage 1 ?Boom/ })).toBeDisabled();
});

test('"not sure" marks every lesson until the pattern is confirmed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Not sure' }).click();
  await page.getByRole('button', { name: 'Try the other pattern' }).click();
  await expect(page.getByRole('row', { name: 'Boom up' })).toContainText('Right stick back');
  await page.getByRole('button', { name: 'Use this for now' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Stage 0' }).click();
  await expect(page.getByText('Not confirmed for your machine')).toBeVisible();
});

test('a custom pattern cannot be saved while two movements share a direction', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Something else' }).click();
  const confirm = page.getByRole('button', { name: 'Yes, this matches my machine' });
  await page.getByLabel('Dipper out').selectOption('Left stick forward');
  await expect(page.getByRole('alert')).toContainText('Boom, Dipper');
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Boom up').selectOption('Right stick forward');
  await expect(confirm).toBeEnabled();
  await expect(page.getByRole('row', { name: 'Boom down' })).toContainText('Right stick back');
});

const answerCorrectly = async (page: Page, choice: string): Promise<void> => {
  await page.getByRole('button', { name: choice, exact: true }).click();
};

test('stage 0: a double-tap counts once, wrong answers are explained, right ones open stage 1', async ({
  page,
}) => {
  // Many small steps, and each waits for a new 3D picture.
  test.slow();
  await startAsKnownPlayer(page);
  await page.goto('/#/stage/0');
  await page.getByRole('button', { name: 'Start' }).click();

  const question = page.getByRole('heading', { name: 'What is this part called?' });
  await expect(question).toBeVisible();
  const setup = page.getByRole('heading', { name: 'what comes next' });
  const answers = page.locator('.panel .choices button:enabled');
  while (!(await setup.isVisible())) {
    // Guesses until one is right. After a right answer the buttons stay off until the next question appears.
    await answers.last().click();
    await expect(answers.first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'Check for people, overhead wires and buried services' }).dblclick();
  await expect(page.locator('.done-steps li')).toHaveCount(1);
  await expect(page.getByRole('alert').filter({ hasText: 'Something else comes first' })).toBeHidden();
  await answerCorrectly(page, 'Switch the joysticks on');
  await expect(page.getByRole('alert').filter({ hasText: 'Something else comes first' })).toBeVisible();
  for (const step of [
    'Put the parking brake on and the transmission in neutral',
    'Lower the front bucket to the ground',
    'Lower the stabilisers and level the machine',
    'Turn the seat to the rear, lock it and put the belt on',
    'Switch the joysticks on',
  ]) {
    await answerCorrectly(page, step);
  }
  const result = page.getByRole('dialog', { name: 'Passed' });
  await expect(result).toContainText('You named a part wrongly');
  await result.getByRole('button', { name: 'Next stage' }).click();
  await expect(page.getByRole('heading', { name: 'Boom up and down' })).toBeVisible();
  await expect(page.getByText('Boom up: Left stick back')).toBeVisible();
});

/**
 * Holds a key at half speed until the needle is almost in the zone and lets go, the way the lesson tells the
 * player to. Tries again when the arm stops short.
 */
const stopInZone = async (page: Page): Promise<void> => {
  const lead = 2.5;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const { value, from, to } = await readGauge(page);
    if (value >= from && value <= to) return;
    const isBelow = value < from;
    const key = isBelow ? 'KeyS' : 'KeyW';
    await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    await expect
      .poll(
        async () => {
          const now = (await readGauge(page)).value;
          return isBelow ? now > from - lead : now < to + lead;
        },
        { intervals: [20], timeout: 20_000 },
      )
      .toBe(true);
    await page.keyboard.up(key);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(700);
  }
};

test('restarting the questions starts with fresh answers', async ({ page }) => {
  await startAsKnownPlayer(page);
  await page.goto('/#/stage/0/test');
  const mistake = page.locator('.panel').getByRole('alert');
  const restart = async (): Promise<void> => {
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Restart' }).click();
  };
  const guess = async (): Promise<void> => {
    await page.locator('.choices button').first().click();
    await page.waitForTimeout(300);
  };
  await guess();
  // A right guess moves on to the next question, so try again until the first question has a wrong answer.
  while (!(await mistake.isVisible())) {
    await restart();
    await guess();
  }
  await restart();
  await expect(mistake).toBeHidden();
  await expect(page.locator('.choices button:disabled')).toHaveCount(0);
});

test('stage 1 can be passed with the keyboard, and the score is saved', async ({ page }) => {
  await startAsKnownPlayer(page, { passed: [0] });
  await page.goto('/#/stage/1/test');
  const result = page.getByRole('dialog', { name: 'Passed' });
  const progress = page.locator('.reading.progress');
  for (let stop = 0; stop < 9 && !(await result.isVisible()); stop += 1) {
    const { from } = await readGauge(page);
    await stopInZone(page);
    // The gauge moves to the next marker when the stop has been judged.
    await expect
      .poll(async () => (await result.isVisible()) || (await readGauge(page)).from !== from, {
        timeout: 15_000,
      })
      .toBe(true);
  }
  await expect(result).toBeVisible();
  await expect(progress).toHaveText('5 / 5');

  await page.reload();
  await page.goto('/#/stages');
  await expect(page.getByRole('button', { name: 'Stage 2' })).toBeEnabled();
});

test('a gamepad moves the arm', async ({ page }) => {
  await startAsKnownPlayer(page, { passed: [0] });
  await page.addInitScript(() => {
    const pad = { connected: true, axes: [0, 0, 0, 0], buttons: [], mapping: 'standard' };
    Object.assign(window, { testPad: pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  await page.goto('/#/stage/1/test');
  const before = (await readGauge(page)).value;
  // Pulling the left thumbstick back is boom up in the SAE pattern.
  await page.evaluate(() => {
    (window as unknown as { testPad: { axes: number[] } }).testPad.axes = [0, 0.8, 0, 0];
  });
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(before + 5);
});

test('Escape pauses the arm, and Escape again goes on', async ({ page }) => {
  await startAsKnownPlayer(page, { passed: [0] });
  await page.goto('/#/stage/1/watch');
  const start = (await readGauge(page)).value;
  await expect.poll(async () => (await readGauge(page)).value).toBeGreaterThan(start + 2);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  const paused = (await readGauge(page)).value;
  await page.waitForTimeout(500);
  expect((await readGauge(page)).value).toBe(paused);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  // The demonstration holds each marker for a while, so this can take a few seconds.
  await expect.poll(async () => (await readGauge(page)).value, { timeout: 20_000 }).not.toBe(paused);
});

test('the browser Back button returns to the lesson, and closed stages stay closed', async ({ page }) => {
  await startAsKnownPlayer(page, { passed: [0] });
  await page.goto('/#/stage/1');
  await page.getByRole('button', { name: 'Practise' }).click();
  await expect(page.getByRole('meter')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Boom up and down' })).toBeVisible();
  await page.goto('/#/stage/7/test');
  await expect(page.getByRole('heading', { name: 'Choose a stage' })).toBeVisible();
});
