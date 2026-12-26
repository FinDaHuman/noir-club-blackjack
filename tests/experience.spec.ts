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
  await page.getByRole('button', { name: 'Tắt loa' }).click();
  await expect(page.getByRole('button', { name: 'Bật loa' })).toBeVisible();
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
  await expect(idle.locator('.hand-result')).toBeVisible(); // It keeps showing the result.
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

const card = (rank: string, i: number): Card => ({ id: `x-${rank}-${i}`, rank, suit: 'spades' });
async function table(page: Page, patch: Partial<Game>, settings: Partial<Settings> = {}) {
  await page.addInitScript(
    ([key, game, settingsKey, prefs]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, game);
      if (!localStorage.getItem(settingsKey)) localStorage.setItem(settingsKey, prefs);
    },
    [
      KEY,
      JSON.stringify({ ...newGame(), ...patch }),
      SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }),
    ],
  );
  await page.goto(URL);
  await expect(page.locator('.app')).toBeVisible();
}
const hand = (ranks: string[], split = false) => ({
  cards: ranks.map(card),
  bet: 50,
  stood: false,
  split,
});
const inPlay: Partial<Game> = {
  phase: 'player',
  balance: 2450,
  dealer: [card('6', 8), card('10', 9)],
  hands: [hand(['9', '7'])],
};

test('a second tap on Surrender never stakes a new round', async ({ browser }) => {
  const context = await phone(browser, { userAgent: OPERA_GX });
  const page = await context.newPage();
  await table(page, inPlay);
  const box = (await page.getByRole('button', { name: 'Surrender', exact: true }).boundingBox())!;
  const point = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...point);
  await page.waitForTimeout(150);
  await page.touchscreen.tap(...point);
  await page.waitForTimeout(150);
  expect(await saved(page)).toMatchObject({ phase: 'settled', balance: 2475 });
  await page.getByRole('button', { name: 'Deal again' }).tap(); // Available again shortly after.
  await expect(page.locator('.app')).not.toHaveAttribute('data-phase', 'settled');
  await context.close();
});

test('a mistyped bet is flagged and never staked', async ({ page }) => {
  await table(page, {});
  const bet = page.locator('#wager');
  for (const wrong of ['5000', '7', '0', '-20', '12.5']) {
    await bet.fill(wrong);
    await page.getByRole('button', { name: 'Deal me in' }).click();
    await expect(page.getByText('Choose a bet from 10 to 500')).toBeVisible();
    await expect(bet).toHaveAttribute('aria-invalid', 'true');
    expect(await saved(page)).toMatchObject({ phase: 'betting', bet: 50, balance: 2500 });
  }
  await page.getByRole('button', { name: 'Bet 50 credits' }).click();
  await expect(bet).toHaveValue('50');
  await bet.fill('60');
  await page.getByRole('button', { name: 'Deal me in' }).click();
  await expect.poll(async () => (await saved(page)).bet).toBe(60);
  await expect(page.locator('.app')).not.toHaveAttribute('data-phase', 'betting');
});

