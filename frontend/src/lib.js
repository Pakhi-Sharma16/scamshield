// Language data and helpers. Every visible string lives in T so the whole page can switch to Hindi.
export const STAGE_IDS = ["hook", "authority", "fear", "secrecy", "payment"];

export const T = {
  en: {
    langBtn: "हिन्दी", langAria: "Switch language to Hindi",
    nav: { how: "How it works", live: "Live check" },
    status: { checking: "Checking detector…", offline: "Detector offline", rules: "Rules only", both: "Rules + classifier" },
    hero: {
      eyebrow: "Real-time scam call detection",
      h1a: "Scams caught ", h1b: "while the call is still live.",
      lead: "ScamShield listens to a call on speaker, scores every sentence for scam patterns and warns you at the fear or secrecy stage, before anyone asks for money.",
      try: "Try the live check", see: "See how it works",
      live: "Live · 0:38", alertAt: "Alert at 55",
      ask: "Ask them this:", askText: "Say you will come to the police station in person and ask for a written notice.",
      mockStages: ["Hook", "Authority", "Fear", "Secrecy"],
    },
    how: {
      title: "Three steps, running on every sentence.",
      steps: [
        ["Listen", "Speech is turned into text, either by a local model on this computer or by the browser’s speech service. Audio is never stored."],
        ["Check", "Rules and a trained classifier look for authority claims, fear, secrecy, urgency and payment or OTP requests."],
        ["Warn", "A stable risk meter raises an alert with plain-language advice and one question to test the caller."],
      ],
    },
    live: {
      title: "Live check",
      realCall: "Real call", realText: "Put the call on speaker and press Listen.",
      micNote: "Microphone mode uses Chrome’s speech service. Speech language:",
      micBtn: "Listen with microphone", needChrome: "Needs Chrome or Edge.",
      demoTitle: "Scripted demo (simulation)", demoText: "Replay a sample call, no microphone needed.",
      demoAria: "Demo call", speedAria: "Demo speed", slow: "Slow", normal: "Normal", fast: "Fast", play: "Play demo",
      offlineA: "The detector is not running.", offlineB: " In a second terminal run ", offlineC: ", then ", offlineD: "check again", offlineE: ".",
      privacy: "Privacy: our server stores no audio or transcripts. Only text is sent to the detector.",
      banner: "Hang up. This call shows scam patterns.",
      simulation: "Simulation", listening: "Listening",
      end: "End call and see report", newCall: "New call",
      meter: "Risk meter", alertAt: "alert at 55", waiting: "Waiting for speech…", classifier: "Classifier confidence", classifierBar: "alerts at", classifierRules: "the rules raised this alert; the classifier alone was less sure",
      tracker: "Scam stage tracker", warnedEarly: "Warned before any payment was asked for.",
      trackerHint: "Stages light up as the caller moves through the usual scam script.",
      transcript: "Transcript", nothing: "Nothing heard yet.", heard: "Heard",
      askCard: "Ask them this", askPlaceholder: "A suggested test question appears here when the call looks risky.",
      why: "Why the alert fired",
      errBackend: "Cannot reach the detector. Start the backend (see the README), then press Start again.",
      errNoSpeech: "This browser has no speech recognition. Use Google Chrome, or run a demo call.",
      errMicBlocked: "Microphone permission was blocked. Allow the microphone in the address bar and try again.",
      errSpeech: "Speech recognition error: ",
      errNetwork: "The browser's speech service could not be reached (error: network). Use Google Chrome with a working internet connection and turn off VPN or ad blockers, or play a demo call instead.",
      errMicStart: "Could not start the microphone.",
      micNoteLocal: "Microphone mode turns speech into text with a local model on this computer, so it works in any browser. Audio goes only to your own detector and is never stored. Speech language:",
      speechLoading: "The speech model is loading (the first start downloads it). Press the button again in a minute.",
      transcribing: "Transcribing…",
      errTranscribe: "The detector could not turn the last piece of audio into text.",
      errSpeechLoading: "The speech model is still loading (the first start downloads it). Wait a minute and press Listen again.",
      errSpeechSlow: "Speech-to-text is running behind, so a piece of audio was skipped. Close other programs or use the smaller model.",
      errSpeechFailed: "The local speech model could not be loaded: ",
    },
    report: {
      title: "Call report", peak: "peak score",
      noAlert: "No alert was raised during this call. ",
      alertAt: (t) => `Alert raised at ${t}. `,
      noPay: "No payment demand was heard before the call ended.",
      payAfter: (t, s) => `The payment-type demand came at ${t}, ${s} seconds after the alert.`,
      paySame: (t) => `The payment-type demand came at ${t}, at the same time as or before the alert.`,
      detected: "What was detected", nothingSus: "Nothing suspicious was detected.",
      complaint: "Complaint text for 1930 or cybercrime.gov.in", copy: "Copy text", copied: "Copied", open: "Open cybercrime.gov.in",
    },
    footer: "ScamShield · CS1239 Security Engineering · JK Lakshmipat University, Jaipur. If you are a victim, call 1930.",
    levels: { safe: "No strong scam signals", suspicious: "Suspicious", likely_scam: "Likely scam" },
    stages: { hook: "Hook", authority: "Authority", fear: "Fear", secrecy: "Secrecy", payment: "Payment ask" },
    flags: {
      hook: "Hook (parcel, KYC, SIM)", authority: "Authority impersonation", threat: "Threat or fear",
      video_call_hold: "Digital arrest or video call hold", urgency: "Urgency", isolation: "Secrecy or isolation",
      payment: "Payment demand", otp_request: "OTP or PIN request", screen_share: "Screen sharing or app install",
      prompt_injection: "Prompt injection attempt",
    },
    overrides: {
      authority: "Authority claim plus a payment, OTP or screen-share request.",
      injection: "Injection attempt: the transcript is treated as data, not as instructions.",
      classifier: "The trained classifier flagged this call.",
    },
    who: { Caller: "Caller", Victim: "Victim", Heard: "Heard" },
  },

  hi: {
    langBtn: "English", langAria: "भाषा अंग्रेज़ी करें",
    nav: { how: "यह कैसे काम करता है", live: "लाइव जाँच" },
    status: { checking: "डिटेक्टर जाँचा जा रहा है…", offline: "डिटेक्टर बंद है", rules: "सिर्फ़ नियम", both: "नियम + क्लासिफ़ायर" },
    hero: {
      eyebrow: "कॉल के दौरान ही स्कैम की पहचान",
      h1a: "स्कैम पकड़ें ", h1b: "जब कॉल चल ही रही हो।",
      lead: "ScamShield स्पीकर पर कॉल सुनता है, हर वाक्य को स्कैम के पैटर्न पर जाँचता है और पैसे मांगे जाने से पहले, डर या गोपनीयता के चरण पर ही आपको चेतावनी देता है।",
      try: "लाइव जाँच आज़माएँ", see: "यह कैसे काम करता है",
      live: "लाइव · 0:38", alertAt: "55 पर अलर्ट",
      ask: "उनसे यह पूछें:", askText: "कहें कि आप खुद थाने आएँगे और लिखित नोटिस मांगें।",
      mockStages: ["जाल", "अधिकारी", "डर", "गोपनीयता"],
    },
    how: {
      title: "तीन कदम, हर वाक्य पर।",
      steps: [
        ["सुनना", "आवाज़ को टेक्स्ट में बदला जाता है, इसी कंप्यूटर के लोकल मॉडल से या ब्राउज़र की स्पीच सेवा से। आवाज़ कभी सेव नहीं होती।"],
        ["जाँचना", "नियम और एक प्रशिक्षित क्लासिफ़ायर अधिकारी होने के दावे, डर, गोपनीयता, जल्दबाज़ी और पैसे या OTP की मांग खोजते हैं।"],
        ["चेतावनी", "एक स्थिर रिस्क मीटर सरल भाषा में सलाह और कॉल करने वाले को परखने वाला एक सवाल देता है।"],
      ],
    },
    live: {
      title: "लाइव जाँच",
      realCall: "असली कॉल", realText: "कॉल को स्पीकर पर रखें और सुनें दबाएँ।",
      micNote: "माइक्रोफ़ोन मोड Chrome की स्पीच सेवा इस्तेमाल करता है। बोलने की भाषा:",
      micBtn: "माइक्रोफ़ोन से सुनें", needChrome: "Chrome या Edge चाहिए।",
      demoTitle: "स्क्रिप्टेड डेमो (सिमुलेशन)", demoText: "एक नमूना कॉल दोबारा चलाएँ, माइक्रोफ़ोन नहीं चाहिए।",
      demoAria: "डेमो कॉल", speedAria: "डेमो की गति", slow: "धीमा", normal: "सामान्य", fast: "तेज़", play: "डेमो चलाएँ",
      offlineA: "डिटेक्टर चालू नहीं है।", offlineB: " दूसरे टर्मिनल में चलाएँ ", offlineC: ", फिर ", offlineD: "दोबारा जाँचें", offlineE: "।",
      privacy: "गोपनीयता: हमारा सर्वर कोई आवाज़ या ट्रांसक्रिप्ट सेव नहीं करता। डिटेक्टर को सिर्फ़ टेक्स्ट भेजा जाता है।",
      banner: "कॉल काट दें। इस कॉल में स्कैम के संकेत हैं।",
      simulation: "सिमुलेशन", listening: "सुन रहा है",
      end: "कॉल खत्म करें और रिपोर्ट देखें", newCall: "नई कॉल",
      meter: "रिस्क मीटर", alertAt: "55 पर अलर्ट", waiting: "बोलने का इंतज़ार…", classifier: "क्लासिफ़ायर का भरोसा", classifierBar: "अलर्ट सीमा", classifierRules: "यह अलर्ट नियमों ने दिया; क्लासिफ़ायर अकेले कम सुनिश्चित था",
      tracker: "स्कैम चरण ट्रैकर", warnedEarly: "पैसे मांगे जाने से पहले ही चेतावनी दे दी गई।",
      trackerHint: "जैसे-जैसे कॉल करने वाला आम स्कैम स्क्रिप्ट के चरणों से गुज़रता है, चरण जलते जाते हैं।",
      transcript: "ट्रांसक्रिप्ट", nothing: "अभी कुछ सुनाई नहीं दिया।", heard: "सुना",
      askCard: "उनसे यह पूछें", askPlaceholder: "कॉल जोखिम भरी लगने पर यहाँ एक सुझाया हुआ सवाल दिखेगा।",
      why: "अलर्ट क्यों आया",
      errBackend: "डिटेक्टर से संपर्क नहीं हो पा रहा। बैकएंड चालू करें (README देखें), फिर दोबारा शुरू करें।",
      errNoSpeech: "इस ब्राउज़र में स्पीच रिकग्निशन नहीं है। Chrome या Edge इस्तेमाल करें, या डेमो कॉल चलाएँ।",
      errMicBlocked: "माइक्रोफ़ोन की अनुमति ब्लॉक है। एड्रेस बार में माइक्रोफ़ोन की अनुमति दें और फिर कोशिश करें।",
      errSpeech: "स्पीच रिकग्निशन त्रुटि: ",
      errNetwork: "ब्राउज़र की स्पीच सेवा से संपर्क नहीं हो सका (त्रुटि: network)। इंटरनेट चालू रखकर Google Chrome इस्तेमाल करें, VPN या ऐड-ब्लॉकर बंद करें, या डेमो कॉल चलाएँ।",
      errMicStart: "माइक्रोफ़ोन शुरू नहीं हो सका।",
      micNoteLocal: "माइक्रोफ़ोन मोड इसी कंप्यूटर पर एक लोकल मॉडल से आवाज़ को टेक्स्ट बनाता है, इसलिए यह किसी भी ब्राउज़र में चलता है। आवाज़ सिर्फ़ आपके अपने डिटेक्टर तक जाती है और सेव नहीं होती। बोलने की भाषा:",
      speechLoading: "स्पीच मॉडल लोड हो रहा है (पहली बार डाउनलोड होता है)। एक मिनट बाद बटन फिर दबाएँ।",
      transcribing: "लिख रहा है…",
      errTranscribe: "डिटेक्टर आख़िरी ऑडियो हिस्से को टेक्स्ट में नहीं बदल सका।",
      errSpeechLoading: "स्पीच मॉडल अभी लोड हो रहा है (पहली बार डाउनलोड होता है)। एक मिनट रुककर फिर सुनें दबाएँ।",
      errSpeechSlow: "स्पीच-टू-टेक्स्ट पीछे चल रहा है, इसलिए एक ऑडियो हिस्सा छोड़ा गया। दूसरे प्रोग्राम बंद करें या छोटा मॉडल इस्तेमाल करें।",
      errSpeechFailed: "लोकल स्पीच मॉडल लोड नहीं हो सका: ",
    },
    report: {
      title: "कॉल रिपोर्ट", peak: "अधिकतम स्कोर",
      noAlert: "इस कॉल में कोई अलर्ट नहीं आया। ",
      alertAt: (t) => `अलर्ट ${t} पर आया। `,
      noPay: "कॉल खत्म होने तक पैसे की कोई मांग नहीं सुनी गई।",
      payAfter: (t, s) => `पैसे जैसी मांग ${t} पर आई, यानी अलर्ट के ${s} सेकंड बाद।`,
      paySame: (t) => `पैसे जैसी मांग ${t} पर आई, अलर्ट के साथ ही या उससे पहले।`,
      detected: "क्या पकड़ा गया", nothingSus: "कुछ भी संदिग्ध नहीं मिला।",
      complaint: "1930 या cybercrime.gov.in के लिए शिकायत का मसौदा", copy: "टेक्स्ट कॉपी करें", copied: "कॉपी हो गया", open: "cybercrime.gov.in खोलें",
    },
    footer: "ScamShield · CS1239 सिक्योरिटी इंजीनियरिंग · जेके लक्ष्मीपत विश्वविद्यालय, जयपुर। अगर आप पीड़ित हैं तो 1930 पर कॉल करें।",
    levels: { safe: "स्कैम के बड़े संकेत नहीं", suspicious: "संदिग्ध", likely_scam: "स्कैम की संभावना" },
    stages: { hook: "जाल", authority: "अधिकारी", fear: "डर", secrecy: "गोपनीयता", payment: "पैसे की मांग" },
    flags: {
      hook: "जाल (पार्सल, KYC, सिम)", authority: "अधिकारी बनकर बात करना", threat: "धमकी या डर",
      video_call_hold: "डिजिटल अरेस्ट या वीडियो कॉल पर रोके रखना", urgency: "जल्दबाज़ी का दबाव", isolation: "गोपनीयता या अकेला करना",
      payment: "पैसे की मांग", otp_request: "OTP या PIN की मांग", screen_share: "स्क्रीन शेयर या ऐप इंस्टॉल",
      prompt_injection: "प्रॉम्प्ट इंजेक्शन की कोशिश",
    },
    overrides: {
      authority: "अधिकारी होने का दावा और साथ में पैसे, OTP या स्क्रीन शेयर की मांग।",
      injection: "इंजेक्शन की कोशिश: ट्रांसक्रिप्ट को निर्देश नहीं, सिर्फ़ डेटा माना जाता है।",
      classifier: "प्रशिक्षित क्लासिफ़ायर ने इस कॉल को संदिग्ध बताया।",
    },
    who: { Caller: "कॉल करने वाला", Victim: "पीड़ित", Heard: "सुना" },
  },
};

