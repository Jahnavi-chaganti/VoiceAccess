import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, MapPin, Search, Square, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { performVoiceSearch } from '../lib/api';
import { GlassCard, MagneticButton } from './GlassCard';

const MODES = ['web', 'places', 'url'];

export function VoiceSearchView({
  language,
  pendingQuery,
  onSpeak,
  onStopSpeaking,
  onLogActivity,
}) {
  const ss = TRANSLATIONS[language].searchStrings;
  const [queryText, setQueryText] = useState('');
  const [mode, setMode] = useState('web');
  const [useLocation, setUseLocation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [result, setResult] = useState(null);

  const getPermissionedLocation = () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(undefined);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => resolve(undefined),
        { timeout: 6000 },
      );
    });
  };

  const executeSearch = useCallback(
    async (q, searchMode, customUrl) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      setLoading(true);
      setErrorMsg(null);
      setQueryText(trimmed);
      setMode(searchMode);
      onSpeak(ss.searchingNotice);

      try {
        let latLng;
        if (searchMode === 'places' && useLocation) {
          latLng = await getPermissionedLocation();
        }
        const res = await performVoiceSearch({
          query: trimmed,
          language,
          mode: searchMode,
          url: customUrl || (searchMode === 'url' ? trimmed : undefined),
          latLng,
        });
        const data = {
          query: trimmed,
          mode: searchMode,
          answer: res.answer,
          sources: res.sources,
          timestamp: new Date().toISOString(),
        };
        setResult(data);
        onSpeak(res.answer || ss.noSummaryNotice);
        onLogActivity('search', `Search (${searchMode}): ${trimmed}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : ss.searchFailedErr;
        setErrorMsg(msg);
        onSpeak(msg);
      } finally {
        setLoading(false);
      }
    },
    [language, onLogActivity, onSpeak, ss.noSummaryNotice, ss.searchFailedErr, ss.searchingNotice, useLocation],
  );

  useEffect(() => {
    if (!pendingQuery) return;
    void executeSearch(pendingQuery.query, pendingQuery.mode, pendingQuery.url);
  }, [pendingQuery?.nonce]);

  const handleSubmit = (e) => {
    e.preventDefault();
    void executeSearch(queryText, mode);
  };

  const handleTabKeyDown = (e, currentIdx) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setMode(MODES[(currentIdx + 1) % MODES.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setMode(MODES[(currentIdx - 1 + MODES.length) % MODES.length]);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1
          tabIndex={-1}
          data-page-heading
          className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--va-text)] focus:outline-none"
        >
          {ss.pageTitle}
        </h1>
        <p className="text-base text-[var(--va-text-secondary)] mt-1">
          {ss.pageSubtitle}
        </p>
      </div>

      <GlassCard as="section" ariaLabel={ss.controlsAria} className="p-6 space-y-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={ss.modeTablistAria}>
          <button
            id="search-tab-web"
            type="button"
            role="tab"
            aria-selected={mode === 'web'}
            aria-controls="search-tabpanel"
            onKeyDown={(e) => handleTabKeyDown(e, 0)}
            onClick={() => setMode('web')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'web'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
            }`}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            {ss.tabWeb}
          </button>

          <button
            id="search-tab-places"
            type="button"
            role="tab"
            aria-selected={mode === 'places'}
            aria-controls="search-tabpanel"
            onKeyDown={(e) => handleTabKeyDown(e, 1)}
            onClick={() => setMode('places')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'places'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
            }`}
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
            {ss.tabPlaces}
          </button>

          <button
            id="search-tab-url"
            type="button"
            role="tab"
            aria-selected={mode === 'url'}
            aria-controls="search-tabpanel"
            onKeyDown={(e) => handleTabKeyDown(e, 2)}
            onClick={() => setMode('url')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'url'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
            }`}
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            {ss.tabUrl}
          </button>
        </div>

        <div id="search-tabpanel" role="tabpanel" aria-labelledby={`search-tab-${mode}`} className="space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="voice-search-input" className="sr-only">
              {mode === 'url' ? ss.urlInputLabel : ss.queryInputLabel}
            </label>
            <input
              id="voice-search-input"
              type={mode === 'url' ? 'url' : 'text'}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={
                mode === 'url'
                  ? ss.urlPlaceholder
                  : mode === 'places'
                    ? ss.placesPlaceholder
                    : ss.webPlaceholder
              }
              className="flex-1 min-h-[48px] px-4 py-3 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
            />
            <MagneticButton
              type="submit"
              disabled={loading || !queryText.trim()}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] disabled:opacity-50 text-white font-semibold whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
            >
              {loading ? ss.searchingBtn : mode === 'url' ? ss.readWebsiteBtn : ss.searchBtn}
            </MagneticButton>
          </form>

          {mode === 'places' && (
            <label className="inline-flex items-center gap-3 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={useLocation}
                onChange={(e) => setUseLocation(e.target.checked)}
                className="w-5 h-5 rounded accent-[var(--va-primary)]"
              />
              <span className="text-sm font-medium text-[var(--va-text-secondary)]">
                {ss.shareLocationLabel}
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--va-border-subtle)]">
          <button
            type="button"
            onClick={() => void executeSearch(ss.quickWeather, 'web')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)]"
          >
            {ss.quickWeather}
          </button>
          <button
            type="button"
            onClick={() => void executeSearch(ss.quickHospitalsQuery, 'places')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)]"
          >
            {ss.quickHospitals}
          </button>
        </div>
      </GlassCard>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] p-4 text-[var(--va-danger-text)] font-medium text-base"
        >
          {errorMsg}
        </div>
      )}

      {loading && (
        <GlassCard interactive={false} className="p-6 space-y-3">
          <div className="h-5 w-1/3 rounded-lg va-skeleton" />
          <div className="h-5 w-full rounded-lg va-skeleton" />
          <div className="h-5 w-4/5 rounded-lg va-skeleton" />
        </GlassCard>
      )}

      {result && !loading && (
        <GlassCard
          as="section"
          ariaLabelledBy="search-answer-heading"
          className="p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="search-answer-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
              {ss.answerForPrefix} &ldquo;{result.query}&rdquo;
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSpeak(result.answer)}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {ss.readAloudBtn}
              </button>
              <button
                type="button"
                onClick={onStopSpeaking}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2"
              >
                <Square className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {ss.stopSpeakingBtn}
              </button>
            </div>
          </div>

          <p className="text-base sm:text-lg text-[var(--va-text)] whitespace-pre-wrap leading-relaxed">
            {result.answer}
          </p>

          {result.sources.length > 0 && (
            <div className="pt-4 border-t border-[var(--va-border-subtle)] space-y-2">
              <h3 className="text-sm font-semibold text-[var(--va-text-secondary)]">
                {ss.verifiedSourcesHeading}
              </h3>
              <ul className="space-y-2">
                {result.sources.map((src) => (
                  <li key={src.uri}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--va-primary)] hover:underline min-h-[36px]"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{src.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}
