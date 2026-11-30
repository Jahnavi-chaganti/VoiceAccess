import { Component } from 'react';
import { TRANSLATIONS } from '../i18n/translations';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    const docLang = typeof document !== 'undefined' ? document.documentElement.lang : 'en';
    const es = (TRANSLATIONS[docLang] || TRANSLATIONS.en).errorStrings;
    let readable = error.message || es.fallbackMsg;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed.error) {
        readable = `${parsed.operationType || 'operation'}: ${parsed.error}`;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error, info) {
    console.error('VoiceAccess boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const docLang = typeof document !== 'undefined' ? document.documentElement.lang : 'en';
      const es = (TRANSLATIONS[docLang] || TRANSLATIONS.en).errorStrings;
      return (
        <main
          role="alert"
          className="min-h-screen bg-[var(--va-bg)] text-[var(--va-text)] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full rounded-2xl va-glass p-8 space-y-5">
            <h1 className="font-display text-2xl font-bold text-[var(--va-text)]">
              {es.title}
            </h1>
            <p className="text-base text-[var(--va-text-secondary)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white font-semibold transition-colors"
            >
              {es.reloadBtn}
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
