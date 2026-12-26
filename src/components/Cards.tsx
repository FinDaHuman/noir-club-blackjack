import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { score, type Card, type Hand as HandType } from '../game';
import { t } from '../i18n';
import { Face } from './CardFace';
import { ChipStack } from './Chips';

export function PlayingCard({
  card,
  hidden,
  delay = 0,
  animate = true,
  peeking = false,
  speed = 1,
  reducedMotion = false,
  splitArrival = false,
  rotation = 0,
}: {
  card: Card;
  hidden?: boolean;
  delay?: number;
  animate?: boolean;
  peeking?: boolean;
  speed?: number;
  reducedMotion?: boolean;
  splitArrival?: boolean;
  rotation?: number;
}) {
  const [showBack, setShowBack] = useState(Boolean(hidden));
  const [flipping, setFlipping] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Start each card at the shoe, kept inside the table so nothing crosses the header or edges.
    const card = ref.current;
    const seat = card?.parentElement?.getBoundingClientRect();
    const shoe = document.querySelector('.shoe-box')?.getBoundingClientRect();
    const table = document.querySelector('.table')?.getBoundingClientRect();
    if (!card || !animate || splitArrival || !seat || !shoe?.width || !table) return;
    const margin = seat.height * 0.36;
    const x = Math.min(shoe.left + shoe.width / 2, table.right - margin);
    const y = Math.min(
      Math.max(shoe.top + shoe.height / 2, table.top + margin),
      table.bottom - margin,
    );
    const dx = x - (seat.left + seat.width / 2);
    const dy = y - (seat.top + seat.height / 2);
    // The seat is already rotated, so express the journey in its own axes.
    const a = (-rotation * Math.PI) / 180;
    card.style.setProperty('--from-x', `${dx * Math.cos(a) - dy * Math.sin(a)}px`);
    card.style.setProperty('--from-y', `${dx * Math.sin(a) + dy * Math.cos(a)}px`);
    // The journey is measured once, when the card is dealt.
  }, []);
  useEffect(() => {
    const nextHidden = Boolean(hidden);
    if (nextHidden === showBack || reducedMotion) {
      setShowBack(nextHidden);
      setFlipping(false);
      return;
    }
    setFlipping(true);
    const midpoint = setTimeout(() => setShowBack(nextHidden), 260 * speed);
    const end = setTimeout(() => setFlipping(false), 520 * speed);
    return () => {
      clearTimeout(midpoint);
      clearTimeout(end);
    };
    // showBack is the current animation face, not a reason to restart the reveal.
  }, [hidden, speed, reducedMotion]);
  return (
    <div
      ref={ref}
      className={`playing-card ${animate ? (splitArrival ? 'arriving split-arrival' : 'arriving') : ''}`}
      style={{ animationDelay: `${delay}ms` }}
      role="img"
      aria-label={hidden ? t('Face-down card') : `${t(card.rank)} ${t(`of ${card.suit}`)}`}
    >
      <div
        className={`card-flipper ${flipping ? 'is-flipping' : ''} ${peeking ? 'is-peeking' : ''}`}
      >
        {showBack ? <div className="card-back" /> : <Face card={card} />}
      </div>
    </div>
  );
}

/** Follows the cards: a total only changes once its card has landed or turned over. */
function useLanded(
  cards: Card[],
  hidden: boolean,
  options: {
    dealing: boolean;
    dealer: boolean;
    split: boolean;
    speed: number;
    reducedMotion: boolean;
  },
) {
  const { dealing, dealer, split, speed, reducedMotion } = options;
  const key = cards[0]?.id ?? '';
  const [state, setState] = useState({ key, count: dealing ? 0 : cards.length, hidden });
  const current = state.key === key;
  const count = current ? Math.min(state.count, cards.length) : dealing ? 0 : cards.length;
  const covered = current ? state.hidden : hidden;
  useEffect(() => {
    const landed = { key, count: cards.length, hidden };
    if (reducedMotion) {
      setState(landed);
      return;
    }
    if (dealing) {
      setState({ key, count: 0, hidden });
      const timers = cards.map((_, i) =>
        setTimeout(
          () => setState({ key, count: i + 1, hidden }),
          ((i * 2 + (dealer ? 1 : 0)) * 200 + 430) * speed,
        ),
      );
      return () => timers.forEach(clearTimeout);
    }
    if (count === cards.length && covered === hidden) {
      setState(landed);
      return;
    }
    const wait = covered !== hidden ? 280 : split ? 660 : 430;
    const timer = setTimeout(() => setState(landed), wait * speed);
    return () => clearTimeout(timer);
  }, [key, cards.length, hidden, dealing, speed, reducedMotion]);
  return { count, covered };
}