test('Space deals after a chip or a closed panel', async ({ page }) => {
  for (const prepare of [
    () => page.getByRole('button', { name: 'Bet 100 credits' }).click(),
    async () => {
      await page.getByRole('button', { name: 'Rules', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    },
  ]) {
    await page.goto(URL);
    await page.evaluate((key) => localStorage.removeItem(key), KEY);
    await page.reload();
    await prepare();
    await page.keyboard.press('Space');
    await expect(page.locator('.app')).not.toHaveAttribute('data-phase', 'betting');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('the on-screen keyboard does not release the space for the browser menu', async ({
  browser,
}) => {
  const context = await phone(browser, { userAgent: OPERA_GX });
  const page = await context.newPage();
  await table(page, {});
  await page.evaluate(() => scrollTo(0, 100));
  for (const height of [420, 708]) {
    await page.setViewportSize({ width: 360, height });
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.browser-gap')).toBeVisible();
  // The same holds for a page that first loads while the keyboard is open.
  await page.setViewportSize({ width: 360, height: 420 });
  await page.reload();
  await page.setViewportSize({ width: 360, height: 708 });
  await page.evaluate(() => scrollTo(0, 100));
  await page.waitForTimeout(150);
  await expect(page.locator('.browser-gap')).toBeVisible();
  await context.close();
});

for (const [width, height] of [
  [780, 304],
  [780, 280],
  [568, 280],
  [844, 390],
])
  test(`Opera GX sideways ${width}x${height}: nothing overlaps or hides under the menu`, async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const coach = { strategyHints: true, liveFeedback: true };
    const four = { ...inPlay, hands: Array.from({ length: 4 }, () => hand(['3', '9'], true)) };
    const states: [Partial<Game>, Partial<Settings>][] = [
      [{}, {}],
      [{}, coach],
      [inPlay, {}],
      [four, coach],
      [{ ...inPlay, phase: 'insurance', dealer: [card('A', 8), card('5', 9)] }, coach],
      [
        {
          ...inPlay,
          phase: 'dealer',
          dealer: [card('10', 8), card('9', 9)],
          hands: [{ ...hand(['9', '7']), stood: true }],
        },
        {},
      ],
    ];
    for (const [patch, settings] of states) {
      const context = await phone(browser, { userAgent: OPERA_GX, viewport: { width, height } });
      const page = await context.newPage();
      await table(page, patch, { ...settings, reducedMotion: true });
      if (patch.phase === 'dealer')
        await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled');
      const problems = await page.evaluate(() => {
        const rects = (selector: string) =>
          [...document.querySelectorAll(selector)]
            .filter((el) => el.getClientRects().length)
            .map((el) => [el.className, el.getBoundingClientRect()] as const);
        const hit = (a: DOMRect | typeof menu, b: DOMRect | typeof menu) =>
          a.left < b.right - 1 &&
          a.right > b.left + 1 &&
          a.top < b.bottom - 1 &&
          a.bottom > b.top + 1;
        const menu = {
          left: innerWidth / 2 - 27,
          right: innerWidth / 2 + 27,
          top: innerHeight - 71,
          bottom: innerHeight - 18,
        };
        const top = rects('.topbar')[0][1].bottom;
        const deck = rects('.control-deck')[0][1].top;
        const messages = rects('.table-message > *').map(([, r]) => r);
        const found: string[] = [];
        for (const [name, r] of rects('.playing-card, .hand-label, .hand-result, .bet-spot'))
          if (r.top < top - 1 || r.bottom > deck + 1 || messages.some((m) => hit(r, m)))
            found.push(`table: ${name}`);
        for (const [name, r] of rects('.app button, .app input'))
          if (hit(r, menu) || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
            found.push(`control: ${name}`);
        const controls = rects('.control-deck button, .control-deck input, .bankroll > div');
        controls.forEach(([a, r], i) =>
          controls.slice(i + 1).forEach(([b, other]) => hit(r, other) && found.push(`${a} / ${b}`)),
        );
        return found;
      });
      expect(problems, JSON.stringify(patch).slice(0, 60)).toEqual([]);
      await context.close();
    }
  });

test('English is the default and one button switches the language', async ({ browser }) => {
  const context = await phone(browser, { locale: 'vi-VN' });
  const page = await context.newPage();
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'Deal me in' })).toBeVisible();
  await page.getByRole('button', { name: 'Chuyển sang tiếng Việt' }).tap();
  await expect(page.getByRole('button', { name: 'Chia bài' })).toBeVisible();
  await expect(page.locator('.bankroll strong')).toHaveText('2.500');
  // No label in the header is cut off or runs into its neighbour.
  expect(
    await page
      .locator('.nav-button')
      .evaluateAll((all) =>
        all
          .filter((el) => el.getClientRects().length)
          .every(
            (el) =>
              el.scrollWidth <= el.clientWidth + 1 &&
              el.getBoundingClientRect().right <= innerWidth,
          ),
      ),
  ).toBe(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.getByRole('button', { name: 'Switch to English' }).tap();
  await expect(page.getByRole('button', { name: 'Deal me in' })).toBeVisible();
  await context.close();
});

test('an update cut short leaves the saved offline version working', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only.');
  const cached = () =>
    page.evaluate(
      async () => (await (await caches.match('./', { ignoreVary: true }))?.text()) ?? '',
    );
  await page.goto(URL);
  await expect.poll(cached).toContain('/assets/index-');
  const before = await cached();
  // A new release whose script never arrives.
  await context.route(/localhost:\d+\/(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/index-[\w-]+\.js/, 'index-NEWBUILD.js');
    await route.fulfill({ response, body });
  });
  await context.route(/NEWBUILD/, (route) => route.abort());
  await page.reload();
  await page.waitForTimeout(800);
  expect(await cached()).toBe(before);
  await context.unrouteAll();
  await context.setOffline(true);
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'Deal me in' })).toBeVisible();
});

