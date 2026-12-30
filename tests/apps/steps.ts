import { expect, type Page } from '@playwright/test';

/** Answers the first questions and opens a stage, so the 3D view has to work too. */
export const playAsNewPlayer = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Left stick' }).click();
  await page.getByRole('button', { name: 'Yes, this matches my machine' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Stage 0' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'What is this part called?' })).toBeVisible();
  await expect(page.locator('.site canvas')).toBeVisible();
};

/** A player who has answered the first questions goes straight to the stages. */
export const expectStageMap = (page: Page): Promise<void> =>
  expect(page.getByRole('heading', { name: 'Choose a stage' })).toBeVisible();
