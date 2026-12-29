import { useState } from 'react';
import { BookOpen, ArrowUpRight } from 'lucide-react';
import { currentAdvice, MAX_HANDS, type Game } from '../game';
import { advise, cardName, chartMove, DEALER_CARDS, MOVE_NAMES, type HandKind } from '../strategy';
import { t, tx } from '../i18n';
import { Dialog } from './Dialog';

const kinds: { kind: HandKind; title: string; note: string; values: number[] }[] = [
  {
    kind: 'hard',
    title: 'Hard totals',
    note: 'No Ace counted as 11. Check pairs first.',
    values: Array.from({ length: 18 }, (_, i) => i + 4),
  },
  {
    kind: 'soft',
    title: 'Soft totals',
    note: 'An Ace counted as 11. Soft 18 can still need a hit.',
    values: Array.from({ length: 10 }, (_, i) => i + 12),
  },
  {
    kind: 'pair',
    title: 'Pairs',
    note: 'Two cards of equal value, including mixed ten-value cards. Read this table before the totals.',
    values: Array.from({ length: 10 }, (_, i) => i + 2),
  },
];
function handName(kind: HandKind, n: number) {
  return kind === 'pair'
    ? `${cardName(n)}, ${cardName(n)}`
    : kind === 'soft'
      ? `${n} (A + ${n === 12 ? 'A' : n - 11})`
      : String(n);
}
export function Strategy({ game, close }: { game: Game; close: () => void }) {
  const [kind, setKind] = useState<HandKind>('hard');
  const [total, setTotal] = useState(16);
  const [dealer, setDealer] = useState(10);
  const [stage, setStage] = useState<'original' | 'split' | 'hit'>('original');
  const [funds, setFunds] = useState(true);
  const [hands, setHands] = useState(2);
  const forcedAces =
    stage === 'split' && ((kind === 'pair' && total === 11) || (kind === 'soft' && total === 12));
  const selected = kinds.find((k) => k.kind === kind)!;
  const advice = advise(kind, total, dealer, {
    double: funds && stage !== 'hit',
    split:
      funds && (stage === 'original' || (stage === 'split' && hands < MAX_HANDS && !forcedAces)),
    surrender: stage === 'original',
  });
  const live = currentAdvice(game);
  const rows = kind === 'hard' ? [8, 9, 10, 11, 12, 13, 14, 15, 16, 17] : selected.values;
  const selectedRow = kind === 'hard' ? Math.min(17, Math.max(8, total)) : total;
  return (
    <Dialog title={t('The strategy room')} close={close} wide>
      <div className="strategy-intro">
        <BookOpen size={25} />
        <div>
          <span className="eyeline">{t('Learn the next move')}</span>
          <p>{t('4–8 decks · dealer stands on soft 17 · double after split · late surrender')}</p>
        </div>
      </div>
      {live && (
        <section className="live-advice" aria-label={t('Advice for your current hand')}>
          <span className="eyeline">{t('Your current hand')}</span>
          <h3>{t(live.name)}</h3>
          <p>{tx(live.reason)}</p>
        </section>
      )}
      <ol className="strategy-order">
        <li>{t('A pair? Read the pairs table.')}</li>
        <li>{t('An Ace counted as 11? Read soft totals.')}</li>
        <li>{t('Anything else is a hard total.')}</li>
      </ol>
      <section className="strategy-finder" aria-labelledby="finder-title">
        <h3 id="finder-title">{t('Explore a situation')}</h3>
        <div className="strategy-tabs" aria-label={t('Hand category')}>
          {kinds.map((k) => (
            <button
              key={k.kind}
              aria-pressed={kind === k.kind}
              onClick={() => {
                setKind(k.kind);
                if (k.kind === 'pair' && stage === 'hit') setStage('original');
                setTotal(k.kind === 'pair' ? 8 : k.kind === 'soft' ? 18 : 16);
              }}
            >
              {t(k.title)}
            </button>
          ))}
        </div>
        <p className="strategy-note">{tx(selected.note)}</p>
        <div className="strategy-inputs">
          <label>
            {t('Your hand')}
            <select value={total} onChange={(e) => setTotal(Number(e.target.value))}>
              {selected.values.map((n) => (
                <option key={n} value={n}>
                  {handName(kind, n)}
                </option>
              ))}
            </select>
          </label>
          {stage === 'split' && (
            <label>
              {t('Hands on the table')}
              <select value={hands} onChange={(e) => setHands(Number(e.target.value))}>
                <option value={2}>{t('2 hands')}</option>
                <option value={3}>{t('3 hands')}</option>
                <option value={4}>{t('4 hands (split limit)')}</option>
              </select>
            </label>
          )}
          <label>
            {t('Dealer upcard')}
            <select value={dealer} onChange={(e) => setDealer(Number(e.target.value))}>
              {DEALER_CARDS.map((n) => (
                <option key={n} value={n}>
                  {n === 10 ? '10 / J / Q / K' : cardName(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Hand stage')}
            <select value={stage} onChange={(e) => setStage(e.target.value as typeof stage)}>
              <option value="original">{t('Original two cards')}</option>
              <option value="split">{t('Two cards after a split')}</option>
              {kind !== 'pair' && <option value="hit">{t('After a hit (3+ cards)')}</option>}
            </select>
          </label>
        </div>
        <div className="strategy-options">
          <label>
            <input type="checkbox" checked={funds} onChange={(e) => setFunds(e.target.checked)} />{' '}
            {t('Credits for double / split')}
          </label>
        </div>
        <div className={`strategy-answer move-${advice.move}`} role="status">
          <span className="eyeline">{t('Recommended play')}</span>
          <h3>{t(forcedAces ? 'One card only' : advice.name)}</h3>
          <p>
            {forcedAces
              ? t('Split Aces receive exactly one card each. The hand finishes by itself.')
              : tx(advice.reason)}
          </p>
        </div>
      </section>
      <section
        className="strategy-chart"
        aria-label={t('{title} strategy chart', { title: t(selected.title) })}
      >
        <h3>
          {t(selected.title)} <span>{t('Dealer upcard')} →</span>
        </h3>
        <p className="strategy-note">{t('Tap any cell to see why.')}</p>
        <div className="strategy-legend">
          {Object.entries(MOVE_NAMES).map(([code, name]) => (
            <span key={code}>
              <b className={`move-${code}`}>{code}</b>
              {t(name)}
            </span>
          ))}
        </div>
        <div
          className="strategy-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('Scrollable strategy table')}
        >
          <table>
            <caption>{t(selected.title)} · 4–8 decks, S17, DAS, LS</caption>
            <thead>
              <tr>
                <th scope="col">{t('You')} ↓</th>
                {DEALER_CARDS.map((n) => (
                  <th scope="col" key={n}>
                    {cardName(n)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((n) => (
                <tr key={n}>
                  <th scope="row">
                    {kind === 'hard' && n === 8
                      ? '4–8'
                      : kind === 'hard' && n === 17
                        ? '17–21'
                        : handName(kind, n)}
                  </th>
                  {DEALER_CARDS.map((d) => {
                    const move = chartMove(kind, n, d);
                    return (
                      <td key={d}>
                        <button
                          className={`strategy-cell move-${move} ${selectedRow === n && dealer === d ? 'selected-cell' : ''}`}
                          aria-label={t('{kind} {hand} versus {dealer}: {move}', {
                            kind: t(kind),
                            hand: handName(kind, n),
                            dealer: cardName(d),
                            move: t(MOVE_NAMES[move]),
                          })}
                          aria-pressed={selectedRow === n && dealer === d}
                          onClick={() => {
                            setTotal(n);
                            setDealer(d);
                          }}
                        >
                          {move}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="strategy-lessons">
        <section>
          <h3>{t('Know when to surrender')}</h3>
          <p>
            {t(
              'Hard 15 against 10, and hard 16 against 9, 10 or Ace. Split 8,8 instead when you can.',
            )}
          </p>
        </section>
        <section>
          <h3>{t('Skip the insurance')}</h3>
          <p>
            {t(
              'It is a separate bet that loses more often than it pays, even when you hold blackjack.',
            )}
          </p>
        </section>
        <section>
          <h3>{t('After a split')}</h3>
          <p>
            {t(
              'Play one hand at a time, left to right. You may double or split again, up to four hands. Aces get one card each.',
            )}
          </p>
        </section>
      </div>
      <p className="strategy-source">
        {t('Reference')}:{' '}
        <a
          href="https://wizardofodds.com/games/blackjack/strategy/calculator/"
          target="_blank"
          rel="noreferrer"
        >
          Wizard of Odds <ArrowUpRight size={13} />
        </a>
        . {t('Good strategy improves your odds. It never guarantees a win.')}
      </p>
    </Dialog>
  );
}
