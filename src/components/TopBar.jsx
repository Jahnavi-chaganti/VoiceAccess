import { motion } from 'motion/react';
import { Camera, FileText, Mic, Search, ShieldAlert } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { MagneticButton } from './GlassCard';

export function TopBar({
  currentSection,
  onNavigate,
  language,
  user,
  onSignIn,
  onSignOut,
}) {
  const t = TRANSLATIONS[language];
  const ac = t.appChrome;

  const primaryLinks = [
    { id: 'home', label: t.navLabels.home, icon: Mic },
    { id: 'camera', label: t.navLabels.camera, icon: Camera },
    { id: 'reader', label: t.navLabels.reader, icon: FileText },
    { id: 'search', label: t.navLabels.search, icon: Search },
    { id: 'emergency', label: t.navLabels.emergency, icon: ShieldAlert },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 va-glass-strong border-x-0 border-t-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-extrabold tracking-tight text-[var(--va-text)] hover:text-[var(--va-primary)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
            aria-label={ac.homeAria}
          >
            {t.brandName}
          </button>

          <nav aria-label={ac.primaryNavAria} className="hidden md:flex items-center gap-7">
            {primaryLinks.map((link) => {
              const isActive = currentSection === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onNavigate(link.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[44px] px-1 text-base font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[var(--va-primary)]'
                      : 'text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="va-nav-underline"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-0 right-0 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-[#1474C9] via-[#38A9F5] to-[#67E8F9]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <MagneticButton
                type="button"
                onClick={onSignOut}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass border border-[var(--va-border)] hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] whitespace-nowrap shrink-0"
                ariaLabel={ac.signOutAria.replace('{name}', user.displayName || user.email || '')}
              >
                {ac.signOut}
              </MagneticButton>
            ) : (
              <MagneticButton
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] text-sm font-semibold text-white shadow-[0_8px_22px_rgba(20,116,201,0.3)] whitespace-nowrap shrink-0"
              >
                {ac.signInGoogle}
              </MagneticButton>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label={ac.mobileNavAria}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 va-glass-strong border-x-0 border-b-0"
      >
        <div className="grid grid-cols-5 h-16">
          {primaryLinks.map((link) => {
            const Icon = link.icon;
            const isActive = currentSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={link.label}
                className={`relative flex flex-col items-center justify-center min-h-[48px] px-1 transition-colors ${
                  isActive
                    ? 'text-[var(--va-primary)] font-bold'
                    : 'text-[var(--va-text-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="va-mobile-nav-indicator"
                    className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-gradient-to-r from-[#1474C9] to-[#67E8F9]"
                  />
                )}
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] mt-1 whitespace-nowrap truncate max-w-full">
                  {link.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
