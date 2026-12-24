import { useState } from 'react';
import { Delete } from 'lucide-react';
import { credits, maxBet, MIN_BET, type Game } from '../game';
import { t } from '../i18n';
import { isTouch } from '../browser';
import { ChipStack } from './Chips';
import { Dialog } from './Dialog';

/** Any whole wager, typed or tapped, without summoning the system keyboard on phones. */
export function BetPad({
  game,
  confirm,
  close,
}: {
  game: Game;
  confirm: (amount: number, deal: boolean) => void;
  close: () => void;
}) {
  const [text, setText] = useState(String(game.bet));
  // The first digit replaces the old wager, like selecting it before typing.
  const [fresh, setFresh] = useState(true);
  const max = maxBet(game);
  const amount = Number(text || 0);
  const valid = amount >= MIN_BET && amount <= max;
  const set = (value: number) => {
    setText(String(Math.max(0, Math.min(max, Math.round(value)))));
    setFresh(true);
  };
  const digit = (d: string) => {
    setText((old) => (fresh ? d : old + d).replace(/^0+(?=\d)/, '').slice(0, 4));
    setFresh(false);
  };
  return (
    <Dialog
      title={t('Set your bet')}
      close={close}
      className={`bet-dialog ${isTouch() ? 'with-keys' : ''}`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) confirm(amount, false);
        }}
      >
        <div className={`bet-display ${valid ? '' : 'invalid'}`}>
          <ChipStack amount={amount} max={6} />
          <input
            aria-label={t('Exact bet')}
            aria-describedby="bet-limits"
            aria-invalid={!valid}
            inputMode={isTouch() ? 'none' : 'numeric'}
            autoComplete="off"
            value={text}
            data-initial-focus
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setText(
                e.target.value
                  .replace(/\D/g, '')
                  .replace(/^0+(?=\d)/, '')
                  .slice(0, 4),
              );
              setFresh(false);
            }}
          />
          <span>{t('credits')}</span>
        </div>
        <p id="bet-limits" className="bet-limits" role="status">
          {valid
            ? t('Any whole number from {min} to {max}', { min: MIN_BET, max: credits(max) })
            : t('Choose a bet from {min} to {max}', { min: MIN_BET, max: credits(max) })}
        </p>
        <input
          className="bet-slider"
          type="range"
          aria-label={t('Bet slider')}
          min={MIN_BET}
          max={Math.max(MIN_BET, max)}
          step="5"
          value={Math.max(MIN_BET, Math.min(max, amount))}
          onChange={(e) => set(Number(e.target.value))}
        />
        <div className="bet-quick">
          {[10, 25, 50, 100].map((n) => (
            <button type="button" key={n} disabled={amount >= max} onClick={() => set(amount + n)}>
              +{n}
            </button>
          ))}
          <button type="button" onClick={() => set(Math.max(MIN_BET, amount / 2))}>
            ½
          </button>
          <button type="button" disabled={amount >= max} onClick={() => set(amount * 2)}>
            2×
          </button>
          <button type="button" onClick={() => set(MIN_BET)}>
            {t('Min')}
          </button>
          <button type="button" onClick={() => set(max)}>
            {t('Max')}
          </button>
        </div>
        <div className="bet-keys" aria-label={t('Number pad')} role="group">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button type="button" key={d} onClick={() => digit(d)}>
              {d}
            </button>
          ))}
          <button
            type="button"
            className="key-word"
            onClick={() => {
              setText('');
              setFresh(false);
            }}
          >
            {t('Clear')}
          </button>
          <button type="button" onClick={() => digit('0')}>
            0
          </button>
          <button
            type="button"
            aria-label={t('Delete last digit')}
            onClick={() => {
              setText((old) => old.slice(0, -1));
              setFresh(false);
            }}
          >
            <Delete size={20} />
          </button>
        </div>
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary"
            disabled={!valid}
            onClick={() => confirm(amount, true)}
          >
            {t('Bet & deal')}
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            {t('Bet {amount}', { amount: credits(amount) })}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
