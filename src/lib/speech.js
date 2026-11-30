import { auth } from './firebase';

const LOCALE_MAP = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

let activeAudio = null;
let audioCtx = null;
let cachedVoices = [];
let speechRunCounter = 0;

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const refreshVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
}

function getVoicesList() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const current = window.speechSynthesis.getVoices();
  if (current.length > 0) cachedVoices = current;
  return cachedVoices;
}

export function hasNativeBrowserVoice(language) {
  const voices = getVoicesList();
  const targetLocale = (LOCALE_MAP[language] || 'en-IN').toLowerCase();
  return voices.some(
    (v) =>
      v.lang.toLowerCase() === targetLocale ||
      v.lang.toLowerCase().startsWith(language.toLowerCase()),
  );
}

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playEarcon(type, volume = 0.25) {
  try {
    const ctx = getAudioContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const safeGain = Math.min(0.18, Math.max(0.02, volume * 0.16));
    gain.gain.setValueAtTime(safeGain, now);

    if (type === 'listen_start') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'listen_stop') {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'success') {
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.22);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.setValueAtTime(300, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // Audio feedback is optional; ignore if blocked by autoplay policy
  }
}

export function stopSpeaking() {
  speechRunCounter += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
}

export function pauseSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
  if (activeAudio && !activeAudio.paused) {
    activeAudio.pause();
  }
}

export function resumeSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
  if (activeAudio && activeAudio.paused) {
    void activeAudio.play().catch(() => {});
  }
}

function speakWithBrowserSynthesis(options, runId) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(options.text);
  const targetLocale = LOCALE_MAP[options.language] || 'en-IN';
  utterance.lang = targetLocale;
  utterance.rate = Math.min(2.0, Math.max(0.5, options.rate ?? 1.0));
  utterance.volume = Math.min(1.0, Math.max(0.0, options.volume ?? 1.0));

  const voices = getVoicesList();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(options.language));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onstart = () => {
    if (runId === speechRunCounter) options.onStart?.();
  };
  utterance.onend = () => {
    if (runId === speechRunCounter) options.onEnd?.();
  };
  utterance.onerror = () => {
    if (runId === speechRunCounter) options.onError?.();
  };

  window.speechSynthesis.speak(utterance);
}

export async function speakText(options) {
  const cleanText = options.text.trim();
  if (!cleanText) {
    options.onEnd?.();
    return;
  }

  stopSpeaking();
  const runId = speechRunCounter;

  const missingLocalLangVoice = options.language !== 'en' && !hasNativeBrowserVoice(options.language);
  const preferredVoice = options.voice && options.voice !== 'browser' ? options.voice : 'Kore';
  const useGeminiVoice =
    ((options.voice && options.voice !== 'browser') || missingLocalLangVoice) && cleanText.length <= 1600;

  if (!useGeminiVoice) {
    speakWithBrowserSynthesis({ ...options, text: cleanText }, runId);
    return;
  }

  try {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        text: cleanText,
        voiceName: preferredVoice,
        language: options.language,
      }),
    });

    if (runId !== speechRunCounter) return;

    if (!res.ok) {
      speakWithBrowserSynthesis({ ...options, text: cleanText }, runId);
      return;
    }

    const data = await res.json();
    if (!data.audioBase64 || runId !== speechRunCounter) {
      speakWithBrowserSynthesis({ ...options, text: cleanText }, runId);
      return;
    }

    const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    audio.volume = Math.min(1.0, Math.max(0.0, options.volume ?? 1.0));
    audio.playbackRate = Math.min(2.0, Math.max(0.5, options.rate ?? 1.0));
    activeAudio = audio;

    audio.onplay = () => {
      if (runId === speechRunCounter) options.onStart?.();
    };
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      if (runId === speechRunCounter) options.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      if (runId === speechRunCounter) speakWithBrowserSynthesis({ ...options, text: cleanText }, runId);
    };

    await audio.play();
  } catch {
    if (runId === speechRunCounter) {
      speakWithBrowserSynthesis({ ...options, text: cleanText }, runId);
    }
  }
}