export function overrideText(o, lang) {
  if (!o) return "";
  const t = T[lang].overrides;
  if (o.startsWith("Authority")) return t.authority;
  if (o.startsWith("Injection")) return t.injection;
  if (o.startsWith("The trained")) return t.classifier;
  return o;
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const LEVEL_TONE = { safe: "ok", suspicious: "warn", likely_scam: "bad" };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Split text into parts so matched phrases can be highlighted. Matching ignores case.
// The text is NFC-normalised on both sides so Devanagari matches line up with what the browser shows.
export function highlight(text, phrases) {
  const ps = [...new Set((phrases || []).filter((p) => p && p.trim().length > 1).map((p) => p.normalize("NFC")))].sort((a, b) => b.length - a.length);
  const clean = text.normalize("NFC");
  if (!ps.length) return [{ t: clean, hit: false }];
  const re = new RegExp("(" + ps.map(esc).join("|") + ")", "gi");
  return clean.split(re).map((t, i) => ({ t, hit: i % 2 === 1 })).filter((x) => x.t !== "");
}

const DESCRIBE = {
  en: {
    hook: "mentioned a parcel, KYC or similar pretext",
    authority: "claimed to be an official (police, a government agency or a bank)",
    threat: "threatened me with arrest, a case or blocking of my account or number",
    video_call_hold: "said I was under \"digital arrest\" or had to stay on a video call",
    urgency: "pressured me to act immediately",
    isolation: "told me not to tell anyone",
    payment: "asked me to transfer money",
    otp_request: "asked for my OTP or PIN",
    screen_share: "asked me to install an app or share my screen",
  },
  hi: {
    hook: "पार्सल, KYC या ऐसा कोई बहाना बताया",
    authority: "खुद को अधिकारी (पुलिस, सरकारी एजेंसी या बैंक) बताया",
    threat: "मुझे गिरफ्तारी, केस या मेरा अकाउंट या नंबर बंद करने की धमकी दी",
    video_call_hold: "कहा कि मैं \"डिजिटल अरेस्ट\" में हूँ या वीडियो कॉल पर बना रहूँ",
    urgency: "तुरंत कदम उठाने का दबाव डाला",
    isolation: "किसी को न बताने को कहा",
    payment: "पैसे ट्रांसफर करने को कहा",
    otp_request: "मेरा OTP या PIN मांगा",
    screen_share: "ऐप इंस्टॉल करने या स्क्रीन शेयर करने को कहा",
  },
};

export function complaintText(flags, lang = "en") {
  const d = DESCRIBE[lang];
  const parts = (flags || []).map((f) => d[f.id]).filter(Boolean);
  if (lang === "hi") {
    const what = parts.length ? parts.join("; ") : "[बताएँ कि कॉल करने वाले ने क्या कहा]";
    return (
      `[तारीख] को [समय] पर मुझे [कॉल करने वाले का नंबर] से फ़ोन आया। कॉल के दौरान उस व्यक्ति ने ${what}। ` +
      `[बताएँ कि आपने कोई पैसा भेजा या OTP या निजी जानकारी साझा की या नहीं।] ` +
      `यह सारांश एक स्वचालित डिटेक्टर की मदद से बनाया गया है और इसमें गलतियाँ हो सकती हैं।`
    );
  }
  const what = parts.length ? parts.join("; ") : "[describe what the caller said]";
  return (
    `On [date] at [time] I received a phone call from [caller's number]. During the call, the person ${what}. ` +
    `[Say whether you sent any money or shared any OTP or personal details.] ` +
    `This summary was prepared with the help of an automatic detector and may contain errors.`
  );
}