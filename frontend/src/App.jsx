import React, { useEffect, useRef, useState } from "react";
import { STAGES, LEVELS, fmtTime, highlight, complaintText } from "./lib.js";
import { DEMOS } from "./demo.js";

const SpeechRec = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    o.frequency.value = 880;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.3);
  } catch (e) { /* sound is optional */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

export default function App() {
  const [phase, setPhase] = useState("idle"); // idle | running | ended
  const [source, setSource] = useState(null); // demo | mic
  const [lines, setLines] = useState([]);
  const [interim, setInterim] = useState("");
  const [snap, setSnap] = useState(null);
  const [lang, setLang] = useState("en");
  const [demoId, setDemoId] = useState(DEMOS[0].id);
  const [speed, setSpeed] = useState(1);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);

  const linesRef = useRef([]);
  const seq = useRef(0);
  const startedAt = useRef(0);
  const seen = useRef({});        // when each signal first appeared (seconds into the call)
  const alerted = useRef(false);
  const timers = useRef({ demo: null, tick: null });
  const recRef = useRef(null);
  const running = useRef(false);

  useEffect(() => {
    fetch("/health").then((r) => r.json()).then(setHealth).catch(() => setHealth({ offline: true }));
    return () => stopAll();
    // eslint-disable-next-line
  }, []);

  function stopAll() {
    running.current = false;
    clearInterval(timers.current.demo);
    clearInterval(timers.current.tick);
    if (recRef.current) { try { recRef.current.stop(); } catch (e) { /* already stopped */ } recRef.current = null; }
  }

  function begin(src) {
    stopAll();
    linesRef.current = [];
    seen.current = {};
    alerted.current = false;
    seq.current += 1;
    setLines([]); setInterim(""); setSnap(null); setError(""); setElapsed(0); setCopied(false);
    setSource(src); setPhase("running");
    running.current = true;
    startedAt.current = Date.now();
    timers.current.tick = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 500);
  }

  async function pushLine(who, text) {
    const t = (Date.now() - startedAt.current) / 1000;
    linesRef.current = [...linesRef.current, { who, text, t }];
    setLines(linesRef.current);
    const transcript = linesRef.current.map((l) => l.text).join(" ");
    const my = ++seq.current;
    try {
      const r = await fetch("/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript }) });
      if (!r.ok) throw new Error(`The server answered with status ${r.status}`);
      const data = await r.json();
      if (my !== seq.current) return; // a newer answer already arrived
      data.flags.forEach((f) => { if (!(f.id in seen.current)) seen.current[f.id] = t; });
      if (data.alert && !alerted.current) { alerted.current = true; seen.current.__alert = t; beep(); }
      setSnap(data);
      setError("");
    } catch (e) {
      setError("Cannot reach the detector. Start the backend (see the README), then press Start again.");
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
    if (!SpeechRec) { setError("This browser has no speech recognition. Use Chrome or Edge, or run a demo call."); return; }
    begin("mic");
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.onresult = (ev) => {
      let live = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) pushLine("Heard", res[0].transcript.trim());
        else live += res[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone permission was blocked. Allow the microphone in the browser address bar and try again.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError(`Speech recognition error: ${e.error}`);
    };
    rec.onend = () => { if (running.current) { try { rec.start(); } catch (e) { /* ignore */ } } };
    recRef.current = rec;
    try { rec.start(); } catch (e) { setError("Could not start the microphone."); }
  }

  function endCall() { stopAll(); setInterim(""); setPhase("ended"); }
  function reset() { stopAll(); setPhase("idle"); setLines([]); setSnap(null); setSource(null); setError(""); }

  const level = snap ? LEVELS[snap.risk_level] : null;
  const phrases = snap ? snap.flags.flatMap((f) => f.matches) : [];
  const reached = snap ? snap.stages_reached : [];
  const payAt = seen.current.payment;
  const alertAt = seen.current.__alert;

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0F5C55" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>
          <span>ScamShield</span>
        </div>
        <div className="top-right">
          <span className="status">
            {health === null ? "Checking detector…" : health.offline ? "Detector offline" : health.classifier ? "Detector: rules + trained classifier" : "Detector: rules only"}
          </span>
          <button className="btn" onClick={() => setLang(lang === "en" ? "hi" : "en")} aria-label="Switch advice language">
            {lang === "en" ? "English" : "हिन्दी"}
          </button>
        </div>
      </header>

      <main className="main">
        {phase === "idle" && (
          <section className="card start">
            <h1>Live scam call check</h1>
            <p className="muted">Put a call on speaker and press <b>Listen</b>, or play a scripted demo call. The score updates as the call goes on and warns you before money is asked for.</p>
            <div className="row">
              <button className="btn primary" onClick={startMic} disabled={!SpeechRec}>Listen with microphone</button>
              {!SpeechRec && <span className="muted small">Microphone mode needs Chrome or Edge.</span>}
            </div>
            <hr />
            <label className="small" htmlFor="demo">Or play a scripted demo call (a simulation, not a real call)</label>
            <div className="row">
              <select id="demo" value={demoId} onChange={(e) => setDemoId(e.target.value)}>
                {DEMOS.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
              </select>
              <select aria-label="Demo speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                <option value={0.5}>Slow</option><option value={1}>Normal</option><option value={2}>Fast</option>
              </select>
              <button className="btn" onClick={startDemo}>Play demo</button>
            </div>
            <p className="note">Privacy: our server does not store audio or transcripts. In microphone mode, Chrome's own speech service turns speech into text. Only text is sent to the detector.</p>
          </section>
        )}

        {error && <div className="err" role="status">{error}</div>}

        {phase !== "idle" && (
          <>
            {snap && snap.alert && (
              <div className="banner" role="alert">
                <div className="banner-t">Hang up. This call shows scam patterns.</div>
                <div>{lang === "en" ? snap.advice.en : snap.advice.hi}</div>
              </div>
            )}
            <div className="bar">
              <span className="muted">{source === "demo" ? "Simulation" : "Listening"} · {fmtTime(elapsed)}</span>
              {phase === "running" ? <button className="btn" onClick={endCall}>End call and see report</button> : <button className="btn primary" onClick={reset}>New call</button>}
            </div>

            <div className="grid2">
              <section className="card">
                <h2>Risk meter</h2>
                <div className="big"><span className={`num ${level ? level.tone : ""}`}>{snap ? snap.score : 0}</span><span className="muted">alert at 55</span></div>
                <div className="meter" aria-hidden="true"><div className={`fill ${level ? level.tone : ""}`} style={{ width: `${snap ? snap.score : 0}%` }} /><div className="mark" /></div>
                <p className={`verdict ${level ? level.tone : ""}`}>{level ? level.name : "Waiting for speech…"}</p>
                {snap && snap.ml_prob !== null && <p className="muted small">Classifier probability: {Math.round(snap.ml_prob * 100)}%</p>}
              </section>
              <section className="card">
                <h2>Scam stage tracker</h2>
                <div className="stages">
                  {STAGES.map((s) => {
                    const done = reached.includes(s.id);
                    const now = snap && snap.stage === s.id;
                    return <div key={s.id} className={`stage ${done ? "done" : ""} ${now ? "now" : ""}`}>{s.label}{now ? " · now" : ""}</div>;
                  })}
                </div>
                <p className="muted small">{snap && snap.alert && !reached.includes("payment") ? "Warned before any payment was asked for." : "Stages light up as the caller moves through the usual scam script."}</p>
              </section>
            </div>

            <div className="grid2">
              <section className="card">
                <h2>Transcript</h2>
                <div className="tx" aria-live="polite">
                  {lines.length === 0 && <span className="muted">Nothing heard yet.</span>}
                  {lines.map((l, i) => (
                    <p key={i}><span className="who">{l.who} {fmtTime(l.t)}</span> {highlight(l.text, phrases).map((p, k) => p.hit ? <mark key={k}>{p.t}</mark> : <span key={k}>{p.t}</span>)}</p>
                  ))}
                  {interim && <p className="muted"><span className="who">…</span> {interim}</p>}
                </div>
                {snap && snap.flags.length > 0 && <div className="chips">{snap.flags.map((f) => <span className="chip" key={f.id}>{f.label}</span>)}</div>}
              </section>
              <div className="col">
                <section className="card">
                  <h2>Ask them this</h2>
                  <p className="plain">{snap && snap.ask_them_this ? (lang === "en" ? snap.ask_them_this.en : snap.ask_them_this.hi) : "A suggested test question appears here when the call looks risky."}</p>
                </section>
                {snap && snap.override && <section className="card"><h2>Why the alert fired</h2><p className="plain">{snap.override}</p></section>}
              </div>
            </div>
          </>
        )}

        {phase === "ended" && snap && (
          <section className="card report">
            <h2>Call report</h2>
            <p className={`verdict ${level.tone}`}>{level.name} · peak score {snap.score} / 100</p>
            <p>
              {alertAt === undefined ? "No alert was raised during this call." : `Alert raised at ${fmtTime(alertAt)}. `}
              {alertAt !== undefined && payAt === undefined && "No payment demand was heard before the call ended."}
              {alertAt !== undefined && payAt !== undefined && (payAt > alertAt ? `The payment-type demand came at ${fmtTime(payAt)}, ${Math.round(payAt - alertAt)} seconds after the alert.` : `The payment-type demand came at ${fmtTime(payAt)}, at the same time as or before the alert.`)}
            </p>
            <h3>What was detected</h3>
            <ul className="tl">
              {snap.flags.length === 0 && <li>Nothing suspicious was detected.</li>}
              {[...snap.flags].sort((a, b) => (seen.current[a.id] ?? 0) - (seen.current[b.id] ?? 0)).map((f) => (
                <li key={f.id}><span className="who">{fmtTime(seen.current[f.id] ?? 0)}</span> <b>{f.label}</b>: “{f.matches[0]}”</li>
              ))}
            </ul>
            {snap.flags.length > 0 && (
              <>
                <h3>Complaint text for 1930 or cybercrime.gov.in</h3>
                <p className="plain box">{complaintText(snap.flags)}</p>
                <div className="row">
                  <button className="btn primary" onClick={() => { navigator.clipboard.writeText(complaintText(snap.flags)); setCopied(true); }}>{copied ? "Copied" : "Copy text"}</button>
                  <a className="btn" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">Open cybercrime.gov.in</a>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
