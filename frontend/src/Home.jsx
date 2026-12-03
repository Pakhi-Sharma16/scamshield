import React, { useState } from "react";
import { ShieldIcon } from "./Chrome.jsx";

const SAMPLE = "This is Inspector Rao from the Cyber Crime Branch. A parcel in your name with illegal items was caught at customs and a case is registered against you. You are now under digital arrest. Do not disconnect this video call and do not tell anyone, not even your family. To clear your name, transfer 80,000 rupees to the verification account right now.";
const go = (p) => { window.location.hash = "#/" + p; };
const img = (n) => `${import.meta.env.BASE_URL}images/${n}.webp`;

const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const I = {
  sh: <><path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6L12 3z" /><path d="M8.8 12.2l2.2 2.2 4.2-4.4" /></>,
  warn: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  scan: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  doc: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 9h6M9 13h6M9 17h3" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>,
};

// Every text below is [English, Hindi]
const SIGNALS = [
  ["sh", ["Fake officials", "फर्ज़ी अधिकारी"], ["Police, CBI, customs, bank", "पुलिस, CBI, कस्टम, बैंक"]],
  ["warn", ["Fear and threats", "डर और धमकी"], ["Arrest, blocked SIM or account", "गिरफ्तारी, SIM या खाता बंद"]],
  ["lock", ["Secrecy", "गोपनीयता"], ["“Do not tell anyone”", "“किसी को मत बताना”"]],
  ["scan", ["Pressure", "दबाव"], ["“Right now”, “within one hour”", "“अभी के अभी”, “एक घंटे में”"]],
  ["doc", ["Money and OTP asks", "पैसे और OTP की मांग"], ["“Safe” account transfers", "“सुरक्षित” खाते में ट्रांसफर"]],
  ["mic", ["Screen sharing", "स्क्रीन शेयर"], ["Install an app, share screen", "ऐप इंस्टॉल करना, स्क्रीन दिखाना"]],
];

const FAQ = [
  [["Does ScamShield record my calls?", "क्या ScamShield मेरी कॉल रिकॉर्ड करता है?"], ["No. Audio is turned into text on this computer and never stored. Only text is analyzed.", "नहीं। आवाज़ इसी कंप्यूटर पर टेक्स्ट में बदलती है और कभी सेव नहीं होती। सिर्फ़ टेक्स्ट जांचा जाता है।"]],
  [["Can it block a call on my phone?", "क्या यह मेरे फोन की कॉल ब्लॉक कर सकता है?"], ["Not yet. It is a laptop prototype. Put the call on speaker next to it, or paste the conversation in.", "अभी नहीं। यह लैपटॉप प्रोटोटाइप है। कॉल को इसके पास स्पीकर पर रखें, या बातचीत पेस्ट करें।"]],
  [["What if it says “looks safe” but I am unsure?", "अगर यह “सुरक्षित लगता है” कहे पर मुझे शक हो?"], ["Trust your doubt. Hang up and call the organization back on a number you found yourself.", "अपने शक पर भरोसा करें। कॉल काटें और संस्था को खुद ढूंढे गए नंबर पर वापस कॉल करें।"]],
  [["Who can get my family alert?", "मेरा परिवार अलर्ट किसे मिल सकता है?"], ["Only people you add who tap Start in Telegram. They can stop any time by sending /stop.", "सिर्फ़ उन्हें जिन्हें आप जोड़ें और जो टेलीग्राम में Start दबाएं। वे कभी भी /stop भेजकर रोक सकते हैं।"]],
  [["Does it work in Hindi?", "क्या यह हिंदी में काम करता है?"], ["Yes. Hindi, English and mixed Hinglish calls are supported, and the site can switch language.", "हां। हिंदी, अंग्रेज़ी और मिली-जुली हिंग्लिश कॉल चलती हैं, और साइट की भाषा भी बदली जा सकती है।"]],
];

