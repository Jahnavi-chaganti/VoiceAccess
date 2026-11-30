import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { optionalAuth, requireAuth } from './server/firebaseAdmin.js';
import {
  analyzeSceneImage,
  explainDocumentText,
  extractDocumentOcr,
  interpretVoiceCommand,
  isGeminiConfigured,
  runGroundedSearch,
  synthesizeSpeechAudio,
  transcribeAudioClip,
  translateDocumentText,
} from './server/gemini.js';

dotenv.config();

const rootDir = import.meta.dirname;
const app = express();
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '8mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 35,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request rate limit reached. Please pause briefly before trying again.' },
});

app.use('/api', apiLimiter);
app.use('/api/ai', aiLimiter);

const langSchema = z.enum(['en', 'te', 'hi']);
const base64ImageSchema = z.string().min(32).max(6_500_000);
const imageMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);

function isPrivateOrBlockedHost(hostname) {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function validatePublicUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (isPrivateOrBlockedHost(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatReadableAiError(rawMessage, fallbackMsg) {
  if (!rawMessage) return fallbackMsg;
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const code = parsed?.error?.code;
      const msg = parsed?.error?.message;
      if (code === 503 || parsed?.error?.status === 'UNAVAILABLE') {
        return 'The AI service is temporarily busy due to high demand. Please try again in a moment.';
      }
      if (code === 429) {
        return 'Too many AI requests were sent. Please pause a few seconds and try again.';
      }
      if (msg) return msg;
    } catch {
      // Fall through to raw message handling
    }
  }
  if (/503|UNAVAILABLE|high demand/i.test(trimmed)) {
    return 'The AI service is temporarily busy due to high demand. Please try again in a moment.';
  }
  return trimmed;
}

function handleAiError(res, err, fallbackMsg) {
  if (err?.code === 'MISSING_API_KEY') {
    res.status(503).json({
      error: 'AI service key is not configured on the server. Enable Demo Mode or add GEMINI_API_KEY in Settings > Secrets.',
      code: 'MISSING_API_KEY',
    });
    return;
  }
  console.error('AI endpoint error:', err);
  res.status(502).json({
    error: formatReadableAiError(err?.message, fallbackMsg),
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    aiConfigured: isGeminiConfigured(),
  });
});

const commandSchema = z.object({
  transcript: z.string().trim().min(1).max(2000),
  language: langSchema.default('en'),
  currentSection: z.string().trim().max(40).default('home'),
  hasLastDocument: z.boolean().default(false),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1000),
      }),
    )
    .max(10)
    .default([]),
});

app.post('/api/ai/command', optionalAuth, async (req, res) => {
  const parsed = commandSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid voice command payload.' });
    return;
  }

  try {
    const result = await interpretVoiceCommand(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not process voice command.');
  }
});

const visionSchema = z.object({
  imageBase64: base64ImageSchema,
  mimeType: imageMimeSchema,
  task: z.enum(['describe_surroundings', 'identify_object', 'find_target', 'ask_question']).default('describe_surroundings'),
  targetObject: z.string().trim().max(120).optional(),
  question: z.string().trim().max(400).optional(),
  language: langSchema.default('en'),
});

app.post('/api/ai/vision', optionalAuth, async (req, res) => {
  const parsed = visionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid image or camera analysis parameters.' });
    return;
  }

  try {
    const result = await analyzeSceneImage(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not analyze camera image.');
  }
});

const ocrSchema = z.object({
  imageBase64: base64ImageSchema,
  mimeType: imageMimeSchema,
  language: langSchema.default('en'),
  documentHint: z.string().trim().max(120).optional(),
});

app.post('/api/ai/ocr', optionalAuth, async (req, res) => {
  const parsed = ocrSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid document image payload.' });
    return;
  }

  try {
    const result = await extractDocumentOcr(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not extract text from this document.');
  }
});

const explainSchema = z.object({
  text: z.string().trim().min(1).max(30000),
  question: z.string().trim().max(500).optional(),
  language: langSchema.default('en'),
});