const RESULT_LABELS = {
  blackjack: 'BLACKJACK',
  win: 'WIN',
  loss: 'LOSS',
  push: 'PUSH',
  surrender: 'SURRENDER',
};
export function Hand({
  cards,
  label,
  bet = 0,
  hidden = false,
  active = false,
  result,
  dealing = false,
  dealer = false,
  preview = false,
  peeking = false,
  waiting = false,
  oneCardOnly = false,
  split = false,
  speed = 1,
  reducedMotion = false,
}: {
  cards: Card[];
  label: string;
  bet?: number;
  hidden?: boolean;
  active?: boolean;
  result?: HandType['result'];
  dealing?: boolean;
  dealer?: boolean;
  preview?: boolean;
  peeking?: boolean;
  waiting?: boolean;
  oneCardOnly?: boolean;
  split?: boolean;
  speed?: number;
  reducedMotion?: boolean;
}) {
  const landed = useLanded(cards, hidden, { dealing, dealer, split, speed, reducedMotion });
  const total = score(cards.slice(0, landed.covered ? Math.min(1, landed.count) : landed.count));
  const outcome =
    result === 'blackjack' || result === 'win'
      ? 'won'
      : result === 'loss' || result === 'surrender'
        ? 'lost'
        : '';
  return (
    <section
      className={`hand ${dealer ? 'dealer-hand' : 'player-hand'} ${active ? 'active' : ''} ${preview ? 'preview-hand' : ''} ${outcome} ${result === 'blackjack' ? 'natural' : ''}`}
      aria-label={label}
    >
      {dealer && (
        <div className="hand-label">
          <span>{label}</span>
          <b className={`score ${total.total > 21 ? 'busted' : ''}`}>
            {total.total || '—'}
            {landed.covered && landed.count > 0 ? ' + ?' : ''}
          </b>
        </div>
      )}
      <div className="card-fan" style={{ '--count': cards.length } as CSSProperties}>
        {cards.map((card, i) => {
          const rotation = cards.length <= 4 ? (i - (cards.length - 1) / 2) * (dealer ? 3 : 6) : 0;
          return (
            <div
              className="card-position"
              key={card.id}
              style={{ '--index': i, '--rotation': `${rotation}deg` } as CSSProperties}
            >
              <PlayingCard
                card={card}
                hidden={hidden && i === 1}
                peeking={peeking && i === 1}
                delay={dealing ? (i * 2 + (dealer ? 1 : 0)) * 200 * speed : 0}
                animate={!preview && !(split && i === 0)}
                splitArrival={split && i === 1}
                speed={speed}
                reducedMotion={reducedMotion}
                rotation={rotation}
              />
            </div>
          );
        })}
      </div>
      {!dealer && (
        <div className="hand-label">
          {bet > 0 && (
            <div className={`wager ${result ? `wager-${result}` : ''}`}>
              {/* A surrender leaves half the stake; the dealer sweeps up a losing one. */}
              <ChipStack amount={result === 'surrender' ? bet / 2 : bet} />
              {outcome === 'won' && (
                <ChipStack className="payout" amount={result === 'blackjack' ? bet * 1.5 : bet} />
              )}
            </div>
          )}
          <span>
            {label}
            {active && <i />}
          </span>
          <b className={`score ${total.total > 21 ? 'busted' : ''}`}>
            {waiting ? '—' : total.total || '—'}
            {!waiting && total.soft && total.total <= 21 && !preview && <small> {t('soft')}</small>}
          </b>
        </div>
      )}
      {!dealer && (
        <div className="hand-status">
          {result ? (
            <em className={`hand-result ${result}`}>
              {t(result === 'loss' && score(cards).total > 21 ? 'BUST' : RESULT_LABELS[result])}
            </em>
          ) : waiting ? (
            <span>{t('Waiting for card')}</span>
          ) : oneCardOnly ? (
            <span>{t('One card only')}</span>
          ) : null}
        </div>
      )}
    </section>
  );
}
