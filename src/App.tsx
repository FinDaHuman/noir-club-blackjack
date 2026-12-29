import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  BarChart3,
  CircleHelp,
  Expand,
  Languages,
  GraduationCap,
  Minimize,
  Settings2,
  Spade,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audio } from './audio';
import {
  canBet,
  canDeal,
  canDouble,
  canRefill,
  canSplit,
  credits,
  loadGame,
  maxBet,
  MIN_BET,
  reducer,
  SAVE_KEY,
  score,
  signed,
  type Action,
  type Card,
} from './game';
import { Hand } from './components/Cards';
import { Controls } from './components/Controls';
import { Dialog } from './components/Dialog';
import { Rules } from './components/Rules';
import { Session, Tracker } from './components/Tracker';
import { Shoe } from './components/Shoe';
import { BetPad } from './components/BetPad';
import { ChipStack } from './components/Chips';
import { Strategy } from './components/Strategy';
import { Settings } from './components/Settings';
import { loadSettings, SETTINGS_KEY, SHORTCUTS, SPEED_FACTOR } from './settings';
import { decisionFeedback, shortChoice, type Feedback } from './coaching';
import { FourColor } from './components/CardFace';
import { FeedbackDetails, Hint } from './components/Coach';
import { isTouch, useBrowserChrome } from './browser';
import { setLanguage, t, tx } from './i18n';

