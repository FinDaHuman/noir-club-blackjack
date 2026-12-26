import { accuracySummary, DECISION_LABELS } from '../accuracy';
import { t, tx } from '../i18n';
import { SuitText } from './SuitText';
import { canBet, type Game } from '../game';

function rate(correct: number, total: number) {
  return total ? `${Number(((correct / total) * 100).toFixed(1))}%` : '—';
}
export function AccuracyStats({ game }: { game: Game }) {
  const s = game.stats;
  const reviews = game.history.filter((r) => r.accuracy?.decisions.some((d) => !d.correct));
  return (
    <section className="accuracy-stats" aria-labelledby="accuracy-title">
      <div className="accuracy-heading">
        <h3 id="accuracy-title">{t('Basic-strategy accuracy')}</h3>
        <span>{t('Completed rounds')}</span>
      </div>
      <div className="accuracy-metrics">
        <div>
          <span>{t('Correctly played hands')}</span>
          <strong className="accuracy-hand-rate">
            {rate(s.strategyCorrectHands, s.strategyHands)}
          </strong>
          <small className="accuracy-hand-count">
            {t('{a} of {b} graded hands', { a: s.strategyCorrectHands, b: s.strategyHands })}
          </small>
        </div>
        <div>
          <span>{t('Decision accuracy')}</span>
          <strong className="accuracy-decision-rate">
            {rate(s.strategyCorrectDecisions, s.strategyDecisions)}
          </strong>
          <small className="accuracy-decision-count">
            {t('{a} of {b} decisions correct', {
              a: s.strategyCorrectDecisions,
              b: s.strategyDecisions,
            })}
          </small>
        </div>
      </div>
      {!canBet(game) && (
        <p className="accuracy-pending">
          {game.accuracy
            ? t('This round will be added when it finishes.')
            : t('This older round is ungraded. Tracking starts with your next deal.')}
        </p>
      )}
      <details className="accuracy-method">
        <summary>{t('How accuracy is measured')}</summary>
        <div>
          <p>
            {t(
              'A hand is correct only when every choice follows basic strategy for the cards you could see and the moves you could afford. Winning or losing does not affect the score.',
            )}
          </p>
          <p>
            {t(
              'Split hands are graded separately, and a shared choice counts once in decision accuracy. Hands with no choice to make are not graded.',
            )}
          </p>
          <p>
            {t(
              'Totals cover the whole session; detailed reviews keep the last 100 rounds. Reset session also resets accuracy.',
            )}
          </p>
        </div>
      </details>
      <div className="accuracy-heading review-heading">
        <h3>{t('Mistake review')}</h3>
        <span>{t('Last 100 completed rounds')}</span>
      </div>
      {reviews.length ? (
        <div className="accuracy-reviews">
          {reviews.map((round) => {
            const accuracy = round.accuracy!;
            const mistakes = accuracy.decisions.filter((d) => !d.correct);
            const summary = accuracySummary(accuracy);
            return (
              <details className="accuracy-review" key={round.id}>
                <summary>
                  <span>
                    {t('Round')} #{round.id}
                  </span>
                  <span>
                    {mistakes.length} {t(mistakes.length === 1 ? 'mistake' : 'mistakes')}{' '}
                    <small>
                      · {summary.correctDecisions}/{summary.decisions} {t('correct')}
                    </small>
                  </span>
                </summary>
                <div className="accuracy-review-body">
                  <p className="hand-grades">
                    {accuracy.hands
                      .map(
                        (h, i) =>
                          `${t('Hand')} ${i + 1}: ${t(h.correct === null ? 'no decision' : h.correct ? 'correct' : 'needs review')}`,
                      )
                      .join(' · ')}
                  </p>
                  <ol className="decision-review-list">
                    {mistakes.map((d) => (
                      <li key={d.id} value={d.id}>
                        <div className="decision-context">
                          <b>
                            {d.source === 'insurance'
                              ? t('Insurance')
                              : d.source === 'split'
                                ? `${t('Hand')} ${d.hand}`
                                : t('Original hand')}
                          </b>
                          <span>
                            {t('Dealer shows')} <SuitText>{d.upcard}</SuitText>
                          </span>
                        </div>
                        <p className="decision-cards">
                          <SuitText>{d.cards.join(' ')}</SuitText>{' '}
                          <span>
                            · {t(d.soft ? 'Soft {total}' : 'Hard {total}', { total: d.total })}
                          </span>
                        </p>
                        <dl className="decision-comparison">
                          <div>
                            <dt>{t('You chose')}</dt>
                            <dd>{t(DECISION_LABELS[d.chosen])}</dd>
                          </div>
                          <div>
                            <dt>{t('Basic strategy')}</dt>
                            <dd>{t(DECISION_LABELS[d.expected])}</dd>
                          </div>
                        </dl>
                        <p className="decision-explanation">{tx(d.explanation)}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </details>
            );
          })}
        </div>
      ) : (
        <p className="accuracy-empty">
          {s.strategyDecisions
            ? t('No mistakes in your retained, tracked rounds.')
            : t('No graded decisions yet. Complete a new hand to start tracking.')}
        </p>
      )}
    </section>
  );
}
