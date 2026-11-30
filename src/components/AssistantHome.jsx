import { useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  FastForward,
  FileText,
  Gauge,
  HelpCircle,
  History,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { GlassCard, MagneticButton } from './GlassCard';
import { MicrophoneOrb } from './MicrophoneOrb';

export function AssistantHome({
  language,
  isListening,
  isSpeaking,
  isProcessing,
  continuousMode,
  demoMode,
  aiConfigured,
  speechVoiceMissing,
  onboardingSkipped,
  micError,
  interimTranscript,
  messages,
  unreadNotifications,
  voiceSpeed,
  onToggleListening,
  onToggleContinuous,
  onStopSpeaking,
  onRepeatLast,
  onRepeatSlowly,
  onCancelOperation,
  onSubmitCommand,
  onNavigate,
  onReadWelcome,
  onSkipWelcome,
  onReadHelp,
  onToggleDemoMode,
}) {
  const t = TRANSLATIONS[language];
  const hs = t.homeStrings;
  const [typedCommand, setTypedCommand] = useState('');

  const handleTextSubmit = (e) => {
    e.preventDefault();
    const cleaned = typedCommand.trim();
    if (!cleaned) return;
    setTypedCommand('');
    onSubmitCommand(cleaned);
  };

  const micLabel = isProcessing
    ? t.micProcessing
    : isListening
      ? t.micStop
      : t.micStart;

  return (
    <div className="space-y-8">
      {!aiConfigured && (
        <GlassCard
          as="section"
          ariaLabel={hs.aiNoticeAria}
          className="p-5 border border-amber-500/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-[var(--va-warn-text)]">
              {demoMode ? hs.demoActiveTitle : hs.aiKeyMissingTitle}
            </h2>
            <p className="text-sm text-[var(--va-text-secondary)]">
              {demoMode ? hs.demoActiveDesc : hs.aiKeyMissingDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDemoMode}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-600 text-white font-semibold text-sm whitespace-nowrap shrink-0 hover:bg-amber-700 transition-colors"
          >
            {demoMode ? hs.disableDemoBtn : hs.enableDemoBtn}
          </button>
        </GlassCard>
      )}

      {speechVoiceMissing && (
        <div
          role="note"
          className="rounded-xl border border-[var(--va-warn-border)] bg-[var(--va-warn-bg)] p-4 text-sm font-medium text-[var(--va-warn-text)]"
        >
          {t.speechFallbackNotice}
        </div>
      )}

      <section
        aria-labelledby="assistant-hero-heading"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch"
      >
        <GlassCard
          delay={0.02}
          className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[var(--va-primary)]">
                {t.brandName} · {t.label} · {hs.speedLabel} {voiceSpeed.toFixed(1)}x
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onReadWelcome}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                  {t.replayWelcomeBtn}
                </button>
                {!onboardingSkipped && (
                  <button
                    type="button"
                    onClick={onSkipWelcome}
                    className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <FastForward className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                    {t.skipWelcomeBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReadHelp}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                  {hs.voiceHelpShortcutBtn}
                </button>
              </div>
            </div>

            <h1
              id="assistant-hero-heading"
              tabIndex={-1}
              data-page-heading
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight text-[var(--va-text)] text-balance leading-tight focus:outline-none"
            >
              {t.heroHeadline}
            </h1>

            <p className="text-base sm:text-lg text-[var(--va-text-secondary)] max-w-2xl">
              {t.heroSubhead}
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-[var(--va-border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={continuousMode}
                  onChange={onToggleContinuous}
                  className="w-5 h-5 rounded accent-[var(--va-primary)]"
                />
                <span className="text-base font-semibold text-[var(--va-text)]">
                  {t.continuousLabel}
                </span>
              </label>

              <span className="text-sm text-[var(--va-text-secondary)]">
                {hs.shortcutsHint}
              </span>
            </div>

            <form onSubmit={handleTextSubmit} className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="typed-command-input" className="sr-only">
                {hs.typedCmdLabel}
              </label>
              <input
                id="typed-command-input"
                type="text"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                placeholder={hs.typedCmdPlaceholder}
                className="flex-1 min-h-[48px] px-4 py-3 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] placeholder:text-[var(--va-text-secondary)]/70 text-base shadow-inner"
              />
              <MagneticButton
                type="submit"
                disabled={isProcessing || !typedCommand.trim()}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] disabled:opacity-50 text-white font-semibold text-base inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(20,116,201,0.28)]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {hs.sendBtn}
              </MagneticButton>
            </form>
          </div>
        </GlassCard>

        <GlassCard
          delay={0.08}
          className="lg:col-span-5 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4"
        >
          <MicrophoneOrb
            isListening={isListening}
            isProcessing={isProcessing}
            isSpeaking={isSpeaking}
            hasError={Boolean(micError)}
            label={micLabel}
            onClick={onToggleListening}
          />

          <div className="min-h-[44px] flex flex-col items-center justify-center gap-1">
            {isListening && (
              <p className="text-base font-bold text-[var(--va-primary)]">
                {interimTranscript ? `"${interimTranscript}"` : t.listeningStarted}
              </p>
            )}
            {!isListening && isSpeaking && (
              <p className="text-base font-semibold text-[var(--va-primary)]">
                {hs.speakingNow}
              </p>
            )}
            {!isListening && !isSpeaking && isProcessing && (
              <p className="text-base font-semibold text-[var(--va-primary)]">
                {t.processingCommand}
              </p>
            )}
            {!isListening && !isSpeaking && !isProcessing && (
              <p className="text-sm text-[var(--va-text-secondary)]">
                {hs.idleMicHint}
              </p>
            )}
            {micError && (
              <p role="alert" className="text-sm font-semibold text-[var(--va-danger-text)] mt-1">
                {micError}
              </p>
            )}
          </div>

          <div className="w-full grid grid-cols-2 gap-3 pt-3 border-t border-[var(--va-border-subtle)]">
            <button
              type="button"
              onClick={onRepeatLast}
              className="min-h-[44px] px-3 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
              {hs.repeatBtn}
            </button>
            <button
              type="button"
              onClick={onRepeatSlowly}
              className="min-h-[44px] px-3 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Gauge className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
              {hs.slowerBtn}
            </button>
            <button
              type="button"
              onClick={onStopSpeaking}
              className="min-h-[44px] px-3 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Square className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
              {hs.stopVoiceBtn}
            </button>
            <button
              type="button"
              onClick={onCancelOperation}
              className="min-h-[44px] px-3 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <XCircle className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
              {hs.cancelBtn}
            </button>
          </div>
        </GlassCard>
      </section>

      <section aria-labelledby="quick-commands-heading" className="space-y-4">
        <h2 id="quick-commands-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
          {t.quickCommandsTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {t.quickCommands.map((cmd, idx) => (
            <GlassCard key={cmd} delay={idx * 0.03} className="p-0">
              <button
                type="button"
                onClick={() => onSubmitCommand(cmd)}
                className="w-full min-h-[56px] text-left px-5 py-3.5 text-base font-semibold text-[var(--va-text)] hover:text-[var(--va-primary)] transition-colors"
              >
                &ldquo;{cmd}&rdquo;
              </button>
            </GlassCard>
          ))}
        </div>
      </section>

      <section aria-labelledby="workspace-sections-heading" className="space-y-4">
        <h2 id="workspace-sections-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
          {hs.workspaceHeading}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard delay={0.02} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('camera')}
              className="w-full min-h-[104px] text-left p-5 flex flex-col justify-between gap-2.5"
            >
              <Camera className="w-6 h-6 text-[var(--va-primary)]" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-lg text-[var(--va-text)]">{hs.tools.cameraTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.cameraDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.05} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('reader')}
              className="w-full min-h-[104px] text-left p-5 flex flex-col justify-between gap-2.5"
            >
              <FileText className="w-6 h-6 text-[var(--va-primary)]" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-lg text-[var(--va-text)]">{hs.tools.readerTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.readerDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.08} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="w-full min-h-[104px] text-left p-5 flex flex-col justify-between gap-2.5"
            >
              <Search className="w-6 h-6 text-[var(--va-primary)]" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-lg text-[var(--va-text)]">{hs.tools.searchTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.searchDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.11} className="p-0 border-rose-400/55">
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="w-full min-h-[104px] text-left p-5 flex flex-col justify-between gap-2.5"
            >
              <ShieldAlert className="w-6 h-6 text-rose-600" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-lg text-[var(--va-text)]">{hs.tools.emergencyTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.emergencyDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.14} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="w-full min-h-[84px] text-left p-5 flex items-center gap-4"
            >
              <BookOpen className="w-6 h-6 text-[var(--va-primary)] shrink-0" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-base text-[var(--va-text)]">{hs.tools.savedTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.savedDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.17} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="w-full min-h-[84px] text-left p-5 flex items-center gap-4"
            >
              <Bell className="w-6 h-6 text-[var(--va-primary)] shrink-0" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-base text-[var(--va-text)]">
                  {hs.tools.notificationsTitle}{' '}
                  {unreadNotifications > 0 ? `(${unreadNotifications} ${hs.tools.unreadSuffix})` : ''}
                </p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.notificationsDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.2} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="w-full min-h-[84px] text-left p-5 flex items-center gap-4"
            >
              <History className="w-6 h-6 text-[var(--va-primary)] shrink-0" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-base text-[var(--va-text)]">{hs.tools.historyTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.historyDesc}</p>
              </div>
            </button>
          </GlassCard>

          <GlassCard delay={0.23} className="p-0">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full min-h-[84px] text-left p-5 flex items-center gap-4"
            >
              <Settings className="w-6 h-6 text-[var(--va-primary)] shrink-0" aria-hidden="true" />
              <div>
                <p className="font-display font-bold text-base text-[var(--va-text)]">{hs.tools.settingsTitle}</p>
                <p className="text-sm text-[var(--va-text-secondary)]">{hs.tools.settingsDesc}</p>
              </div>
            </button>
          </GlassCard>
        </div>
      </section>

      <section aria-labelledby="conversation-log-heading" aria-live="off" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="conversation-log-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
            {hs.transcriptHeading}
          </h2>
          <span className="text-sm font-semibold text-[var(--va-text-secondary)] font-mono-tabular">
            {messages.length} {messages.length === 1 ? hs.messageSingular : hs.messagePlural}
          </span>
        </div>

        <GlassCard interactive={false} className="divide-y divide-[var(--va-border-subtle)]">
          {messages.length === 0 ? (
            <p className="p-6 text-base text-[var(--va-text-secondary)]">
              {hs.noMessages}
            </p>
          ) : (
            messages.slice(-8).map((msg) => (
              <article key={msg.id} className="p-5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[var(--va-text-secondary)]">
                  <span className="font-bold text-[var(--va-text)]">
                    {msg.role === 'user' ? hs.youLabel : hs.assistantLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-base text-[var(--va-text)]">{msg.text}</p>
              </article>
            ))
          )}
        </GlassCard>
      </section>
    </div>
  );
}
