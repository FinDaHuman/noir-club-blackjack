import { expect, test } from '@playwright/test';

test('a round, the bet pad and every panel work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: /^Your bet is 50/ }).click();
  await page.getByRole('textbox', { name: 'Exact bet' }).fill('137');
  await page.getByRole('button', { name: 'Bet 137', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Bet amount' })).toHaveValue('137');
  for (const [name, title] of [
    ['Learn basic strategy', 'The strategy room'],
    ['Rules', 'The house rules'],
    ['Stats: open player tracker', 'Your time at the table'],
    ['Open settings', 'Table settings'],
  ]) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Deal me in' }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', /insurance|player|settled/);
  if ((await page.locator('.app').getAttribute('data-phase')) === 'insurance')
    await page.getByRole('button', { name: 'No insurance' }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', /player|settled/);
  if ((await page.locator('.app').getAttribute('data-phase')) === 'player')
    await page.getByRole('button', { name: 'Stand', exact: true }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled', { timeout: 15000 });
  await expect(page.locator('.hand-result')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const deck = (await page.locator('.control-deck').boundingBox())!;
  expect(deck.y + deck.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  expect(errors).toEqual([]);
});