const STEPS = [
  ["step-paste", "Copying a call transcript from a phone into a laptop", ["Paste it or let us listen", "पेस्ट करें या हमें सुनने दें"], ["Copy in what the caller said, or put the call on speaker and press Listen.", "कॉल करने वाले ने जो कहा वह पेस्ट करें, या कॉल स्पीकर पर रखकर ‘सुनें’ दबाएं।"]],
  ["step-scan", "Magnifying glass highlighting suspicious phrases in a chat", ["We look for scam tactics", "हम ठगी के तरीके पहचानते हैं"], ["Every sentence is checked for fake officials, threats, secrecy, pressure and money or OTP requests.", "हर वाक्य में फर्ज़ी अधिकारी, धमकी, गोपनीयता, दबाव और पैसे या OTP की मांग जांची जाती है।"]],
  ["step-result", "Person relaxed behind a blue shield with a tick", ["Get a clear answer", "साफ़ जवाब पाएं"], ["See the verdict, the marked phrases and plain next steps. Alert family on Telegram.", "नतीजा, चिह्नित वाक्यांश और अगले कदम देखें। परिवार को टेलीग्राम पर अलर्ट करें।"]],
];

const CARDS = [
  ["learn-scammed", "Worried person surrounded by a cloud of scam messages", ["Been scammed?", "ठगी हो गई?"], ["You are not alone. Call 1930 straight away: early reports help banks freeze money.", "आप अकेले नहीं हैं। तुरंत 1930 पर कॉल करें: जल्दी रिपोर्ट से बैंक पैसा रोक पाते हैं।"], "#/learn"],
  ["learn-report", "Person filing a scam complaint on a laptop with a sealed report beside them", ["How to report a scam", "ठगी की रिपोर्ट कैसे करें"], ["Use cybercrime.gov.in. ScamShield writes the complaint text for you.", "cybercrime.gov.in का इस्तेमाल करें। शिकायत का टेक्स्ट ScamShield आपके लिए लिख देता है।"], "#/report"],
  ["step-scan", "Magnifying glass highlighting suspicious phrases in a chat", ["What is a digital arrest?", "डिजिटल अरेस्ट क्या है?"], ["There is no such thing. No agency arrests anyone over a video call.", "ऐसी कोई चीज़ नहीं होती। कोई भी एजेंसी वीडियो कॉल पर किसी को गिरफ्तार नहीं करती।"], "#/learn"],
];

