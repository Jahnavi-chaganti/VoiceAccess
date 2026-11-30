import { auth } from './firebase';

export class ApiServiceError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function authHeaders() {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Ignore if token refresh fails on guest-capable endpoints
    }
  }
  return headers;
}

async function postJson(url, body) {
  const headers = await authHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiServiceError(
      data.error || `Request failed with status ${res.status}`,
      res.status,
      data.code,
    );
  }
  return data;
}

export async function fetchApiHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { status: 'error', aiConfigured: false };
  }
  return await res.json();
}

const DEMO_REPLIES = {
  en: {
    help: 'Reading available voice commands for this screen.',
    translateTe: 'Translating document to Telugu.',
    translateHi: 'Translating document to Hindi.',
    translateEn: 'Translating document to English.',
    stopListening: 'Microphone listening stopped.',
    stopSpeaking: 'Speech stopped.',
    pauseReader: 'Reading paused.',
    pause: 'Speech paused.',
    resumeReader: 'Resuming reading.',
    resume: 'Resuming speech.',
    cancelEmergency: 'Cancelled emergency action.',
    cancel: 'Current operation cancelled.',
    goBack: 'Going back to previous screen.',
    faster: 'Increasing speech speed.',
    slower: 'Decreasing speech speed.',
    repeat: 'Repeating previous response.',
    nextPara: 'Reading next paragraph.',
    prevPara: 'Reading previous paragraph.',
    readAll: 'Reading the entire document.',
    summarize: 'Summarizing the document.',
    askDoc: 'Opening document question input.',
    confirmSos: 'Confirming emergency SOS.',
    confirmCall: 'Confirming phone call.',
    call112: 'Opening confirmation for emergency helpline 112.',
    readContacts: 'Reading your emergency contacts.',
    selectContact: 'Selecting contact',
    callContact: 'Opening emergency call confirmation.',
    shareLocation: 'Opening location permission confirmation.',
    emergency: 'Opening emergency assistance. No call or SOS action will run without your confirmation.',
    openCamera: 'Opening AI Camera.',
    askCamera: 'Opening camera scene question prompt.',
    describeScene: 'Opening camera to capture and describe your surroundings.',
    identifyObj: 'Opening camera to identify the object.',
    readImage: 'Capturing image to read visible text.',
    findDoor: 'Opening camera to look for a door.',
    openSaved: 'Opening your saved documents library.',
    openSettings: 'Opening Accessibility Settings.',
    openReader: 'Opening the Smart Document Reader.',
    readNotifications: 'Reading your notifications.',
    searching: 'Searching for that now.',
    goHome: 'Returning to VoiceAccess home.',
    askCameraFollowup: 'Answering your question about the captured scene.',
  },
  te: {
    help: 'ఈ స్క్రీన్ కోసం అందుబాటులో ఉన్న వాయిస్ ఆదేశాలను చదువుతున్నాను.',
    translateTe: 'తెలుగులోకి అనువదిస్తున్నాము.',
    translateHi: 'హిందీలోకి అనువదిస్తున్నాము.',
    translateEn: 'ఇంగ్లీష్‌లోకి అనువదిస్తున్నాము.',
    stopListening: 'మైక్రోఫోన్ వినడం ఆపబడింది.',
    stopSpeaking: 'మాట్లాడటం ఆపబడింది.',
    pauseReader: 'చదవడం ఆపబడింది.',
    pause: 'మాట్లాడటం ఆపబడింది.',
    resumeReader: 'మళ్ళీ చదవడం కొనసాగిస్తున్నాను.',
    resume: 'మళ్ళీ కొనసాగిస్తున్నాను.',
    cancelEmergency: 'అత్యవసర చర్య రద్దు చేయబడింది.',
    cancel: 'ప్రస్తుత చర్య రద్దు చేయబడింది.',
    goBack: 'మునుపటి స్క్రీన్‌కు వెళుతున్నాను.',
    faster: 'మాట్లాడే వేగాన్ని పెంచుతున్నాము.',
    slower: 'మాట్లాడే వేగాన్ని తగ్గిస్తున్నాము.',
    repeat: 'మునుపటి సమాధానాన్ని మళ్ళీ చెబుతున్నాను.',
    nextPara: 'తదుపరి పేరా చదువుతున్నాను.',
    prevPara: 'మునుపటి పేరా చదువుతున్నాను.',
    readAll: 'మొత్తం డాక్యుమెంట్ చదువుతున్నాను.',
    summarize: 'డాక్యుమెంట్ సారాంశం చెబుతున్నాను.',
    askDoc: 'డాక్యుమెంట్ ప్రశ్న బాక్స్ తెరుస్తున్నాను.',
    confirmSos: 'అత్యవసర SOS నిర్ధారిస్తున్నాము.',
    confirmCall: 'ఫోన్ కాల్ నిర్ధారిస్తున్నాము.',
    call112: 'అత్యవసర హెల్ప్‌లైన్ 112 నిర్ధారణను తెరుస్తున్నాము.',
    readContacts: 'మీ అత్యవసర కాంటాక్ట్‌లను చదువుతున్నాము.',
    selectContact: 'కాంటాక్ట్ ఎంచుకుంటున్నాము:',
    callContact: 'అత్యవసర కాల్ నిర్ధారణను తెరుస్తున్నాము.',
    shareLocation: 'లొకేషన్ అనుమతి నిర్ధారణను తెరుస్తున్నాము.',
    emergency: 'అత్యవసర సహాయం తెరుస్తున్నాము. మీ నిర్ధారణ లేకుండా కాల్ లేదా SOS జరగదు.',
    openCamera: 'ఏఐ కెమెరా తెరుస్తున్నాము.',
    askCamera: 'కెమెరా చిత్రం ప్రశ్న బాక్స్ తెరుస్తున్నాము.',
    describeScene: 'మీ పరిసరాలను వివరించడానికి కెమెరా తెరుస్తున్నాము.',
    identifyObj: 'వస్తువును గుర్తించడానికి కెమెరా తెరుస్తున్నాము.',
    readImage: 'కనిపించే టెక్స్ట్ చదవడానికి చిత్రాన్ని తీసుకుంటున్నాము.',
    findDoor: 'తలుపును వెతకడానికి కెమెరా తెరుస్తున్నాము.',
    openSaved: 'మీ సేవ్ చేసిన డాక్యుమెంట్ల లైబ్రరీని తెరుస్తున్నాము.',
    openSettings: 'యాక్సెసిబిలిటీ సెట్టింగులు తెరుస్తున్నాము.',
    openReader: 'స్మార్ట్ డాక్యుమెంట్ రీడర్ తెరుస్తున్నాము.',
    readNotifications: 'మీ నోటిఫికేషన్లను చదువుతున్నాము.',
    searching: 'ఇప్పుడు శోధిస్తున్నాము.',
    goHome: 'వాయిస్ యాక్సెస్ హోమ్‌కు తిరిగి వెళుతున్నాము.',
    askCameraFollowup: 'తీసిన చిత్రం గురించి మీ ప్రశ్నకు సమాధానం చెబుతున్నాము.',
  },
  hi: {
    help: 'इस स्क्रीन के लिए उपलब्ध वॉइस कमांड पढ़ रहा हूँ।',
    translateTe: 'तेलुगु में अनुवाद कर रहा हूँ।',
    translateHi: 'हिन्दी में अनुवाद कर रहा हूँ।',
    translateEn: 'अंग्रेज़ी में अनुवाद कर रहा हूँ।',
    stopListening: 'माइक्रोफ़ोन सुनना बंद किया गया।',
    stopSpeaking: 'बोलना बंद किया गया।',
    pauseReader: 'पढ़ना रोका गया।',
    pause: 'बोलना रोका गया।',
    resumeReader: 'पढ़ना फिर से शुरू कर रहा हूँ।',
    resume: 'फिर से शुरू कर रहा हूँ।',
    cancelEmergency: 'आपातकालीन कार्रवाई रद्द की गई।',
    cancel: 'वर्तमान कार्य रद्द किया गया।',
    goBack: 'पिछली स्क्रीन पर वापस जा रहा हूँ।',
    faster: 'बोलने की गति बढ़ाई जा रही है।',
    slower: 'बोलने की गति कम की जा रही है।',
    repeat: 'पिछला उत्तर दोहरा रहा हूँ।',
    nextPara: 'अगला पैराग्राफ पढ़ रहा हूँ।',
    prevPara: 'पिछला पैराग्राफ पढ़ रहा हूँ।',
    readAll: 'पूरा दस्तावेज़ पढ़ रहा हूँ।',
    summarize: 'दस्तावेज़ का सारांश तैयार कर रहा हूँ।',
    askDoc: 'दस्तावेज़ प्रश्न बॉक्स खोल रहा हूँ।',
    confirmSos: 'आपातकालीन SOS की पुष्टि कर रहा हूँ।',
    confirmCall: 'फ़ोन कॉल की पुष्टि कर रहा हूँ।',
    call112: 'आपातकालीन हेल्पलाइन 112 के लिए पुष्टि खोल रहा हूँ।',
    readContacts: 'आपके आपातकालीन संपर्क पढ़ रहा हूँ।',
    selectContact: 'संपर्क चुन रहा हूँ:',
    callContact: 'आपातकालीन कॉल पुष्टि खोल रहा हूँ।',
    shareLocation: 'लोकेशन अनुमति पुष्टि खोल रहा हूँ।',
    emergency: 'आपातकालीन सहायता खोल रहा हूँ। आपकी पुष्टि के बिना कोई कॉल या SOS नहीं चलेगा।',
    openCamera: 'एआई कैमरा खोल रहा हूँ।',
    askCamera: 'कैमरा दृश्य प्रश्न बॉक्स खोल रहा हूँ।',
    describeScene: 'आस-पास का वर्णन करने के लिए कैमरा खोल रहा हूँ।',
    identifyObj: 'वस्तु पहचानने के लिए कैमरा खोल रहा हूँ।',
    readImage: 'दिख रहा टेक्स्ट पढ़ने के लिए फ़ोटो कैप्चर कर रहा हूँ।',
    findDoor: 'दरवाज़ा खोजने के लिए कैमरा खोल रहा हूँ।',
    openSaved: 'आपके सहेजे गए दस्तावेज़ों की लाइब्रेरी खोल रहा हूँ।',
    openSettings: 'एक्सेसिबिलिटी सेटिंग्स खोल रहा हूँ।',
    openReader: 'स्मार्ट डॉक्यूमेंट रीडर खोल रहा हूँ।',
    readNotifications: 'आपकी सूचनाएँ पढ़ रहा हूँ।',
    searching: 'अभी खोज रहा हूँ।',
    goHome: 'वॉइसएक्सेस होम पर लौट रहा हूँ।',
    askCameraFollowup: 'ली गई तस्वीर के बारे में आपके प्रश्न का उत्तर दे रहा हूँ।',
  },
};

