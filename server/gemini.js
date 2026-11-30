import { GoogleGenAI, Type } from '@google/genai';

const LANGUAGE_LABELS = {
  en: 'English',
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
};

export function isGeminiConfigured() {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && key !== 'MY_GEMINI_API_KEY');
}

function getAiClient() {
  if (!isGeminiConfigured()) {
    const err = new Error('GEMINI_API_KEY is not configured in environment variables.');
    err.code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function interpretVoiceCommand(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';
  const recentHistory = (params.history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'VoiceAccess'}: ${m.text}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Current UI section: ${params.currentSection}
Has loaded document in reader: ${params.hasLastDocument ? 'yes' : 'no'}
Preferred response language: ${langName} (${params.language})
Recent conversation:
${recentHistory || 'None'}

Latest user utterance: "${params.transcript}"`,
          },
        ],
      },
    ],
    config: {
      systemInstruction: `You are VoiceAccess, a warm, concise, audio-first accessibility assistant for blind and visually impaired users.
Classify the user's utterance into exactly one structured intent and write a clear, natural spokenResponse in ${langName}.
If the user explicitly asks to switch language (e.g., to English, Telugu, or Hindi, or speaks in Telugu/Hindi asking to use that language), choose intent="language_switch", set targetLanguage ("en", "te", or "hi"), and write spokenResponse in the NEW target language.

Intent mapping rules:
1. Help & global assistant controls:
   - "help", "what can I say", "available commands", "సహాయం", "मदद" -> intent="assistant_control", assistantControl="help"
   - "stop listening", "pause microphone", "turn off mic" -> intent="assistant_control", assistantControl="stop_listening"
   - "stop", "stop speaking", "stop reading", "quiet", "ఆపు", "रोको" -> intent="assistant_control", assistantControl="stop_speaking"
   - "pause" -> intent="assistant_control", assistantControl="pause" (or reader_action="pause" if in reader with document)
   - "resume" / "continue" -> intent="assistant_control", assistantControl="resume" (or reader_action="resume" if in reader with document)
   - "repeat", "say that again" -> intent="assistant_control", assistantControl="repeat_last"
   - "cancel" -> intent="assistant_control", assistantControl="cancel"
   - "decrease speech speed" / "speak slower" / "slower" -> intent="assistant_control", assistantControl="speak_slower"
   - "increase speech speed" / "speak faster" / "faster" -> intent="assistant_control", assistantControl="speak_faster"
   - "go back" -> intent="assistant_control", assistantControl="go_back"
   - "read my notifications" / "open notifications" -> intent="assistant_control", assistantControl="read_notifications"
   - "mute app voice" / "turn off built-in voice" -> intent="assistant_control", assistantControl="mute_app_voice"
   - "enable app voice" / "turn on built-in voice" -> intent="assistant_control", assistantControl="unmute_app_voice"
2. Navigation ("return home", "home", "open saved documents", "open settings", "show activity history"):
   - intent="navigate", targetSection ("home" | "camera" | "reader" | "saved" | "search" | "emergency" | "settings" | "history" | "notifications").
3. Camera & surroundings ("open camera", "capture image", "what is in front of me", "describe my surroundings", "describe this object", "identify the object", "find the door", "read this image", "read visible signs", "read the text in front of me", "ask a question about the captured image"):
   - intent="camera_action"
   - "open camera" -> cameraAction="open"
   - "capture image" / "take a photo" / "what is in front of me" / "describe my surroundings" -> cameraAction="describe_surroundings"
   - "identify the object" / "describe this object" -> cameraAction="identify_object"
   - "find the [X]" -> cameraAction="find_target", targetObject="[X]"
   - "read the text..." / "read this image" / "read visible signs" / "what does this sign say" -> cameraAction="read_text"
   - When currentSection="camera" and user asks a question about the scene, OR explicitly asks to ask a question about the captured image -> cameraAction="ask_question", cameraQuestion=user's question.
4. Document reader ("read a document", "open document reader", "read the entire document", "read next paragraph", "read previous paragraph", "summarize", "explain", "ask questions about the document", "translate into Telugu", "translate into Hindi", "translate into English"):
   - If user just says "read a document" or "open reader" without a loaded document -> intent="navigate", targetSection="reader" (or reader_action="read_aloud" if document is loaded).
   - "read the entire document" / "read all" -> intent="reader_action", readerAction="read_entire_document"
   - "next paragraph" -> readerAction="next_paragraph"
   - "previous paragraph" -> readerAction="previous_paragraph"
   - "summarize" -> readerAction="summarize"
   - "explain this document" -> readerAction="explain"
   - "ask a question about this document" / asking a specific question while in reader -> intent="reader_action", readerAction="ask_question", readerQuestion=user's question
   - "translate into Telugu" / "తెలుగులోకి అనువదించు" -> readerAction="translate_te"
   - "translate into Hindi" / "हिन्दी में अनुवाद करो" -> readerAction="translate_hi"
   - "translate into English" -> readerAction="translate_en"
   - "repeat sentence" -> readerAction="repeat_sentence"
5. Search ("what is the weather today", "search for a place", "search for nearby hospitals", "read this website <url>"):
   - intent="search_query"
   - Nearby places / hospitals / pharmacies / transit -> searchMode="places"
   - Specific URL -> searchMode="url", searchUrl=<url>
   - Weather / news / web facts -> searchMode="web"
6. Emergency ("open emergency assistance", "read emergency contacts", "select [name]", "call 112", "call my emergency contact", "confirm call", "send SOS", "confirm SOS", "share my location", "cancel SOS"):
   - intent="emergency_intent"
   - "open emergency assistance" -> emergencyAction="open_emergency"
   - "read emergency contacts" / "who are my contacts" -> emergencyAction="read_contacts"
   - "select [name]" / "choose [name]" -> emergencyAction="select_contact", contactQuery="[name]"
   - "call 112" -> emergencyAction="call_112"
   - "call my emergency contact" / "call [name]" -> emergencyAction="call_contact", contactQuery="[name if given]"
   - "confirm call" / "yes call now" -> emergencyAction="confirm_call"
   - "send SOS" / "emergency help" -> emergencyAction="trigger_sos"
   - "confirm SOS" / "yes send SOS" -> emergencyAction="confirm_sos"
   - "share my location" -> emergencyAction="share_location"
   - "cancel SOS" -> emergencyAction="cancel_sos"
7. General conversation:
   - intent="chat", spokenResponse is helpful, calm, and concise.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: {
            type: Type.STRING,
            enum: [
              'navigate',
              'camera_action',
              'reader_action',
              'assistant_control',
              'language_switch',
              'search_query',
              'emergency_intent',
              'chat',
            ],
          },
          spokenResponse: { type: Type.STRING },
          targetSection: {
            type: Type.STRING,
            enum: ['home', 'camera', 'reader', 'search', 'emergency', 'saved', 'settings', 'history', 'notifications'],
          },
          cameraAction: {
            type: Type.STRING,
            enum: ['open', 'describe_surroundings', 'identify_object', 'read_text', 'find_target', 'ask_question'],
          },
          cameraQuestion: { type: Type.STRING },
          targetObject: { type: Type.STRING },
          readerAction: {
            type: Type.STRING,
            enum: [
              'read_aloud',
              'read_entire_document',
              'pause',
              'resume',
              'repeat_sentence',
              'next_paragraph',
              'previous_paragraph',
              'explain',
              'summarize',
              'ask_question',
              'translate_te',
              'translate_hi',
              'translate_en',
              'read_slowly',
            ],
          },
          readerQuestion: { type: Type.STRING },
          assistantControl: {
            type: Type.STRING,
            enum: [
              'help',
              'repeat_last',
              'stop_speaking',
              'stop_listening',
              'pause',
              'resume',
              'cancel',
              'speak_slower',
              'speak_faster',
              'read_notifications',
              'go_back',
              'mute_app_voice',
              'unmute_app_voice',
            ],
          },
          targetLanguage: {
            type: Type.STRING,
            enum: ['en', 'te', 'hi'],
          },
          searchQuery: { type: Type.STRING },
          searchMode: {
            type: Type.STRING,
            enum: ['web', 'places', 'url'],
          },
          searchUrl: { type: Type.STRING },
          emergencyAction: {
            type: Type.STRING,
            enum: [
              'trigger_sos',
              'call_contact',
              'call_112',
              'confirm_call',
              'open_emergency',
              'confirm_sos',
              'cancel_sos',
              'read_contacts',
              'select_contact',
              'share_location',
            ],
          },
          contactQuery: { type: Type.STRING },
        },
        required: ['intent', 'spokenResponse'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw);
}

export async function analyzeSceneImage(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  let taskPrompt = 'Describe the scene and visible objects clearly for a blind or visually impaired user.';
  if (params.task === 'identify_object') {
    taskPrompt = 'Identify the main object(s) in focus, including colors, visible labels, or uncertainty if unclear.';
  } else if (params.task === 'find_target') {
    taskPrompt = `Look specifically for "${params.targetObject || 'the requested item or doorway'}". State clearly whether it is visible in the frame and where it appears relative to the frame (left, center, right, foreground, background), or state honestly if you are uncertain.`;
  } else if (params.task === 'ask_question') {
    taskPrompt = `Answer this specific question about the captured image clearly and honestly: "${params.question || 'What is in this scene?'}"`;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.imageBase64,
          },
        },
        {
          text: `${taskPrompt}\nRespond entirely in ${langName}.`,
        },
      ],
    },
    config: {
      systemInstruction: `You are VoiceAccess Vision assisting a blind or visually impaired user.
CRITICAL HONESTY & SAFETY RULES:
- NEVER invent object identities, text, distances, or directions. If you cannot tell what something is due to blur, darkness, or partial framing, explicitly say you are uncertain.
- NEVER estimate or claim precise distances (e.g., do not say "2 feet away" or "1.5 meters").
- NEVER claim a path is "safe", "clear of obstacles", or obstacle-free for walking/navigation.
- NEVER present VoiceAccess Vision as a replacement for a white cane, guide dog, or trained orientation and mobility support.
- Describe only what is directly visible in the image using relative visual positions (left, right, center, top, bottom, foreground, background).
- Keep the main description calm, direct, and easy to understand when read aloud.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          detectedObjects: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          visibleText: { type: Type.STRING },
          targetFound: { type: Type.BOOLEAN },
          safetyNote: { type: Type.STRING },
        },
        required: ['description', 'detectedObjects', 'visibleText', 'safetyNote'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw);
}

export async function extractDocumentOcr(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.imageBase64,
          },
        },
        {
          text: `Perform accurate OCR on this image (${params.documentHint || 'document, book, prescription, label, or note'}).
1. Extract all readable text faithfully in paragraphs. Mark any unreadable or blurry parts explicitly as [unclear].
2. Provide a concise title, documentType, and plain-language summary in ${langName}.
3. If any sections are unreadable, cut off, blurry, or if this appears to be a medical prescription or medication label, include a clear warning in warnings (in ${langName}) naming what could not be read reliably.`,
        },
      ],
    },
    config: {
      systemInstruction: `You are VoiceAccess Document Reader. Extract printed or handwritten text accurately without inventing missing words. Mark unreadable sections as [unclear]. Provide title, documentType, summary, and warnings in ${langName}, while keeping extractedText faithful to the document's actual text (and summarizing/warning in ${langName}).`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          documentType: { type: Type.STRING },
          extractedText: { type: Type.STRING },
          paragraphs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          summary: { type: Type.STRING },
          warnings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['title', 'documentType', 'extractedText', 'paragraphs', 'summary', 'warnings'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw);
}

