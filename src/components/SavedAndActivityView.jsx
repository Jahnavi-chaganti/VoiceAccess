import { useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, Check, History, Trash2, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { GlassCard } from './GlassCard';

const TABS = ['saved', 'notifications', 'history'];

export function SavedAndActivityView({
  language,
  activeTab,
  documents,
  notifications,
  activities,
  onSwitchTab,
  onOpenInReader,
  onDeleteDocument,
  onMarkNotificationRead,
  onSpeak,
}) {
  const t = TRANSLATIONS[language];
  const ss = t.savedStrings;
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState(null);
  const deleteDialogRef = useRef(null);

  useEffect(() => {
    if (pendingDeleteDoc) {
      deleteDialogRef.current?.focus();
    }
  }, [pendingDeleteDoc]);

  useEffect(() => {
    if (!pendingDeleteDoc) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPendingDeleteDoc(null);
        onSpeak(ss.deletionCancelled);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onSpeak, pendingDeleteDoc, ss.deletionCancelled]);

  const handleTabKeyDown = (e, currentIdx) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSwitchTab(TABS[(currentIdx + 1) % TABS.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSwitchTab(TABS[(currentIdx - 1 + TABS.length) % TABS.length]);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1
          tabIndex={-1}
          data-page-heading
          className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--va-text)] focus:outline-none"
        >
          {ss.pageTitle}
        </h1>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={ss.tablistAria}>
          <button
            id="tab-saved"
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            aria-controls="panel-saved"
            onKeyDown={(e) => handleTabKeyDown(e, 0)}
            onClick={() => onSwitchTab('saved')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'saved'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            {ss.tabSaved} ({documents.length})
          </button>
          <button
            id="tab-notifications"
            type="button"
            role="tab"
            aria-selected={activeTab === 'notifications'}
            aria-controls="panel-notifications"
            onKeyDown={(e) => handleTabKeyDown(e, 1)}
            onClick={() => onSwitchTab('notifications')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 ${
              activeTab === 'notifications'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text)] hover:bg-[var(--va-surface-elevated)]'
            }`}
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {ss.tabNotifications} ({notifications.length})
          </button>
          <button
            id="tab-history"
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            aria-controls="panel-history"
            onKeyDown={(e) => handleTabKeyDown(e, 2)}
            onClick={() => onSwitchTab('history')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 ${
              activeTab === 'history'
                ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white shadow-sm'
                : 'va-glass-strong text-[var(--va-text)] hover:bg-[var(--va-surface-elevated)]'
            }`}
          >
            <History className="w-4 h-4" aria-hidden="true" />
            {ss.tabHistory} ({activities.length})
          </button>
        </div>
      </div>

      {activeTab === 'saved' && (
        <section
          id="panel-saved"
          role="tabpanel"
          aria-labelledby="tab-saved"
          className="space-y-4"
        >
          {pendingDeleteDoc && (
            <div
              ref={deleteDialogRef}
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-saved-doc-title"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setPendingDeleteDoc(null);
                  onSpeak(ss.deletionCancelled);
                }
              }}
              className="rounded-xl border-2 border-rose-500 bg-[var(--va-danger-bg)] p-5 space-y-3 focus:outline-none"
            >
              <h2 id="delete-saved-doc-title" className="font-display text-lg font-bold text-[var(--va-danger-text)]">
                {ss.deleteConfirmTitle}
              </h2>
              <p className="text-sm font-medium text-[var(--va-danger-text)]">
                {ss.deletePrompt.replace('{title}', pendingDeleteDoc.title)}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const target = pendingDeleteDoc;
                    setPendingDeleteDoc(null);
                    await onDeleteDocument(target.id);
                    onSpeak(`${ss.deletedNotice} ${target.title}`);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold text-sm"
                >
                  {ss.deleteConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingDeleteDoc(null);
                    onSpeak(ss.deletionCancelled);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold text-sm"
                >
                  {ss.cancelBtn}
                </button>
              </div>
            </div>
          )}

          {documents.length === 0 ? (
            <GlassCard interactive={false} className="p-8 text-base text-[var(--va-text-secondary)]">
              {ss.emptyDocs}
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {documents.map((d, idx) => (
                <GlassCard
                  key={d.id}
                  as="article"
                  delay={idx * 0.04}
                  className="p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--va-primary)] font-mono-tabular">
                      {d.sourceType} · {d.language.toUpperCase()} · {new Date(d.createdAt).toLocaleDateString(t.speechLocale)}
                    </p>
                    <h2 className="font-display text-lg font-bold text-[var(--va-text)]">{d.title}</h2>
                    <p className="text-sm text-[var(--va-text-secondary)] line-clamp-3">
                      {d.summary || d.extractedText}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--va-border-subtle)]">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInReader({
                          title: d.title,
                          documentType: d.sourceType,
                          extractedText: d.extractedText,
                          paragraphs: d.extractedText.split(/\n+/).filter(Boolean),
                          summary: d.summary,
                          warnings: [],
                        })
                      }
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white text-sm font-semibold"
                    >
                      {ss.openInReaderBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeak(`${d.title}. ${d.extractedText}`)}
                      className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-[var(--va-text)] text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                      {ss.listenBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDeleteDoc(d);
                        onSpeak(ss.confirmDeleteVoice.replace('{title}', d.title));
                      }}
                      aria-label={ss.deleteDocAria.replace('{title}', d.title)}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-400/50 text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1.5 text-sm font-semibold"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      {ss.deleteBtn}
                    </button>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'notifications' && (
        <section
          id="panel-notifications"
          role="tabpanel"
          aria-labelledby="tab-notifications"
          className="space-y-4"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (notifications.length === 0) {
                  onSpeak(ss.noNotificationsVoice);
                  return;
                }
                onSpeak(
                  notifications
                    .slice(0, 5)
                    .map((n, i) => {
                      const title = n.id === 'guest_welcome' ? ss.guestWelcomeTitle : n.title;
                      const body = n.id === 'guest_welcome' ? ss.guestWelcomeBody : n.body;
                      return `${ss.notificationItemPrefix} ${i + 1}: ${title}. ${body}`;
                    })
                    .join(' '),
                );
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              {ss.readAllAlertsBtn}
            </button>
          </div>
          <GlassCard interactive={false} className="divide-y divide-[var(--va-border-subtle)]">
            {notifications.length === 0 ? (
              <p className="p-6 text-base text-[var(--va-text-secondary)]">{ss.noNotificationsText}</p>
            ) : (
              notifications.map((n) => {
                const title = n.id === 'guest_welcome' ? ss.guestWelcomeTitle : n.title;
                const body = n.id === 'guest_welcome' ? ss.guestWelcomeBody : n.body;
                return (
                  <article key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono-tabular font-semibold text-[var(--va-primary)]">
                        {n.severity.toUpperCase()} · {n.read ? ss.readStatus : ss.unreadStatus} ·{' '}
                        {new Date(n.createdAt).toLocaleString(t.speechLocale)}
                      </p>
                      <h2 className="font-display text-lg font-bold text-[var(--va-text)]">{title}</h2>
                      <p className="text-base text-[var(--va-text-secondary)]">{body}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSpeak(`${title}. ${body}`)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl va-glass-strong text-[var(--va-text)] text-sm font-semibold"
                      >
                        {ss.speakBtn}
                      </button>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void onMarkNotificationRead(n.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-500/45 bg-emerald-50/75 text-emerald-800 text-sm font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          {ss.markReadBtn}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </GlassCard>
        </section>
      )}

      {activeTab === 'history' && (
        <section
          id="panel-history"
          role="tabpanel"
          aria-labelledby="tab-history"
        >
          <GlassCard interactive={false} className="divide-y divide-[var(--va-border-subtle)]">
            {activities.length === 0 ? (
              <p className="p-6 text-base text-[var(--va-text-secondary)]">
                {ss.emptyHistory}
              </p>
            ) : (
              activities.map((a) => (
                <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono-tabular font-semibold text-[var(--va-primary)]">
                      {a.category} · {a.language.toUpperCase()}
                    </p>
                    <p className="text-base text-[var(--va-text)] mt-0.5">{a.summary}</p>
                  </div>
                  <span className="text-xs font-mono-tabular text-[var(--va-text-secondary)] shrink-0">
                    {new Date(a.createdAt).toLocaleString(t.speechLocale)}
                  </span>
                </div>
              ))
            )}
          </GlassCard>
        </section>
      )}
    </div>
  );
}
