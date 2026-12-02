import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { DEMOS } from "./demo.js";
import { STAGE_IDS, fmtTime, highlight, complaintText, LEVEL_TONE } from "./lib.js";

const go = (path) => { window.location.hash = "#/" + path; };
const LEVEL = { safe: ["Looks safe", "सुरक्षित लगता है"], suspicious: ["Suspicious", "संदिग्ध"], likely_scam: ["Likely scam", "संभावित ठगी"] };
const STAGE = { hook: ["Hook", "शुरुआत"], authority: ["Authority", "अधिकार का दावा"], fear: ["Fear", "डर"], secrecy: ["Secrecy", "गोपनीयता"], payment: ["Payment ask", "पैसे की मांग"] };
const SAMPLE = "This is Inspector Rao from the Cyber Crime Branch. A parcel in your name with illegal items was caught at customs and a case is registered against you. You are now under digital arrest. Do not disconnect this video call and do not tell anyone, not even your family. To clear your name, transfer 80,000 rupees to the verification account right now.";
const lvl = (L, k) => L(...LEVEL[k]);
const Card = ({ title, children, cls = "" }) => <section className={`card ${cls}`}>{title && <h3 className="ct">{title}</h3>}{children}</section>;
const Meter = ({ score, tone }) => <div className="meter" aria-hidden="true"><div className={`fill ${tone}`} style={{ width: `${score}%` }} /><div className="mark" /></div>;
const Err = ({ children }) => children ? <div className="err" role="alert">{children}</div> : null;

