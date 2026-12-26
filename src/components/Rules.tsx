import {
  ArrowDownToLine,
  Flag,
  GraduationCap,
  Hand as HandIcon,
  ShieldCheck,
  Split,
  X as Times,
} from 'lucide-react';
import { cutCard, MIN_BET, TABLE_LIMIT, type Card } from '../game';
import { t } from '../i18n';
import { keyLabel, SHORTCUTS, type Settings } from '../settings';
import { Dialog } from './Dialog';
import { PlayingCard } from './Cards';

const sample = (rank: string, suit: Card['suit']): Card => ({ id: rank + suit, rank, suit });
function Mini({ cards }: { cards: Card[] }) {
  return (
    <div className="mini-cards">
      {cards.map((card) => (
        <div key={card.id}>
          <PlayingCard card={card} animate={false} reducedMotion />
        </div>
      ))}
    </div>
  );
}
export function Rules({
  close,
  settings,
  learn,
  decks,
}: {
  close: () => void;
  settings: Settings;
  learn: () => void;
  decks: number;
}) {
  const moves = [
    [ArrowDownToLine, 'Hit', 'Take one more card. Go over 21 and you lose at once.'],
    [HandIcon, 'Stand', 'Keep your total and end your turn.'],
    [Times, 'Double', 'Double your bet, take exactly one card, then stand.'],
    [
      Split,
      'Split',
      'Turn two equal-value cards into two hands, each with its own bet. Up to four hands.',
    ],
    [Flag, 'Surrender', 'Give up your first two cards and get half your bet back.'],
    [
      ShieldCheck,
      'Insurance',
      'A half-bet side wager against a dealer Ace. Basic strategy always declines it.',
    ],
  ] as const;
  const pays = [
    ['Blackjack', '3:2', '+150'],
    ['Win', '1:1', '+100'],
    ['Push (a tie)', '—', '0'],
    ['Surrender', '½', '−50'],
    ['Loss or bust', '—', '−100'],
  ];
  return (
    <Dialog title={t('The house rules')} close={close} wide>
      <p className="dialog-intro">
        {t('Beat the dealer by getting closer to 21, without going over.')}
      </p>
      <section className="guide-section">
        <h3>{t('What the cards are worth')}</h3>
        <div className="value-cards">
          <div>
            <Mini cards={[sample('7', 'diamonds')]} />
            <b>2–10</b>
            <span>{t('Their number')}</span>
          </div>
          <div>
            <Mini cards={[sample('J', 'clubs'), sample('Q', 'hearts'), sample('K', 'spades')]} />
            <b>J Q K</b>
            <span>{t('Count as 10')}</span>
          </div>
          <div>
            <Mini cards={[sample('A', 'spades')]} />
            <b>{t('Ace')}</b>
            <span>{t('1 or 11')}</span>
          </div>
        </div>
        <p className="guide-note">
          {t(
            'An Ace with a ten-value card on your first two cards is a blackjack. A “soft” total counts an Ace as 11, so one more card cannot bust you.',
          )}
        </p>
      </section>
      <section className="guide-section">
        <h3>{t('A round in four steps')}</h3>
        <ol className="guide-steps">
          <li>{t('Choose your bet, then deal.')}</li>
          <li>{t('You get two cards. The dealer shows one and hides one.')}</li>
          <li>{t('Play your hand with the buttons at the bottom.')}</li>
          <li>{t('The dealer reveals, draws to 17 and stops. Closest to 21 wins.')}</li>
        </ol>
      </section>
      <section className="guide-section">
        <h3>{t('Your moves')}</h3>
        <div className="move-list">
          {moves.map(([Icon, name, text]) => (
            <div key={name}>
              <Icon size={20} aria-hidden="true" />
              <p>
                <b>{t(name)}</b>
                {t(text)}
              </p>
            </div>
          ))}
        </div>
        <button className="secondary guide-cta" onClick={learn}>
          <GraduationCap size={18} /> {t('See the best move for every hand')}
        </button>
      </section>
      <section className="guide-section">
        <h3>{t('What you win on a 100 bet')}</h3>
        <table className="payout-table">
          <tbody>
            {pays.map(([name, odds, net]) => (
              <tr key={name}>
                <th scope="row">{t(name)}</th>
                <td>{odds}</td>
                <td className={net.startsWith('−') ? 'negative' : 'positive'}>{net}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <details className="guide-section guide-details">
        <summary>{t('All table details')}</summary>
        <ul>
          <li>
            {t(
              '{decks} decks. The shoe is shuffled between rounds once fewer than {cut} cards remain.',
              { decks, cut: cutCard(decks) },
            )}
          </li>
          <li>
            {t('Bets: any whole number from {min} to {max}. Virtual credits only.', {
              min: MIN_BET,
              max: TABLE_LIMIT,
            })}
          </li>
          <li>
            {t(
              'The dealer stands on all 17s, and checks for blackjack with an Ace or ten before you play.',
            )}
          </li>
          <li>
            {t(
              'You can double after a split. Split Aces get one card each and cannot be split again. A split 21 pays 1:1.',
            )}
          </li>
          <li>
            {t(
              'Insurance pays 2:1 when the dealer has blackjack. Surrender is only for your first two cards.',
            )}
          </li>
          <li>
            {t(
              'Below 10 credits you can add 2,500 and keep your stats. If you cannot afford a split or double, you may confirm it with debt. Debt stays until your bankroll is positive again.',
            )}
          </li>
        </ul>
      </details>
      <div className="shortcuts desktop-only">
        <span>{t('Keyboard')}</span>
        {settings.hotkeys ? (
          SHORTCUTS.map(([action, label]) => (
            <span key={action}>
              <kbd>{keyLabel(settings.keys[action])}</kbd> {t(label)}
            </span>
          ))
        ) : (
          <span>{t('Shortcuts are disabled in Settings.')}</span>
        )}
      </div>
    </Dialog>
  );
}