export function runDemoCommandFallback(transcript, language, currentSection = 'home') {
  const lower = transcript.toLowerCase().trim();
  const r = DEMO_REPLIES[language] || DEMO_REPLIES.en;

  if (lower.includes('help') || lower.includes('సహాయం') || lower.includes('मदद')) {
    return {
      intent: 'assistant_control',
      assistantControl: 'help',
      spokenResponse: r.help,
    };
  }
  if (lower.includes('telugu') || lower.includes('తెలుగు') || lower.includes('तेलुगु')) {
    if (currentSection === 'reader' && (lower.includes('translate') || lower.includes('అనువద') || lower.includes('अनुवाद'))) {
      return {
        intent: 'reader_action',
        readerAction: 'translate_te',
        spokenResponse: DEMO_REPLIES.te.translateTe,
      };
    }
    return {
      intent: 'language_switch',
      targetLanguage: 'te',
      spokenResponse: 'తెలుగు భాష ఎంచుకోబడింది.',
    };
  }
  if (lower.includes('hindi') || lower.includes('హిందీ') || lower.includes('हिंदी') || lower.includes('हिन्दी')) {
    if (currentSection === 'reader' && (lower.includes('translate') || lower.includes('అనువద') || lower.includes('अनुवाद'))) {
      return {
        intent: 'reader_action',
        readerAction: 'translate_hi',
        spokenResponse: DEMO_REPLIES.hi.translateHi,
      };
    }
    return {
      intent: 'language_switch',
      targetLanguage: 'hi',
      spokenResponse: 'हिन्दी भाषा चुनी गई है।',
    };
  }
  if (lower.includes('english') || lower.includes('ఇంగ్లీష్') || lower.includes('अंग्रेज़') || lower.includes('अंग्रेज')) {
    if (currentSection === 'reader' && (lower.includes('translate') || lower.includes('అనువద') || lower.includes('अनुवाद'))) {
      return {
        intent: 'reader_action',
        readerAction: 'translate_en',
        spokenResponse: DEMO_REPLIES.en.translateEn,
      };
    }
    return {
      intent: 'language_switch',
      targetLanguage: 'en',
      spokenResponse: 'Switched to English.',
    };
  }
  if (
    lower.includes('stop listening') ||
    lower.includes('turn off microphone') ||
    lower.includes('వినడం ఆప') ||
    lower.includes('सुनना बंद')
  ) {
    return {
      intent: 'assistant_control',
      assistantControl: 'stop_listening',
      spokenResponse: r.stopListening,
    };
  }
  if (lower.includes('stop') || lower.includes('quiet') || lower.includes('ఆప') || lower.includes('रोको') || lower.includes('बंद')) {
    return {
      intent: 'assistant_control',
      assistantControl: 'stop_speaking',
      spokenResponse: r.stopSpeaking,
    };
  }
  if (lower.includes('pause') || lower.includes('పాజ్')) {
    return currentSection === 'reader'
      ? { intent: 'reader_action', readerAction: 'pause', spokenResponse: r.pauseReader }
      : { intent: 'assistant_control', assistantControl: 'pause', spokenResponse: r.pause };
  }
  if (lower.includes('resume') || lower.includes('continue') || lower.includes('కొనసాగ') || lower.includes('जारी')) {
    return currentSection === 'reader'
      ? { intent: 'reader_action', readerAction: 'resume', spokenResponse: r.resumeReader }
      : { intent: 'assistant_control', assistantControl: 'resume', spokenResponse: r.resume };
  }
  if (lower.includes('cancel') || lower.includes('रद्द') || lower.includes('రద్దు')) {
    if (currentSection === 'emergency') {
      return {
        intent: 'emergency_intent',
        emergencyAction: 'cancel_sos',
        spokenResponse: r.cancelEmergency,
      };
    }
    return {
      intent: 'assistant_control',
      assistantControl: 'cancel',
      spokenResponse: r.cancel,
    };
  }
  if (lower.includes('go back') || lower === 'back' || lower.includes('వెనక్కి') || lower.includes('वापस')) {
    return {
      intent: 'assistant_control',
      assistantControl: 'go_back',
      spokenResponse: r.goBack,
    };
  }
  if (
    lower.includes('increase speech speed') ||
    lower.includes('speak faster') ||
    lower.includes('faster') ||
    lower.includes('వేగం పెంచ') ||
    lower.includes('तेज़')
  ) {
    return {
      intent: 'assistant_control',
      assistantControl: 'speak_faster',
      spokenResponse: r.faster,
    };
  }
  if (
    lower.includes('decrease speech speed') ||
    lower.includes('speak slower') ||
    lower.includes('slow') ||
    lower.includes('మెల్ల') ||
    lower.includes('धीरे')
  ) {
    return {
      intent: 'assistant_control',
      assistantControl: 'speak_slower',
      spokenResponse: r.slower,
    };
  }
  if (lower.includes('repeat') || lower.includes('again') || lower.includes('మళ్ళీ') || lower.includes('दोहरा')) {
    return {
      intent: 'assistant_control',
      assistantControl: 'repeat_last',
      spokenResponse: r.repeat,
    };
  }
  if (lower.includes('next paragraph') || lower.includes('తదుపరి పేరా') || lower.includes('अगला पैराग्राफ')) {
    return {
      intent: 'reader_action',
      readerAction: 'next_paragraph',
      spokenResponse: r.nextPara,
    };
  }
  if (lower.includes('previous paragraph') || lower.includes('మునుపటి పేరా') || lower.includes('पिछला पैराग्राफ')) {
    return {
      intent: 'reader_action',
      readerAction: 'previous_paragraph',
      spokenResponse: r.prevPara,
    };
  }
  if (lower.includes('entire document') || lower.includes('read all') || lower.includes('మొత్తం డాక్యుమెంట్') || lower.includes('पूरा दस्तावेज़')) {
    return {
      intent: 'reader_action',
      readerAction: 'read_entire_document',
      spokenResponse: r.readAll,
    };
  }
  if (lower.includes('summarize') || lower.includes('explain') || lower.includes('సారాంశం') || lower.includes('सारांश')) {
    return {
      intent: 'reader_action',
      readerAction: 'summarize',
      spokenResponse: r.summarize,
    };
  }
  if (
    (lower.includes('ask') && lower.includes('document')) ||
    lower.includes('question about the document') ||
    lower.includes('question about this document')
  ) {
    return {
      intent: 'reader_action',
      readerAction: 'ask_question',
      spokenResponse: r.askDoc,
    };
  }
  if (lower.includes('confirm sos')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'confirm_sos',
      spokenResponse: r.confirmSos,
    };
  }
  if (lower.includes('confirm call')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'confirm_call',
      spokenResponse: r.confirmCall,
    };
  }
  if (lower.includes('call 112') || lower.includes('dial 112') || lower === '112' || lower.includes('112')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'call_112',
      spokenResponse: r.call112,
    };
  }
  if (lower.includes('read contacts') || lower.includes('emergency contacts') || lower.includes('కాంటాక్ట్') || lower.includes('संपर्क पढ़')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'read_contacts',
      spokenResponse: r.readContacts,
    };
  }
  if (lower.startsWith('select ') || lower.startsWith('choose ')) {
    const contactName = transcript.trim().slice(transcript.indexOf(' ') + 1).trim();
    return {
      intent: 'emergency_intent',
      emergencyAction: 'select_contact',
      contactQuery: contactName,
      spokenResponse: `${r.selectContact} ${contactName}.`,
    };
  }
  if (lower.includes('call') && (lower.includes('contact') || lower.includes('emergency') || currentSection === 'emergency')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'call_contact',
      spokenResponse: r.callContact,
    };
  }
  if (lower.includes('share') && lower.includes('location')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: 'share_location',
      spokenResponse: r.shareLocation,
    };
  }
  if (lower.includes('emergency') || lower.includes('sos') || lower.includes('అత్యవసర') || lower.includes('आपात')) {
    return {
      intent: 'emergency_intent',
      emergencyAction: lower.includes('open') ? 'open_emergency' : 'trigger_sos',
      spokenResponse: r.emergency,
    };
  }
  if (lower.includes('open camera') || lower === 'camera' || lower.includes('కెమెరా తెర') || lower.includes('कैमरा खोल')) {
    return {
      intent: 'camera_action',
      cameraAction: 'open',
      spokenResponse: r.openCamera,
    };
  }
  if (lower.includes('ask') && (lower.includes('image') || lower.includes('scene') || lower.includes('picture'))) {
    return {
      intent: 'camera_action',
      cameraAction: 'ask_question',
      cameraQuestion: transcript,
      spokenResponse: r.askCamera,
    };
  }
  if (
    lower.includes('front of me') ||
    lower.includes('surroundings') ||
    lower.includes('capture image') ||
    lower.includes('describe my surroundings') ||
    lower.includes('నా ముందు ఏముందో') ||
    lower.includes('పరిసరాలు వివరించ') ||
    lower.includes('मेरे सामने क्या है') ||
    lower.includes('आस-पास का वर्णन')
  ) {
    return {
      intent: 'camera_action',
      cameraAction: 'describe_surroundings',
      spokenResponse: r.describeScene,
    };
  }
  if (lower.includes('identify') || lower.includes('describe this object') || lower.includes('what object') || lower.includes('వస్తువును గుర్త') || lower.includes('वस्तु पहचान')) {
    return {
      intent: 'camera_action',
      cameraAction: 'identify_object',
      spokenResponse: r.identifyObj,
    };
  }
  if (
    lower.includes('read this image') ||
    lower.includes('paper') ||
    lower.includes('read the text') ||
    lower.includes('visible text') ||
    lower.includes('sign') ||
    lower.includes('label') ||
    lower.includes('టెక్స్ట్ చదవ') ||
    lower.includes('टेक्स्ट पढ़')
  ) {
    return {
      intent: 'camera_action',
      cameraAction: 'read_text',
      spokenResponse: r.readImage,
    };
  }
  if (lower.includes('door') || lower.includes('తలుపు') || lower.includes('दरवाज़')) {
    return {
      intent: 'camera_action',
      cameraAction: 'find_target',
      targetObject: 'door',
      spokenResponse: r.findDoor,
    };
  }
  if (lower.includes('saved') || lower.includes('సేవ్ చేసిన') || lower.includes('सहेजे गए')) {
    return {
      intent: 'navigate',
      targetSection: 'saved',
      spokenResponse: r.openSaved,
    };
  }
  if (lower.includes('settings') || lower.includes('సెట్టింగు') || lower.includes('सेटिंग')) {
    return {
      intent: 'navigate',
      targetSection: 'settings',
      spokenResponse: r.openSettings,
    };
  }
  if (lower.includes('reader') || lower.includes('document') || lower.includes('డాక్యుమెంట్') || lower.includes('दस्तावेज़')) {
    return {
      intent: 'navigate',
      targetSection: 'reader',
      spokenResponse: r.openReader,
    };
  }
  if (lower.includes('notification') || lower.includes('నోటిఫికేషన్') || lower.includes('सूचना')) {
    return {
      intent: 'assistant_control',
      assistantControl: 'read_notifications',
      spokenResponse: r.readNotifications,
    };
  }
  if (lower.includes('weather') || lower.includes('hospital') || lower.includes('place') || lower.includes('search') || lower.includes('ఆసుపత్రు') || lower.includes('వాతావరణ') || lower.includes('अस्पताल') || lower.includes('मौसम')) {
    return {
      intent: 'search_query',
      searchQuery: transcript,
      searchMode:
        lower.includes('hospital') ||
        lower.includes('place') ||
        lower.includes('nearby') ||
        lower.includes('ఆసుపత్రు') ||
        lower.includes('అస్పత్రు') ||
        lower.includes('अस्पताल')
          ? 'places'
          : 'web',
      spokenResponse: r.searching,
    };
  }
  if (lower.includes('home') || lower.includes('హోమ్') || lower.includes('होम')) {
    return {
      intent: 'navigate',
      targetSection: 'home',
      spokenResponse: r.goHome,
    };
  }
  if (currentSection === 'camera') {
    return {
      intent: 'camera_action',
      cameraAction: 'ask_question',
      cameraQuestion: transcript,
      spokenResponse: r.askCameraFollowup,
    };
  }

  const fallbackByLang = {
    en: "Guidance mode is active because no Gemini API key is configured. Say 'Help' for commands like 'Open camera', 'Read a document', 'Open emergency assistance', or 'Change language to Telugu'.",
    te: "గైడెన్స్ మోడ్ సక్రియంగా ఉంది. 'సహాయం', 'కెమెరా తెరవండి', 'డాక్యుమెంట్ చదవండి', లేదా 'అత్యవసర సహాయం' వంటి ఆదేశాలను చెప్పండి.",
    hi: "गाइडेंस मोड सक्रिय है। 'मदद', 'कैमरा खोलो', 'दस्तावेज़ पढ़ो', या 'आपातकालीन मदद' जैसे कमांड कहें।",
  };
  return {
    intent: 'chat',
    spokenResponse: fallbackByLang[language] || fallbackByLang.en,
  };
}

export async function sendVoiceCommand(params) {
  return postJson('/api/ai/command', params);
}

export async function analyzeCameraFrame(params) {
  return postJson('/api/ai/vision', params);
}

export async function extractDocumentFromImage(params) {
  return postJson('/api/ai/ocr', params);
}

export async function explainDocument(params) {
  return postJson('/api/ai/explain', params);
}

export async function translateDocument(params) {
  return postJson('/api/ai/translate', params);
}

export async function performVoiceSearch(params) {
  return postJson('/api/ai/search', params);
}

export async function transcribeAudio(params) {
  return postJson('/api/ai/transcribe', params);
}

export async function confirmEmergencyDispatch(params) {
  return postJson('/api/emergency/confirm', params);
}