export default function Home({ L, lang, call }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = (p) => L(p[0], p[1]);

  async function run(x) {
    if (!x.trim() || busy) return;
    setBusy(true); setErr("");
    try { await call.analyzeText(x); go("check"); }          // result is shown on the Check result page
    catch (e) { setErr(e.message && e.message.startsWith("Too many") ? e.message : L("Cannot reach the detector. Start the backend and try again.", "डिटेक्टर से संपर्क नहीं हो सका। बैकएंड चालू करके फिर कोशिश करें।")); }
    setBusy(false);
  }

  return (
    <div className="ss-root">
      {/* Hero */}
      <section className="ss-hero"><div className="ss-w">
        <div>
          <h1>{lang === "hi" ? <>क्या यह कॉल <em>ठगी</em> है?</> : <>Is this call a <em>scam?</em></>}</h1>
          <p className="ss-lead">{L("Paste what the caller said, or let ScamShield listen on speaker. Get a clear verdict in seconds, the exact phrases that raised the alarm, and what to do next.", "कॉल करने वाले ने जो कहा वह पेस्ट करें, या ScamShield को स्पीकर पर सुनने दें। कुछ ही सेकंड में साफ़ नतीजा, संदिग्ध वाक्यांश और अगला कदम पाएं।")}</p>
          <form className="ss-chk" onSubmit={(e) => { e.preventDefault(); run(text); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} placeholder={L("Paste what the caller said…", "कॉल करने वाले ने क्या कहा, यहां पेस्ट करें…")} aria-label={L("Paste what the caller said", "कॉल की बातें पेस्ट करें")} />
            <button type="submit" className="ss-btn ss-p" disabled={busy || !text.trim()}>{busy ? L("Checking…", "जांच रहे हैं…") : L("Check now", "अभी जांचें")}</button>
          </form>
          {err && <p role="alert" style={{ color: "#C8321F", marginTop: 10, fontSize: 14 }}>{err}</p>}
          <div className="ss-tabs">
            <a className="ss-on">{L("Paste text", "टेक्स्ट पेस्ट करें")}</a>
            <a href="#/live" onClick={() => call.micOK && call.startMic(lang)}>{L("Listen live", "लाइव सुनें")}</a>
            <a href="#/check" onClick={(e) => { e.preventDefault(); setText(SAMPLE); run(SAMPLE); }}>{L("Try a sample", "नमूना आज़माएं")}</a>
          </div>
          <p className="ss-fine">{L("Audio is never stored. Your words are only analyzed, not saved.", "ऑडियो कभी सेव नहीं होता। आपके शब्द सिर्फ़ जांचे जाते हैं।")}</p>
        </div>
        <div className="ss-scene">
          <svg className="ss-bl" viewBox="0 0 400 420" aria-hidden="true"><path d="M70 90c40-70 170-80 250-20s60 150 20 220-130 110-220 70S30 160 70 90z" fill="#DCE6FF" /><circle cx="350" cy="60" r="18" fill="#FFC24B" /><path d="M30 330l6 12 12 6-12 6-6 12-6-12-12-6 12-6z" fill="#FFC24B" /></svg>
          <div className="ss-fl" style={{ top: "12%", left: "-6%" }}><i />{L("Fake official", "फर्ज़ी अधिकारी")}</div>
          <div className="ss-fl" style={{ top: "44%", right: "-8%" }}><i />{L("Secrecy demand", "गोपनीयता की मांग")}</div>
          <div className="ss-fl ss-ok" style={{ bottom: "8%", left: "-4%" }}><i />{L("Family alerted", "परिवार को अलर्ट")}</div>
          <img className="ss-hero-img" src={img("hero")} alt="Worried woman looking at an unknown call while a shield protects her" />
        </div>
      </div></section>

      {/* How it works */}
      <section className="ss-sec"><div className="ss-w">
        <div className="ss-sh ss-c"><h2>{L("How it ", "यह ")}<em>{L("works", "कैसे काम करता है")}</em></h2></div>
        <div className="ss-g3">
          {STEPS.map(([n, alt, h, p], i) => (
            <div className="ss-step" key={n}>
              <div className="ss-il"><img className="ss-rim" src={img(n)} alt={alt} loading="lazy" /></div>
              <span className="ss-n">{i + 1}</span><h3>{t(h)}</h3><p>{t(p)}</p>
            </div>))}
        </div>
      </div></section>

      {/* Detection */}
      <section className="ss-sec ss-t"><div className="ss-w ss-split">
        <div>
          <h2>{L("Smart detection that ", "समझदार पहचान जो ")}<em>{L("explains itself", "अपनी वजह खुद बताती है")}</em></h2>
          <p className="ss-mut" style={{ marginTop: 12, fontSize: 17.5 }}>{L("The same script shows up in most “digital arrest” and fake-official calls. We follow it step by step, so you are warned before any money is asked for.", "ज़्यादातर “डिजिटल अरेस्ट” और फर्ज़ी अधिकारी वाली कॉल में यही स्क्रिप्ट दिखती है। हम इसे कदम-दर-कदम पकड़ते हैं, ताकि पैसे मांगे जाने से पहले ही आपको चेतावनी मिल जाए।")}</p>
          <div className="ss-sg">{SIGNALS.map(([ic, h, s]) => (<div key={h[0]}><Icon d={I[ic]} /><p><b>{t(h)}</b><span>{t(s)}</span></p></div>))}</div>
        </div>
        <div className="ss-chat">
          <div className="ss-me">{L("This is Inspector Rao from the Cyber Crime Branch. A parcel in your name was seized. Do not tell anyone. Transfer 80,000 rupees now.", "मैं साइबर क्राइम ब्रांच से इंस्पेक्टर राव बोल रहा हूं। आपके नाम का एक पार्सल पकड़ा गया है। किसी को मत बताइए। अभी 80,000 रुपये ट्रांसफर कीजिए।")}</div>
          <div className="ss-bot"><ShieldIcon size={30} /><div className="ss-rp"><b>{L("Likely scam · 84/100", "संभावित ठगी · 84/100")}</b>{L("Claims to be police, threatens arrest, demands secrecy and a transfer. This is the classic digital-arrest script.", "पुलिस होने का दावा, गिरफ्तारी की धमकी, गोपनीयता और पैसे ट्रांसफर की मांग। यह डिजिटल अरेस्ट की जानी-पहचानी स्क्रिप्ट है।")}</div></div>
        </div>
      </div></section>

      {/* Family band */}
      <section className="ss-sec"><div className="ss-w"><div className="ss-band">
        <div><h2>{L("Tell your family before it’s too late", "देर होने से पहले परिवार को बताएं")}</h2>
          <p>{L("Add a trusted person. If a call turns risky, they get a short Telegram alert with the risk level and a reminder to call you. Never the transcript, and only after they agree.", "किसी भरोसेमंद व्यक्ति को जोड़ें। कॉल जोखिम भरी होने पर उन्हें जोखिम स्तर के साथ एक छोटा टेलीग्राम अलर्ट मिलता है और आपको कॉल करने की याद दिलाई जाती है। ट्रांसक्रिप्ट कभी नहीं, और सिर्फ़ उनकी सहमति के बाद।")}</p>
          <a className="ss-btn" href="#/family">{L("Set up family alerts", "परिवार अलर्ट चालू करें")}</a></div>
        <div className="ss-tg"><b><Icon d={<path d="M21 4L3 11l5 2 2 6 3-4 5 4 3-15z" />} size={20} />{L("ScamShield alert", "ScamShield अलर्ट")}</b>{L("Chiya may be on a scam call right now.", "चिया शायद अभी किसी ठगी वाली कॉल पर है।")}<br />{L("Risk: 84/100 (likely scam), stage: secrecy.", "जोखिम: 84/100 (संभावित ठगी), चरण: गोपनीयता।")}<br />{L("Please call them now and ask them to hang up.", "कृपया अभी उन्हें कॉल करें और कॉल काटने को कहें।")}</div>
      </div></div></section>

      {/* Learn */}
      <section className="ss-sec ss-t"><div className="ss-w">
        <div className="ss-sh"><h2>{L("Learn how to stay safe", "सुरक्षित रहना सीखें")}</h2></div>
        <div className="ss-g3 ss-art">
          {CARDS.map(([n, alt, h, p, href]) => (
            <a className="ss-cd" key={h[0]} href={href} style={{ textDecoration: "none" }}>
              <div className="ss-im"><img className="ss-rim" src={img(n)} alt={alt} loading="lazy" /></div>
              <div className="ss-bd"><h3>{t(h)}</h3><p>{t(p)}</p></div>
            </a>))}
        </div>
      </div></section>

      {/* FAQ */}
      <section className="ss-sec"><div className="ss-w" style={{ maxWidth: 860 }}>
        <div className="ss-sh ss-c"><h2>{L("Frequently asked ", "अक्सर पूछे जाने वाले ")}<em>{L("questions", "सवाल")}</em></h2></div>
        {FAQ.map(([q, a], i) => (<details key={q[0]} open={i === 0}><summary>{t(q)}</summary><p>{t(a)}</p></details>))}
      </div></section>
    </div>
  );
}