const HAPTICS: Partial<Record<Action['type'], number>> = {
  BET: 8,
  DEAL: 18,
  HIT: 12,
  STAND: 12,
  DOUBLE: 24,
  SPLIT: 24,
  SURRENDER: 12,
};
/** Dialogs about the current hand or bankroll, meaningless once another tab has moved on. */
const GAME_DIALOGS = ['hint', 'feedback', 'debt-double', 'debt-split', 'refill', 'reset', 'bet'];
function readSave() {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}
function NavButton({
  label,
  text,
  onClick,
  className = '',
  children,
}: {
  label: string;
  text: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      className={`nav-button ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
      <span aria-hidden="true">{text}</span>
    </button>
  );
}

export default function App() {
  const [game, dispatch] = useReducer(reducer, undefined, loadGame);
  const [modal, setModal] = useState<
    | 'rules'
    | 'strategy'
    | 'tracker'
    | 'reset'
    | 'settings'
    | 'refill'
    | 'hint'
    | 'feedback'
    | 'debt-double'
    | 'debt-split'
    | 'bet'
    | null
  >(null);
  const [settings, setSettings] = useState(loadSettings);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [systemReducedMotion, setSystemReducedMotion] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const speed = SPEED_FACTOR[settings.speed];
  const reducedMotion = settings.reducedMotion || systemReducedMotion;
  const language = settings.language;
  setLanguage(language); // Every component below reads the language while rendering.
  const browserMenu = useBrowserChrome(settings.menuSpace, fullscreen);
  const [touch] = useState(isTouch);
  // Another tab is playing this session: follow it instead of overwriting it.
  const [following, setFollowing] = useState(false);
  // Holds a game that is already in storage. A tab that has only been opened saves nothing.
  const synced = useRef(game);
  // The save as this tab last read or wrote it. Anything else in storage is newer.
  const lastSave = useRef<string | null | undefined>(undefined);
  if (lastSave.current === undefined) lastSave.current = readSave();
  const [catchUps, setCatchUps] = useState(0);
  /** Loads progress made in another tab. Returns whether there was any. */
  const catchUp = useCallback(() => {
    const save = readSave();
    if (!save || save === lastSave.current) return false;
    lastSave.current = save;
    const next = loadGame(true);
    synced.current = next;
    setCatchUps((n) => n + 1);
    setModal((open) => (open && GAME_DIALOGS.includes(open) ? null : open));
    dispatch({ type: 'SYNC', game: next });
    return true;
  }, []);
  const [betInvalid, setBetInvalid] = useState(false);
  // When a round ends or a dialog closes, new buttons appear under the finger. They rest for a
  // moment so that a second tap in the same place cannot stake a bet or play a hand.
  const [resting, setResting] = useState(false);
  const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rest = useCallback(() => {
    clearTimeout(restTimer.current);
    setResting(true);
    restTimer.current = setTimeout(() => setResting(false), 350);
  }, []);
  const dialogWasOpen = useRef(false);
  // When a round ends on the dealer's face-down card, the outcome waits until it has turned.
  const [turning, setTurning] = useState(false);
  const lastPhase = useRef(game.phase);
  const soundPhase = useRef(game.phase);
  useLayoutEffect(() => {
    const before = lastPhase.current;
    lastPhase.current = game.phase;
    if (game.phase !== 'settled' || before === 'dealer' || before === 'settled' || reducedMotion) {
      setTurning(false);
      return;
    }
    setTurning(true);
    const timer = setTimeout(() => {
      setTurning(false);
      rest(); // Only now do the betting buttons take the place of the playing ones.
    }, 520 * speed);
    return () => clearTimeout(timer);
  }, [game.phase, speed, reducedMotion, rest]);
  const storageWarned = useRef(false);
  const preview = game.phase === 'betting';
  const dealerHidden = !['dealer', 'settled'].includes(game.phase);
  const unlock = useCallback(() => {
    void audio.unlock().then((ok) => {
      if (!ok) setNotice(t('Audio is unavailable in this browser. You can still play.'));
    });
  }, []);
  const act = useCallback(
    (action: Action) => {
      unlock();
      setFollowing(false);
      if (catchUp()) return; // This tap was aimed at an outdated table.
      if (action.type === 'DEAL' && turning) return; // The last outcome has not shown yet.
      if (
        (action.type === 'DOUBLE' || action.type === 'SPLIT') &&
        !game.continueDebt &&
        action.allowDebt !== true &&
        (action.type === 'DOUBLE' ? canDouble(game, true) : canSplit(game, true)) &&
        game.balance < game.hands[game.active].bet
      ) {
        setModal(action.type === 'DOUBLE' ? 'debt-double' : 'debt-split');
        return;
      }
      if (action.type === 'BET') audio.play('chip');
      if (action.type === 'DEAL' && betInvalid) {
        setNotice(
          t('Choose a bet from {min} to {max}', { min: MIN_BET, max: credits(maxBet(game)) }),
        );
        return;
      }
      if (action.type === 'DEAL' && canRefill(game)) {
        setModal('refill');
        return;
      }
      if (action.type === 'DEAL' && canDeal(game)) setFeedback(null);
      if (settings.liveFeedback) {
        const nextFeedback = decisionFeedback(game, action);
        if (nextFeedback) setFeedback(nextFeedback);
      }
      if (settings.haptics) navigator.vibrate?.(HAPTICS[action.type] ?? 0);
      dispatch(action.type === 'DEAL' ? { type: 'DEAL', decks: settings.decks } : action);
    },
    [
      unlock,
      catchUp,
      turning,
      game,
      betInvalid,
      settings.liveFeedback,
      settings.haptics,
      settings.decks,
    ],
  );
  useEffect(() => {
    if (!feedback || modal) return;
    const timer = setTimeout(() => setFeedback(null), 6500);
    return () => clearTimeout(timer);
  }, [feedback, modal]);
  useEffect(() => {
    audio.configure(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* Playback still works without storage. */
    }
  }, [settings]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReducedMotion(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    if (game.phase === 'settled') rest();
  }, [game.phase, game.stats.rounds, rest]);
  useLayoutEffect(() => {
    if (dialogWasOpen.current && !modal) rest();
    dialogWasOpen.current = Boolean(modal);
  }, [modal, rest]);
  useEffect(() => {
    // A mouse click should not leave focus behind, where Space would press the button again.
    const release = (e: MouseEvent) => {
      if (e.detail > 0 && e.target instanceof Element)
        e.target
          .closest<HTMLElement>('.topbar button, .control-deck button, .table button')
          ?.blur();
    };
    addEventListener('click', release, true);
    return () => removeEventListener('click', release, true);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    const storage = (e: StorageEvent) => {
      if (e.key === SAVE_KEY && !document.hasFocus() && catchUp()) setFollowing(true);
    };
    // A sleeping tab, or one restored with Back, may have missed those events.
    const resume = () => {
      if (document.hidden) return;
      catchUp();
      setFollowing(false);
    };
    addEventListener('storage', storage);
    addEventListener('focus', resume);
    addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      removeEventListener('storage', storage);
      removeEventListener('focus', resume);
      removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [catchUp]);
  useEffect(() => {
    if (synced.current === game) return;
    try {
      const save = JSON.stringify(game);
      localStorage.setItem(SAVE_KEY, save);
      lastSave.current = save;
    } catch {
      if (!storageWarned.current) {
        storageWarned.current = true;
        setNotice(t('Device storage is unavailable. This session will not survive a reload.'));
      }
    }
  }, [game]);
  useEffect(() => {
    if (modal || !pageVisible || following) return;
    const delays: Record<string, number> = {
      dealing: 1200,
      peeking: 1100,
      hitting: 600,
      splitting: 650,
      'split-dealing': 1000,
      dealer: 850,
    };
    const delay = delays[game.phase];
    if (!delay) return;
    const timer = setTimeout(() => {
      if (!catchUp()) dispatch({ type: game.phase === 'dealer' ? 'DEALER_TICK' : 'READY' });
    }, delay * speed);
    return () => clearTimeout(timer);
  }, [
    game.phase,
    game.dealer.length,
    game.active,
    modal,
    pageVisible,
    speed,
    following,
    catchUps,
    catchUp,
  ]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const before = soundPhase.current;
    soundPhase.current = game.phase;
    if (following) return;
    if (game.phase === 'dealing' && game.message.startsWith('Fresh')) audio.play('shuffle');
    if (game.phase === 'dealing')
      [0, 200, 400, 600].forEach((ms) =>
        timers.push(setTimeout(() => audio.play('card'), ms * speed)),
      );
    else if (['hitting', 'splitting', 'split-dealing', 'dealer', 'peeking'].includes(game.phase))
      audio.play('card');
    else if (game.phase === 'settled') {
      const net = game.history[0]?.net ?? 0;
      const sound = net > 0 ? 'win' : net < 0 ? 'loss' : 'push';
      const wait = before === 'dealer' || reducedMotion ? 0 : 520 * speed;
      timers.push(setTimeout(() => audio.play(sound), wait));
    }
    return () => timers.forEach(clearTimeout);
    // The speed is read when a phase starts; changing it must not replay the phase's sounds.
  }, [game.phase, game.dealer.length, game.active]);
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (
        modal ||
        !settings.hotkeys ||
        e.isComposing ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof Element &&
          e.target.closest('input,select,textarea,[contenteditable="true"]'))
      )
        return;
      if (e.key === ' ' && e.target instanceof Element && e.target.closest('button,a')) return;
      const type = SHORTCUTS.find(([action]) => settings.keys[action] === e.key.toLowerCase())?.[0];
      if (type) {
        e.preventDefault();
        act({ type });
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [act, modal, settings.hotkeys, settings.keys]);
  useEffect(() => {
    const fn = () => {
      audio.visibility(document.hidden);
      setPageVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', fn);
    const fs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    return () => {
      document.removeEventListener('visibilitychange', fn);
      document.removeEventListener('fullscreenchange', fs);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (document.documentElement.requestFullscreen)
      void document.documentElement
        .requestFullscreen()
        .catch(() =>
          setNotice(t('Fullscreen is unavailable. The table already fills your browser.')),
        );
    else setNotice(t('Add Noir Club to your Home Screen for a full-screen table.'));
  };
  const net = game.history[0]?.net ?? 0;
  const settled = game.phase === 'settled' && !turning;
  // The bankroll and session wait with the outcome, or they would give it away.
  const beforeResult = useRef(game);
  if (game.phase !== 'settled') beforeResult.current = game;
  const shown = turning ? beforeResult.current : game;
  const spoken = (cards: Card[]) => {
    const { total, soft } = score(cards);
    return soft ? t('soft {total}', { total }) : String(total);
  };
  const announcement = () => {
    const hand = game.hands[game.active];
    if (!hand || !['player', 'insurance', 'settled'].includes(game.phase)) return '';
    const mine = game.hands.map((h) => spoken(h.cards)).join(', ');
    return settled
      ? t('You: {mine}. Dealer: {dealer}.', { mine, dealer: score(game.dealer).total })
      : t('You have {mine}. Dealer shows {dealer}.', {
          mine: spoken(hand.cards),
          dealer: t(game.dealer[0].rank),
        });
  };
  return (
    <FourColor.Provider value={settings.fourColor}>
      <div
        className={`app felt-${settings.felt} back-${settings.cardBack} ${settings.fourColor ? 'four-color' : ''} ${browserMenu ? 'browser-menu' : ''} ${reducedMotion ? 'reduce-motion' : ''} ${settings.hotkeys && settings.showHints ? 'show-hotkeys' : ''}`}
        data-phase={game.phase}
        style={
          {
            '--deal-duration': `${480 * speed}ms`,
            '--split-deal-duration': `${720 * speed}ms`,
            '--reveal-duration': `${520 * speed}ms`,
            '--peek-duration': `${1050 * speed}ms`,
            '--move-duration': `${350 * speed}ms`,
          } as CSSProperties
        }
      >
        <div className="felt" aria-hidden="true" />
        <header className="topbar">
          <a className="brand" href="./" aria-label="Noir Club Blackjack home">
            <Spade className="brand-spade" fill="currentColor" strokeWidth={0.6} />
            <div>
              <span>NOIR CLUB</span>
              <small>BLACKJACK</small>
            </div>
          </a>
          <nav aria-label={t('Table settings')}>
            <NavButton
              label={t('Learn basic strategy')}
              text={t('Strategy')}
              onClick={() => setModal('strategy')}
            >
              <GraduationCap />
            </NavButton>
            <NavButton label={t('Rules')} text={t('Rules')} onClick={() => setModal('rules')}>
              <CircleHelp />
            </NavButton>
            <NavButton
              className="stats-button"
              label={t('Stats: open player tracker')}
              text={t('Stats')}
              onClick={() => setModal('tracker')}
            >
              <BarChart3 />
            </NavButton>
            <NavButton
              className="sound-button"
              label={t(settings.muted ? 'Unmute sound' : 'Mute sound')}
              text={t('Sound')}
              onClick={() => {
                setSettings({ ...settings, muted: !settings.muted });
                unlock();
              }}
            >
              {settings.muted ? <VolumeX /> : <Volume2 />}
            </NavButton>
            <NavButton
              label={t('Open settings')}
              text={t('Settings')}
              onClick={() => setModal('settings')}
            >
              <Settings2 />
            </NavButton>
            <NavButton
              className="language-button"
              label={language === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'}
              text={language === 'vi' ? 'English' : 'Việt'}
              onClick={() =>
                setSettings({ ...settings, language: language === 'vi' ? 'en' : 'vi' })
              }
            >
              <Languages />
            </NavButton>
            <NavButton
              className="fullscreen-button"
              label={t(fullscreen ? 'Exit fullscreen' : 'Enter fullscreen')}
              text=""
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize /> : <Expand />}
            </NavButton>
          </nav>
        </header>
        <main
          className={`table ${game.hands.length > 1 ? 'is-split' : ''} ${game.hands.length > 2 ? 'many-hands' : ''} ${settings.liveFeedback ? 'with-feedback' : ''}`}
          style={{ '--seats': game.hands.length } as CSSProperties}
          aria-label={t('Blackjack table')}
        >
          <Shoe game={game} counting={settings.countTrainer} />
          <div className="dealer-area">
            <Hand
              cards={game.dealer}
              label={t('Dealer')}
              hidden={dealerHidden}
              dealer
              dealing={game.phase === 'dealing'}
              preview={preview}
              peeking={game.phase === 'peeking'}
              speed={speed}
              reducedMotion={reducedMotion}
            />
          </div>
          <svg
            className="table-lettering"
            viewBox="0 0 900 175"
            role="img"
            aria-label={t('Blackjack pays 3 to 2. Dealer stands on all 17.')}
          >
            <defs>
              <path id="letter-arc" d="M95 15 Q450 145 805 15" />
              <path id="rule-arc" d="M145 72 Q450 178 755 72" />
            </defs>
            <path className="table-line" d="M65 96 Q450 245 835 96" />
            <text className="table-title">
              <textPath href="#letter-arc" startOffset="50%" textAnchor="middle">
                {t('BLACKJACK PAYS 3 TO 2')}
              </textPath>
            </text>
            <text className="table-rule">
              <textPath href="#rule-arc" startOffset="50%" textAnchor="middle">
                {t('DEALER STANDS ON ALL 17')}
              </textPath>
            </text>
          </svg>
          <div className="players-area">
            {preview ? (
              <div className="empty-seat">
                <button
                  className="bet-spot"
                  disabled={!canBet(game) || canRefill(game)}
                  aria-label={t('Your bet is {amount}. Change it', { amount: game.bet })}
                  onClick={() => setModal('bet')}
                >
                  <ChipStack amount={game.bet} max={6} />
                  <b>{credits(game.bet)}</b>
                  <span>{t('Tap to set your bet')}</span>
                </button>
                <button className="text-button" onClick={() => setModal('rules')}>
                  {t('New to blackjack? Learn to play')}
                </button>
              </div>
            ) : (
              game.hands.map((hand, i) => (
                <Hand
                  key={i}
                  cards={hand.cards}
                  label={
                    game.hands.length === 1 ? t('Your hand') : `${t('Hand')} ${i + 1} · ${hand.bet}`
                  }
                  bet={hand.bet}
                  active={
                    game.active === i &&
                    ['player', 'splitting', 'split-dealing'].includes(game.phase)
                  }
                  waiting={hand.cards.length === 1}
                  oneCardOnly={hand.split && hand.cards[0].rank === 'A'}
                  split={hand.split}
                  result={turning ? undefined : hand.result}
                  dealing={game.phase === 'dealing'}
                  speed={speed}
                  reducedMotion={reducedMotion}
                />
              ))
            )}
          </div>
          <Session game={shown} open={() => setModal('tracker')} />
          <div
            className={`table-message ${settled && net > 0 ? 'won' : ''} ${settled && net < 0 ? 'down' : ''}`}
            role="status"
            aria-live="polite"
          >
            {settings.liveFeedback && feedback ? (
              <button
                className={`decision-feedback ${feedback.correct ? 'correct' : 'incorrect'}`}
                aria-label={t('Explain my last choice')}
                onClick={() => setModal('feedback')}
              >
                <strong>
                  {t(shortChoice(feedback.chosen))} ·{' '}
                  {feedback.correct
                    ? t('Correct')
                    : `${t('Better')}: ${t(shortChoice(feedback.expected))}`}
                </strong>
                <span>{t('Basic strategy · Why?')}</span>
              </button>
            ) : (
              <span>{turning ? t('Dealer reveals…') : tx(game.message)}</span>
            )}
            {settled ? (
              <b>
                {signed(net)} {t('credits')}
              </b>
            ) : preview ? (
              <small>{t('Choose your chips. Make yourself at home.')}</small>
            ) : null}
          </div>
          <div className="sr-only" aria-live="polite">
            {announcement()}
          </div>
        </main>
        <Controls
          game={shown}
          act={act}
          continueSession={() => setModal('refill')}
          settings={settings}
          showHint={() => setModal('hint')}
          openBet={() => setModal('bet')}
          betInvalid={betInvalid}
          setBetInvalid={setBetInvalid}
          resting={resting || turning}
          browserMenu={browserMenu}
        />
        {modal === 'bet' && (
          <BetPad
            game={game}
            close={() => setModal(null)}
            confirm={(amount, deal) => {
              setModal(null);
              setBetInvalid(false);
              if (catchUp()) return;
              act({ type: 'BET', amount });
              if (deal) {
                setFeedback(null);
                if (settings.haptics) navigator.vibrate?.(HAPTICS.DEAL ?? 0);
                dispatch({ type: 'DEAL', decks: settings.decks });
              }
            }}
          />
        )}
        {modal === 'rules' && (
          <Rules
            close={() => setModal(null)}
            settings={settings}
            learn={() => setModal('strategy')}
            decks={game.decks}
          />
        )}
        {modal === 'settings' && (
          <Settings
            settings={settings}
            change={(next) => {
              if (!next.liveFeedback) setFeedback(null);
              audio.configure(next);
              setSettings(next);
              unlock();
            }}
            close={() => setModal(null)}
            previewSound={() => audio.preview()}
            toggleFullscreen={toggleFullscreen}
            notice={notice}
            touch={touch}
          />
        )}
        {modal === 'strategy' && <Strategy game={game} close={() => setModal(null)} />}
        {modal === 'hint' && settings.strategyHints && (
          <Hint game={game} close={() => setModal(null)} />
        )}
        {modal === 'feedback' && settings.liveFeedback && feedback && (
          <FeedbackDetails feedback={feedback} close={() => setModal(null)} />
        )}
        {modal === 'tracker' && (
          <Tracker game={game} close={() => setModal(null)} reset={() => setModal('reset')} />
        )}
        {(modal === 'debt-double' || modal === 'debt-split') && game.hands[game.active] && (
          <Dialog
            title={t(modal === 'debt-double' ? 'Double with debt?' : 'Split with debt?')}
            close={() => setModal(null)}
          >
            <p className="dialog-intro">
              {t(
                'This move needs {need} more credits. Your bankroll is {balance}. If you continue, it will become {after} credits. Any debt left after this round stays in your session, and later moves can use debt without asking again until your bankroll is positive.',
                {
                  need: credits(game.hands[game.active].bet),
                  balance: credits(game.balance),
                  after: credits(game.balance - game.hands[game.active].bet),
                },
              )}
            </p>
            <div className="reset-actions">
              <button className="secondary" onClick={() => setModal(null)}>
                {t('Cancel')}
              </button>
              <button
                className="primary"
                onClick={() => {
                  act({ type: modal === 'debt-double' ? 'DOUBLE' : 'SPLIT', allowDebt: true });
                  setModal(null);
                }}
              >
                {t(modal === 'debt-double' ? 'Double with debt' : 'Split with debt')}
              </button>
            </div>
          </Dialog>
        )}
        {modal === 'refill' && (
          <Dialog title={t('Keep your story going')} close={() => setModal(null)}>
            <p className="dialog-intro">
              {t(
                'Your bankroll is below the 10-credit minimum. Add 2,500 virtual credits and keep your history, accuracy, and stats. Your net result stays at {net} and continues from there; added credits never count as winnings.',
                { net: signed(game.stats.net) },
              )}
            </p>
            <div className="reset-actions">
              <button className="secondary" onClick={() => setModal('reset')}>
                {t('Reset stats instead')}
              </button>
              <button
                className="primary"
                disabled={!canRefill(game)}
                onClick={() => {
                  if (catchUp()) return;
                  dispatch({ type: 'REFILL' });
                  setFeedback(null);
                  setModal(null);
                }}
              >
                {t('Add 2,500 · keep stats')}
              </button>
            </div>
          </Dialog>
        )}
        {modal === 'reset' && (
          <Dialog title={t('A fresh start?')} close={() => setModal(null)}>
            <p className="dialog-intro">
              {t(
                'This clears your saved history and stats, and restores your bankroll to 2,500 virtual credits.',
              )}
            </p>
            <div className="reset-actions">
              <button className="secondary" onClick={() => setModal('tracker')}>
                {t('Keep my session')}
              </button>
              <button
                className="primary"
                disabled={!canBet(game)}
                onClick={() => {
                  if (catchUp()) return;
                  dispatch({ type: 'RESET' });
                  setFeedback(null);
                  setModal(null);
                }}
              >
                {t('Start fresh')}
              </button>
            </div>
          </Dialog>
        )}
        {/* Settings covers the page on phones, so it shows the notice itself. */}
        {notice && !(modal === 'settings' && touch) && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </FourColor.Provider>
  );
}
