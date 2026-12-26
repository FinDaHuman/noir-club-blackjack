import { ArrowDownToLine, ArrowRight, RotateCcw } from 'lucide-react';
import { BANKROLL_REFILL, canBet, credits, signed, type Game } from '../game';
import { accuracySummary } from '../accuracy';
import { AccuracyStats } from './AccuracyStats';
import { t, tResult } from '../i18n';
import { Dialog } from './Dialog';
import { SuitText } from './SuitText';

export function Sparkline({ game, large = false }: { game: Game; large?: boolean }) {
  // Reconstruct cumulative results, including history older than the 100-round window.
  // Credit refills are funding, so they must never look like a win on the chart.
  const values = [game.stats.net - game.history.reduce((net, round) => net + round.net, 0)];
  [...game.history]
    .reverse()
    .forEach((round) => values.push(values[values.length - 1] + round.net));
  if (values.length === 1) values.push(values[0]);
  const min = Math.min(...values) - 30;
  const max = Math.max(...values) + 30;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 300},${85 - ((v - min) / (max - min)) * 70}`)
    .join(' ');
  return (
    <svg
      className={`sparkline ${large ? 'large' : ''}`}
      viewBox="0 0 300 100"
      role="img"
      aria-label={t('Net result trend, cumulative result {net} credits', {
        net: signed(game.stats.net),
      })}
    >
      <path d="M0 90H300" className="chart-baseline" />
      <polyline points={points} />
    </svg>
  );
}
export function Session({ game, open }: { game: Game; open: () => void }) {
  const { stats } = game;
  return (
    <aside className="session">
      <h2>{t('Your session')}</h2>
      <dl>
        <div>
          <dt>{t('Hands played')}</dt>
          <dd>{stats.hands}</dd>
        </div>
        <div>
          <dt>{t('Win rate')}</dt>
          <dd>{stats.hands ? `${Math.round((stats.wins / stats.hands) * 100)}%` : '—'}</dd>
        </div>
        <div>
          <dt>{t('Net')}</dt>
          <dd className={stats.net < 0 ? 'negative' : 'positive'}>{signed(stats.net)}</dd>
        </div>
      </dl>
      <Sparkline game={game} />
      <button className="text-button" onClick={open}>
        {t('View tracker')} <ArrowRight size={16} />
      </button>
    </aside>
  );
}
function exportHistory(game: Game) {
  const csv = [
    'Round,Time,Player,Dealer,Wager,Net,Balance,Results,Insurance bet,Insurance net,Strategy decisions,Correct decisions,Graded hands,Correct hands',
    ...game.history.map((r) => {
      const a = r.accuracy ? accuracySummary(r.accuracy) : null;
      return [
        r.id,
        r.time,
        `"${r.player.join(' / ')}"`,
        r.dealer,
        r.wager,
        r.net,
        r.balance,
        r.results.join(' / '),
        r.insuranceBet,
        r.insuranceNet,
        ...(a ? [a.decisions, a.correctDecisions, a.hands, a.correctHands] : ['', '', '', '']),
      ].join(',');
    }),
  ].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'noir-club-history.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Tracker({
  game,
  close,
  reset,
}: {
  game: Game;
  close: () => void;
  reset: () => void;
}) {
  const s = game.stats;
  return (
    <Dialog title={t('Your time at the table')} close={close} wide>
      <p className="dialog-intro">
        {t('Every hand tells a story. Your session is saved on this device.')}
      </p>
      <div className="tracker-hero">
        <div>
          <span className="eyeline">{t('Bankroll')}</span>
          <strong>
            {credits(game.balance)} <small>{t('credits')}</small>
          </strong>
        </div>
        <div>
          <span className="eyeline">{t('Net result')}</span>
          <strong className={s.net < 0 ? 'negative' : 'positive'}>{signed(s.net)}</strong>
        </div>
      </div>
      <Sparkline game={game} large />
      <p className="setting-note">{t('Cumulative net result · added credits excluded')}</p>
      <AccuracyStats game={game} />
      <div className="tracker-grid">
        {[
          ['Hands played', s.hands],
          ['Win rate', s.hands ? `${Math.round((s.wins / s.hands) * 100)}%` : '—'],
          ['Wins / losses / pushes', `${s.wins} / ${s.losses} / ${s.pushes}`],
          ['Blackjacks', s.blackjacks],
          ['Surrenders (included in losses)', s.surrenders],
          ['Insurance wagered / net', `${credits(s.insuranceWagered)} / ${signed(s.insuranceNet)}`],
          ['Best win', signed(s.bestWin)],
          ['Best win streak', s.bestStreak],
          ['Total wagered', credits(s.wagered)],
          ['Bankroll refills', s.refills],
          ['Credits added after bankruptcy', credits(s.refills * BANKROLL_REFILL)],
          [
            'Current streak',
            s.streak === 0
              ? '—'
              : `${Math.abs(s.streak)} ${s.streak > 0 ? t(s.streak === 1 ? 'win' : 'wins') : t(s.streak === -1 ? 'loss' : 'losses')}`,
          ],
        ].map(([label, val]) => (
          <div key={label}>
            <span>{t(label as string)}</span>
            <b>{val}</b>
          </div>
        ))}
      </div>
      <div className="history-heading">
        <h3>
          {t('Hand history')} <span>{t('Last 100 rounds')}</span>
        </h3>
        <button
          className="text-button"
          disabled={!game.history.length}
          onClick={() => exportHistory(game)}
        >
          <ArrowDownToLine size={16} /> {t('Export CSV')}
        </button>
      </div>
      {game.history.length ? (
        <div className="history-scroll">
          <table>
            <thead>
              <tr>
                <th>{t('Round')}</th>
                <th>{t('Your cards')}</th>
                <th>{t('Dealer')}</th>
                <th>{t('Result')}</th>
                <th>{t('Basic strategy')}</th>
                <th>{t('Net')}</th>
              </tr>
            </thead>
            <tbody>
              {game.history.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>
                    {r.player.map((p, i) => (
                      <div key={i}>
                        <SuitText>{p}</SuitText>
                      </div>
                    ))}
                  </td>
                  <td>{r.dealer > 21 ? t('Bust') : r.dealer}</td>
                  <td>
                    {r.results.map(tResult).join(' / ')}
                    {r.insuranceBet > 0 && (
                      <small className="insurance-result">
                        {t('Insurance')} {signed(r.insuranceNet)}
                      </small>
                    )}
                  </td>
                  <td className="history-accuracy">
                    {!r.accuracy
                      ? t('Ungraded')
                      : r.accuracy.decisions.length
                        ? `${r.accuracy.decisions.filter((d) => d.correct).length}/${r.accuracy.decisions.length} ${t('decisions')}`
                        : t('No decision')}
                  </td>
                  <td className={r.net < 0 ? 'negative' : 'positive'}>{signed(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-history">
          <span>♤</span>
          <p>{t('Your first chapter is still to come.')}</p>
          <small>{t('Deal a hand to start your tracker.')}</small>
        </div>
      )}
      <div className="tracker-footer">
        <span>{t('Virtual credits · no real-money wagering')}</span>
        <button className="text-button" disabled={!canBet(game)} onClick={reset}>
          <RotateCcw size={15} /> {t('Reset session')}
        </button>
      </div>
    </Dialog>
  );
}
