import type { CSSProperties } from 'react';
import { cutCard, hiLo, shoeSize, signed, type Game } from '../game';
import { t } from '../i18n';

/** The dealing shoe and discard tray, drawn to the cards that are really left. */
export function Shoe({ game, counting }: { game: Game; counting: boolean }) {
  const size = shoeSize(game.decks);
  const left = Math.min(size, game.shoe.length);
  const onTable = game.dealer.length + game.hands.reduce((n, h) => n + h.cards.length, 0);
  const discards = Math.max(0, size - left - onTable);
  const due = game.shoe.length < cutCard(game.decks);
  const count = hiLo(game);
  const settled = game.phase !== 'dealing';
  return (
    <>
      <div
        className={`shoe ${due ? 'due' : ''} ${game.phase === 'dealing' && game.message.startsWith('Fresh') ? 'shuffling' : ''}`}
        role="img"
        aria-label={t('{decks}-deck shoe: {left} of {size} cards left', {
          decks: game.decks,
          left,
          size,
        })}
        style={{ '--fill': left / size, '--cut': cutCard(game.decks) / size } as CSSProperties}
      >
        <div className="shoe-box">
          <span className="shoe-cards" />
          <span className="shoe-cut" />
        </div>
        <div className="shoe-text">
          <b>{left}</b>
          <small>{due ? t('Shuffle next') : t('{decks} decks', { decks: game.decks })}</small>
        </div>
      </div>
      <div
        className={`discards ${counting ? 'counting' : ''}`}
        role="img"
        aria-label={t('{count} cards in the discard tray', { count: discards })}
      >
        <div className="discard-box" style={{ '--fill': discards / size } as CSSProperties}>
          <span className="shoe-cards" />
        </div>
        <div className="shoe-text">
          <b>{discards}</b>
          <small>{t('Discards')}</small>
        </div>
      </div>
      {counting && (
        <div className="count-trainer" aria-label={t('Hi-Lo count')}>
          <span>
            {t('Running')} <b>{settled ? signed(count.running) || 0 : '…'}</b>
          </span>
          <span>
            {t('True')} <b>{settled ? signed(Math.round(count.trueCount * 10) / 10) : '…'}</b>
          </span>
        </div>
      )}
    </>
  );
}