test('a second tap where a sheet closed does nothing', async ({ browser }) => {
  const context = await phone(browser);
  const page = await context.newPage();
  await table(page, inPlay, { strategyHints: true });
  const twice = async (name: string) => {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
    const point = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.touchscreen.tap(...point);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(...point);
    await page.waitForTimeout(150);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  await page.getByRole('button', { name: 'Show strategy hint' }).tap();
  await page.waitForTimeout(300);
  await twice('Back to my hand');
  expect(await saved(page)).toMatchObject({ phase: 'player', hands: [{ cards: { length: 2 } }] });
  await page.getByRole('button', { name: 'Surrender', exact: true }).tap();
  await page.locator('#wager').tap();
  await page.waitForTimeout(300);
  await twice('Bet 50');
  expect(await saved(page)).toMatchObject({ phase: 'settled', balance: 2475 });
  await context.close();
});

test('the bet pad takes typing at once, and its deal clears the last verdict', async ({ page }) => {
  await table(page, { ...inPlay, accuracy: { version: 1, decisions: [] } }, { liveFeedback: true });
  await page.getByRole('button', { name: 'Stand', exact: true }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled');
  await expect(page.locator('.decision-feedback')).toBeVisible();
  await page.locator('#wager').dispatchEvent('pointerdown', { pointerType: 'touch' });
  await page.locator('#wager').dispatchEvent('click');
  await page.keyboard.type('137');
  await expect(page.getByRole('textbox', { name: 'Exact bet' })).toHaveValue('137');
  await page.getByRole('button', { name: 'Bet & deal' }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'dealing');
  await expect(page.locator('.decision-feedback')).toHaveCount(0);
  expect((await saved(page)).bet).toBe(137);
});

test('a tab that follows another closes dialogs about the old hand', async ({ page }) => {
  await table(page, { ...inPlay, balance: 5 }, { strategyHints: true });
  const errors: string[] = [];
  for (const open of ['Double', 'Show strategy hint']) {
    const idle = await page.context().newPage();
    idle.on('pageerror', (e) => errors.push(e.message));
    await idle.addInitScript(() => (document.hasFocus = () => false));
    await idle.goto(URL);
    const before = await saved(page);
    await idle.getByRole('button', { name: open, exact: true }).click();
    await expect(idle.getByRole('dialog')).toBeVisible();
    // The other tab finished the round and refilled.
    await page.evaluate(
      ([key, game]) => localStorage.setItem(key, game),
      [
        KEY,
        JSON.stringify({
          ...before,
          phase: 'betting',
          balance: 2505,
          hands: [],
          dealer: [],
          accuracy: null,
        }),
      ],
    );
    await expect(idle.getByRole('dialog')).toHaveCount(0);
    await idle.getByRole('button', { name: 'Deal me in' }).click();
    await expect(idle.locator('.app')).toHaveAttribute('data-phase', /insurance|player|settled/);
    await idle.close();
    await page.evaluate(
      ([key, game]) => localStorage.setItem(key, game),
      [KEY, JSON.stringify(before)],
    );
  }
  expect(errors).toEqual([]);
});

test('opening a second tab leaves the first one alone', async ({ page }) => {
  await page.addInitScript(() => (document.hasFocus = () => false));
  await table(page, inPlay);
  await page.getByRole('button', { name: 'Surrender', exact: true }).click();
  await expect(page.locator('.hand-result')).toHaveText('SURRENDER');
  const second = await page.context().newPage();
  await second.goto(URL);
  await expect(second.getByRole('button', { name: 'Deal me in' })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator('.hand-result')).toHaveText('SURRENDER');
});

test('a phone without full screen gets its answer inside Settings', async ({ browser }) => {
  const context = await phone(browser);
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined });
  });
  await page.goto(URL);
  await page.getByRole('button', { name: 'Open settings' }).tap();
  await page.getByRole('button', { name: 'Full screen on / off' }).tap();
  const answer = page.getByRole('dialog').getByText('Add Noir Club to your Home Screen');
  await expect(answer).toBeInViewport();
  await context.close();
});

