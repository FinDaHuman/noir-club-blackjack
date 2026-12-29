import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Coins, Lightbulb, Minus, Plus } from 'lucide-react';
import { keyLabel, type Settings, type ShortcutAction } from '../settings';
import {
  canBet,
  canDeal,
  canDouble,
  canRefill,
  canSplit,
  canSurrender,
  credits,
  maxBet,
  MIN_BET,
  type Action,
  type Game,
} from '../game';
import { t } from '../i18n';
import { ChipFace, tossChip } from './Chips';

const MOVES = [
  ['HIT', 'Hit', 'Take a card'],
  ['STAND', 'Stand', 'Keep this hand'],
  ['DOUBLE', 'Double', '2× bet, one card'],
  ['SPLIT', 'Split', 'Make two hands'],
  ['SURRENDER', 'Surrender', 'Half back'],
] as const;
export function Controls({
  game,
  act,
  continueSession,
  settings,
  showHint,
  openBet,
  betInvalid,
  setBetInvalid,
  resting,
  browserMenu,
}: {
  game: Game;
  act: (action: Action) => void;
  continueSession: () => void;
  settings: Settings;
  showHint: () => void;
  openBet: () => void;
  betInvalid: boolean;
  setBetInvalid: (invalid: boolean) => void;
  resting: boolean;
  browserMenu: boolean;
}) {
  const shortcut = (action: ShortcutAction) =>
    settings.hotkeys ? keyLabel(settings.keys[action]) : undefined;
  const hint = (action: ShortcutAction) => (
    <kbd aria-hidden="true">{keyLabel(settings.keys[action])}</kbd>
  );
  const betting = canBet(game);
  const playing = game.phase === 'player';
  const broke = canRefill(game);
  const insurance = game.phase === 'insurance';
  const max = Math.max(MIN_BET, maxBet(game));
  const [draft, setDraft] = useState(String(game.bet));
  useEffect(() => {
    if (!betInvalid) setDraft(String(game.bet));
  }, [game.bet, game.phase, betInvalid]);
  const bet = (amount: number) => {
    setBetInvalid(false);
    act({ type: 'BET', amount });
  };
  const pointer = useRef('');
  const touched = () => pointer.current === 'touch' || pointer.current === 'pen';
  const commitBet = () => {
    // An emptied field keeps the previous wager instead of silently choosing the minimum.
    const amount = draft.trim() === '' ? game.bet : Number(draft);
    // A wager outside the limits is shown as a mistake, never replaced and staked.
    if (!Number.isInteger(amount) || amount < MIN_BET || amount > max) {
      setBetInvalid(true);
      return;
    }
    setDraft(String(amount));
    bet(amount);
  };
  const enabled = {
    HIT: playing,
    STAND: playing,
    DOUBLE: canDouble(game, true),
    SPLIT: canSplit(game, true),
    SURRENDER: canSurrender(game),
  };
  return (
    <footer className={`control-deck ${betting ? 'is-betting' : 'is-playing'}`}>
      <div className={`bankroll ${game.balance < 0 ? 'in-debt' : ''}`}>
        <span className="eyeline">{t(game.balance < 0 ? 'In debt' : 'Bankroll')}</span>
        <div>
          <Coins size={22} strokeWidth={1.4} />
          <strong>{credits(game.balance)}</strong>
        </div>
      </div>
      <div className="bet-controls">
        <label className="eyeline" htmlFor="wager">
          {betting ? (
            <>
              {t('Bet')}
              {!broke && (
                <small id="wager-limits" className={betInvalid ? 'limits-error' : ''}>
                  {MIN_BET}–{max}
                </small>
              )}
            </>
          ) : (
            t('On the table')
          )}
        </label>
        <div className="bet-input">
          <button
            className="adjust"
            aria-label={t('Decrease bet')}
            disabled={!betting || broke || game.bet <= MIN_BET}
            onClick={() => bet(Math.ceil(game.bet / 5) * 5 - 5)}
          >
            <Minus size={16} />
          </button>
          <input
            id="wager"
            aria-label={t('Bet amount')}
            aria-invalid={betInvalid}
            aria-describedby="wager-limits"
            title={t('Type any whole number')}
            inputMode="numeric"
            type="number"
            min={MIN_BET}
            max={max}
            step="1"
            value={betting ? draft : game.hands.reduce((s, h) => s + h.bet, 0) + game.insuranceBet}
            disabled={!betting || broke}
            // On touch, the bet pad replaces the system keyboard, which would cover the table.
            // It opens on click: opening earlier would land the same tap on one of its keys.
            onPointerDown={(e) => (pointer.current = e.pointerType)}
            onMouseDown={(e) => {
              if (touched()) e.preventDefault();
            }}
            onClick={() => {
              if (touched()) openBet();
            }}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitBet}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <button
            className="adjust"
            aria-label={t('Increase bet')}
            disabled={!betting || broke || game.bet >= max}
            onClick={() => bet(Math.floor(game.bet / 5) * 5 + 5)}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      {betting && (
        <div className="chips" role="group" aria-label={t('Choose your bet')}>
          {[10, 25, 50, 100, 500].map((n) => (
            <button
              key={n}
              className={`chip chip-${n} ${game.bet === n ? 'selected' : ''}`}
              disabled={n > maxBet(game)}
              aria-label={t('Bet {amount} credits', { amount: n })}
              aria-pressed={game.bet === n}
              data-chip={`chip-${n}`}
              onClick={(e) => {
                if (n !== game.bet) tossChip(e.currentTarget);
                bet(n);
              }}
            >
              <ChipFace />
              <span>{n}</span>
            </button>
          ))}
        </div>
      )}
      <div
        className={`actions ${betting ? 'betting-actions' : insurance ? 'insurance-actions' : 'playing-actions'} ${settings.strategyHints ? 'has-hint' : ''}`}
      >
        {betting ? (
          <button
            className="primary deal-button"
            aria-label={t(
              broke ? 'Continue playing' : game.phase === 'settled' ? 'Deal again' : 'Deal me in',
            )}
            aria-keyshortcuts={shortcut('DEAL')}
            aria-disabled={resting || undefined}
            disabled={!broke && !canDeal(game)}
            onClick={() =>
              resting ? undefined : broke ? continueSession() : act({ type: 'DEAL' })
            }
          >
            {t(broke ? 'Continue playing' : game.phase === 'settled' ? 'Deal again' : 'Deal me in')}
            {hint('DEAL')}
            <ArrowUpRight size={19} />
          </button>
        ) : insurance ? (
          <>
            <button
              className="primary"
              aria-disabled={resting || undefined}
              onClick={() => !resting && act({ type: 'DECLINE_INSURANCE' })}
            >
              {t('No insurance')}
            </button>
            <button
              className="secondary"
              disabled={game.balance < game.hands[0].bet / 2}
              aria-disabled={resting || undefined}
              onClick={() => !resting && act({ type: 'INSURE' })}
            >
              {t('Insure')} · {credits(game.hands[0].bet / 2)}
            </button>
          </>
        ) : (
          MOVES.map(([type, name, tip], i) => (
            <button
              key={type}
              className={i === 0 ? 'primary' : 'secondary'}
              aria-label={t(name)}
              aria-keyshortcuts={shortcut(type)}
              title={t(tip)}
              disabled={!enabled[type]}
              aria-disabled={resting || undefined}
              onClick={() => !resting && act({ type })}
            >
              <span className="move-name">
                {t(name)} {hint(type)}
              </span>
              {settings.actionTips && <small className="move-tip">{t(tip)}</small>}
            </button>
          ))
        )}
        {(settings.strategyHints || insurance) && (
          <div className={`action-hint ${settings.strategyHints ? 'with-strategy-hint' : ''}`}>
            <small>
              {insurance
                ? `${t('Pays 2:1 if the dealer has blackjack')}${game.balance < game.hands[0].bet / 2 ? ` · ${t('insufficient credits')}` : ''}`
                : playing
                  ? t('Unsure? Ask for the best move')
                  : ''}
            </small>
            {settings.strategyHints && (
              <button
                className="strategy-hint-button"
                aria-label={t('Show strategy hint')}
                disabled={resting || (!playing && !insurance)}
                onClick={showHint}
              >
                <Lightbulb size={14} /> {t('Hint')}
              </button>
            )}
          </div>
        )}
      </div>
      {browserMenu && (
        <div className="browser-gap" aria-hidden="true">
          <span>↑ {t('Swipe up')}</span>
          <span>{t('to hide menu')} ↑</span>
        </div>
      )}
    </footer>
  );
}
