import { currentAdvice, type Game } from '../game';
import { DECISION_LABELS } from '../accuracy';
import { situation, type Feedback } from '../coaching';
import { t, tSituation, tx } from '../i18n';
import { Dialog } from './Dialog';
import { SuitText } from './SuitText';

export function Hint({ game, close }: { game: Game; close: () => void }) {
  const advice = currentAdvice(game);
  if (!advice) return null;
  return (
    <Dialog title={t('Your next move')} close={close}>
      <p className="dialog-intro">
        <SuitText>{tSituation(situation(game))}</SuitText>
      </p>
      <section className="coach-answer" aria-label="Strategy hint">
        <span className="eyeline">{t('Basic strategy recommends')}</span>
        <h3>{t(advice.name)}</h3>
        <p>{tx(advice.reason)}</p>
      </section>
      <p className="setting-note">
        {t(
          'Based on your hand, the dealer’s upcard, and the actions you can take. The next card is unknown.',
        )}
      </p>
      <button className="primary" onClick={close}>
        {t('Back to my hand')}
      </button>
    </Dialog>
  );
}

export function FeedbackDetails({ feedback, close }: { feedback: Feedback; close: () => void }) {
  return (
    <Dialog title={t('Your last choice')} close={close}>
      <p className="dialog-intro">
        <SuitText>{tSituation(feedback.situation)}</SuitText> · {t('before your choice')}
      </p>
      <section className="coach-answer" aria-label="Decision explanation">
        <span className="eyeline">
          {feedback.correct ? t('Follows basic strategy') : t('A better play was available')}
        </span>
        <h3>
          {t('You chose')} {t(DECISION_LABELS[feedback.chosen])}
        </h3>
        <p>
          <b>
            {t('Recommended')}: {t(DECISION_LABELS[feedback.expected])}.
          </b>{' '}
          {tx(feedback.reason)}
        </p>
      </section>
      <p className="setting-note">
        {t('This reviews your choice, regardless of whether the hand wins or loses.')}
      </p>
      <button className="primary" onClick={close}>
        {t('Back to the table')}
      </button>
    </Dialog>
  );
}
