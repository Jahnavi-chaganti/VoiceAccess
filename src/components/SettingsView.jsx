import { useEffect, useRef, useState } from 'react';
import { Trash2, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { GlassCard, MagneticButton } from './GlassCard';

export function SettingsView({
  preferences,
  onUpdate,
  onDeleteAllData,
  onSpeak,
}) {
  const ss = TRANSLATIONS[preferences.preferredLanguage].settingsStrings;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const deleteDialogRef = useRef(null);
  const deleteTriggerRef = useRef(null);

  useEffect(() => {
    if (confirmDelete) {
      deleteDialogRef.current?.focus();
    }
  }, [confirmDelete]);

  useEffect(() => {
    if (!confirmDelete) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setConfirmDelete(false);
        onSpeak(ss.deletionCancelled);
        window.requestAnimationFrame(() => deleteTriggerRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [confirmDelete, onSpeak, ss.deletionCancelled]);

  const handleLanguageChange = async (lang) => {
    await onUpdate({ preferredLanguage: lang });
    const confirmText = TRANSLATIONS[lang].settingsStrings.languageChanged;
    setStatusMessage(confirmText);
    onSpeak(confirmText);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1
          tabIndex={-1}
          data-page-heading
          className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--va-text)] focus:outline-none"
        >
          {ss.title}
        </h1>
        <p className="text-base text-[var(--va-text-secondary)] mt-1">{ss.subtitle}</p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-[var(--va-success-border)] bg-[var(--va-success-bg)] p-4 text-[var(--va-success-text)] font-medium text-base"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <GlassCard
          as="section"
          ariaLabelledBy="speech-settings-heading"
          className="p-6 space-y-6"
        >
          <h2 id="speech-settings-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
            {ss.speechHeading}
          </h2>

          <div className="space-y-2" role="group" aria-labelledby="pref-lang-label">
            <span id="pref-lang-label" className="block text-sm font-semibold text-[var(--va-text)]">
              {ss.preferredLangLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'en', label: 'English' },
                { id: 'te', label: 'తెలుగు (Telugu)' },
                { id: 'hi', label: 'हिन्दी (Hindi)' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  aria-pressed={preferences.preferredLanguage === lang.id}
                  onClick={() => void handleLanguageChange(lang.id)}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl text-base font-semibold transition-colors ${
                    preferences.preferredLanguage === lang.id
                      ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                      : 'va-glass-strong text-[var(--va-text)] hover:bg-[var(--va-surface-elevated)]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm font-semibold">
              <label htmlFor="voice-speed-range" className="text-[var(--va-text)]">
                {ss.speedLabel}
              </label>
              <span className="font-mono-tabular text-[var(--va-primary)]">
                {preferences.voiceSpeed.toFixed(1)}x
              </span>
            </div>
            <input
              id="voice-speed-range"
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              aria-valuetext={ss.speedValueText.replace('{val}', preferences.voiceSpeed.toFixed(1))}
              value={preferences.voiceSpeed}
              onChange={(e) => void onUpdate({ voiceSpeed: Number(e.target.value) })}
              className="w-full accent-[var(--va-primary)] h-3"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm font-semibold">
              <label htmlFor="voice-volume-range" className="text-[var(--va-text)]">
                {ss.volumeLabel}
              </label>
              <span className="font-mono-tabular text-[var(--va-primary)]">
                {Math.round(preferences.voiceVolume * 100)}%
              </span>
            </div>
            <input
              id="voice-volume-range"
              type="range"
              min="0"
              max="1"
              step="0.1"
              aria-valuetext={ss.volumeValueText.replace('{val}', String(Math.round(preferences.voiceVolume * 100)))}
              value={preferences.voiceVolume}
              onChange={(e) => void onUpdate({ voiceVolume: Number(e.target.value) })}
              className="w-full accent-[var(--va-primary)] h-3"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="assistant-voice-select" className="block text-sm font-semibold text-[var(--va-text)]">
              {ss.voiceLabel}
            </label>
            <select
              id="assistant-voice-select"
              value={preferences.preferredVoice}
              onChange={(e) => void onUpdate({ preferredVoice: e.target.value })}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/80 text-[var(--va-text)] text-base"
            >
              <option value="browser">{ss.voiceOptions.browser}</option>
              <option value="Kore">{ss.voiceOptions.Kore}</option>
              <option value="Puck">{ss.voiceOptions.Puck}</option>
              <option value="Charon">{ss.voiceOptions.Charon}</option>
              <option value="Fenrir">{ss.voiceOptions.Fenrir}</option>
              <option value="Zephyr">{ss.voiceOptions.Zephyr}</option>
            </select>
          </div>

          <MagneticButton
            type="button"
            onClick={() => onSpeak(TRANSLATIONS[preferences.preferredLanguage].welcomeGreeting)}
            className="min-h-[48px] px-5 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
            {ss.testVoiceBtn}
          </MagneticButton>
        </GlassCard>

        <GlassCard
          as="section"
          ariaLabelledBy="visual-privacy-heading"
          className="p-6 space-y-5"
        >
          <h2 id="visual-privacy-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
            {ss.displayHeading}
          </h2>

          <label className="flex items-center justify-between gap-4 min-h-[48px] cursor-pointer">
            <div>
              <span className="block text-base font-semibold text-[var(--va-text)]">{ss.highContrastLabel}</span>
              <span className="block text-sm text-[var(--va-text-secondary)]">
                {ss.highContrastDesc}
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.highContrast}
              onChange={(e) => void onUpdate({ highContrast: e.target.checked })}
              className="w-6 h-6 rounded accent-[var(--va-primary)] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 min-h-[48px] cursor-pointer">
            <div>
              <span className="block text-base font-semibold text-[var(--va-text)]">{ss.largeTextLabel}</span>
              <span className="block text-sm text-[var(--va-text-secondary)]">
                {ss.largeTextDesc}
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.largeText}
              onChange={(e) => void onUpdate({ largeText: e.target.checked })}
              className="w-6 h-6 rounded accent-[var(--va-primary)] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 min-h-[48px] cursor-pointer">
            <div>
              <span className="block text-base font-semibold text-[var(--va-text)]">{ss.reducedMotionLabel}</span>
              <span className="block text-sm text-[var(--va-text-secondary)]">
                {ss.reducedMotionDesc}
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.reducedMotion}
              onChange={(e) => void onUpdate({ reducedMotion: e.target.checked })}
              className="w-6 h-6 rounded accent-[var(--va-primary)] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 min-h-[48px] cursor-pointer">
            <div>
              <span className="block text-base font-semibold text-[var(--va-text)]">
                {ss.autoSpeakLabel}
              </span>
              <span className="block text-sm text-[var(--va-text-secondary)]">
                {ss.autoSpeakDesc}
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.autoSpeak}
              onChange={(e) => void onUpdate({ autoSpeak: e.target.checked })}
              className="w-6 h-6 rounded accent-[var(--va-primary)] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 min-h-[48px] cursor-pointer pt-3 border-t border-[var(--va-border-subtle)]">
            <div>
              <span className="block text-base font-semibold text-[var(--va-text)]">{ss.saveHistoryLabel}</span>
              <span className="block text-sm text-[var(--va-text-secondary)]">
                {ss.saveHistoryDesc}
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.consentSaveHistory}
              onChange={(e) => void onUpdate({ consentSaveHistory: e.target.checked })}
              className="w-6 h-6 rounded accent-[var(--va-primary)] shrink-0"
            />
          </label>

          <div className="pt-4 border-t border-[var(--va-border-subtle)] space-y-3">
            {!confirmDelete ? (
              <button
                ref={deleteTriggerRef}
                type="button"
                onClick={() => {
                  setConfirmDelete(true);
                  onSpeak(ss.deleteAllConfirmPromptVoice);
                }}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] text-[var(--va-danger-text)] font-semibold inline-flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {ss.deleteAllBtn}
              </button>
            ) : (
              <div
                ref={deleteDialogRef}
                tabIndex={-1}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-all-data-title"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setConfirmDelete(false);
                    onSpeak(ss.deletionCancelled);
                    window.requestAnimationFrame(() => deleteTriggerRef.current?.focus());
                  }
                }}
                className="rounded-xl border-2 border-rose-500 bg-[var(--va-danger-bg)] p-4 space-y-3 focus:outline-none"
              >
                <h3 id="delete-all-data-title" className="font-display text-base font-bold text-[var(--va-danger-text)]">
                  {ss.confirmDeleteTitle}
                </h3>
                <p className="text-sm font-medium text-[var(--va-danger-text)]">
                  {ss.confirmDeletePrompt}
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteAllData();
                      setConfirmDelete(false);
                      setStatusMessage(ss.deletedAllNotice);
                      onSpeak(ss.deletedAllNotice);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold text-sm"
                  >
                    {ss.deleteConfirmBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      onSpeak(ss.deletionCancelled);
                      window.requestAnimationFrame(() => deleteTriggerRef.current?.focus());
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold text-sm"
                  >
                    {ss.cancelBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
