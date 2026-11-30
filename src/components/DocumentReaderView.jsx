import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gauge,
  HelpCircle,
  Languages,
  ListEnd,
  MessageCircleQuestionMark,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { explainDocument, extractDocumentFromImage, translateDocument } from '../lib/api';
import { pauseSpeaking, resumeSpeaking, stopSpeaking } from '../lib/speech';
import { GlassCard, MagneticButton } from './GlassCard';

export function DocumentReaderView({
  language,
  currentDocument,
  pendingAction,
  onSetDocument,
  onOpenCameraForText,
  onSpeak,
  onStopSpeaking,
  onSaveDocument,
  onLogActivity,
}) {
  const t = TRANSLATIONS[language];
  const rs = t.readerStrings;
  const fileInputRef = useRef(null);
  const docQuestionRef = useRef(null);
  const readingAllActiveRef = useRef(false);

  const [paragraphIdx, setParagraphIdx] = useState(0);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isReadingAll, setIsReadingAll] = useState(false);
  const [loadingOcr, setLoadingOcr] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [docQuestion, setDocQuestion] = useState('');
  const [explanation, setExplanation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null);
  const [pastedText, setPastedText] = useState('');

  const paragraphs = useMemo(() => {
    if (!currentDocument) return [];
    if (currentDocument.paragraphs.length > 0) return currentDocument.paragraphs;
    return currentDocument.extractedText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [currentDocument]);

  const activeParagraph = paragraphs[paragraphIdx] || '';

  const sentences = useMemo(() => {
    if (!activeParagraph) return [];
    return activeParagraph
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [activeParagraph]);

  useEffect(() => {
    readingAllActiveRef.current = false;
    setIsReadingAll(false);
    setParagraphIdx(0);
    setSentenceIdx(0);
    setExplanation(null);
    setSaveStatus(null);
  }, [currentDocument?.extractedText]);

  const stopAllReading = useCallback(() => {
    readingAllActiveRef.current = false;
    setIsReadingAll(false);
    setIsPaused(false);
    stopSpeaking();
    onStopSpeaking();
  }, [onStopSpeaking]);

  const readParagraph = useCallback(
    (idx, rateOverride) => {
      readingAllActiveRef.current = false;
      setIsReadingAll(false);
      if (!paragraphs[idx]) {
        onSpeak(rs.noDocMessage);
        return;
      }
      setIsPaused(false);
      setParagraphIdx(idx);
      setSentenceIdx(0);
      onSpeak(`${rs.paragraphPrefix} ${idx + 1} ${rs.ofWord} ${paragraphs.length}. ${paragraphs[idx]}`, rateOverride);
    },
    [onSpeak, paragraphs, rs.noDocMessage, rs.ofWord, rs.paragraphPrefix],
  );

  const readSequenceFrom = useCallback(
    (idx) => {
      if (!readingAllActiveRef.current) return;
      if (idx >= paragraphs.length) {
        readingAllActiveRef.current = false;
        setIsReadingAll(false);
        onSpeak(rs.finishedDoc);
        return;
      }
      setParagraphIdx(idx);
      setSentenceIdx(0);
      onSpeak(
        `${rs.paragraphPrefix} ${idx + 1} ${rs.ofWord} ${paragraphs.length}. ${paragraphs[idx]}`,
        undefined,
        false,
        () => {
          if (readingAllActiveRef.current) {
            readSequenceFrom(idx + 1);
          }
        },
      );
    },
    [onSpeak, paragraphs, rs.finishedDoc, rs.ofWord, rs.paragraphPrefix],
  );

  const handleReadEntireDocument = useCallback(() => {
    if (paragraphs.length === 0) {
      onSpeak(rs.noDocMessage);
      return;
    }
    setIsPaused(false);
    readingAllActiveRef.current = true;
    setIsReadingAll(true);
    readSequenceFrom(0);
  }, [onSpeak, paragraphs.length, readSequenceFrom, rs.noDocMessage]);

  const handleExplain = useCallback(
    async (customQuestion) => {
      if (!currentDocument?.extractedText) {
        onSpeak(rs.noDocMessage);
        return;
      }
      readingAllActiveRef.current = false;
      setIsReadingAll(false);
      setExplaining(true);
      setErrorMsg(null);
      onSpeak(customQuestion ? rs.askingDocNotice : rs.summarizing);
      try {
        const res = await explainDocument({
          text: currentDocument.extractedText,
          question: customQuestion,
          language,
        });
        setExplanation(res.explanation);
        onSpeak(res.explanation);
        onLogActivity(
          'document',
          customQuestion
            ? `Asked document question (${currentDocument.title}): ${customQuestion.slice(0, 80)}`
            : `Summarized document: ${currentDocument.title}`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : rs.analyzeDocErr;
        setErrorMsg(msg);
        onSpeak(msg);
      } finally {
        setExplaining(false);
      }
    },
    [currentDocument, language, onLogActivity, onSpeak, rs.analyzeDocErr, rs.askingDocNotice, rs.noDocMessage, rs.summarizing],
  );

  const handleTranslate = useCallback(
    async (targetLang) => {
      if (!currentDocument?.extractedText) {
        onSpeak(rs.noDocMessage);
        return;
      }
      readingAllActiveRef.current = false;
      setIsReadingAll(false);
      setTranslating(true);
      setErrorMsg(null);
      onSpeak(rs.translating);
      try {
        const res = await translateDocument({
          text: currentDocument.extractedText,
          paragraphs,
          targetLanguage: targetLang,
        });
        const translatedDoc = {
          ...currentDocument,
          title: `${res.titlePrefix}: ${currentDocument.title}`,
          extractedText: res.translatedText,
          paragraphs: res.translatedParagraphs,
          summary: res.translatedParagraphs[0] || currentDocument.summary,
        };
        onSetDocument(translatedDoc);
        onSpeak(res.translatedParagraphs.slice(0, 2).join(' '));
        onLogActivity('document', `Translated document to ${targetLang}: ${currentDocument.title}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : rs.translateDocErr;
        setErrorMsg(msg);
        onSpeak(msg);
      } finally {
        setTranslating(false);
      }
    },
    [currentDocument, onLogActivity, onSetDocument, onSpeak, paragraphs, rs.noDocMessage, rs.translateDocErr, rs.translating],
  );

  useEffect(() => {
    if (!pendingAction) return;
    switch (pendingAction.action) {
      case 'read_aloud':
        readParagraph(paragraphIdx);
        break;
      case 'read_entire_document':
        handleReadEntireDocument();
        break;
      case 'read_slowly':
        readParagraph(paragraphIdx, 0.7);
        break;
      case 'pause':
        readingAllActiveRef.current = false;
        setIsReadingAll(false);
        pauseSpeaking();
        setIsPaused(true);
        break;
      case 'resume':
        resumeSpeaking();
        setIsPaused(false);
        break;
      case 'repeat_sentence': {
        const s = sentences[sentenceIdx] || activeParagraph;
        if (s) onSpeak(s);
        else onSpeak(rs.noDocMessage);
        break;
      }
      case 'next_paragraph':
        if (paragraphIdx + 1 < paragraphs.length) {
          readParagraph(paragraphIdx + 1);
        } else {
          onSpeak(rs.endOfDoc);
        }
        break;
      case 'previous_paragraph':
        if (paragraphIdx > 0) {
          readParagraph(paragraphIdx - 1);
        } else {
          onSpeak(rs.startOfDoc);
        }
        break;
      case 'explain':
      case 'summarize':
        void handleExplain();
        break;
      case 'ask_question': {
        const q = (pendingAction.question || '').trim();
        if (!currentDocument) {
          onSpeak(rs.noDocMessage);
        } else if (!q || /^ask questions? about (the|this) document$/i.test(q)) {
          window.requestAnimationFrame(() => docQuestionRef.current?.focus());
          onSpeak(rs.askBoxPrompt);
        } else {
          void handleExplain(q);
        }
        break;
      }
      case 'translate_te':
        void handleTranslate('te');
        break;
      case 'translate_hi':
        void handleTranslate('hi');
        break;
      case 'translate_en':
        void handleTranslate('en');
        break;
    }
  }, [pendingAction?.nonce]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (file.type === 'text/plain') {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '').trim();
        if (!text) {
          const emptyMsg = rs.emptyTextFileErr;
          setErrorMsg(emptyMsg);
          onSpeak(emptyMsg);
          return;
        }
        const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
        const docData = {
          title: file.name,
          documentType: rs.textFileType,
          extractedText: text,
          paragraphs: paras,
          summary: paras[0] || '',
          warnings: [],
        };
        onSetDocument(docData);
        onSpeak(`${file.name}. ${paras[0] || ''}`);
      };
      reader.readAsText(file);
      e.target.value = '';
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const mimeType = allowed.includes(file.type) ? file.type : 'image/jpeg';
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      if (!base64) return;
      setLoadingOcr(true);
      onSpeak(rs.extractingText);
      try {
        const ocr = await extractDocumentFromImage({
          imageBase64: base64,
          mimeType,
          language,
          documentHint: file.name,
        });
        onSetDocument(ocr);
        const warningText =
          ocr.warnings.length > 0 ? ` ${rs.warningPrefix} ${ocr.warnings.join(' ')}` : '';
        onSpeak(
          `${ocr.title}. ${ocr.summary}${warningText} ${
            ocr.paragraphs[0] ? `${rs.paragraphPrefix} 1: ${ocr.paragraphs[0]}` : ''
          }`,
        );
        onLogActivity('document', `OCR scanned: ${ocr.title}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : rs.ocrFailedErr;
        setErrorMsg(msg);
        onSpeak(msg);
      } finally {
        setLoadingOcr(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUsePastedText = () => {
    const clean = pastedText.trim();
    if (!clean) return;
    const paras = clean.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const docData = {
      title: rs.noteReadingTitle,
      documentType: rs.pastedTextType,
      extractedText: clean,
      paragraphs: paras,
      summary: paras[0] || '',
      warnings: [],
    };
    onSetDocument(docData);
    setPastedText('');
    onSpeak(`${paras.length} ${rs.paragraphPrefix}. ${paras[0] || ''}`);
  };

  const handleDocQuestionSubmit = (e) => {
    e.preventDefault();
    const q = docQuestion.trim();
    if (!q) return;
    setDocQuestion('');
    void handleExplain(q);
  };

  const handleSave = async () => {
    if (!currentDocument) return;
    try {
      await onSaveDocument({
        title: currentDocument.title,
        sourceType: 'upload',
        language,
        extractedText: currentDocument.extractedText,
        summary: currentDocument.summary || currentDocument.paragraphs[0] || '',
      });
      setSaveStatus(rs.savedNotice);
      onSpeak(rs.savedNotice);
    } catch (err) {
      const msg = err instanceof Error ? err.message : rs.saveDocErr;
      setErrorMsg(msg);
      onSpeak(msg);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            tabIndex={-1}
            data-page-heading
            className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--va-text)] focus:outline-none"
          >
            {rs.title}
          </h1>
          <p className="text-base text-[var(--va-text-secondary)] mt-1">{rs.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCameraForText}
            className="min-h-[48px] px-4 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Camera className="w-5 h-5 text-[var(--va-primary)]" aria-hidden="true" />
            {rs.captureCameraBtn}
          </button>

          <MagneticButton
            type="button"
            disabled={loadingOcr}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] text-white font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_10px_24px_rgba(20,116,201,0.28)]"
          >
            <Upload className="w-5 h-5" aria-hidden="true" />
            <span>{loadingOcr ? rs.extractingText : rs.uploadBtn}</span>
          </MagneticButton>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,text/plain"
            onChange={handleFileUpload}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            disabled={loadingOcr}
          />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] p-4 text-[var(--va-danger-text)] font-medium text-base"
        >
          {errorMsg}
        </div>
      )}

      {saveStatus && (
        <div
          role="status"
          className="rounded-xl border border-[var(--va-success-border)] bg-[var(--va-success-bg)] p-4 text-[var(--va-success-text)] font-medium text-base"
        >
          {saveStatus}
        </div>
      )}

      {loadingOcr ? (
        <GlassCard interactive={false} className="p-8 space-y-4">
          <p className="text-base font-semibold text-[var(--va-primary)]">{rs.extractingText}</p>
          <div className="h-5 w-1/2 rounded-lg va-skeleton" />
          <div className="h-5 w-full rounded-lg va-skeleton" />
          <div className="h-5 w-5/6 rounded-lg va-skeleton" />
        </GlassCard>
      ) : !currentDocument ? (
        <GlassCard className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl va-glass-strong flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6 text-[var(--va-primary)]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[var(--va-text)]">{rs.noDocHeading}</h2>
              <p className="text-base text-[var(--va-text-secondary)]">{rs.noDocMessage}</p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[var(--va-border-subtle)]">
            <label htmlFor="paste-doc-textarea" className="block text-sm font-semibold text-[var(--va-text)]">
              {rs.pasteLabel}
            </label>
            <textarea
              id="paste-doc-textarea"
              rows={4}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={rs.pastePlaceholder}
              className="w-full p-4 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
            />
            <MagneticButton
              type="button"
              disabled={!pastedText.trim()}
              onClick={handleUsePastedText}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] disabled:opacity-50 text-white font-semibold shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
            >
              {rs.loadTextBtn}
            </MagneticButton>
          </div>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <GlassCard interactive={false} className="lg:col-span-8 p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--va-border-subtle)] pb-4">
              <div>
                <p className="text-sm font-semibold text-[var(--va-primary)]">
                  {currentDocument.documentType} · {paragraphs.length} {rs.paragraphsUnit}
                  {isReadingAll ? ` · ${rs.readingProgressPrefix} ${paragraphIdx + 1}/${paragraphs.length}` : ''}
                </p>
                <h2 className="font-display text-2xl font-bold text-[var(--va-text)] mt-1">
                  {currentDocument.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void handleSave()}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 transition-colors"
              >
                <BookmarkPlus className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {rs.saveBtn}
              </button>
            </div>

            {currentDocument.warnings.length > 0 && (
              <div
                role="note"
                className="rounded-xl border border-[var(--va-warn-border)] bg-[var(--va-warn-bg)] p-4 text-sm font-medium text-[var(--va-warn-text)]"
              >
                {currentDocument.warnings.join(' ')}
              </div>
            )}

            <div className="flex flex-wrap gap-3" role="toolbar" aria-label={rs.controlsToolbarAria}>
              <MagneticButton
                type="button"
                onClick={handleReadEntireDocument}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white font-semibold inline-flex items-center gap-2 shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
              >
                <ListEnd className="w-4 h-4" aria-hidden="true" />
                {rs.readEntireBtn}
              </MagneticButton>

              <button
                type="button"
                onClick={() => readParagraph(paragraphIdx)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <Play className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {rs.readParagraphBtn}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isPaused) {
                    resumeSpeaking();
                    setIsPaused(false);
                  } else {
                    pauseSpeaking();
                    setIsPaused(true);
                  }
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <Pause className="w-4 h-4" aria-hidden="true" />
                {isPaused ? rs.resumeBtn : rs.pauseBtn}
              </button>

              <button
                type="button"
                onClick={() => readParagraph(paragraphIdx, 0.7)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <Gauge className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {rs.readSlowlyBtn}
              </button>

              <button
                type="button"
                onClick={() => {
                  const s = sentences[sentenceIdx] || activeParagraph;
                  if (s) onSpeak(s);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                {rs.repeatSentenceBtn}
              </button>

              <button
                type="button"
                onClick={stopAllReading}
                className="min-h-[48px] px-4 py-2.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <Square className="w-4 h-4 text-rose-600" aria-hidden="true" />
                {rs.stopBtn}
              </button>
            </div>

            <div className="space-y-3" aria-label={rs.paragraphsAria}>
              {paragraphs.map((para, idx) => {
                const selected = idx === paragraphIdx;
                return (
                  <button
                    key={`${idx}-${para.slice(0, 16)}`}
                    type="button"
                    onClick={() => readParagraph(idx)}
                    aria-current={selected ? 'true' : undefined}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? 'border-[var(--va-primary)] bg-[var(--va-surface-elevated)] text-[var(--va-text)] shadow-[0_10px_28px_rgba(56,169,245,0.2)]'
                        : 'border-[var(--va-border)] bg-[var(--va-surface)] text-[var(--va-text)] hover:bg-[var(--va-surface-strong)]'
                    }`}
                  >
                    <span className="block text-xs font-mono-tabular font-semibold text-[var(--va-primary)] mb-1">
                      {rs.paragraphPrefix} {idx + 1}
                    </span>
                    <span className="text-base sm:text-lg leading-relaxed">{para}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--va-border-subtle)]">
              <button
                type="button"
                disabled={paragraphIdx === 0}
                onClick={() => readParagraph(paragraphIdx - 1)}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong disabled:opacity-40 text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                {rs.prevParaBtn}
              </button>
              <button
                type="button"
                disabled={paragraphIdx >= paragraphs.length - 1}
                onClick={() => readParagraph(paragraphIdx + 1)}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong disabled:opacity-40 text-[var(--va-text)] font-semibold inline-flex items-center gap-2"
              >
                {rs.nextParaBtn}
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </GlassCard>

          <GlassCard as="aside" className="lg:col-span-4 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[var(--va-text)]">
              {rs.qaHeading}
            </h2>
            <p className="text-base text-[var(--va-text-secondary)]">
              {currentDocument.summary || rs.summarizeHint}
            </p>
            <MagneticButton
              type="button"
              disabled={explaining}
              onClick={() => void handleExplain()}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
            >
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
              {explaining ? rs.summarizing : rs.summarizeBtn}
            </MagneticButton>

            <form onSubmit={handleDocQuestionSubmit} className="space-y-2.5 pt-3 border-t border-[var(--va-border-subtle)]">
              <label htmlFor="doc-question-input" className="block text-sm font-bold text-[var(--va-text)]">
                {rs.askDocLabel}
              </label>
              <input
                ref={docQuestionRef}
                id="doc-question-input"
                type="text"
                value={docQuestion}
                onChange={(e) => setDocQuestion(e.target.value)}
                placeholder={rs.askDocPlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/80 text-[var(--va-text)] text-sm"
              />
              <button
                type="submit"
                disabled={explaining || !docQuestion.trim()}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-sm font-semibold text-[var(--va-text)] inline-flex items-center justify-center gap-2"
              >
                <MessageCircleQuestionMark className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {rs.askDocBtn}
              </button>
            </form>

            <div className="space-y-2 pt-3 border-t border-[var(--va-border-subtle)]">
              <h3 className="text-sm font-bold text-[var(--va-text)] flex items-center gap-2">
                <Languages className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {rs.translateHeading}
              </h3>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void handleTranslate('te')}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-sm font-semibold text-[var(--va-text)] text-left"
                >
                  {translating ? rs.translating : rs.translateTeBtn}
                </button>
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void handleTranslate('hi')}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-sm font-semibold text-[var(--va-text)] text-left"
                >
                  {translating ? rs.translating : rs.translateHiBtn}
                </button>
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void handleTranslate('en')}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-sm font-semibold text-[var(--va-text)] text-left"
                >
                  {translating ? rs.translating : rs.translateEnBtn}
                </button>
              </div>
            </div>

            {explaining && (
              <div aria-busy="true" className="space-y-2 pt-2">
                <div className="h-4 w-full rounded va-skeleton" />
                <div className="h-4 w-4/5 rounded va-skeleton" />
              </div>
            )}

            {explanation && !explaining && (
              <div className="pt-4 border-t border-[var(--va-border-subtle)] space-y-2">
                <h3 className="text-sm font-bold text-[var(--va-primary)]">{rs.answerHeading}</h3>
                <p className="text-base text-[var(--va-text)] whitespace-pre-wrap leading-relaxed">
                  {explanation}
                </p>
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
