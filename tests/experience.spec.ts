import { expect, test, type Browser, type Page } from '@playwright/test';
import { makeShoe, newGame, type Card, type Game } from '../src/game';
import { DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from '../src/settings';

const KEY = 'noir-club.game.v1';
const URL = process.env.SITE_URL || 'http://localhost:5173';
const OPERA_GX =
  'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 OPX/2.6';
async function seed(page: Page, ranks: string[], settings: Partial<Settings> = {}) {
  const top: Card[] = ranks.map((rank, i) => ({ id: `seed-${i}`, rank, suit: 'hearts' }));
  await page.addInitScript(
    ([key, game, settingsKey, prefs]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, game);
      if (!localStorage.getItem(settingsKey)) localStorage.setItem(settingsKey, prefs);
    },
    [
      KEY,
      JSON.stringify(newGame([...top, ...makeShoe().slice(ranks.length)])),
      SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }),
    ],
  );
  await page.goto(URL);
}
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY) as Promise<Game>;
const phone = (browser: Browser, options = {}) =>
  browser.newContext({
    viewport: { width: 360, height: 708 },
    isMobile: true,
    hasTouch: true,
    ...options,
  });

test('Opera GX: the page scrolls so its menu can hide, and nothing sits under the menu', async ({
  browser,
}) => {
  const context = await phone(browser, { userAgent: OPERA_GX });
  const page = await context.newPage();
  await seed(page, ['10', '6', '3', '10', '2', '5']);
  // The floating button measured from a real 360 × 708 Opera GX page, with a small margin.
  const blocked = () =>
    page.evaluate(() => {
      const menu = {
        left: innerWidth / 2 - 27,
        right: innerWidth / 2 + 27,
        top: innerHeight - 71,
        bottom: innerHeight - 18,
      };
      return [...document.querySelectorAll('.app button, .app input')]
        .filter((el) => el.getClientRects().length)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left < menu.right && r.right > menu.left && r.top < menu.bottom && r.bottom > menu.top
          );
        })
        .map((el) => el.className);
    });
  expect(await blocked()).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
  ).toBeGreaterThan(150);
  // A swipe that starts on the table scrolls the page while the table itself stays put.
  const cdp = await context.newCDPSession(page).catch(() => null);
  if (cdp)
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 180,
      y: 400,
      yDistance: -200,
      speed: 1500,
    });
  else await page.evaluate(() => scrollTo(0, 200));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  expect((await page.locator('.app').boundingBox())!.y).toBeCloseTo(0, 0);
  // Until the bars really disappear the space stays reserved.
  await expect(page.locator('.browser-gap')).toBeVisible();
  await page.setViewportSize({ width: 360, height: 764 });
  await expect(page.locator('.browser-gap')).toHaveCount(0);
  await page.getByRole('button', { name: 'Deal me in' }).click();
  await expect(page.getByRole('button', { name: 'Hit', exact: true })).toBeEnabled();
  await page.setViewportSize({ width: 360, height: 708 });
  await expect(page.locator('.browser-gap')).toBeVisible();
  expect(await blocked()).toEqual([]);
  await context.close();
});

