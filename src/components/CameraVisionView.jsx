import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Eye,
  FileText,
  MessageCircleQuestionMark,
  RotateCcw,
  Search,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { analyzeCameraFrame, extractDocumentFromImage } from '../lib/api';
import { GlassCard, MagneticButton } from './GlassCard';

export function CameraVisionView({
  language,
  pendingTask,
  onSpeak,
  onStopSpeaking,
  onOcrExtracted,
  onLogActivity,
}) {
  const t = TRANSLATIONS[language];
  const cp = t.cameraPrompts;
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const questionInputRef = useRef(null);
  const lastFrameRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [targetQuery, setTargetQuery] = useState(cp.defaultObjectWord);
  const [sceneQuestion, setSceneQuestion] = useState('');
  const [lastPreviewUrl, setLastPreviewUrl] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const prevDefaultWordRef = useRef(cp.defaultObjectWord);

  useEffect(() => {
    if (prevDefaultWordRef.current !== cp.defaultObjectWord) {
      setTargetQuery((curr) =>
        curr === prevDefaultWordRef.current ? cp.defaultObjectWord : curr,
      );
      prevDefaultWordRef.current = cp.defaultObjectWord;
    }
  }, [cp.defaultObjectWord]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = cp.cameraNotSupported;
      setCameraError(msg);
      onSpeak(msg);
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? cp.cameraDenied
          : cp.cameraStartFailed;
      setCameraError(msg);
      onSpeak(msg);
      return false;
    }
  }, [cp.cameraDenied, cp.cameraNotSupported, cp.cameraStartFailed, onSpeak]);

  const captureCurrentFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }
    const canvas = document.createElement('canvas');
    const maxWidth = 1024;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.split(',')[1] || '';
    return { base64, mimeType: 'image/jpeg', dataUrl };
  }, []);

  const runAnalysisFromBase64 = useCallback(
    async (base64, mimeType, mode, target, question) => {
      lastFrameRef.current = { base64, mimeType };
      setAnalyzing(true);
      setCameraError(null);
      try {
        if (mode === 'read_text') {
          onSpeak(cp.readingTextNow);
          const ocr = await extractDocumentFromImage({
            imageBase64: base64,
            mimeType,
            language,
            documentHint: 'camera paper or sign',
          });
          onOcrExtracted(ocr, false);
          const warningsText = ocr.warnings.length > 0 ? ocr.warnings.join(' ') : '';
          const spoken = ocr.extractedText
            ? `${ocr.extractedText}${warningsText ? ` ${warningsText}` : ''}`
            : cp.noTextDetected;
          setAnalysis({
            description: spoken,
            detectedObjects: [cp.detectedTextTag],
            visibleText: ocr.extractedText,
            safetyNote: warningsText || cp.mobilityDisclaimer,
            capturedAt: new Date().toISOString(),
          });
          onSpeak(spoken);
          onLogActivity('document', `Camera OCR: ${ocr.title}`);
        } else {
          const result = await analyzeCameraFrame({
            imageBase64: base64,
            mimeType,
            task: mode,
            targetObject: target,
            question,
            language,
          });
          const full = {
            ...result,
            capturedAt: new Date().toISOString(),
          };
          setAnalysis(full);
          const spoken = [
            result.description,
            result.visibleText ? `${result.visibleText}.` : '',
            result.safetyNote,
          ]
            .filter(Boolean)
            .join(' ');
          onSpeak(spoken);
          onLogActivity('camera', `Scene analysis (${mode}): ${result.description.slice(0, 140)}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : cp.cameraAnalysisFailed;
        setCameraError(msg);
        onSpeak(msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [cp.cameraAnalysisFailed, cp.detectedTextTag, cp.mobilityDisclaimer, cp.noTextDetected, cp.readingTextNow, language, onLogActivity, onOcrExtracted, onSpeak],
  );

  const handleCaptureAndAnalyze = useCallback(
    async (mode, customTarget, customQuestion) => {
      if (mode === 'ask_question' && lastFrameRef.current) {
        await runAnalysisFromBase64(
          lastFrameRef.current.base64,
          lastFrameRef.current.mimeType,
          'ask_question',
          undefined,
          customQuestion,
        );
        return;
      }

      if (!cameraActive) {
        const started = await startCamera();
        if (!started) return;
        await new Promise((r) => setTimeout(r, 650));
      }
      const frame = captureCurrentFrame();
      if (!frame) {
        setCameraError(cp.frameNotReady);
        onSpeak(cp.frameNotReady);
        return;
      }
      setLastPreviewUrl(frame.dataUrl);
      await runAnalysisFromBase64(
        frame.base64,
        frame.mimeType,
        mode,
        customTarget || targetQuery,
        customQuestion,
      );
    },
    [cameraActive, captureCurrentFrame, cp.frameNotReady, onSpeak, runAnalysisFromBase64, startCamera, targetQuery],
  );

  useEffect(() => {
    if (!pendingTask) return;
    if (pendingTask.task === 'open') {
      void startCamera().then((ok) => {
        if (ok) onSpeak(cp.cameraOpenedGuide);
      });
    } else if (pendingTask.task === 'ask_question') {
      const q = (pendingTask.question || '').trim();
      if (!q || /^ask a question about the captured (image|scene)$/i.test(q)) {
        window.requestAnimationFrame(() => questionInputRef.current?.focus());
        onSpeak(cp.askPromptNotice);
      } else {
        void handleCaptureAndAnalyze('ask_question', undefined, q);
      }
    } else {
      void handleCaptureAndAnalyze(pendingTask.task, pendingTask.targetObject);
    }
  }, [pendingTask?.nonce]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const mimeType = allowed.includes(file.type) ? file.type : 'image/jpeg';
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      if (!base64) return;
      setLastPreviewUrl(dataUrl);
      void runAnalysisFromBase64(base64, mimeType, 'describe_surroundings');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSceneQuestionSubmit = (e) => {
    e.preventDefault();
    const q = sceneQuestion.trim();
    if (!q) return;
    setSceneQuestion('');
    void handleCaptureAndAnalyze('ask_question', undefined, q);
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
            {cp.pageTitle}
          </h1>
          <p className="text-base text-[var(--va-text-secondary)] mt-1">
            {cp.pageSubtitle}
          </p>
        </div>
        <MagneticButton
          type="button"
          onClick={
            cameraActive
              ? () => {
                  stopCamera();
                  onSpeak(cp.cameraClosedMsg);
                }
              : () =>
                  void startCamera().then((ok) => {
                    if (ok) onSpeak(cp.cameraOpenedGuide);
                  })
          }
          className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] text-white font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(20,116,201,0.28)]"
        >
          {cameraActive ? (
            <>
              <CameraOff className="w-5 h-5" aria-hidden="true" />
              {cp.closeCamera}
            </>
          ) : (
            <>
              <Camera className="w-5 h-5" aria-hidden="true" />
              {cp.openCamera}
            </>
          )}
        </MagneticButton>
      </div>

      {cameraError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] p-4 text-[var(--va-danger-text)] font-medium text-base"
        >
          {cameraError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          <GlassCard interactive={false} className="overflow-hidden aspect-[4/3] flex items-center justify-center relative">
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label={cp.livePreviewAria}
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && lastPreviewUrl && (
              <img
                src={lastPreviewUrl}
                alt={cp.capturedAlt}
                className="w-full h-full object-cover"
              />
            )}
            {!cameraActive && !lastPreviewUrl && (
              <div className="p-8 text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl va-glass-strong mx-auto flex items-center justify-center">
                  <Camera className="w-8 h-8 text-[var(--va-primary)]" aria-hidden="true" />
                </div>
                <p className="text-base text-[var(--va-text-secondary)] max-w-xs mx-auto">
                  {cp.cameraOffHint}
                </p>
              </div>
            )}
          </GlassCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MagneticButton
              type="button"
              disabled={analyzing}
              onClick={() => void handleCaptureAndAnalyze('describe_surroundings')}
              className="min-h-[52px] px-4 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] hover:from-[#0F5FA8] hover:to-[#1474C9] disabled:opacity-50 text-white font-semibold text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
            >
              <Eye className="w-5 h-5" aria-hidden="true" />
              {analyzing ? cp.analyzingBtn : cp.describe}
            </MagneticButton>

            <button
              type="button"
              disabled={analyzing}
              onClick={() => void handleCaptureAndAnalyze('identify_object')}
              className="min-h-[52px] px-4 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-[var(--va-text)] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Search className="w-5 h-5 text-[var(--va-primary)]" aria-hidden="true" />
              {cp.identify}
            </button>

            <button
              type="button"
              disabled={analyzing}
              onClick={() => void handleCaptureAndAnalyze('read_text')}
              className="min-h-[52px] px-4 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-[var(--va-text)] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <FileText className="w-5 h-5 text-[var(--va-primary)]" aria-hidden="true" />
              {cp.readText}
            </button>

            <button
              type="button"
              disabled={analyzing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[52px] px-4 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 text-[var(--va-text)] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-5 h-5 text-[var(--va-primary)]" aria-hidden="true" />
              <span>{cp.uploadPhoto}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="find-target-input" className="sr-only">
              {cp.findTargetLabel}
            </label>
            <input
              id="find-target-input"
              type="text"
              value={targetQuery}
              onChange={(e) => setTargetQuery(e.target.value)}
              placeholder={cp.findTargetPlaceholder}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
            />
            <button
              type="button"
              disabled={analyzing || !targetQuery.trim()}
              onClick={() => void handleCaptureAndAnalyze('find_target', targetQuery)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl va-glass-strong border border-[var(--va-primary)] text-[var(--va-primary)] hover:bg-[var(--va-surface-elevated)] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {cp.findBtnPrefix} &ldquo;{targetQuery || cp.defaultObjectWord}&rdquo;
            </button>
          </div>

          <form onSubmit={handleSceneQuestionSubmit} className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="scene-question-input" className="sr-only">
              {cp.askQuestionLabel}
            </label>
            <input
              ref={questionInputRef}
              id="scene-question-input"
              type="text"
              value={sceneQuestion}
              onChange={(e) => setSceneQuestion(e.target.value)}
              placeholder={cp.askQuestionPlaceholder}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
            />
            <button
              type="submit"
              disabled={analyzing || !sceneQuestion.trim()}
              className="min-h-[48px] px-5 py-2.5 rounded-xl va-glass-strong text-[var(--va-text)] hover:bg-[var(--va-surface-elevated)] disabled:opacity-50 font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircleQuestionMark className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
              {cp.askQuestionBtn}
            </button>
          </form>
        </div>

        <GlassCard
          as="section"
          ariaLabelledBy="vision-results-heading"
          className="lg:col-span-6 p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="vision-results-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
              {cp.resultsHeading}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {analysis && !analyzing && (
                <button
                  type="button"
                  onClick={() => onSpeak(`${analysis.description} ${analysis.safetyNote}`)}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                  {cp.repeatDescription}
                </button>
              )}
              <button
                type="button"
                onClick={onStopSpeaking}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2 transition-colors"
              >
                <Square className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {cp.stopVoice}
              </button>
            </div>
          </div>

          {analyzing ? (
            <div aria-busy="true" aria-label={cp.analyzingAria} className="space-y-3">
              <div className="h-5 w-3/4 rounded-lg va-skeleton" />
              <div className="h-5 w-full rounded-lg va-skeleton" />
              <div className="h-5 w-5/6 rounded-lg va-skeleton" />
              <div className="h-16 w-full rounded-xl va-skeleton mt-4" />
            </div>
          ) : !analysis ? (
            <div className="space-y-4">
              <p className="text-base text-[var(--va-text-secondary)]">
                {cp.idleInstructions}
              </p>
              <button
                type="button"
                onClick={() => onSpeak(`${cp.cameraOpenedGuide} ${cp.mobilityDisclaimer}`)}
                className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {cp.hearInstructionsBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-lg text-[var(--va-text)] leading-relaxed">{analysis.description}</p>

              {analysis.detectedObjects.length > 0 && (
                <div className="space-y-1.5 pt-3 border-t border-[var(--va-border-subtle)]">
                  <h3 className="text-sm font-semibold text-[var(--va-text-secondary)]">
                    {cp.identifiedItemsHeading}
                  </h3>
                  <p className="text-base font-medium text-[var(--va-text)]">
                    {analysis.detectedObjects.join(' · ')}
                  </p>
                </div>
              )}

              {analysis.visibleText && (
                <div className="space-y-1.5 pt-3 border-t border-[var(--va-border-subtle)]">
                  <h3 className="text-sm font-semibold text-[var(--va-text-secondary)]">
                    {cp.visibleTextHeading}
                  </h3>
                  <p className="text-base text-[var(--va-text)] whitespace-pre-wrap">{analysis.visibleText}</p>
                </div>
              )}
            </div>
          )}

          <div
            role="note"
            className="rounded-xl border border-[var(--va-warn-border)] bg-[var(--va-warn-bg)] p-4 text-sm font-medium text-[var(--va-warn-text)]"
          >
            {analysis?.safetyNote ? `${analysis.safetyNote} ` : ''}
            {cp.mobilityDisclaimer}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