/* ---------- Family alert (opt-in contacts, signed expiring link, no transcript) ---------- */
export function AlertPanel({ L, user, call, auto }) {
  const { snap, familySent, setFamilySent, elapsed } = call;
  const [contacts, setContacts] = useState(null);
  const [err, setErr] = useState("");
  const ready = contacts ? contacts.filter((c) => c.consented) : [];

  useEffect(() => { if (user) api("/api/contacts", { token: user.token }).then(setContacts).catch(() => setContacts([])); }, [user]);

  async function send(contact) {
    setErr("");
    try {
      const r = await api("/api/alerts", { method: "POST", token: user.token, body: {
        contact_id: contact.id, level: snap.risk_level, score: snap.score, stage: snap.stage, labels: snap.flags.map((f) => f.label) } });
      setFamilySent({ t: elapsed, name: r.contact, link: `${window.location.origin}/#/alert/${r.token}` });
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { if (auto && snap && snap.alert && !familySent && ready.length) send(ready[0]); /* eslint-disable-next-line */ }, [auto, snap && snap.alert, ready.length]);

  if (!user) return <><p className="muted">{L("Sign in to send a short summary to a trusted contact.", "भरोसेमंद व्यक्ति को सारांश भेजने के लिए साइन इन करें।")}</p><button className="btn dark" onClick={() => go("signin")}>{L("Sign in", "साइन इन")}</button></>;
  if (familySent) {
    const share = `https://wa.me/?text=${encodeURIComponent(`ScamShield alert: a call I am on looks like a scam. Details: ${familySent.link}`)}`;
    return <><p>{L(`Alert ready for ${familySent.name} at ${fmtTime(familySent.t)}. The link has a short summary only, no transcript, and expires in 24 hours.`, `${familySent.name} के लिए अलर्ट तैयार (${fmtTime(familySent.t)})। लिंक में सिर्फ संक्षिप्त सारांश है, ट्रांसक्रिप्ट नहीं, और 24 घंटे में खत्म हो जाएगा।`)}</p>
      <div className="row"><a className="btn sm" href={share} target="_blank" rel="noreferrer">{L("Share on WhatsApp", "WhatsApp पर भेजें")}</a><button className="btn sm" onClick={() => navigator.clipboard.writeText(familySent.link)}>{L("Copy link", "लिंक कॉपी करें")}</button></div></>;
  }
  if (contacts && !ready.length) return <><p className="muted">{L("No contact has opted in yet. Alerts only go to people who agreed.", "अभी किसी संपर्क ने सहमति नहीं दी। अलर्ट केवल सहमत लोगों को जाते हैं।")}</p><button className="btn" onClick={() => go("family")}>{L("Manage contacts", "संपर्क प्रबंधित करें")}</button></>;
  return <><Err>{err}</Err><p className="muted">{auto ? L("A summary will go to your trusted contact when the alert fires.", "अलर्ट बजते ही सारांश आपके भरोसेमंद संपर्क को जाएगा।") : L("Sends a short summary to a contact who agreed to receive it. Never the full transcript.", "जिसने सहमति दी है उसे संक्षिप्त सारांश भेजता है, पूरा ट्रांसक्रिप्ट कभी नहीं।")}</p>
    {!auto && <div className="row">{ready.map((c) => <button key={c.id} className="btn dark" disabled={!snap} onClick={() => send(c)}>{L("Alert", "अलर्ट")} {c.name}</button>)}</div>}</>;
}

/* ---------- Analyze ---------- */
export function Analyze({ L, lang, user, call }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const snap = call.source === "text" ? call.snap : null;
  const tone = snap ? LEVEL_TONE[snap.risk_level] : "";

  async function run(t) {
    if (!t.trim()) return;
    setBusy(true); setErr("");
    try { await call.analyzeText(t); } catch (e) { setErr(e.message.startsWith("Too many") ? e.message : "Cannot reach the detector. Start the backend and try again."); }
    setBusy(false);
  }
  const steps = [L("Hang up. Real agencies do not arrest anyone over a call or ask for money.", "कॉल काट दें। असली एजेंसियां फोन पर गिरफ्तारी नहीं करतीं और पैसे नहीं मांगतीं।"), L("Do not share OTPs, share your screen, or send money.", "OTP, स्क्रीन शेयर या पैसे न भेजें।"), L("Call 1930 or report at cybercrime.gov.in.", "1930 पर कॉल करें या cybercrime.gov.in पर रिपोर्ट करें।")];

  return (
    <div className="wrap page">
      <h1 className="h1">{L("Check a call or message before you act", "कार्रवाई से पहले कॉल या संदेश जांचें")}</h1>
      <p className="lead">{L("Paste what the caller said, or let ScamShield listen. You get a risk level, the exact phrases that raised it, and what to do next.", "कॉल करने वाले ने जो कहा वह पेस्ट करें, या ScamShield को सुनने दें। आपको जोखिम स्तर, संदिग्ध वाक्यांश और अगला कदम मिलेगा।")}</p>
      <div className="cols">
        <Card>
          <label className="lbl" htmlFor="tx">{L("Call transcript or message", "कॉल ट्रांसक्रिप्ट या संदेश")}</label>
          <textarea id="tx" rows={9} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} placeholder={L("Paste the conversation here…", "बातचीत यहां पेस्ट करें…")} />
          <div className="row">
            <button className="btn primary" disabled={busy || !text.trim()} onClick={() => run(text)}>{busy ? L("Analyzing…", "जांच रहे हैं…") : L("Analyze", "जांचें")}</button>
            <button className="btn" disabled={!call.micOK} title={call.micOK ? "" : "Needs Chrome or Edge, or the local speech model"} onClick={() => { go("live"); call.startMic(lang); }}>🎙 {L("Listen live", "लाइव सुनें")}</button>
            <button className="btn" onClick={() => { setText(SAMPLE); run(SAMPLE); }}>{L("Try a sample", "नमूना आज़माएं")}</button>
          </div>
          <p className="note">{L("Prototype. Your text is analyzed on this page and is not saved unless you choose to report it.", "प्रोटोटाइप। आपका टेक्स्ट इसी पेज पर जांचा जाता है और आपके रिपोर्ट करने तक सेव नहीं होता।")}</p>
        </Card>
        <div className="col">
          <Err>{err}</Err>
          {!snap && <Card><p className="muted">{L("Your result appears here.", "आपका परिणाम यहां दिखेगा।")}</p></Card>}
          {snap && <>
            <section className={`card verdict ${tone}`}>
              <div className="split"><h2 className="vt">{lvl(L, snap.risk_level)}</h2><span>{L("Risk score", "जोखिम स्कोर")} {snap.score} / 100</span></div>
              <Meter score={snap.score} tone={tone} />
              <p>{snap.override || (snap.flags.length ? snap.flags.map((f) => f.label).join(", ") + "." : L("No strong scam signals found.", "कोई बड़ा संकेत नहीं मिला।"))}</p>
            </section>
            <Card title={L("Why this was flagged", "यह क्यों चिह्नित हुआ")}>
              {snap.flags.length === 0 && <p className="muted">{L("Nothing suspicious was matched.", "कुछ भी संदिग्ध नहीं मिला।")}</p>}
              {snap.flags.map((f) => <div className="why" key={f.id}><b>{f.label}</b><span>{f.matches.slice(0, 3).map((m) => `“${m}”`).join(", ")}</span></div>)}
            </Card>
            <Card title={L("What to do now", "अब क्या करें")}>
              <ol className="steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              {lang === "en" && <p className="hi" lang="hi">{snap.advice.hi}</p>}
              <div className="row"><button className="btn dark" onClick={() => document.getElementById("fam").scrollIntoView({ behavior: "smooth" })}>{L("Alert a trusted contact", "भरोसेमंद संपर्क को बताएं")}</button><button className="btn" onClick={() => go("report")}>{L("Report this scam", "इस ठगी की रिपोर्ट करें")}</button></div>
            </Card>
            <div id="fam"><Card title={L("Trusted contact", "भरोसेमंद संपर्क")}><AlertPanel L={L} user={user} call={call} /></Card></div>
          </>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Live ---------- */
export function Live({ L, lang, user, call }) {
  const { phase, snap, lines, interim, seen, elapsed, cleaned, error } = call;
  const [demo, setDemo] = useState(DEMOS[0].id);
  const [speed, setSpeed] = useState(1);
  const tone = snap ? LEVEL_TONE[snap.risk_level] : "";
  const phrases = snap ? snap.flags.flatMap((f) => f.matches) : [];
  const flagOf = (text) => snap && snap.flags.filter((f) => f.matches.some((m) => text.toLowerCase().includes(m.toLowerCase())));
  const reached = snap ? snap.stages_reached : [];

  if (phase === "idle") return (
    <div className="wrap page">
      <h1 className="h1">{L("Live call check", "लाइव कॉल जांच")}</h1>
      <p className="lead">{L("Put the call on speaker, press Listen, and watch the risk rise as the caller moves through the scam script.", "कॉल स्पीकर पर रखें, सुनें दबाएं और देखें कि ठग की बातों के साथ जोखिम कैसे बढ़ता है।")}</p>
      <Err>{error}</Err>
      <div className="cols">
        <Card title={L("Real call", "असली कॉल")}><p>{call.localSpeech ? L("Uses a speech model running on this computer, so it works in any browser. Audio goes only to your own detector and is never stored.", "आवाज़ इसी कंप्यूटर के स्पीच मॉडल से टेक्स्ट बनती है, इसलिए यह किसी भी ब्राउज़र में चलता है। आवाज़ सिर्फ़ आपके अपने डिटेक्टर तक जाती है और सेव नहीं होती।") : L("Uses Chrome’s speech service. Our server never receives audio.", "Chrome की स्पीच सेवा इस्तेमाल होती है। हमारा सर्वर ऑडियो कभी नहीं पाता।")}</p>
          <div className="row"><button className="btn primary" disabled={!call.micOK} onClick={() => call.startMic(lang)}>🎙 {L("Listen with microphone", "माइक्रोफोन से सुनें")}</button>{!call.micOK && <span className="muted small">Needs Chrome or Edge, or the local speech model.</span>}{call.speechLoading && <span className="muted small">{L("The speech model is loading (the first start downloads it). Press the button again in a minute.", "स्पीच मॉडल लोड हो रहा है (पहली बार डाउनलोड होता है)। एक मिनट बाद बटन फिर दबाएँ।")}</span>}</div></Card>
        <Card title={L("Scripted demo (simulation)", "डेमो (सिमुलेशन)")}><p>{L("Replay a sample call. No microphone needed.", "नमूना कॉल चलाएं। माइक्रोफोन की जरूरत नहीं।")}</p>
          <div className="row"><select aria-label="Demo call" value={demo} onChange={(e) => setDemo(e.target.value)}>{DEMOS.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
            <select aria-label="Speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={0.5}>Slow</option><option value={1}>Normal</option><option value={2}>Fast</option></select>
            <button className="btn" onClick={() => call.startDemo(demo, speed)}>{L("Play demo", "डेमो चलाएं")}</button></div></Card>
      </div>
    </div>
  );

  return (
    <div className="wrap page">
      <div className="split bar">
        <span className="live">{phase === "running" && <i />}{call.source === "demo" ? L("Simulation", "सिमुलेशन") : L("Listening via microphone", "माइक्रोफोन से सुन रहे हैं")}</span>
        <span className="mono">{L("Call time", "कॉल समय")} {fmtTime(elapsed)}</span>
        {phase === "running" ? <button className="btn" onClick={call.endCall}>{L("Stop listening", "सुनना बंद करें")}</button> : <button className="btn primary" onClick={() => go("report")}>{L("See report", "रिपोर्ट देखें")}</button>}
      </div>
      <Err>{error}</Err>
      {snap && snap.alert && (
        <div className="banner" role="alert"><h2>{L("Hang up. This call shows scam patterns.", "कॉल काट दें। इस कॉल में ठगी के संकेत हैं।")}</h2>
          <p>{!reached.includes("payment") && snap.stage ? L(`Warned at the ${STAGE[snap.stage][0].toLowerCase()} stage, before any payment was asked. `, `${STAGE[snap.stage][1]} चरण पर चेतावनी, पैसे मांगने से पहले। `) : ""}{L("Do not share OTPs or send money. Call 1930.", "OTP या पैसे न भेजें। 1930 पर कॉल करें।")}</p></div>)}
      <div className="cols2">
        <Card title={L("Risk meter", "जोखिम मीटर")}>
          <div className="split"><span className={`score ${tone}`}>{snap ? snap.score : 0}</span><span className="muted">{L("Alert threshold 55", "अलर्ट सीमा 55")}</span></div>
          <Meter score={snap ? snap.score : 0} tone={tone} />
          <p className="muted">{L("Score rises with evidence and decays slowly, so it does not flicker.", "स्कोर सबूतों के साथ बढ़ता है और धीरे घटता है, इसलिए झिलमिलाता नहीं।")}</p>
        </Card>
        <Card title={L("Scam stage tracker", "ठगी के चरण")}>
          <div className="stages">{STAGE_IDS.map((s, i) => <span key={s} className={`stage ${reached.includes(s) ? "done" : ""} ${snap && snap.stage === s ? "now" : ""}`}>{i + 1} {L(...STAGE[s])}{snap && snap.stage === s ? L(" · now", " · अभी") : ""}</span>)}</div>
          <p className="muted">{snap && snap.alert && !reached.includes("payment") ? L("The payment ask has not happened yet. This is the time-to-warning advantage.", "पैसे की मांग अभी नहीं हुई। यही समय से पहले चेतावनी का फायदा है।") : L("Stages light up as the call moves through the usual script.", "कॉल के बढ़ने के साथ चरण जलते हैं।")}</p>
        </Card>
      </div>
      <div className="cols">
        <Card title={L("Live transcript", "लाइव ट्रांसक्रिप्ट")}>
          <div className="tx" aria-live="polite">
            {lines.length === 0 && <span className="muted">{L("Nothing heard yet.", "अभी कुछ सुनाई नहीं दिया।")}</span>}
            {lines.map((l, i) => <div className="tl" key={i}><span className="mono">{fmtTime(l.t)}</span><span>{highlight(l.text, phrases).map((p, k) => p.hit ? <mark key={k}>{p.t}</mark> : <span key={k}>{p.t}</span>)}
              {(flagOf(l.text) || []).map((f) => <span className="chip" key={f.id}>{f.label}</span>)}
              {cleaned.filter((c) => new RegExp(`\\b${c.from}\\b`, "i").test(l.text)).map((c) => <span className="chip ok" key={c.from}>cleaned: {c.from} → {c.to}</span>)}</span></div>)}
            {interim && <div className="tl muted"><span className="mono">…</span><span>{interim}</span></div>}
          </div>
          <p className="note">{L("Clean-up fixes common Hindi speech-to-text spelling errors before the rules run.", "नियम चलने से पहले क्लीन-अप हिंदी स्पीच-टू-टेक्स्ट की आम वर्तनी गलतियां ठीक करता है।")}</p>
        </Card>
        <div className="col">
          <Card title={L("Ask them this", "उनसे यह पूछें")}><p>{snap && snap.ask_them_this ? snap.ask_them_this[lang] : L("A suggested test question appears when the call looks risky.", "कॉल जोखिम भरी लगने पर सुझाया गया सवाल यहां दिखेगा।")}</p></Card>
          <Card title={L("Family alert", "परिवार को अलर्ट")}><AlertPanel L={L} user={user} call={call} auto /></Card>
          <Card cls="privacy" title={L("Privacy", "गोपनीयता")}><p>{call.localSpeech ? L("Audio is turned into text by a model on this computer, held in memory only while it is processed, and never stored. Only text is analyzed.", "आवाज़ इसी कंप्यूटर के मॉडल से टेक्स्ट बनती है, प्रोसेस होने तक ही मेमोरी में रहती है और कभी सेव नहीं होती। सिर्फ़ टेक्स्ट जांचा जाता है।") : L("Our server never receives or stores audio. The browser’s speech service turns speech into text, and only text reaches the detector.", "हमारा सर्वर ऑडियो न पाता है न रखता है। ब्राउज़र की स्पीच सेवा आवाज़ को टेक्स्ट बनाती है और सिर्फ टेक्स्ट डिटेक्टर तक पहुंचता है।")}</p></Card>
        </div>
      </div>
    </div>
  );
}

/* ---------- Report ---------- */
export function Report({ L, lang, user, call }) {
  const { snap, seen, source } = call;
  const [chain, setChain] = useState([]);
  const [verdict, setVerdict] = useState(null);
  const [saved, setSaved] = useState([]);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");

  const loadLog = () => user && api("/api/log", { token: user.token }).then(setChain).catch(() => {});
  const loadSaved = () => user && api("/api/reports", { token: user.token }).then(setSaved).catch(() => {});
  useEffect(() => { loadLog(); loadSaved(); /* eslint-disable-next-line */ }, [user]);

  if (!snap) return <div className="wrap page"><h1 className="h1">{L("Post-call report", "कॉल के बाद की रिपोर्ट")}</h1><Card><p>{L("No call to report yet. Analyze a message or run a live check first.", "अभी रिपोर्ट के लिए कोई कॉल नहीं। पहले संदेश जांचें या लाइव जांच चलाएं।")}</p><div className="row"><button className="btn primary" onClick={() => go("")}>{L("Analyze a message", "संदेश जांचें")}</button><button className="btn" onClick={() => go("live")}>{L("Live check", "लाइव जांच")}</button></div></Card><HelpCard L={L} /></div>;

  const tone = LEVEL_TONE[snap.risk_level];
  const alertAt = seen.__alert, payAt = seen.payment;
  const events = snap.flags.map((f) => ({ id: f.id, label: f.label, t: seen[f.id], match: f.matches[0] })).sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  const complaint = complaintText(snap.flags, lang);
  const timed = source !== "text";

  async function save() {
    setMsg("");
    try {
      await api("/api/reports", { method: "POST", token: user.token, body: { level: snap.risk_level, score: snap.score, labels: snap.flags.map((f) => f.label), complaint, timeline: events.map((e) => ({ label: e.label, t: e.t })) } });
      setMsg(L("Saved. The report is encrypted before it is stored.", "सेव हुआ। रिपोर्ट स्टोर होने से पहले एन्क्रिप्ट होती है।")); loadLog(); loadSaved();
    } catch (e) { setMsg(e.message); }
  }
  async function verify() { try { setVerdict(await api("/api/log/verify", { token: user.token })); } catch (e) { setMsg(e.message); } }

  return (
    <div className="wrap page">
      <div className="cols2 top">
        <section className={`card verdict ${tone}`}><h2 className="vt">{lvl(L, snap.risk_level)}</h2><p>{snap.override || snap.flags.map((f) => f.label).join(", ")} {L("Peak risk", "अधिकतम जोखिम")} {snap.score} / 100.{timed ? ` ${L("Call length", "कॉल अवधि")} ${fmtTime(call.elapsed)}.` : ""}</p></section>
        <Card title={L("Time to warning", "चेतावनी में लगा समय")}>
          <p>{!timed ? L("Pasted text has no clock, so timings are not available.", "पेस्ट किए टेक्स्ट में समय नहीं होता, इसलिए टाइमिंग उपलब्ध नहीं।")
            : alertAt === undefined ? L("No alert fired during this call.", "इस कॉल में कोई अलर्ट नहीं बजा।")
            : <>{L("Alert fired at", "अलर्ट बजा")} <b>{fmtTime(alertAt)}</b>. {payAt === undefined ? L("No payment demand was heard.", "पैसे की मांग नहीं सुनी गई।") : payAt > alertAt ? <>{L("The payment demand came at", "पैसे की मांग आई")} <b>{fmtTime(payAt)}</b>, {L("so the warning came", "यानी चेतावनी पहले आई")} <b>{Math.round(payAt - alertAt)} {L("seconds", "सेकंड")}</b> {L("earlier.", "")}</> : L("The payment demand came at the same time or earlier.", "पैसे की मांग उसी समय या पहले आई।")}</>}</p>
        </Card>
      </div>
      <div className="cols">
        <div className="col">
          <Card title={L("Timeline", "टाइमलाइन")}>{events.length === 0 && <p className="muted">{L("Nothing suspicious was detected.", "कुछ संदिग्ध नहीं मिला।")}</p>}
            {events.map((e) => <div className="tl" key={e.id}><span className="mono">{timed && e.t != null ? fmtTime(e.t) : "—"}</span><span>{e.label} {L("flagged", "चिह्नित")}<span className="muted"> · “{e.match}”</span></span></div>)}</Card>
          {snap.flags.length > 0 && <Card title={L("Complaint text for 1930 or cybercrime.gov.in", "1930 या cybercrime.gov.in के लिए शिकायत")}>
            <p className="box">{complaint}</p>
            <div className="row"><button className="btn primary" onClick={() => { navigator.clipboard.writeText(complaint); setCopied(true); }}>{copied ? L("Copied", "कॉपी हुआ") : L("Copy text", "टेक्स्ट कॉपी करें")}</button>
              <a className="btn" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">{L("Open cybercrime.gov.in", "cybercrime.gov.in खोलें")}</a></div></Card>}
          <HelpCard L={L} />
        </div>
        <div className="col">
          <Card title={L("Tamper-evident log", "छेड़छाड़-प्रमाण लॉग")}>
            {!user ? <><p className="muted">{L("Sign in to keep a hash-chained log of alerts and save encrypted reports.", "अलर्ट का हैश-चेन लॉग रखने और एन्क्रिप्टेड रिपोर्ट सेव करने के लिए साइन इन करें।")}</p><button className="btn dark" onClick={() => go("signin")}>{L("Sign in", "साइन इन")}</button></> : <>
              {chain.length === 0 && <p className="muted">{L("No blocks yet. They are added as a live call flags stages.", "अभी कोई ब्लॉक नहीं। लाइव कॉल में चरण चिह्नित होने पर जुड़ते हैं।")}</p>}
              {chain.map((b, i) => <div className="blk" key={b.hash}><b>{L("Block", "ब्लॉक")} {i + 1}</b> · {b.event.replace(/_/g, " ")}<code>hash {b.hash.slice(0, 4)}…{b.hash.slice(-4)}</code><code>prev {b.prev.slice(0, 4)}…{b.prev.slice(-4)}</code></div>)}
              <div className="row"><button className="btn" onClick={verify}>{L("Verify chain", "चेन जांचें")}</button>
                {verdict && <span className={verdict.ok ? "okt" : "badt"}>{verdict.ok ? L(`Chain verified (${verdict.blocks} blocks)`, `चेन सही है (${verdict.blocks} ब्लॉक)`) : L(`Chain broken at record ${verdict.broken_at}`, `रिकॉर्ड ${verdict.broken_at} पर चेन टूटी`)}</span>}</div>
              <p className="note">{L("Each record stores the hash of the one before it. Editing an old record breaks the chain.", "हर रिकॉर्ड पिछले रिकॉर्ड का हैश रखता है। पुराना रिकॉर्ड बदलने पर चेन टूट जाती है।")}</p>
              <div className="row"><button className="btn primary" onClick={save}>{L("Save encrypted report", "एन्क्रिप्टेड रिपोर्ट सेव करें")}</button></div>
              {msg && <p className="note">{msg}</p>}
              {saved.length > 0 && <p className="note">{L("Saved reports", "सेव की गई रिपोर्ट")}: {saved.length}</p>}</>}
          </Card>
        </div>
      </div>
    </div>
  );
}
const HelpCard = ({ L }) => <Card title={L("Where to report", "कहां रिपोर्ट करें")}><p>{L("Call", "कॉल करें")} <b>1930</b> {L("(national cybercrime helpline) or file a complaint at", "(राष्ट्रीय साइबर क्राइम हेल्पलाइन) या शिकायत दर्ज करें")} <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>. {L("Report quickly if money was sent: early reports help banks freeze funds.", "पैसे भेजे हों तो जल्द रिपोर्ट करें: जल्दी की शिकायत से बैंक रकम रोक सकते हैं।")}</p></Card>;

/* ---------- How it works ---------- */
export function How({ L }) {
  const steps = [[L("Listen", "सुनें"), L("Speech is turned into text in English or Hindi, by a local model on this computer or by Chrome’s speech service. Audio is never stored.", "आवाज़ हिंदी या अंग्रेज़ी में टेक्स्ट बनती है, इसी कंप्यूटर के लोकल मॉडल से या Chrome की स्पीच सेवा से। आवाज़ कभी सेव नहीं होती।")], [L("Check", "जांचें"), L("Clean-up fixes speech errors, then rules and a trained classifier look for authority claims, fear, secrecy, urgency and payment or OTP requests.", "क्लीन-अप आवाज़ की गलतियां ठीक करता है, फिर नियम और प्रशिक्षित क्लासिफायर जांचते हैं।")], [L("Warn", "चेतावनी"), L("A stable risk meter raises an alert with advice and one question to test the caller.", "स्थिर जोखिम मीटर सलाह और परखने वाले एक सवाल के साथ अलर्ट देता है।")]];
  const sec = ["Passwords hashed with Argon2; sessions use short-lived JWTs.", "Reports and contact numbers are encrypted with AES-256-GCM before storage.", "Family-alert and opt-in links are HMAC-signed and expire; they carry labels, never the transcript.", "Alerts are written to a hash-chained log that can be verified.", "Every endpoint is rate limited and validates its input.", "Transcript text is treated as untrusted data; strong rule signals cannot be overridden by it."];
  return <div className="wrap page"><h1 className="h1">{L("How ScamShield works", "ScamShield कैसे काम करता है")}</h1>
    <div className="cols3">{steps.map(([t, d], i) => <Card key={t}><div className="k">{i + 1}</div><h3 className="h3">{t}</h3><p className="muted">{d}</p></Card>)}</div>
    <h2 className="h2">{L("Built to be secure", "सुरक्षित बनावट")}</h2><Card><ul className="steps">{sec.map((s) => <li key={s}>{s}</li>)}</ul></Card>
    <p className="note">{L("This is a laptop prototype. It cannot intercept real phone calls. With the local speech model audio is processed on this computer; Chrome’s speech service processes audio in the cloud.", "यह लैपटॉप प्रोटोटाइप है। यह असली फोन कॉल नहीं रोक सकता। लोकल स्पीच मॉडल में आवाज़ इसी कंप्यूटर पर प्रोसेस होती है; Chrome की स्पीच सेवा ऑडियो क्लाउड में प्रोसेस करती है।")}</p></div>;
}

/* ---------- Family contacts ---------- */
export function Family({ L, user }) {
  const [list, setList] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(null);
  const load = () => api("/api/contacts", { token: user.token }).then(setList).catch((e) => setErr(e.message));
  useEffect(() => { if (user) load(); /* eslint-disable-next-line */ }, [user]);
  if (!user) return <div className="wrap page"><h1 className="h1">{L("Family contacts", "परिवार के संपर्क")}</h1><Card><p>{L("Sign in to add trusted contacts.", "भरोसेमंद संपर्क जोड़ने के लिए साइन इन करें।")}</p><button className="btn dark" onClick={() => go("signin")}>{L("Sign in", "साइन इन")}</button></Card></div>;
  async function add(e) { e.preventDefault(); setErr(""); try { await api("/api/contacts", { method: "POST", token: user.token, body: { name, phone } }); setName(""); setPhone(""); load(); } catch (x) { setErr(x.message); } }
  const del = (id) => api(`/api/contacts/${id}`, { method: "DELETE", token: user.token }).then(load);
  return <div className="wrap page"><h1 className="h1">{L("Family contacts", "परिवार के संपर्क")}</h1>
    <p className="lead">{L("Alerts only go to people who opt in. Send each person their opt-in link; they must open it to agree.", "अलर्ट केवल उन्हें जाते हैं जो सहमति देते हैं। हर व्यक्ति को उसका लिंक भेजें; सहमति के लिए उन्हें खोलना होगा।")}</p>
    <div className="cols"><Card title={L("Add a contact", "संपर्क जोड़ें")}><Err>{err}</Err>
      <form onSubmit={add} className="form"><label className="lbl" htmlFor="cn">{L("Name", "नाम")}</label><input id="cn" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        <label className="lbl" htmlFor="cp">{L("Phone", "फोन")}</label><input id="cp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" required pattern="[0-9+ ()\-]{5,20}" />
        <button className="btn primary">{L("Add contact", "संपर्क जोड़ें")}</button></form></Card>
      <Card title={L("Your contacts", "आपके संपर्क")}>{list.length === 0 && <p className="muted">{L("No contacts yet.", "अभी कोई संपर्क नहीं।")}</p>}
        {list.map((c) => <div className="contact" key={c.id}><div><b>{c.name}</b> <span className="muted">{c.phone}</span><br /><span className={`chip ${c.consented ? "ok" : ""}`}>{c.consented ? L("Opted in", "सहमत") : L("Waiting for opt-in", "सहमति की प्रतीक्षा")}</span></div>
          <div className="row">{!c.consented && <button className="btn sm" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/#/consent/${c.consent_token}`); setCopied(c.id); }}>{copied === c.id ? L("Copied", "कॉपी हुआ") : L("Copy opt-in link", "सहमति लिंक कॉपी करें")}</button>}<button className="btn sm" onClick={() => del(c.id)}>{L("Remove", "हटाएं")}</button></div></div>)}</Card></div></div>;
}

/* ---------- Sign in ---------- */
export function SignIn({ L, onUser }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  async function submit(e) { e.preventDefault(); setErr(""); try { onUser(await api(`/api/auth/${mode === "login" ? "login" : "register"}`, { method: "POST", body: { email, password: pw } })); go("family"); } catch (x) { setErr(x.message); } }
  return <div className="wrap page narrow"><h1 className="h1">{mode === "login" ? L("Sign in", "साइन इन") : L("Create account", "खाता बनाएं")}</h1>
    <Card><Err>{err}</Err><form onSubmit={submit} className="form"><label className="lbl" htmlFor="em">Email</label><input id="em" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <label className="lbl" htmlFor="pw">{L("Password (8+ characters)", "पासवर्ड (कम से कम 8 अक्षर)")}</label><input id="pw" type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} required />
      <button className="btn primary">{mode === "login" ? L("Sign in", "साइन इन") : L("Create account", "खाता बनाएं")}</button></form>
      <p className="note"><button className="linkbtn" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? L("New here? Create an account", "नए हैं? खाता बनाएं") : L("Already have an account? Sign in", "खाता है? साइन इन करें")}</button></p></Card></div>;
}

/* ---------- Public pages opened from links ---------- */
export function AlertView({ token }) {
  const [a, setA] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api(`/api/alerts/${token}`).then(setA).catch((e) => setErr(e.message)); }, [token]);
  return <div className="wrap page narrow"><h1 className="h1">Family alert</h1>{err && <Err>{err}</Err>}
    {a && <section className={`card verdict ${LEVEL_TONE[a.level]}`}><h2 className="vt">{LEVEL[a.level][0]} · {a.score}/100</h2>
      <p>Someone who trusts you may be on a scam call{a.stage ? ` (stage: ${STAGE[a.stage] ? STAGE[a.stage][0].toLowerCase() : a.stage})` : ""}. Please call them now and tell them to hang up. Real agencies never arrest people over a call or ask for money.</p>
      {a.labels.length > 0 && <p className="muted">Signals: {a.labels.join(", ")}.</p>}<p className="note">If money was sent, call 1930 immediately. This link expires {new Date(a.exp * 1000).toLocaleString()}.</p></section>}</div>;
}

export function Consent({ token }) {
  const [state, setState] = useState("working");
  useEffect(() => { api(`/api/consent/${token}`, { method: "POST" }).then(() => setState("ok")).catch((e) => setState(e.message)); }, [token]);
  return <div className="wrap page narrow"><h1 className="h1">ScamShield</h1><Card>{state === "working" ? <p>Confirming…</p> : state === "ok" ? <p><b>Thank you.</b> You will now receive a short alert if your contact is on a suspected scam call. No call audio or transcript is ever shared with you.</p> : <Err>{state}</Err>}</Card></div>;
}