test('the outcome waits for the face-down card to turn', async ({ page }) => {
  await table(
    page,
    { ...inPlay, phase: 'peeking', dealer: [card('A', 8), card('K', 9)] },
    { speed: 'slow' },
  );
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled');
  await expect(page.locator('.table-message')).toHaveText('Dealer reveals…');
  await expect(page.locator('.session dd').first()).toHaveText('0');
  await expect(page.locator('.hand-result')).toHaveCount(0);
  await expect(page.locator('.hand-result')).toHaveText('LOSS');
  await expect(page.locator('.dealer-hand .card-back')).toHaveCount(0);
});

for (const [width, height] of [
  [740, 360],
  [844, 412],
  [701, 500],
])
  test(`four hands and the counting trainer fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await table(
      page,
      {
        ...inPlay,
        hands: [
          hand(['A', '3'], true),
          hand(['10', '9'], true),
          hand(['A', '2', '4'], true),
          { ...hand(['8'], true) },
        ],
      },
      { countTrainer: true, liveFeedback: true, reducedMotion: true },
    );
    const collisions = await page.evaluate(() => {
      const items = [
        ...document.querySelectorAll(
          '.hand-label > *, .hand-status > *, .table-message > *, .shoe-text, .count-trainer',
        ),
      ]
        .filter((el) => el.getClientRects().length)
        .map((el) => [el.textContent, el.getBoundingClientRect()] as const);
      return items.flatMap(([a, r], i) =>
        items
          .slice(i + 1)
          .filter(
            ([, o]) =>
              r.left < o.right - 1 &&
              r.right > o.left + 1 &&
              r.top < o.bottom - 1 &&
              r.bottom > o.top + 1,
          )
          .map(([b]) => `${a} / ${b}`),
      );
    });
    expect(collisions).toEqual([]);
  });

test('a tab that slept picks up the newer game before it can overwrite it', async ({
  page,
  browserName,
}) => {
  const played = (game: Game): Game => ({
    ...game,
    balance: 2550,
    stats: { ...game.stats, rounds: 1, hands: 1, wins: 1, net: 50, wagered: 50 },
  });
  const other = await page.context().newPage();
  const write = async (change: (game: Game) => Game) => {
    const next = JSON.stringify(change(await saved(other)));
    await other.evaluate(([key, game]) => localStorage.setItem(key, game), [KEY, next]);
  };
  await table(page, {});
  await other.goto(URL);
  // The sleeping tab never hears about the round played in the other one.
  await page.evaluate(() =>
    addEventListener('storage', (e) => e.stopImmediatePropagation(), { capture: true }),
  );
  await write(played);
  await page.getByRole('button', { name: 'Bet 100 credits' }).click();
  await expect(page.locator('.bankroll strong')).toHaveText('2,550');
  expect(await saved(page)).toMatchObject({ balance: 2550, stats: { rounds: 1 } });
  await page.getByRole('button', { name: 'Bet 100 credits' }).click();
  await expect.poll(async () => (await saved(page)).bet).toBe(100);
  expect((await saved(page)).balance).toBe(2550);

  // Leaving by a link and coming back with Back.
  await page.goto('about:blank');
  await write((game) => ({ ...game, balance: 2600 }));
  await page.goBack();
  await expect(page.locator('.bankroll strong')).toHaveText('2,600');

  if (browserName !== 'chromium') return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await write((game) => ({ ...game, balance: 2650 }));
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await page.bringToFront();
  await page.getByRole('button', { name: 'Bet 25 credits' }).click();
  await expect(page.locator('.bankroll strong')).toHaveText('2,650');
  expect((await saved(page)).balance).toBe(2650);
});

test('a new round cannot start before the last outcome has shown', async ({ page }) => {
  await table(
    page,
    {
      ...inPlay,
      phase: 'peeking',
      dealer: [card('K', 8), card('9', 9)],
      hands: [hand(['A', 'K'])],
    },
    { speed: 'slow' },
  );
  await page.evaluate(() => {
    const early: string[] = [];
    (window as any).__early = early;
    let settledAt = 0;
    const watch = () => {
      const phase = document.querySelector('.app')!.getAttribute('data-phase');
      if (phase === 'settled') {
        settledAt ||= performance.now();
        const shown = document.querySelector('.hand-result');
        if (!shown && document.querySelector('.control-deck.is-betting'))
          early.push('betting controls');
        if (!shown && document.querySelector('.bankroll strong')!.textContent !== '2,450')
          early.push('bankroll');
      } else if (settledAt) return void early.push(`next round: ${phase}`);
      if (!document.querySelector('.hand-result')) requestAnimationFrame(watch);
    };
    watch();
  });
  await expect(page.locator('.app')).toHaveAttribute('data-phase', 'settled');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
  }
  await expect(page.locator('.hand-result')).toHaveText('BLACKJACK');
  await expect(page.locator('.table-message')).toContainText('+75 credits');
  expect(await page.evaluate(() => (window as any).__early)).toEqual([]);
  await page.getByRole('button', { name: 'Deal again' }).click();
  await expect(page.locator('.app')).not.toHaveAttribute('data-phase', 'settled');
});

test('changing the dealing speed does not replay the last sound', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      (window as any).__notes++;
      return start.apply(this, args);
    };
  });
  await table(page, inPlay, { music: false, musicVolume: 0 });
  await page.getByRole('button', { name: 'Surrender', exact: true }).click();
  await expect(page.locator('.hand-result')).toHaveText('SURRENDER');
  await page.waitForTimeout(300);
  // The muted soundtrack keeps scheduling notes, so count the effect chimes alone.
  await page.evaluate(() => {
    (window as any).__chimes = 0;
    const set = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value')!;
    Object.defineProperty(AudioParam.prototype, 'value', {
      ...set,
      set(value: number) {
        if (value === 294 || value === 247) (window as any).__chimes++;
        set.set!.call(this, value);
      },
    });
  });
  await page.getByRole('button', { name: 'Open settings' }).click();
  const speed = page.getByRole('combobox', { name: 'Dealing speed' });
  await speed.selectOption('fast');
  await speed.selectOption('slow');
  await page.waitForTimeout(1300);
  expect(await page.evaluate(() => (window as any).__chimes)).toBe(0);
});

test('four-colour court cards are available offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only.');
  await table(page, {
    ...inPlay,
    dealer: [card('6', 8), card('10', 9)],
    hands: [
      {
        ...hand([]),
        cards: [
          { id: 'jd', rank: 'J', suit: 'diamonds' },
          { id: 'kc', rank: 'K', suit: 'clubs' },
        ],
      },
    ],
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const cache = await caches.open('noir-club-v1');
        return (await cache.keys()).filter((r) => /\/[JQK][SHDC]-.*\.svg$/.test(r.url)).length;
      }),
    )
    .toBeGreaterThanOrEqual(12);
  await page.waitForTimeout(500);
  await page.reload(); // The worker now controls the page.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('checkbox', { name: 'Four-colour suits' }).check();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  const loaded = await page.locator('.player-hand .card-face image').evaluateAll((images) =>
    Promise.all(
      images.map((image) => {
        const probe = new Image();
        probe.src = image.getAttribute('href')!;
        return probe.decode().then(
          () => true,
          () => false,
        );
      }),
    ),
  );
  expect(loaded).toEqual([true, true]);
});

test('a tapped chip lands on the betting spot, and stays put with reduced motion', async ({
  page,
}) => {
  await page.goto('./');
  // Counts every chip put in flight, however briefly it is on the page.
  await page.evaluate(() => {
    (window as any).__tossed = 0;
    new MutationObserver((changes) => {
      for (const change of changes)
        for (const node of change.addedNodes)
          if (node instanceof Element && node.matches('.chip-toss')) (window as any).__tossed++;
    }).observe(document.body, { childList: true });
  });
  const tossed = () => page.evaluate(() => (window as any).__tossed as number);
  await page.getByRole('button', { name: 'Bet 100 credits' }).click();
  await expect(page.locator('.bet-spot b')).toHaveText('100');
  expect(await tossed()).toBe(1);
  await expect(page.locator('.chip-toss')).toHaveCount(0);
  await expect(page.locator('.bet-spot .stacked-chip')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Bet 25 credits' }).click();
  await expect(page.locator('.bet-spot b')).toHaveText('25');
  expect(await tossed()).toBe(1);
});

test('a tossed chip stays readable, keeps moving and lands flat', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    // Freeze the toss as it starts, so that every moment of it can be measured.
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches('.chip-toss')) {
        animation.pause();
        (window as any).__toss = animation;
      }
      return animation;
    };
  });
  await page.getByRole('button', { name: 'Bet 25 credits' }).click();
  await page.waitForFunction(() => (window as any).__toss);
  const frames = await page.evaluate(() => {
    const toss = (window as any).__toss as Animation;
    const chip = document.querySelector('.chip-toss')!;
    const duration = Number(toss.effect!.getComputedTiming().duration);
    return Array.from({ length: 25 }, (_, i) => {
      toss.currentTime = (duration * i) / 25;
      const m = new DOMMatrix(getComputedStyle(chip).transform);
      return { x: m.e, y: m.f, turn: (Math.atan2(-m.c, m.a) * 180) / Math.PI };
    });
  });
  for (const frame of frames) expect(Math.abs(frame.turn)).toBeLessThan(20);
  expect(Math.abs(frames.at(-1)!.turn)).toBeLessThan(1);
  const travel = frames
    .slice(1)
    .map((frame, i) => Math.hypot(frame.x - frames[i].x, frame.y - frames[i].y));
  // It eases into the landing, but never hangs in the air on the way.
  expect(Math.min(...travel.slice(0, 18))).toBeGreaterThan(2);
  const opacity = () =>
    page.locator('.bet-spot .chip-stack').evaluate((el) => getComputedStyle(el).opacity);
  await page.waitForTimeout(600);
  expect(await opacity()).toBe('0');
  await page.evaluate(() => (window as any).__toss.finish());
  await expect(page.locator('.chip-toss')).toHaveCount(0);
  expect(await opacity()).toBe('1');
});