app.post('/api/ai/explain', optionalAuth, async (req, res) => {
  const parsed = explainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid document explanation request.' });
    return;
  }

  try {
    const result = await explainDocumentText(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not explain the document.');
  }
});

const translateSchema = z.object({
  text: z.string().trim().min(1).max(30000),
  paragraphs: z.array(z.string().max(6000)).max(50).optional(),
  targetLanguage: langSchema,
});

app.post('/api/ai/translate', optionalAuth, async (req, res) => {
  const parsed = translateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid document translation request.' });
    return;
  }

  try {
    const result = await translateDocumentText(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not translate the document.');
  }
});

const searchSchema = z.object({
  query: z.string().trim().min(1).max(500),
  language: langSchema.default('en'),
  mode: z.enum(['web', 'places', 'url']).default('web'),
  url: z.string().trim().max(2048).optional(),
  latLng: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
});

app.post('/api/ai/search', optionalAuth, async (req, res) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search query parameters.' });
    return;
  }

  let validatedUrl;
  if (parsed.data.mode === 'url') {
    const urlInput = parsed.data.url || parsed.data.query;
    const safeUrl = validatePublicUrl(urlInput);
    if (!safeUrl) {
      res.status(400).json({ error: 'Please provide a valid public http or https website address.' });
      return;
    }
    validatedUrl = safeUrl;
  }

  try {
    const result = await runGroundedSearch({
      ...parsed.data,
      url: validatedUrl,
    });
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Search request failed.');
  }
});

const transcribeSchema = z.object({
  audioBase64: z.string().min(16).max(6_500_000),
  mimeType: z.enum(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mp3', 'audio/mpeg']),
  language: langSchema.default('en'),
});

app.post('/api/ai/transcribe', optionalAuth, async (req, res) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audio recording payload.' });
    return;
  }

  try {
    const result = await transcribeAudioClip(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not transcribe audio.');
  }
});

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(3000),
  voiceName: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).default('Kore'),
  language: langSchema.default('en'),
});

app.post('/api/ai/tts', optionalAuth, async (req, res) => {
  const parsed = ttsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid speech synthesis request.' });
    return;
  }

  try {
    const result = await synthesizeSpeechAudio(parsed.data);
    res.json(result);
  } catch (err) {
    handleAiError(res, err, 'Could not synthesize speech.');
  }
});

const emergencyConfirmSchema = z.object({
  contactId: z.string().trim().min(1).max(128),
  contactName: z.string().trim().min(1).max(120),
  contactPhone: z.string().trim().min(3).max(30).regex(/^[+0-9()\-\s]+$/),
  includeLocation: z.boolean().default(false),
  location: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
  confirmed: z.literal(true),
  note: z.string().trim().max(400).optional(),
});

app.post('/api/emergency/confirm', requireAuth, (req, res) => {
  const parsed = emergencyConfirmSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Explicit SOS confirmation and valid emergency contact are required.' });
    return;
  }

  const { contactName, contactPhone, includeLocation, location } = parsed.data;
  const sanitizedDial = contactPhone.replace(/[^+0-9]/g, '');
  const dispatchId = `sos-${crypto.randomUUID().slice(0, 8)}`;
  const timestamp = new Date().toISOString();

  res.json({
    dispatchId,
    timestamp,
    userId: req.user?.uid,
    contactName,
    contactPhone,
    telUri: `tel:${sanitizedDial}`,
    locationShared: Boolean(includeLocation && location),
    location: includeLocation && location ? location : null,
    status: 'confirmed',
    message: `Emergency confirmation logged in VoiceAccess for ${contactName} (${contactPhone}). No automated SMS or external dispatch was sent by this web browser.${
      includeLocation && location
        ? ` Location coordinates (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}) were attached to your confirmation record.`
        : ' Location was not shared.'
    } Use the Call ${contactName} Now button to open your phone dialer.`,
  });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VoiceAccess server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VoiceAccess server:', err);
  process.exit(1);
});
