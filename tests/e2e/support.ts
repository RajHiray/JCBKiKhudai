import { test as base, expect, type Page } from '@playwright/test';

/** Fails a test when the page reports an error, whatever else the test checks. */
export const test = base.extend<{ noPageErrors: undefined }>({
  noPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

const move = (side: 'left' | 'right', direction: 'forward' | 'back' | 'left' | 'right') => ({
  side,
  direction,
});

const SAE = {
  boom: move('left', 'back'),
  dipper: move('right', 'forward'),
  bucket: move('right', 'left'),
  swing: move('left', 'right'),
};

export interface SavedGame {
  readonly isEverythingOpen?: boolean;
  readonly passed?: readonly number[];
}

/** Starts as a player who has already confirmed the SAE pattern. */
export const startAsKnownPlayer = async (page: Page, saved: SavedGame = {}): Promise<void> => {
  const settings = {
    controls: { name: 'sae', pattern: SAE, isConfirmed: true },
    volume: 0,
    detail: 'low',
    isEverythingOpen: saved.isEverythingOpen ?? false,
  };
  const progress = Object.fromEntries((saved.passed ?? []).map((stage) => [stage, { points: 80, stars: 1 }]));
  await page.addInitScript(
    ([settingsText, progressText]) => {
      if (localStorage.getItem('jcbkikhudai.settings')) return;
      localStorage.setItem('jcbkikhudai.settings', settingsText);
      localStorage.setItem('jcbkikhudai.progress', progressText);
    },
    [JSON.stringify(settings), JSON.stringify(progress)] as const,
  );
};

/** What a player reads from the gauge on screen. */
export const readGauge = async (
  page: Page,
): Promise<{ readonly value: number; readonly from: number; readonly to: number }> => {
  // Found by class, because the result window hides everything behind it from assistive tools and from getByRole.
  const meter = page.locator('.gauge-bar');
  const [value, from, to] = await Promise.all([
    meter.getAttribute('aria-valuenow'),
    meter.getAttribute('data-from'),
    meter.getAttribute('data-to'),
  ]);
  return { value: Number(value), from: Number(from), to: Number(to) };
};
