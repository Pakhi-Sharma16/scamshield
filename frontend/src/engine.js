import { useEffect, useRef, useState } from "react";
import { DEMOS } from "./demo.js";
import { api } from "./api.js";

export const SpeechRec = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

const CHUNK_MS = 5000;   // length of each audio piece sent to the local speech model
const MSG = {
  loading: "The speech model is still loading (the first start downloads it). Wait a minute and press Listen again.",
  slow: "Speech-to-text is running behind, so a piece of audio was skipped. Close other programs or use the smaller model.",
  transcribe: "The detector could not turn the last piece of audio into text.",
  offline: "Cannot reach the detector. Start the backend (see the README) and try again.",
  blocked: "Microphone permission was blocked. Allow it in the address bar and try again.",
  micStart: "Could not start the microphone.",
  noSpeech: "This browser has no speech recognition and the local speech model is not installed. Use Google Chrome, install faster-whisper, or play a demo.",
  network: "The browser's speech service could not be reached (error: network). Use Google Chrome with a working internet connection and turn off VPN or ad blockers, or play a demo call instead.",
};

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); o.frequency.value = 880; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3);
  } catch (e) { /* sound is optional */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

const blank = { phase: "idle", source: null, lines: [], interim: "", snap: null, seen: {}, elapsed: 0, error: "", cleaned: [], familySent: null };

// Holds one call (live mic, scripted demo, or pasted text) so it survives page changes.
export function useCall(user) {
  const [c, setC] = useState(blank);
  const [health, setHealth] = useState(null);
  const patch = (p) => setC((o) => ({ ...o, ...p }));
  const R = useRef({ lines: [], seen: {}, alerted: false, seq: 0, start: 0, running: false, demo: null, tick: null, rec: null, local: null });
  const userRef = useRef(user);
  userRef.current = user;

  // Ask the backend whether the local speech model is installed and loaded.
  const loadHealth = () => fetch("/health").then((r) => r.json()).then(setHealth).catch(() => setHealth({ offline: true }));
  useEffect(() => { loadHealth(); }, []);
  const speech = health && health.speech;
  const localSpeech = !!(speech && speech.available);
  const speechLoading = !!(speech && speech.available && !speech.ready && !speech.error);
  useEffect(() => {                                   // keep checking while the model downloads/loads
    if (!speechLoading) return undefined;
    const id = setTimeout(loadHealth, 4000);
    return () => clearTimeout(id);
  }, [health]);

  const logEvent = (event, label = "") => {
    const u = userRef.current;
    if (u) api("/api/log", { method: "POST", body: { event, label }, token: u.token }).catch(() => {});
  };

  function stop() {
    const r = R.current; r.running = false;
    clearInterval(r.demo); clearInterval(r.tick);
    if (r.rec) { try { r.rec.onend = null; r.rec.stop(); } catch (e) { /* already stopped */ } r.rec = null; }
    const st = r.local;
    if (st) {
      st.stopped = true;
      clearTimeout(st.timer);
      try { if (st.recorder && st.recorder.state !== "inactive") st.recorder.stop(); } catch (e) { /* ignore */ }
      setTimeout(() => st.stream.getTracks().forEach((tr) => tr.stop()), 400);   // release the microphone
      r.local = null;
    }
  }
  useEffect(() => stop, []);

  function begin(source) {
    stop();
    Object.assign(R.current, { lines: [], seen: {}, alerted: false, running: true, start: Date.now() });
    R.current.seq += 1;
    setC({ ...blank, phase: "running", source });
    R.current.tick = setInterval(() => patch({ elapsed: (Date.now() - R.current.start) / 1000 }), 500);
    logEvent("call_started");
  }

  async function pushLine(who, text) {
    if (!text || !text.trim()) return;                // ignore empty speech results
    const r = R.current;
    const t = (Date.now() - r.start) / 1000;
    r.lines = [...r.lines, { who, text, t }];
    patch({ lines: r.lines });
    const my = ++r.seq;
    try {
      const data = await api("/analyze", { method: "POST", body: { transcript: r.lines.map((l) => l.text).join(" ") } });
      if (my !== r.seq) return;
      data.flags.forEach((f) => { if (!(f.id in r.seen)) { r.seen[f.id] = t; logEvent("stage_flagged", f.label); } });
      if (data.alert && !r.alerted) { r.alerted = true; r.seen.__alert = t; beep(); logEvent("alert_fired"); }
      patch({ snap: data, seen: { ...r.seen }, cleaned: data.cleaned || [], error: "" });
    } catch (e) {
      patch({ error: e instanceof TypeError ? MSG.offline : e.message });
    }
  }

  function startDemo(id, speed = 1) {
    begin("demo");
    const demo = DEMOS.find((d) => d.id === id) || DEMOS[0];
    let i = 0;
    const next = () => {
      if (i >= demo.lines.length) { clearInterval(R.current.demo); endCall(); return; }
      const [who, text] = demo.lines[i++]; pushLine(who, text);
    };
    next();
    R.current.demo = setInterval(next, 3000 / speed);
  }

  // Microphone: use the local speech model when the backend has it, otherwise Chrome's speech service.
  function startMic(lang) {
    if (localSpeech) {
      if (speech.error) { patch({ error: `The local speech model could not be loaded: ${speech.error}` }); return; }
      if (!speech.ready) { patch({ error: MSG.loading }); loadHealth(); return; }
      startLocalMic(lang);
    } else {
      startBrowserMic(lang);
    }
  }

  function startBrowserMic(lang) {
    if (!SpeechRec) { patch({ error: MSG.noSpeech }); return; }
    begin("mic");
    const rec = new SpeechRec();
    rec.continuous = true; rec.interimResults = true; rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.onresult = (ev) => {
      let live = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) pushLine("Heard", res[0].transcript.trim()); else live += res[0].transcript;
      }
      patch({ interim: live });
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") patch({ error: MSG.blocked });
      else if (e.error === "network") { stop(); patch({ phase: "ended", interim: "", error: MSG.network }); }
      else if (!["no-speech", "aborted"].includes(e.error)) patch({ error: `Speech recognition error: ${e.error}` });
    };
    rec.onend = () => { if (R.current.running) { try { rec.start(); } catch (e) { /* ignore */ } } };
    R.current.rec = rec;
    try { rec.start(); } catch (e) { patch({ error: MSG.micStart }); }
  }

  // Local mode: record 5-second pieces and send each one to the local detector for transcription.
  function sendChunk(st, blob, mode) {
    if (st.pending >= 4) { patch({ error: MSG.slow }); return; }   // the model is behind: skip instead of lagging more
    st.pending += 1;
    patch({ interim: "Transcribing…" });
    st.queue = st.queue.then(async () => {
      try {
        const r = await fetch(`/transcribe?lang=${mode}`, { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob });
        if (r.status === 503) patch({ error: MSG.loading });
        else if (!r.ok) patch({ error: MSG.transcribe });
        else {
          const j = await r.json();
          setC((o) => ({ ...o, error: o.error === MSG.loading || o.error === MSG.slow ? "" : o.error }));
          if (j.text) pushLine("Heard", j.text);
        }
      } catch (e) { patch({ error: MSG.offline }); }
      finally { st.pending -= 1; if (st.pending === 0) patch({ interim: "" }); }
    });
  }

  async function startLocalMic(lang) {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      patch({ error: e && e.name === "NotAllowedError" ? MSG.blocked : MSG.micStart });
      return;
    }
    begin("mic");
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
    const st = { stream, queue: Promise.resolve(), pending: 0, recorder: null, timer: null, stopped: false };
    R.current.local = st;
    const mode = lang === "hi" ? "hinglish" : "en";
    const cycle = () => {
      if (st.stopped) return;
      let rec;
      try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { patch({ error: MSG.micStart }); return; }
      const parts = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) parts.push(ev.data); };
      rec.onstop = () => {
        const blob = new Blob(parts, { type: rec.mimeType || mime || "audio/webm" });
        if (blob.size > 1500) sendChunk(st, blob, mode);
      };
      rec.start();
      st.recorder = rec;
      st.timer = setTimeout(() => { try { rec.stop(); } catch (e) { /* ignore */ } cycle(); }, CHUNK_MS);
    };
    cycle();
  }

  // Pasted text: analyzed once, no clock, so the report shows order instead of times.
  async function analyzeText(text) {
    stop();
    patch({ error: "" });
    const data = await api("/analyze", { method: "POST", body: { transcript: text } });
    const seen = {}; data.flags.forEach((f) => { seen[f.id] = null; });
    setC({ phase: "ended", source: "text", lines: [{ who: "Pasted", text, t: 0 }], interim: "", snap: data, seen, elapsed: 0, error: "", cleaned: data.cleaned || [], familySent: null });
    return data;
  }

  function endCall() { stop(); logEvent("call_ended"); patch({ phase: "ended", interim: "" }); }
  function reset() { stop(); setC(blank); }

  return {
    ...c, health, localSpeech, speechLoading, micOK: localSpeech || !!SpeechRec,
    startDemo, startMic, analyzeText, endCall, reset,
    setFamilySent: (familySent) => patch({ familySent }), setError: (error) => patch({ error }),
  };
}