export async function explainDocumentText(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Document text:\n"""\n${params.text.slice(0, 20000)}\n"""\n\nRequest: ${params.question || 'Summarize and explain this document clearly in simple spoken language.'}\nRespond in ${langName}.`,
    config: {
      systemInstruction: `You are VoiceAccess. Summarize and explain or answer questions about the provided text clearly in ${langName} for listening aloud. Use short, direct sentences and highlight key dates, amounts, instructions, or [unclear] sections without fabricating facts.`,
    },
  });

  return { explanation: (response.text ?? '').trim() };
}

export async function translateDocumentText(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.targetLanguage] || 'English';
  const inputParagraphs =
    params.paragraphs && params.paragraphs.length > 0
      ? params.paragraphs
      : params.text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate each paragraph faithfully into ${langName}. Preserve any [unclear] markers and numbers accurately.
Paragraphs JSON:
${JSON.stringify(inputParagraphs.slice(0, 40))}`,
    config: {
      systemInstruction: `You are VoiceAccess Translator for blind listeners. Translate faithfully into natural, clear ${langName} without adding or omitting facts.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          titlePrefix: { type: Type.STRING },
          translatedParagraphs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['titlePrefix', 'translatedParagraphs'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const translatedParagraphs = (parsed.translatedParagraphs || []).filter(Boolean);
  return {
    titlePrefix: parsed.titlePrefix || langName,
    translatedParagraphs,
    translatedText: translatedParagraphs.join('\n\n'),
  };
}

export async function runGroundedSearch(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  if (params.mode === 'places') {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Find helpful place information for: "${params.query}". Respond clearly in ${langName} for a visually impaired listener (list names, addresses, and helpful phone/hours if returned).`,
      config: {
        tools: [{ googleMaps: {} }],
        ...(params.latLng
          ? {
              toolConfig: {
                retrievalConfig: {
                  latLng: {
                    latitude: params.latLng.latitude,
                    longitude: params.latLng.longitude,
                  },
                },
              },
            }
          : {}),
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = [];
    for (const chunk of chunks) {
      if (chunk.maps?.uri) {
        sources.push({
          title: chunk.maps.title || 'Google Maps Place',
          uri: chunk.maps.uri,
          kind: 'maps',
        });
      }
    }
    return { answer: (response.text ?? '').trim(), sources };
  }

  if (params.mode === 'url' && params.url) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Read and summarize the main content from ${params.url} in ${langName}. User question: ${params.query}`,
      config: {
        tools: [{ urlContext: {} }],
      },
    });
    return {
      answer: (response.text ?? '').trim(),
      sources: [{ title: params.url, uri: params.url, kind: 'web' }],
    };
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${params.query}\n\nProvide a concise, accurate spoken answer in ${langName} based on live search results.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = [];
  for (const chunk of chunks) {
    if (chunk.web?.uri) {
      sources.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
        kind: 'web',
      });
    }
  }

  return { answer: (response.text ?? '').trim(), sources };
}

export async function transcribeAudioClip(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.audioBase64,
          },
        },
        {
          text: `Transcribe the spoken audio faithfully. Expected primary language is ${langName}, though the speaker may mix English terms. Return only the verbatim transcript.`,
        },
      ],
    },
  });

  return { transcript: (response.text ?? '').trim() };
}

export async function synthesizeSpeechAudio(params) {
  const ai = getAiClient();
  const langName = LANGUAGE_LABELS[params.language] || 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: `Clear, calm, articulate accessibility narrator speaking ${langName}`,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: params.voiceName,
          },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Speech synthesis returned empty audio.');
  }

  return { audioBase64: base64Audio, mimeType: 'audio/wav' };
}
