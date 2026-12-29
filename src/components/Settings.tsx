import { useEffect, useRef, useState } from 'react';
import type { SoundPreviewResult } from '../audio';
import { Gauge, GraduationCap, Keyboard, Layers, Palette, Smartphone, Volume2 } from 'lucide-react';
import { t } from '../i18n';
import { Dialog } from './Dialog';
import {
  DEFAULT_SETTINGS,
  keyLabel,
  SHORTCUTS,
  validKey,
  type Settings as Preferences,
  type ShortcutAction,
} from '../settings';

export function Settings({
  settings,
  change,
  close,
  previewSound,
  toggleFullscreen,
  notice,
  touch,
}: {
  settings: Preferences;
  change: (settings: Preferences) => void;
  close: () => void;
  previewSound: () => Promise<SoundPreviewResult>;
  toggleFullscreen: () => void;
  notice: string;
  touch: boolean;
}) {
  const [listening, setListening] = useState<ShortcutAction | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<SoundPreviewResult | 'starting' | 'complete' | null>(null);
  useEffect(() => {
    if (preview !== 'playing') return;
    const timer = setTimeout(() => setPreview('complete'), 1700);
    return () => clearTimeout(timer);
  }, [preview]);
  // The answer appears under a button that may sit at the very edge of the sheet.
  const answer = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice) answer.current?.scrollIntoView({ block: 'nearest' });
  }, [notice]);
  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) =>
    change({ ...settings, [key]: value });
  return (
    <Dialog title={t('Table settings')} close={close}>
      <p className="dialog-intro">
        {t('Make yourself comfortable. Your preferences are saved on this device.')}
      </p>
      <section className="settings-section" aria-labelledby="table-heading">
        <h3 id="table-heading">
          <Layers size={17} /> {t('Table')}
        </h3>
        <label className="setting-row">
          <span>{t('Language')}</span>
          <select
            value={settings.language}
            onChange={(e) => update('language', e.target.value as Preferences['language'])}
          >
            <option value="en">English</option>
            <option value="vi">Tiếng Việt</option>
          </select>
        </label>
        <label className="setting-row">
          <span>{t('Decks in the shoe')}</span>
          <select
            value={settings.decks}
            onChange={(e) => update('decks', Number(e.target.value) as Preferences['decks'])}
          >
            {[4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {t('{decks} decks', { decks: n })}
              </option>
            ))}
          </select>
        </label>
        <p className="setting-note">
          {t('A change shuffles a new shoe on your next deal. The strategy charts fit all three.')}
        </p>
      </section>
      <section className="settings-section" aria-labelledby="look-heading">
        <h3 id="look-heading">
          <Palette size={17} /> {t('Look')}
        </h3>
        <fieldset className="swatches">
          <legend>{t('Felt')}</legend>
          {(
            [
              ['emerald', 'Emerald'],
              ['midnight', 'Midnight'],
              ['burgundy', 'Burgundy'],
            ] as const
          ).map(([value, name]) => (
            <label key={value}>
              <input
                type="radio"
                name="felt"
                checked={settings.felt === value}
                onChange={() => update('felt', value)}
              />
              <i className={`swatch felt-${value}`} />
              <span>{t(name)}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="swatches">
          <legend>{t('Card back')}</legend>
          {(
            [
              ['emerald', 'Emerald'],
              ['sapphire', 'Sapphire'],
              ['ruby', 'Ruby'],
            ] as const
          ).map(([value, name]) => (
            <label key={value}>
              <input
                type="radio"
                name="cardBack"
                checked={settings.cardBack === value}
                onChange={() => update('cardBack', value)}
              />
              <i className={`swatch cardBack-${value}`} />
              <span>{t(name)}</span>
            </label>
          ))}
        </fieldset>
        <label className="setting-toggle">
          <span>{t('Four-colour suits')}</span>
          <input
            type="checkbox"
            checked={settings.fourColor}
            onChange={(e) => update('fourColor', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Blue diamonds and green clubs make the suits easier to tell apart.')}
        </p>
      </section>
      <section className="settings-section" aria-labelledby="audio-heading">
        <h3 id="audio-heading">
          <Volume2 size={17} /> {t('Sound & music')}
        </h3>
        {settings.muted && (
          <label className="setting-toggle">
            <span>{t('All sound is muted')}</span>
            <button className="text-button" onClick={() => update('muted', false)}>
              {t('Unmute')}
            </button>
          </label>
        )}
        {(
          [
            ['music', 'musicVolume', 'Background music'],
            ['effects', 'effectsVolume', 'Sound effects'],
          ] as const
        ).map(([enabled, volume, label]) => (
          <div className="volume-setting" key={enabled}>
            <label className="setting-toggle">
              <span>{t(label)}</span>
              <input
                type="checkbox"
                checked={settings[enabled]}
                onChange={(e) => update(enabled, e.target.checked)}
              />
            </label>
            <label className="volume-slider">
              <span className="sr-only">{t(`${label} volume`)}</span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={settings[volume]}
                onChange={(e) => update(volume, Number(e.target.value))}
              />
              <output>{settings[volume]}%</output>
            </label>
          </div>
        ))}
        <button
          className="text-button"
          onClick={async () => {
            setPreview('starting');
            try {
              setPreview(await previewSound());
            } catch {
              setPreview('unavailable');
            }
          }}
          disabled={
            !settings.effects ||
            settings.effectsVolume === 0 ||
            preview === 'starting' ||
            preview === 'playing'
          }
        >
          {t('Preview sound effect')}
        </button>
        <p className="setting-note sound-preview-status" role="status">
          {!settings.effects || settings.effectsVolume === 0
            ? t('Turn on sound effects and raise the volume to preview.')
            : preview === 'starting'
              ? t('Starting audio…')
              : preview === 'playing'
                ? t('Playing: card deal, chips, and a win chime.')
                : preview === 'complete'
                  ? t('Preview finished. Adjust the effects volume and try again.')
                  : preview === 'unavailable'
                    ? t(
                        'Audio could not start. Check your browser’s sound permissions, then try again.',
                      )
                    : t('Hear a card deal, chips, and a win chime at your selected volume.')}
        </p>
      </section>
      <section className="settings-section" aria-labelledby="pace-heading">
        <h3 id="pace-heading">
          <Gauge size={17} /> {t('Table pace')}
        </h3>
        <label className="setting-row">
          <span>{t('Dealing speed')}</span>
          <select
            value={settings.speed}
            onChange={(e) => update('speed', e.target.value as Preferences['speed'])}
          >
            <option value="slow">{t('Slow')}</option>
            <option value="relaxed">{t('Relaxed')}</option>
            <option value="normal">{t('Normal')}</option>
            <option value="quick">{t('Quick')}</option>
            <option value="fast">{t('Fast')}</option>
          </select>
        </label>
        <p className="setting-note">{t('Changes card movement and dealer pacing together.')}</p>
        <label className="setting-toggle">
          <span>{t('Reduce motion')}</span>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => update('reducedMotion', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Instant card changes. Your device’s own preference is also respected.')}
        </p>
      </section>
      <section className="settings-section" aria-labelledby="practice-heading">
        <h3 id="practice-heading">
          <GraduationCap size={17} /> {t('Practice tools')}
        </h3>
        <label className="setting-toggle">
          <span>{t('Live decision feedback')}</span>
          <input
            type="checkbox"
            checked={settings.liveFeedback}
            onChange={(e) => update('liveFeedback', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('See whether your last choice followed basic strategy. Tap it for the reason.')}
        </p>
        <label className="setting-toggle">
          <span>{t('Strategy hints')}</span>
          <input
            type="checkbox"
            checked={settings.strategyHints}
            onChange={(e) => update('strategyHints', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Adds a Hint button for your current hand. Hints never play for you.')}
        </p>
        <label className="setting-toggle">
          <span>{t('Explain the buttons')}</span>
          <input
            type="checkbox"
            checked={settings.actionTips}
            onChange={(e) => update('actionTips', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Shows a few words under Hit, Stand, Double, Split and Surrender.')}
        </p>
        <label className="setting-toggle">
          <span>{t('Card-counting trainer')}</span>
          <input
            type="checkbox"
            checked={settings.countTrainer}
            onChange={(e) => update('countTrainer', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Shows the Hi-Lo running and true count beside the shoe.')}
        </p>
      </section>
      {touch && (
        <section className="settings-section" aria-labelledby="phone-heading">
          <h3 id="phone-heading">
            <Smartphone size={17} /> {t('Phone & browser')}
          </h3>
          <button className="secondary" onClick={toggleFullscreen}>
            {t('Full screen on / off')}
          </button>
          <p className="setting-notice" role="status" ref={answer}>
            {notice}
          </p>
          <p className="setting-note">
            {t('Full screen removes the address bar and floating browser menus.')}
          </p>
          <label className="setting-row">
            <span>{t('Space for browser menu')}</span>
            <select
              value={settings.menuSpace}
              onChange={(e) => update('menuSpace', e.target.value as Preferences['menuSpace'])}
            >
              <option value="auto">{t('Automatic')}</option>
              <option value="on">{t('Always')}</option>
              <option value="off">{t('Never')}</option>
            </select>
          </label>
          <p className="setting-note">
            {t(
              'Keeps the buttons clear of a floating menu such as Opera GX’s. Swipe up on the table to hide it.',
            )}
          </p>
          <label className="setting-toggle">
            <span>{t('Vibration')}</span>
            <input
              type="checkbox"
              checked={settings.haptics}
              onChange={(e) => update('haptics', e.target.checked)}
            />
          </label>
        </section>
      )}
      <section className="settings-section desktop-only" aria-labelledby="keyboard-heading">
        <h3 id="keyboard-heading">
          <Keyboard size={17} /> <span>{t('Keyboard shortcuts')}</span>
        </h3>
        <label className="setting-toggle">
          <span>{t('Enable keyboard shortcuts')}</span>
          <input
            type="checkbox"
            checked={settings.hotkeys}
            onChange={(e) => update('hotkeys', e.target.checked)}
          />
        </label>
        <label className="setting-toggle">
          <span>{t('Show shortcut hints')}</span>
          <input
            type="checkbox"
            checked={settings.showHints}
            onChange={(e) => update('showHints', e.target.checked)}
          />
        </label>
        <p className="setting-note">
          {t('Select a key, then press a letter, number, or Space. Escape cancels.')}
        </p>
        <div className="key-bindings">
          {SHORTCUTS.map(([action, label]) => (
            <div className="key-binding" key={action}>
              <span>{t(label)}</span>
              <button
                className={`key-binding-button ${listening === action ? 'listening' : ''}`}
                aria-label={t('Change {action} shortcut', { action: t(label).toLowerCase() })}
                onClick={() => {
                  setListening(action);
                  setError('');
                }}
                onBlur={() => setListening(null)}
                onKeyDown={(e) => {
                  if (listening !== action) return;
                  if (e.key === 'Tab') {
                    setListening(null);
                    return;
                  }
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    setListening(null);
                    setError('');
                    return;
                  }
                  const key = e.key.toLowerCase();
                  if (e.ctrlKey || e.metaKey || e.altKey || !validKey(key)) {
                    setError(t('Choose a letter, number, or Space without modifiers.'));
                    return;
                  }
                  const conflict = SHORTCUTS.find(
                    ([other]) => other !== action && settings.keys[other] === key,
                  );
                  if (conflict) {
                    setError(
                      t('{key} is already assigned to {action}. Choose another key.', {
                        key: keyLabel(key),
                        action: t(conflict[1]),
                      }),
                    );
                    return;
                  }
                  update('keys', { ...settings.keys, [action]: key });
                  setListening(null);
                  setError('');
                }}
              >
                {listening === action ? t('Press a key…') : keyLabel(settings.keys[action])}
              </button>
            </div>
          ))}
        </div>
        <p className="key-feedback" role="status">
          {error || (listening ? t('Waiting for your new shortcut…') : '')}
        </p>
        <button
          className="text-button"
          onClick={() => {
            update('keys', { ...DEFAULT_SETTINGS.keys });
            setError('');
            setListening(null);
          }}
        >
          {t('Reset shortcuts')}
        </button>
      </section>
      <p className="setting-note settings-footer">
        {t(
          'Your game pauses while this panel is open. Settings do not change your bankroll or stats.',
        )}
      </p>
    </Dialog>
  );
}
