import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowLeft, Bell, BookOpen, HelpCircle, History, Settings, Square } from 'lucide-react';
import { AssistantHome } from './components/AssistantHome';
import { CameraVisionView } from './components/CameraVisionView';
import { CursorEffects } from './components/CursorEffects';
import { DocumentReaderView } from './components/DocumentReaderView';
import { EmergencyView } from './components/EmergencyView';
import { GlassBackdrop } from './components/GlassBackdrop';
import { SavedAndActivityView } from './components/SavedAndActivityView';
import { SettingsView } from './components/SettingsView';
import { TopBar } from './components/TopBar';
import { VoiceSearchView } from './components/VoiceSearchView';
import { useFirestoreData } from './hooks/useFirestoreData';
import { TRANSLATIONS } from './i18n/translations';
import {
  ApiServiceError,
  fetchApiHealth,
  runDemoCommandFallback,
  sendVoiceCommand,
  transcribeAudio,
} from './lib/api';
import {
  hasNativeBrowserVoice,
  pauseSpeaking,
  playEarcon,
  resumeSpeaking,
  speakText,
  stopSpeaking,
} from './lib/speech';

export default function App() {
  const {
    user,
    authError,
    preferences,
    documents,
    contacts,
    activities,
    notifications,
    signInWithGoogle,
    signOutUser,
    updatePreferences,
    saveDocument,
    deleteSavedDocument,
    addEmergencyContact,
    deleteEmergencyContact,
    logActivity,
    addNotification,
    markNotificationRead,
    deleteAllUserData,
  } = useFirestoreData();

  const [section, setSection] = useState('home');
  const [sectionHistory, setSectionHistory] = useState([]);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [demoMode, setDemoMode] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [onboardingSkipped, setOnboardingSkipped] = useState(() => {
    try {
      return window.sessionStorage?.getItem('va_onboarding_skipped') === 'true';
    } catch {
      return false;
    }
  });
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micError, setMicError] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState('');
  const [messages, setMessages] = useState([]);
  const [speechVoiceMissing, setSpeechVoiceMissing] = useState(false);

  const [currentDocument, setCurrentDocument] = useState(null);
  const [pendingCameraTask, setPendingCameraTask] = useState(null);
  const [pendingReaderAction, setPendingReaderAction] = useState(null);
  const [pendingSearchQuery, setPendingSearchQuery] = useState(null);
  const [pendingEmergencyIntent, setPendingEmergencyIntent] = useState(null);

  const lastSpokenRef = useRef('');
  const lastLiveRef = useRef('');
  const hasMountedRef = useRef(false);
  const welcomePlayedRef = useRef(false);
  const onboardingSkippedRef = useRef(onboardingSkipped);
  onboardingSkippedRef.current = onboardingSkipped;
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const continuousRef = useRef(continuousMode);
  continuousRef.current = continuousMode;

  const lang = preferences.preferredLanguage;
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('va-high-contrast', preferences.highContrast);
    root.classList.toggle('va-large-text', preferences.largeText);
    root.classList.toggle('va-reduced-motion', preferences.reducedMotion);
    root.lang = lang;
    document.title = t.pageTitle;
  }, [lang, preferences.highContrast, preferences.largeText, preferences.reducedMotion, t.pageTitle]);

  useEffect(() => {
    const checkVoice = () => {
      if (lang === 'en') {
        setSpeechVoiceMissing(false);
        return;
      }
      setSpeechVoiceMissing(
        preferences.preferredVoice === 'browser' && !hasNativeBrowserVoice(lang),
      );
    };
    checkVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', checkVoice);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', checkVoice);
    }
    return undefined;
  }, [lang, preferences.preferredVoice]);

  useEffect(() => {
    void fetchApiHealth().then((health) => {
      setAiConfigured(health.aiConfigured);
      if (!health.aiConfigured) {
        setDemoMode(true);
      }
    });
  }, []);

  const announcePolite = useCallback((text) => {
    const clean = text.trim();
    if (!clean) return;
    if (lastLiveRef.current === clean) {
      setLiveAnnouncement('');
      window.setTimeout(() => setLiveAnnouncement(clean), 25);
    } else {
      lastLiveRef.current = clean;
      setLiveAnnouncement(clean);
    }
  }, []);

  const speak = useCallback(
    (
      text,
      rateOverride,
      allowRestartListen = false,
      onComplete,
      forceAudio = false,
    ) => {
      const clean = text.trim();
      if (!clean) return;
      lastSpokenRef.current = clean;

      // Avoid speaking identical text twice simultaneously via both speechSynthesis and aria-live.
      // When Built-in Spoken Guidance is muted, route full messages to the screen-reader live region.
      if (!preferences.autoSpeak && !forceAudio) {
        announcePolite(clean);
        onComplete?.();
        return;
      }

      void speakText({
        text: clean,
        language: preferences.preferredLanguage,
        rate: rateOverride ?? preferences.voiceSpeed,
        volume: preferences.voiceVolume,
        voice: preferences.preferredVoice,
        onStart: () => {
          welcomePlayedRef.current = true;
          setIsSpeaking(true);
        },
        onEnd: () => {
          setIsSpeaking(false);
          onComplete?.();
          if (allowRestartListen && continuousRef.current) {
            setTimeout(() => {
              startListeningRef.current();
            }, 350);
          }
        },
        onError: () => {
          setIsSpeaking(false);
          announcePolite(clean);
        },
      });
    },
    [
      announcePolite,
      preferences.autoSpeak,
      preferences.preferredLanguage,
      preferences.preferredVoice,
      preferences.voiceSpeed,
      preferences.voiceVolume,
    ],
  );

  // First-launch spoken welcome + autoplay unlock on first gesture if browser blocked initial speech
  const welcomedRef = useRef(false);
  useEffect(() => {
    if (welcomedRef.current) return;
    welcomedRef.current = true;
    const greeting = TRANSLATIONS[preferences.preferredLanguage].welcomeGreeting;
    lastSpokenRef.current = greeting;

    if (onboardingSkippedRef.current) {
      return undefined;
    }

    if (!preferences.autoSpeak) {
      announcePolite(greeting);
      return undefined;
    }

    const timer = setTimeout(() => {
      if (preferences.autoSpeak && !onboardingSkippedRef.current) {
        speak(greeting);
      }
    }, 450);

    const unlockOnGesture = () => {
      if (!welcomePlayedRef.current && preferences.autoSpeak && !onboardingSkippedRef.current) {
        welcomePlayedRef.current = true;
        speak(TRANSLATIONS[preferences.preferredLanguage].welcomeGreeting);
      }
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('pointerdown', unlockOnGesture);
    };
    window.addEventListener('keydown', unlockOnGesture, { once: true, passive: true });
    window.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('pointerdown', unlockOnGesture);
    };
  }, []);

  // Move keyboard focus to the new section's primary h1 heading on route changes
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const heading = document.querySelector('[data-page-heading]');
      heading?.focus({ preventScroll: false });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [section]);

  const navigateTo = useCallback(
    (next, announce = true) => {
      setSection((prev) => {
        if (prev !== next) {
          setSectionHistory((hist) => [...hist.slice(-8), prev]);
        }
        return next;
      });
      const announcement = TRANSLATIONS[preferences.preferredLanguage].sectionAnnouncements[next];
      if (announce) {
        speak(announcement);
      } else if (!preferences.autoSpeak) {
        announcePolite(announcement);
      }
    },
    [announcePolite, preferences.autoSpeak, preferences.preferredLanguage, speak],
  );

  const handleHelpEverywhere = useCallback(() => {
    const helpMsg = TRANSLATIONS[preferences.preferredLanguage].helpBySection[section];
    speak(helpMsg, undefined, false, undefined, true);
  }, [preferences.preferredLanguage, section, speak]);

  const handleSkipOnboarding = useCallback(() => {
    welcomePlayedRef.current = true;
    setOnboardingSkipped(true);
    try {
      window.sessionStorage?.setItem('va_onboarding_skipped', 'true');
    } catch {
      // Ignore storage failures
    }
    stopSpeaking();
    setIsSpeaking(false);
    speak(t.onboardingSkipped, undefined, false, undefined, true);
  }, [speak, t.onboardingSkipped]);

  const handleReplayOnboarding = useCallback(() => {
    setOnboardingSkipped(false);
    try {
      window.sessionStorage?.removeItem('va_onboarding_skipped');
    } catch {
      // Ignore storage failures
    }
    speak(t.welcomeGreeting, undefined, false, undefined, true);
  }, [speak, t.welcomeGreeting]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
    setInterimTranscript('');
    playEarcon('listen_stop', preferences.voiceVolume);
  }, [preferences.voiceVolume]);

  const appendMessage = useCallback((role, text, intent) => {
    setMessages((prev) => [
      ...prev.slice(-24),
      {
        id: crypto.randomUUID(),
        role,
        text,
        timestamp: new Date().toISOString(),
        intent,
      },
    ]);
  }, []);

  const executeCommandResult = useCallback(
    async (res, originalUtterance) => {
      appendMessage('assistant', res.spokenResponse, res.intent);

      switch (res.intent) {
        case 'language_switch': {
          const targetLang = res.targetLanguage || 'en';
          await updatePreferences({ preferredLanguage: targetLang });
          const nextMsg = res.spokenResponse || TRANSLATIONS[targetLang].settingsStrings.languageChanged;
          speak(nextMsg, undefined, true);
          void logActivity('settings', `Switched language to ${targetLang}`);
          break;
        }

        case 'assistant_control': {
          switch (res.assistantControl) {
            case 'help':
              handleHelpEverywhere();
              break;
            case 'stop_listening':
              stopListening();
              setContinuousMode(false);
              speak(t.listeningStopped);
              break;
            case 'stop_speaking':
              stopSpeaking();
              setIsSpeaking(false);
              setContinuousMode(false);
              announcePolite(t.stoppedSpeaking);
              break;
            case 'pause':
              if (section === 'reader' && currentDocument) {
                setPendingReaderAction({ action: 'pause', nonce: Date.now() });
              } else {
                pauseSpeaking();
                announcePolite(t.pausedSpeech);
              }
              break;
            case 'resume':
              if (section === 'reader' && currentDocument) {
                setPendingReaderAction({ action: 'resume', nonce: Date.now() });
              } else {
                resumeSpeaking();
                announcePolite(t.resumedSpeech);
              }
              break;
            case 'cancel':
              stopSpeaking();
              stopListening();
              setIsSpeaking(false);
              setContinuousMode(false);
              speak(t.cancelledAction);
              break;
            case 'repeat_last': {
              const prev = lastSpokenRef.current || t.noPreviousReply;
              speak(prev, undefined, true, undefined, true);
              break;
            }
            case 'speak_slower': {
              const slowerRate = Math.max(0.5, Number((preferences.voiceSpeed - 0.2).toFixed(1)));
              await updatePreferences({ voiceSpeed: slowerRate });
              speak(`${t.slowerNotice} ${slowerRate.toFixed(1)}x.`, slowerRate, true, undefined, true);
              break;
            }
            case 'speak_faster': {
              const fasterRate = Math.min(2.0, Number((preferences.voiceSpeed + 0.2).toFixed(1)));
              await updatePreferences({ voiceSpeed: fasterRate });
              speak(`${t.fasterNotice} ${fasterRate.toFixed(1)}x.`, fasterRate, true, undefined, true);
              break;
            }
            case 'mute_app_voice':
              await updatePreferences({ autoSpeak: false });
              stopSpeaking();
              setIsSpeaking(false);
              announcePolite(t.autoSpeakMuted);
              break;
            case 'unmute_app_voice':
              await updatePreferences({ autoSpeak: true });
              speak(t.autoSpeakEnabled, undefined, true, undefined, true);
              break;
            case 'read_notifications': {
              navigateTo('notifications', false);
              if (notifications.length === 0) {
                speak(t.appChrome.noNotifications, undefined, true);
              } else {
                const summary = notifications
                  .slice(0, 4)
                  .map((n, i) => {
                    const title = n.id === 'guest_welcome' ? t.savedStrings.guestWelcomeTitle : n.title;
                    const body = n.id === 'guest_welcome' ? t.savedStrings.guestWelcomeBody : n.body;
                    return `${t.appChrome.notificationLabel} ${i + 1}: ${title}. ${body}`;
                  })
                  .join(' ');
                speak(summary, undefined, true);
              }
              break;
            }
            case 'go_back': {
              if (sectionHistory.length > 0) {
                const prevSection = sectionHistory[sectionHistory.length - 1];
                setSectionHistory((h) => h.slice(0, -1));
                setSection(prevSection);
                speak(TRANSLATIONS[preferences.preferredLanguage].sectionAnnouncements[prevSection], undefined, true);
              } else {
                navigateTo('home', true);
              }
              break;
            }
            default:
              speak(res.spokenResponse, undefined, true);
          }
          break;
        }

        case 'navigate': {
          const target = res.targetSection || 'home';
          navigateTo(target, false);
          speak(
            `${res.spokenResponse} ${TRANSLATIONS[preferences.preferredLanguage].sectionAnnouncements[target]}`,
            undefined,
            true,
          );
          void logActivity('navigation', `Navigated to ${target}`);
          break;
        }

        case 'camera_action': {
          navigateTo('camera', false);
          const task = res.cameraAction || 'describe_surroundings';
          setPendingCameraTask({
            task,
            targetObject: res.targetObject,
            question: res.cameraQuestion || originalUtterance,
            nonce: Date.now(),
          });
          if (task === 'open') {
            speak(res.spokenResponse, undefined, true);
          }
          break;
        }

        case 'reader_action': {
          navigateTo('reader', false);
          if (res.readerAction) {
            setPendingReaderAction({
              action: res.readerAction,
              question: res.readerQuestion || originalUtterance,
              nonce: Date.now(),
            });
          } else {
            speak(res.spokenResponse, undefined, true);
          }
          break;
        }

        case 'search_query': {
          navigateTo('search', false);
          setPendingSearchQuery({
            query: res.searchQuery || originalUtterance,
            mode: res.searchMode || 'web',
            url: res.searchUrl,
            nonce: Date.now(),
          });
          break;
        }

        case 'emergency_intent': {
          navigateTo('emergency', false);
          setPendingEmergencyIntent({
            action: res.emergencyAction || 'trigger_sos',
            contactQuery: res.contactQuery,
            nonce: Date.now(),
          });
          break;
        }

        default:
          speak(res.spokenResponse, undefined, true);
          void logActivity('voice', `Voice query: ${originalUtterance.slice(0, 120)}`);
      }
    },
    [
      announcePolite,
      appendMessage,
      currentDocument,
      handleHelpEverywhere,
      logActivity,
      navigateTo,
      notifications,
      preferences.preferredLanguage,
      preferences.voiceSpeed,
      section,
      sectionHistory,
      speak,
      stopListening,
      t.autoSpeakEnabled,
      t.autoSpeakMuted,
      t.cancelledAction,
      t.fasterNotice,
      t.listeningStopped,
      t.noPreviousReply,
      t.pausedSpeech,
      t.resumedSpeech,
      t.slowerNotice,
      t.stoppedSpeaking,
      updatePreferences,
    ],
  );

  const handleUtterance = useCallback(
    async (transcript) => {
      const clean = transcript.trim();
      if (!clean) return;
      setMicError(null);
      setAssertiveAnnouncement('');
      appendMessage('user', clean);
      setIsProcessing(true);
      if (!preferences.autoSpeak) {
        announcePolite(t.processingCommand);
      }

      const localMatch = runDemoCommandFallback(clean, lang, section);
      const isDeterministicAction =
        localMatch.intent === 'assistant_control' ||
        localMatch.intent === 'language_switch' ||
        localMatch.intent === 'navigate' ||
        localMatch.intent === 'emergency_intent' ||
        (localMatch.intent === 'camera_action' && localMatch.cameraAction === 'open') ||
        (localMatch.intent === 'reader_action' &&
          !['summarize', 'translate_te', 'translate_hi', 'translate_en'].includes(localMatch.readerAction || ''));

      try {
        let cmd;
        if ((!aiConfigured && demoMode) || isDeterministicAction) {
          cmd = localMatch;
        } else {
          cmd = await sendVoiceCommand({
            transcript: clean,
            language: lang,
            currentSection: section,
            hasLastDocument: Boolean(currentDocument),
            history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          });
        }
        playEarcon('success', preferences.voiceVolume);
        await executeCommandResult(cmd, clean);
      } catch (err) {
        if (err instanceof ApiServiceError && err.code === 'MISSING_API_KEY') {
          setAiConfigured(false);
        }
        if (localMatch.intent !== 'chat' || (err instanceof ApiServiceError && err.code === 'MISSING_API_KEY' && demoMode)) {
          playEarcon('success', preferences.voiceVolume);
          await executeCommandResult(localMatch, clean);
          return;
        }
        const msg = err instanceof Error ? err.message : t.appChrome.commandProcessFailed;
        setMicError(msg);
        setAssertiveAnnouncement(msg);
        playEarcon('alert', preferences.voiceVolume);
        speak(msg);
      } finally {
        setIsProcessing(false);
      }
    },
    [
      aiConfigured,
      announcePolite,
      appendMessage,
      currentDocument,
      demoMode,
      executeCommandResult,
      lang,
      messages,
      preferences.autoSpeak,
      preferences.voiceVolume,
      section,
      speak,
      t.processingCommand,
    ],
  );

  const startMediaRecorderFallback = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setIsListening(false);
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size < 400) return;

        setIsProcessing(true);
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          if (!base64) {
            setIsProcessing(false);
            return;
          }
          try {
            const { transcript } = await transcribeAudio({
              audioBase64: base64,
              mimeType,
              language: lang,
            });
            setIsProcessing(false);
            if (transcript) {
              await handleUtterance(transcript);
            }
          } catch (err) {
            setIsProcessing(false);
            const msg = err instanceof Error ? err.message : t.appChrome.transcriptionFailed;
            setMicError(msg);
            setAssertiveAnnouncement(msg);
            speak(msg);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      playEarcon('listen_start', preferences.voiceVolume);
      announcePolite(t.listeningStarted);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? t.micPermissionDenied
          : t.micUnavailable;
      setMicError(msg);
      setAssertiveAnnouncement(msg);
      speak(msg);
    }
  }, [announcePolite, handleUtterance, lang, preferences.voiceVolume, speak, t.listeningStarted, t.micPermissionDenied, t.micUnavailable]);

  const startListening = useCallback(() => {
    if (isListening || isProcessing) return;
    setMicError(null);
    setAssertiveAnnouncement('');
    stopSpeaking();
    setIsSpeaking(false);

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRec) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = t.speechLocale;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let finalTranscript = '';

      rec.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
        playEarcon('listen_start', preferences.voiceVolume);
        announcePolite(t.listeningStarted);
      };

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalTranscript += text;
          } else {
            interim += text;
          }
        }
        setInterimTranscript(finalTranscript || interim);
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        setInterimTranscript('');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setMicError(t.micPermissionDenied);
          setAssertiveAnnouncement(t.micPermissionDenied);
          speak(t.micPermissionDenied);
        } else if (ev.error === 'no-speech') {
          announcePolite(t.noSpeechDetected);
        } else if (ev.error !== 'aborted') {
          void startMediaRecorderFallback();
        }
      };

      rec.onend = () => {
        setIsListening(false);
        const captured = finalTranscript.trim();
        setInterimTranscript('');
        if (captured) {
          void handleUtterance(captured);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      void startMediaRecorderFallback();
    }
  }, [
    announcePolite,
    handleUtterance,
    isListening,
    isProcessing,
    preferences.voiceVolume,
    speak,
    startMediaRecorderFallback,
    t.listeningStarted,
    t.micPermissionDenied,
    t.noSpeechDetected,
    t.speechLocale,
  ]);

  const startListeningRef = useRef(startListening);
  startListeningRef.current = startListening;

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const handleStopSpeakingEverywhere = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
    setContinuousMode(false);
    announcePolite(t.stoppedSpeaking);
  }, [announcePolite, t.stoppedSpeaking]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleListening();
      } else if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleHelpEverywhere();
      } else if (e.key === 'Escape') {
        handleStopSpeakingEverywhere();
        if (isListening) stopListening();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleHelpEverywhere, handleStopSpeakingEverywhere, isListening, stopListening, toggleListening]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
      <div className="relative min-h-screen text-[var(--va-text)] pb-24 md:pb-12">
        <GlassBackdrop
          reducedMotion={preferences.reducedMotion}
          highContrast={preferences.highContrast}
        />
        <CursorEffects
          reducedMotion={preferences.reducedMotion}
          highContrast={preferences.highContrast}
        />

        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
          {assertiveAnnouncement}
        </div>

        <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:top-2 focus-within:left-2 focus-within:z-50 flex flex-wrap gap-2">
          <a
            href="#main-content"
            className="px-4 py-2 rounded-lg bg-[#1474C9] text-white font-bold"
          >
            {t.appChrome.skipToMain}
          </a>
          <button
            type="button"
            onClick={() => {
              navigateTo('home', false);
              toggleListening();
            }}
            className="px-4 py-2 rounded-lg bg-[#123B5D] text-white font-bold"
          >
            {t.appChrome.activateMicSkip}
          </button>
          <button
            type="button"
            onClick={handleHelpEverywhere}
            className="px-4 py-2 rounded-lg bg-[#0B5CAB] text-white font-bold"
          >
            {t.appChrome.voiceHelp}
          </button>
        </div>

        <TopBar
          currentSection={section}
          onNavigate={(s) => navigateTo(s)}
          language={lang}
          user={user}
          onSignIn={() => void signInWithGoogle()}
          onSignOut={() => void signOutUser()}
        />

        <nav
          aria-label={t.appChrome.workspaceNavAria}
          className="border-b border-[var(--va-border)] bg-white/45 backdrop-blur-md"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {section !== 'home' && (
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  {t.appChrome.homeBack}
                </button>
              )}
              <span className="text-sm font-medium text-[var(--va-text-secondary)]">
                {user ? `${t.appChrome.signedInAs} ${user.displayName || user.email}` : t.appChrome.guestSession}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleHelpEverywhere}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl va-glass-strong text-sm font-semibold text-[var(--va-text)] hover:text-[var(--va-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
                {t.appChrome.voiceHelp}
              </button>

              <button
                type="button"
                onClick={handleStopSpeakingEverywhere}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isSpeaking
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'va-glass-strong text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                }`}
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                {t.appChrome.stopSpeaking}
              </button>

              <button
                type="button"
                onClick={() => navigateTo('saved')}
                aria-current={section === 'saved' ? 'page' : undefined}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  section === 'saved'
                    ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white'
                    : 'text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                }`}
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                {t.navLabels.saved}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('notifications')}
                aria-current={section === 'notifications' ? 'page' : undefined}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  section === 'notifications'
                    ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white'
                    : 'text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                }`}
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {t.appChrome.alertsBtn} {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('history')}
                aria-current={section === 'history' ? 'page' : undefined}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  section === 'history'
                    ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white'
                    : 'text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                }`}
              >
                <History className="w-4 h-4" aria-hidden="true" />
                {t.appChrome.activityBtn}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                aria-current={section === 'settings' ? 'page' : undefined}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  section === 'settings'
                    ? 'bg-[#1268B5] bg-gradient-to-r from-[#1268B5] to-[#1E7AD6] text-white'
                    : 'text-[var(--va-text-secondary)] hover:text-[var(--va-text)]'
                }`}
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                {t.navLabels.settings}
              </button>
            </div>
          </div>
        </nav>

        {authError && (
          <div role="alert" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] p-4 text-[var(--va-danger-text)] font-medium text-sm">
              {t.appChrome.signInNoticePrefix} {authError}
            </div>
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 focus:outline-none">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {section === 'home' && (
              <AssistantHome
                language={lang}
                isListening={isListening}
                isSpeaking={isSpeaking}
                isProcessing={isProcessing}
                continuousMode={continuousMode}
                demoMode={demoMode}
                aiConfigured={aiConfigured}
                speechVoiceMissing={speechVoiceMissing}
                onboardingSkipped={onboardingSkipped}
                micError={micError}
                interimTranscript={interimTranscript}
                messages={messages}
                unreadNotifications={unreadCount}
                voiceSpeed={preferences.voiceSpeed}
                onToggleListening={toggleListening}
                onToggleContinuous={() => {
                  setContinuousMode((c) => {
                    const next = !c;
                    speak(next ? t.continuousEnabled : t.continuousDisabled);
                    return next;
                  });
                }}
                onStopSpeaking={handleStopSpeakingEverywhere}
                onRepeatLast={() => speak(lastSpokenRef.current || t.noPreviousReply, undefined, false, undefined, true)}
                onRepeatSlowly={() =>
                  speak(
                    lastSpokenRef.current || t.noPreviousReply,
                    Math.max(0.55, Math.min(0.75, preferences.voiceSpeed - 0.3)),
                    false,
                    undefined,
                    true,
                  )
                }
                onCancelOperation={() => {
                  stopSpeaking();
                  stopListening();
                  setContinuousMode(false);
                  speak(t.cancelledAction, undefined, false, undefined, true);
                }}
                onSubmitCommand={(cmd) => void handleUtterance(cmd)}
                onNavigate={(s) => navigateTo(s)}
                onReadWelcome={handleReplayOnboarding}
                onSkipWelcome={handleSkipOnboarding}
                onReadHelp={handleHelpEverywhere}
                onToggleDemoMode={() => setDemoMode((d) => !d)}
              />
            )}

            {section === 'camera' && (
              <CameraVisionView
                language={lang}
                pendingTask={pendingCameraTask}
                onSpeak={(txt) => speak(txt)}
                onStopSpeaking={handleStopSpeakingEverywhere}
                onOcrExtracted={(docData, openReader) => {
                  setCurrentDocument(docData);
                  if (openReader) navigateTo('reader');
                }}
                onLogActivity={(cat, summary) => void logActivity(cat, summary)}
              />
            )}

            {section === 'reader' && (
              <DocumentReaderView
                language={lang}
                currentDocument={currentDocument}
                pendingAction={pendingReaderAction}
                onSetDocument={(docData) => setCurrentDocument(docData)}
                onOpenCameraForText={() => {
                  navigateTo('camera', false);
                  setPendingCameraTask({ task: 'read_text', nonce: Date.now() });
                }}
                onSpeak={(txt, rateOverride, allowRestart, onComplete) =>
                  speak(txt, rateOverride, allowRestart, onComplete)
                }
                onStopSpeaking={handleStopSpeakingEverywhere}
                onSaveDocument={saveDocument}
                onLogActivity={(cat, summary) => void logActivity(cat, summary)}
              />
            )}

            {section === 'search' && (
              <VoiceSearchView
                language={lang}
                pendingQuery={pendingSearchQuery}
                onSpeak={(txt) => speak(txt)}
                onStopSpeaking={handleStopSpeakingEverywhere}
                onLogActivity={(cat, summary) => void logActivity(cat, summary)}
              />
            )}

            {section === 'emergency' && (
              <EmergencyView
                language={lang}
                user={user}
                contacts={contacts}
                pendingIntent={pendingEmergencyIntent}
                onAddContact={addEmergencyContact}
                onDeleteContact={deleteEmergencyContact}
                onAddNotification={addNotification}
                onLogActivity={(cat, summary) => void logActivity(cat, summary, true)}
                onSpeak={(txt) => speak(txt)}
                onSignIn={() => void signInWithGoogle()}
              />
            )}

            {(section === 'saved' || section === 'notifications' || section === 'history') && (
              <SavedAndActivityView
                language={lang}
                activeTab={section}
                documents={documents}
                notifications={notifications}
                activities={activities}
                onSwitchTab={(tab) => navigateTo(tab)}
                onOpenInReader={(docData) => {
                  setCurrentDocument(docData);
                  navigateTo('reader');
                }}
                onDeleteDocument={deleteSavedDocument}
                onMarkNotificationRead={markNotificationRead}
                onSpeak={(txt) => speak(txt)}
              />
            )}

            {section === 'settings' && (
              <SettingsView
                preferences={preferences}
                onUpdate={updatePreferences}
                onDeleteAllData={deleteAllUserData}
                onSpeak={(txt) => speak(txt, undefined, false, undefined, true)}
              />
            )}
          </motion.div>
        </main>

        <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-[var(--va-border-subtle)] text-sm text-[var(--va-text-secondary)] flex flex-wrap items-center justify-between gap-3">
          <p>{t.appChrome.footerBrand}</p>
          <p>{t.appChrome.footerShortcuts}</p>
        </footer>
      </div>
    </MotionConfig>
  );
}
