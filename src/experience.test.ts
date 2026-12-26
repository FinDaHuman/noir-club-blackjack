import { afterEach, describe, expect, it } from 'vitest';
import { browserChrome } from './browser';
import { chipStack } from './components/Chips';
import {
  credits,
  cutCard,
  hiLo,
  makeShoe,
  maxBet,
  newGame,
  reducer,
  type Card,
  type Game,
} from './game';
import { setLanguage, t, tSituation, tx } from './i18n';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';
import { advise } from './strategy';
import { vi } from './vi';

const sources = import.meta.glob('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const cards = (...ranks: string[]): Card[] =>
  ranks.map((rank, i) => ({ id: `t-${i}`, rank, suit: 'spades' }));

describe('mobile browser chrome', () => {
  const gx =
    'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 OPX/2.6';
  it('makes the page scrollable and reserves space in Opera GX', () => {
    expect(browserChrome(gx, true, false)).toEqual({ scrollable: true, floatingMenu: true });
  });
  it('still lets the bars collapse when Android hides the Opera name', () => {
    expect(browserChrome(gx.replace(' OPX/2.6', ''), true, false)).toEqual({
      scrollable: true,
      floatingMenu: false,
    });
  });
  it('leaves installed apps, iPhone Safari and desktops alone', () => {
    const none = { scrollable: false, floatingMenu: false };
    expect(browserChrome(gx, true, true)).toEqual(none);
    expect(browserChrome('Mozilla/5.0 (iPhone) Version/17.0 Safari/604.1', true, false)).toEqual(
      none,
    );
    expect(browserChrome('Mozilla/5.0 (Windows NT 10.0) Chrome/130 OPR/115', true, false)).toEqual(
      none,
    );
  });
});

describe('custom wagers', () => {
  it('accepts any whole number inside the limits', () => {
    const bet = (amount: number) => reducer(newGame(), { type: 'BET', amount }).bet;
    expect([137, 11, 499, 9, 501].map(bet)).toEqual([137, 11, 499, 10, 500]);
    expect(maxBet({ ...newGame(), balance: 123.5 })).toBe(123);
  });
  it('keeps every payout exact for an odd wager', () => {
    let game = newGame([...cards('A', '9', 'K', '7'), ...makeShoe()]);
    game = reducer(game, { type: 'BET', amount: 33 });
    game = reducer(reducer(game, { type: 'DEAL' }), { type: 'READY' });
    expect(game.phase).toBe('settled');
    expect(game.balance).toBe(2549.5);
  });
  it('draws a wager with matching chips', () => {
    expect(chipStack(137, 9)).toEqual([100, 25, 10, 1, 1]);
  });
});

describe('the shoe', () => {
  it('changes size only on a new deal and keeps the same penetration', () => {
    expect([4, 6, 8].map(cutCard)).toEqual([53, 80, 107]);
    const game = reducer(newGame(), { type: 'DEAL', decks: 8 });
    expect(game.decks).toBe(8);
    expect(game.shoe).toHaveLength(412);
    expect(game.message).toContain('shuffled');
    const next = reducer({ ...game, phase: 'settled' }, { type: 'DEAL', decks: 8 });
    expect(next.shoe).toHaveLength(408);
    expect(next.message).not.toContain('shuffled');
  });
  it('shuffles below the cut card', () => {
    const at = (n: number) => reducer(newGame(makeShoe().slice(0, n)), { type: 'DEAL' });
    expect(at(80).shoe).toHaveLength(76);
    expect(at(79).shoe).toHaveLength(308);
  });
  it('counts Hi-Lo without revealing the hole card', () => {
    const shoe = makeShoe();
    const take = (rank: string) =>
      shoe.splice(
        shoe.findIndex((c) => c.rank === rank),
        1,
      )[0];
    const game: Game = {
      ...newGame(shoe),
      phase: 'player',
      dealer: [take('6'), take('K')],
      hands: [{ cards: [take('5'), take('9')], bet: 10, stood: false, split: false }],
    };
    expect(hiLo(newGame()).running).toBe(0);
    expect(hiLo(game).running).toBe(2);
    expect(hiLo({ ...game, phase: 'settled' }).running).toBe(1);
    expect(hiLo(game).trueCount).toBeCloseTo(2 / (309 / 52));
  });
});

describe('preferences', () => {
  it('ignores unknown choices', () => {
    const odd = { decks: 2, felt: 'neon', language: 'fr', menuSpace: 1, muted: 'yes' };
    expect(normalizeSettings(odd)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ decks: 8, felt: 'midnight', language: 'vi' })).toMatchObject({
      decks: 8,
      felt: 'midnight',
      language: 'vi',
    });
  });
});

describe('Vietnamese', () => {
  afterEach(() => setLanguage('en'));
  it('translates every literal passed to t()', () => {
    const missing = Object.entries(sources)
      .filter(([file]) => !file.includes('.test.'))
      .flatMap(([, code]) => [...code.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
      .filter((key) => !(key in vi));
    expect(missing).toEqual([]);
  });
  it('keeps the same placeholders', () => {
    const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.entries(vi).filter(([en, text]) => holes(en) !== holes(text))).toEqual([]);
  });
  it('translates stored messages and every strategy reason', () => {
    setLanguage('vi');
    expect(tx('Your turn · hand 2')).toBe('Lượt bạn · tay 2');
    expect(tSituation('Hand 1 · 10♠ 2♠ (12) vs 6♠')).toBe('Tay 1 · 10♠ 2♠ (12) gặp 6♠');
    expect(tSituation('A♠ 6♠ (soft 17) vs 6♠')).toBe('A♠ 6♠ (17 mềm) gặp 6♠');
    expect(credits(2500.5)).toBe('2.500,5');
    const messages = [
      ...sources['./game.ts'].matchAll(/^.*(?:'([A-Z][^'\n]*[.?…])'|(Dealer’s turn))/gm),
    ]
      .map((m) => m[1] ?? m[2])
      .filter((m) => !m.startsWith('Shoe exhausted'));
    expect(messages.length).toBeGreaterThan(15);
    const reasons = (['hard', 'soft', 'pair'] as const).flatMap((kind) =>
      Array.from({ length: 21 }, (_, n) => n + (kind === 'hard' ? 4 : kind === 'soft' ? 12 : 2))
        .filter((n) => (kind === 'pair' ? n <= 11 : n <= 21))
        .flatMap((n) =>
          [2, 6, 7, 10, 11].flatMap((dealer) =>
            [true, false].map(
              (on) => advise(kind, n, dealer, { double: on, split: on, surrender: on }).reason,
            ),
          ),
        ),
    );
    for (const text of [...messages, ...reasons])
      for (const sentence of vi[text] ? [text] : text.split(/(?<=[.?]) /))
        expect(vi, sentence).toHaveProperty([sentence]);
    expect(t('Hit')).toBe('Rút');
  });
});
