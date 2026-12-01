import React, { useEffect, useRef, useState } from "react";
import { T, STAGE_IDS, LEVEL_TONE, fmtTime, highlight, complaintText, overrideText } from "./lib.js";
import { DEMOS } from "./demo.js";

const SpeechRec = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    o.frequency.value = 880; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3);
  } catch (e) { /* sound is optional */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

const Logo = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F5C55" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>
);

export default function App() {
  const [phase, setPhase] = useState("idle"); // idle | running | ended
  const [source, setSource] = useState(null);
  const [lines, setLines] = useState([]);
  const [interim, setInterim] = useState("");
  const [snap, setSnap] = useState(null);
  const [lang, setLang] = useState("en");
  const [demoId, setDemoId] = useState(DEMOS[0].id);
  const [speed, setSpeed] = useState(1);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null); // { k: key in T[lang].live, extra?: string }
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);

  const linesRef = useRef([]);
  const seq = useRef(0);
  const startedAt = useRef(0);
  const seen = useRef({});
  const alerted = useRef(false);
  const timers = useRef({ demo: null, tick: null });
  const recRef = useRef(null);
  const running = useRef(false);
  const consoleRef = useRef(null);

  const t = T[lang];
  const L = t.live;

  // Keep <html lang> in sync so the browser picks Devanagari fonts and the CSS can adjust Hindi typography.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === "hi" ? "ScamShield | कॉल चलते-चलते स्कैम की पहचान" : "ScamShield | Scams caught while the call is still live";
  }, [lang]);

  function checkHealth() {
    setHealth(null);
    fetch("/health").then((r) => r.json()).then(setHealth).catch(() => setHealth({ offline: true }));
  }
  useEffect(() => { checkHealth(); return () => stopAll(); /* eslint-disable-next-line */ }, []);

  function stopAll() {
    running.current = false;
    clearInterval(timers.current.demo);
    clearInterval(timers.current.tick);
    if (recRef.current) { try { recRef.current.stop(); } catch (e) { /* already stopped */ } recRef.current = null; }
  }

  function begin(src) {
    stopAll();
    linesRef.current = []; seen.current = {}; alerted.current = false; seq.current += 1;
    setLines([]); setInterim(""); setSnap(null); setError(null); setElapsed(0); setCopied(false);
    setSource(src); setPhase("running");
    running.current = true;
    startedAt.current = Date.now();
    timers.current.tick = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 500);
    setTimeout(() => consoleRef.current && consoleRef.current.scrollIntoView({ behavior: "smooth" }), 50);
  }

  async function pushLine(who, text) {
    const at = (Date.now() - startedAt.current) / 1000;
    linesRef.current = [...linesRef.current, { who, text, t: at }];
    setLines(linesRef.current);
    const transcript = linesRef.current.map((l) => l.text).join(" ");
    const my = ++seq.current;
    try {
      const r = await fetch("/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript }) });
      if (!r.ok) throw new Error(`status ${r.status}`);
      const data = await r.json();
      if (my !== seq.current) return;
      data.flags.forEach((f) => { if (!(f.id in seen.current)) seen.current[f.id] = at; });
      if (data.alert && !alerted.current) { alerted.current = true; seen.current.__alert = at; beep(); }
      setSnap(data); setError(null);
    } catch (e) {
      setError({ k: "errBackend" });
    }
  }

  function startDemo() {
    begin("demo");
    const demo = DEMOS.find((d) => d.id === demoId);
    let i = 0;
    const next = () => {
      if (i >= demo.lines.length) { clearInterval(timers.current.demo); setPhase("ended"); return; }
      const [who, text] = demo.lines[i++];
      pushLine(who, text);
    };
    next();
    timers.current.demo = setInterval(next, 3000 / speed);
  }

  function startMic() {
    if (!SpeechRec) { setError({ k: "errNoSpeech" }); return; }
    begin("mic");
    const rec = new SpeechRec();
    rec.continuous = true; rec.interimResults = true;
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.onresult = (ev) => {
      let live = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) pushLine("Heard", res[0].transcript.trim()); else live += res[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError({ k: "errMicBlocked" });
      else if (e.error !== "no-speech" && e.error !== "aborted") setError({ k: "errSpeech", extra: e.error });
    };
    rec.onend = () => { if (running.current) { try { rec.start(); } catch (e) { /* ignore */ } } };
    recRef.current = rec;
    try { rec.start(); } catch (e) { setError({ k: "errMicStart" }); }
  }

  // Switching language while a call is running restarts the microphone in the new language.
  function toggleLang() {
    const next = lang === "en" ? "hi" : "en";
    setLang(next);
    if (phase === "running" && source === "mic" && recRef.current) {
      recRef.current.onend = null;
      try { recRef.current.stop(); } catch (e) { /* ignore */ }
      recRef.current = null;
      running.current = false;
      setPhase("ended");
      clearInterval(timers.current.tick);
    }
  }

  function endCall() { stopAll(); setInterim(""); setPhase("ended"); }
  function reset() { stopAll(); setPhase("idle"); setLines([]); setSnap(null); setSource(null); setError(null); }

  const level = snap ? { name: t.levels[snap.risk_level], tone: LEVEL_TONE[snap.risk_level] } : null;
  const phrases = snap ? snap.flags.flatMap((f) => f.matches) : [];
  const reached = snap ? snap.stages_reached : [];
  const payAt = seen.current.payment;
  const alertAt = seen.current.__alert;
  const goConsole = () => consoleRef.current && consoleRef.current.scrollIntoView({ behavior: "smooth" });
  const dot = health === null ? "" : health.offline ? "off" : "on";
  const statusText = health === null ? t.status.checking : health.offline ? t.status.offline : health.classifier ? t.status.both : t.status.rules;
  const flagLabel = (f) => t.flags[f.id] || f.label;
  const whoLabel = (w) => t.who[w] || w;
  const complaint = snap ? complaintText(snap.flags, lang) : "";

  return (
    <div>
      <nav className="nav"><div className="wrap">
        <a className="brand" href="#top"><Logo />ScamShield</a>
        <div className="links"><a href="#how">{t.nav.how}</a><a href="#live">{t.nav.live}</a></div>
        <div className="nav-r">
          <span className="pill"><span className={`dot ${dot}`} />{statusText}</span>
          <button className="btn sm" onClick={toggleLang} aria-label={t.langAria}>{t.langBtn}</button>
        </div>
      </div></nav>

      <header className="hero" id="top"><div className="wrap">
        <div>
          <p className="eyebrow">{t.hero.eyebrow}</p>
          <h1 className="display">{t.hero.h1a}<em>{t.hero.h1b}</em></h1>
          <p className="lead">{t.hero.lead}</p>
          <div className="cta">
            <button className="btn primary" onClick={goConsole}>{t.hero.try}</button>
            <a className="btn" href="#how">{t.hero.see}</a>
          </div>
        </div>
        <div className="mock" aria-hidden="true">
          <div className="mock-h"><b>{t.hero.live}</b><span>{t.hero.alertAt}</span></div>
          <div className="score">72</div>
          <div className="meter"><div className="fill bad" style={{ width: "72%" }} /><div className="mark" /></div>
          <div className="stages">{t.hero.mockStages.map((s) => <div key={s} className="stage done">{s}</div>)}<div className="stage">{t.stages.payment}</div></div>
          <div className="q"><b>{t.hero.ask}</b> {t.hero.askText}</div>
        </div>
      </div></header>

      <section className="sec" id="how"><div className="wrap">
        <div className="sec-h"><span className="num-i">01</span><h2 className="title">{t.how.title}</h2></div>
        <div className="steps3">
          {t.how.steps.map(([h, p], i) => (
            <div className="step" key={i}><div className="k">{i + 1}</div><h3>{h}</h3><p>{p}</p></div>
          ))}
        </div>
      </div></section>

      <section className="sec console" id="live" ref={consoleRef}><div className="wrap">
        <div className="sec-h"><span className="num-i">02</span><h2 className="title">{L.title}</h2></div>
        {error && <div className="err" role="status">{L[error.k]}{error.extra || ""}</div>}

        {phase === "idle" && (
          <div className="start">
            <div className="card">
              <h3 className="ct">{L.realCall}</h3>
              <p className="plain">{L.realText}</p>
              <p className="muted small">{L.micNote} {lang === "en" ? "English" : "हिन्दी"}.</p>
              <div className="row"><button className="btn primary" onClick={startMic} disabled={!SpeechRec}>{L.micBtn}</button>{!SpeechRec && <span className="muted small">{L.needChrome}</span>}</div>
            </div>
            <div className="card">
              <h3 className="ct">{L.demoTitle}</h3>
              <p className="plain">{L.demoText}</p>
              <div className="row">
                <select aria-label={L.demoAria} value={demoId} onChange={(e) => setDemoId(e.target.value)}>{DEMOS.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
                <select aria-label={L.speedAria} value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={0.5}>{L.slow}</option><option value={1}>{L.normal}</option><option value={2}>{L.fast}</option></select>
                <button className="btn" onClick={startDemo}>{L.play}</button>
              </div>
            </div>
            {health && health.offline && <div className="err" style={{ gridColumn: "1 / -1", margin: 0 }}><b>{L.offlineA}</b>{L.offlineB}<code>uvicorn backend.app.main:app --reload</code>{L.offlineC}<button className="linkbtn" onClick={checkHealth}>{L.offlineD}</button>{L.offlineE}</div>}
            <p className="note" style={{ gridColumn: "1 / -1", margin: 0 }}>{L.privacy}</p>
          </div>
        )}

        {phase !== "idle" && (
          <>
            {snap && snap.alert && (
              <div className="banner" role="alert"><div className="banner-t">{L.banner}</div><div>{lang === "en" ? snap.advice.en : snap.advice.hi}</div></div>
            )}
            <div className="bar">
              <span className="live">{phase === "running" && <i />}{source === "demo" ? L.simulation : L.listening} · {fmtTime(elapsed)}</span>
              {phase === "running" ? <button className="btn" onClick={endCall}>{L.end}</button> : <button className="btn primary" onClick={reset}>{L.newCall}</button>}
            </div>
            <div className="grid2">
              <section className="card">
                <h3 className="ct">{L.meter}</h3>
                <div className="big"><span className={`score-n ${level ? level.tone : ""}`}>{snap ? snap.score : 0}</span><span className="muted small">{L.alertAt}</span></div>
                <div className="meter" aria-hidden="true"><div className={`fill ${level ? level.tone : ""}`} style={{ width: `${snap ? snap.score : 0}%` }} /><div className="mark" /></div>
                <p className={`verdict ${level ? level.tone : ""}`}>{level ? level.name : L.waiting}</p>
                {snap && snap.ml_prob !== null && <p className="muted small">{L.classifier}: {Math.round(snap.ml_prob * 100)}%</p>}
              </section>
              <section className="card">
                <h3 className="ct">{L.tracker}</h3>
                <div className="stages">{STAGE_IDS.map((id) => {
                  const done = reached.includes(id); const now = snap && snap.stage === id;
                  return <div key={id} className={`stage ${done ? "done" : ""} ${now ? "now" : ""}`}>{t.stages[id]}</div>;
                })}</div>
                <p className="muted small" style={{ marginTop: 14 }}>{snap && snap.alert && !reached.includes("payment") ? L.warnedEarly : L.trackerHint}</p>
              </section>
            </div>
            <div className="grid2">
              <section className="card">
                <h3 className="ct">{L.transcript}</h3>
                <div className="tx" aria-live="polite">
                  {lines.length === 0 && <span className="muted">{L.nothing}</span>}
                  {lines.map((l, i) => <p key={i}><span className="who">{whoLabel(l.who)} {fmtTime(l.t)}</span>{highlight(l.text, phrases).map((p, k) => p.hit ? <mark key={k}>{p.t}</mark> : <span key={k}>{p.t}</span>)}</p>)}
                  {interim && <p className="muted"><span className="who">…</span>{interim}</p>}
                </div>
                {snap && snap.flags.length > 0 && <div className="chips">{snap.flags.map((f) => <span className="chip" key={f.id}>{flagLabel(f)}</span>)}</div>}
              </section>
              <div className="col">
                <section className="card"><h3 className="ct">{L.askCard}</h3><p className="plain">{snap && snap.ask_them_this ? (lang === "en" ? snap.ask_them_this.en : snap.ask_them_this.hi) : L.askPlaceholder}</p></section>
                {snap && snap.override && <section className="card"><h3 className="ct">{L.why}</h3><p className="plain">{overrideText(snap.override, lang)}</p></section>}
              </div>
            </div>
          </>
        )}

        {phase === "ended" && snap && (
          <section className="card">
            <h3 className="ct">{t.report.title}</h3>
            <p className={`verdict ${level.tone}`}>{level.name} · {t.report.peak} {snap.score} / 100</p>
            <p>
              {alertAt === undefined ? t.report.noAlert : t.report.alertAt(fmtTime(alertAt))}
              {alertAt !== undefined && payAt === undefined && t.report.noPay}
              {alertAt !== undefined && payAt !== undefined && (payAt > alertAt ? t.report.payAfter(fmtTime(payAt), Math.round(payAt - alertAt)) : t.report.paySame(fmtTime(payAt)))}
            </p>
            <h3 className="ct" style={{ marginTop: 22 }}>{t.report.detected}</h3>
            <ul className="tl">
              {snap.flags.length === 0 && <li>{t.report.nothingSus}</li>}
              {[...snap.flags].sort((a, b) => (seen.current[a.id] ?? 0) - (seen.current[b.id] ?? 0)).map((f) => <li key={f.id}><span className="who">{fmtTime(seen.current[f.id] ?? 0)}</span><b>{flagLabel(f)}</b>: “{f.matches[0]}”</li>)}
            </ul>
            {snap.flags.length > 0 && (<>
              <h3 className="ct" style={{ marginTop: 22 }}>{t.report.complaint}</h3>
              <p className="box">{complaint}</p>
              <div className="row">
                <button className="btn primary" onClick={() => { navigator.clipboard.writeText(complaint); setCopied(true); }}>{copied ? t.report.copied : t.report.copy}</button>
                <a className="btn" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">{t.report.open}</a>
              </div>
            </>)}
          </section>
        )}
      </div></section>

      <footer><div className="wrap">{t.footer}</div></footer>
    </div>
  );
}