test('phones get a number pad for exact bets and finger-sized controls', async ({ browser }) => {
  const context = await phone(browser, { viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await seed(page, ['10', '6', '3', '10', '2', '5']);
  await page.locator('#wager').tap();
  const pad = page.getByRole('dialog', { name: 'Set your bet' });
  await expect(pad).toBeVisible();
  for (const digit of ['1', '3', '7'])
    await pad.getByRole('button', { name: digit, exact: true }).tap();
  await expect(pad.getByRole('textbox')).toHaveValue('137');
  await pad.getByRole('button', { name: 'Clear' }).tap();
  await pad.getByRole('button', { name: '7', exact: true }).tap();
  await expect(pad.getByText('Choose a bet from 10 to 500')).toBeVisible();
  await expect(pad.getByRole('button', { name: 'Bet & deal' })).toBeDisabled();
  await pad.getByRole('button', { name: '8', exact: true }).tap();
  await pad.getByRole('button', { name: '2×' }).tap();
  await pad.getByRole('button', { name: '+25' }).tap();
  await expect(pad.getByRole('textbox')).toHaveValue('181');
  await pad.getByRole('button', { name: 'Bet & deal' }).tap();
  await expect(page.getByRole('button', { name: 'Hit', exact: true })).toBeEnabled();
  expect(await saved(page)).toMatchObject({ bet: 181, balance: 2319 });
  const small = await page.locator('.topbar button, .control-deck button').evaluateAll((all) =>
    all
      .map((el) => [el.getAttribute('aria-label'), el.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(([name]) => name),
  );
  expect(small).toEqual([]);
  await context.close();
});

test('typing on desktop accepts any whole bet and an empty field keeps the old one', async ({
  page,
}) => {
  await seed(page, []);
  const bet = page.getByRole('spinbutton', { name: 'Bet amount' });
  await bet.fill('83');
  await bet.press('Enter');
  expect((await saved(page)).bet).toBe(83);
  await bet.fill('');
  await bet.press('Tab');
  await expect(bet).toHaveValue('83');
  await page.getByRole('button', { name: 'Increase bet' }).click();
  await expect(bet).toHaveValue('85');
});

test('totals wait for their cards, and the shoe counts down', async ({ page }) => {
  await seed(page, ['10', '9', '7', '10', '2', '5'], { speed: 'slow', countTrainer: true });
  const score = page.locator('.player-hand .score');
  await page.getByRole('button', { name: 'Deal me in' }).click();
  await expect(score).toHaveText('—');
  await expect(score).toHaveText('10');
  await expect(score).toHaveText('17');
  await expect(page.getByRole('img', { name: '6-deck shoe: 308 of 312 cards left' })).toBeVisible();
  await expect(page.getByLabel('Hi-Lo count')).toContainText('Running');
  await expect(page.locator('.player-hand .playing-card').first()).toHaveAccessibleName(
    '10 of hearts',
  );
  expect(await page.locator('.card-face').first().innerText()).not.toMatch(/[♠♥♦♣]/);
  await page.getByRole('button', { name: 'Hit', exact: true }).click();
  await expect(score).toHaveText('17'); // The third card is still on its way.
  await expect(score).toHaveText('19');
});

test('eight decks, look and Vietnamese are available from settings', async ({ page }) => {
  await seed(page, []);
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('combobox', { name: 'Decks in the shoe' }).selectOption('8');
  await page.getByRole('radio', { name: 'Midnight' }).check();
  await page.getByRole('radio', { name: 'Ruby' }).check();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('vi');
  await expect(page.getByRole('dialog', { name: 'Cài đặt bàn chơi' })).toBeVisible();
  expect(
    await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.getByRole('button', { name: 'Đóng' }).click();
  await expect(page.locator('.app')).toHaveClass(/felt-midnight back-ruby/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.getByRole('button', { name: 'Chia bài' }).click();
  await expect(page.getByRole('img', { name: /Hộp 8 bộ bài: còn 412\/416 lá/ })).toBeVisible();
  await page.getByRole('button', { name: 'Tắt tiếng' }).click();
  await expect(page.getByRole('button', { name: 'Bật tiếng' })).toBeVisible();
});

test('a second tab follows the active one instead of overwriting it', async ({ page }) => {
  await seed(page, ['10', '6', '9', '10', '8']);
  const idle = await page.context().newPage();
  await idle.addInitScript(() => (document.hasFocus = () => false));
  await idle.goto(URL);
  await page.bringToFront();
  await page.getByRole('button', { name: 'Deal me in' }).click();
  await expect(page.getByRole('button', { name: 'Stand', exact: true })).toBeEnabled();
  await expect(idle.locator('.app')).toHaveAttribute('data-phase', 'player');
  await page.getByRole('button', { name: 'Stand', exact: true }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled');
  const final = await saved(page);
  await expect(idle.locator('.bankroll strong')).toHaveText(final.balance.toLocaleString('en-US'));
  expect(await saved(page)).toEqual(final);
});

test('the table opens offline after one visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only.');
  await page.goto(URL);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const cache = await caches.open('noir-club-v1');
        return (await cache.keys()).filter((r) => /index-.*\.(js|css)$/.test(r.url)).length;
      }),
    )
    .toBe(2);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Deal me in' })).toBeVisible();
});
