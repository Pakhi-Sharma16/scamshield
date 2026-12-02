// Family alerts and contacts, with Telegram. Put this file at frontend/src/family.jsx.
import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { fmtTime } from "./lib.js";

const go = (path) => { window.location.hash = "#/" + path; };
const Card = ({ title, children, cls = "" }) => <section className={`card ${cls}`}>{title && <h3 className="ct">{title}</h3>}{children}</section>;
const Err = ({ children }) => children ? <div className="err" role="alert">{children}</div> : null;

/* ---------- Family alert: sent to the contact's Telegram automatically ---------- */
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
      setFamilySent({ t: elapsed, name: r.contact, sent: !!r.sent, limited: !!r.limited, link: `${window.location.origin}/#/alert/${r.token}` });
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { if (auto && snap && snap.alert && !familySent && ready.length) send(ready[0]); /* eslint-disable-next-line */ }, [auto, snap && snap.alert, ready.length]);

  if (!user) return <><p className="muted">{L("Sign in to alert a trusted contact on Telegram.", "भरोसेमंद संपर्क को टेलीग्राम पर अलर्ट भेजने के लिए साइन इन करें।")}</p><button className="btn dark" onClick={() => go("signin")}>{L("Sign in", "साइन इन")}</button></>;
  if (familySent) {
    const share = `https://wa.me/?text=${encodeURIComponent(`ScamShield alert: a call I am on looks like a scam. Details: ${familySent.link}`)}`;
    return <>
      <p>{familySent.sent
        ? L(`Telegram alert sent to ${familySent.name} at ${fmtTime(familySent.t)}. It has only a short summary, never the transcript.`, `${familySent.name} को ${fmtTime(familySent.t)} पर टेलीग्राम अलर्ट भेज दिया गया। इसमें सिर्फ़ संक्षिप्त सारांश है, ट्रांसक्रिप्ट कभी नहीं।`)
        : familySent.limited
          ? L(`${familySent.name} was already alerted a few times in the last 10 minutes, so no new message was sent.`, `${familySent.name} को पिछले 10 मिनट में कई बार अलर्ट जा चुका है, इसलिए नया संदेश नहीं भेजा गया।`)
          : L(`Could not reach ${familySent.name} on Telegram. You can share the link yourself. It has a short summary only, no transcript, and expires in 24 hours.`, `${familySent.name} तक टेलीग्राम से नहीं पहुँच सके। आप लिंक खुद भेज सकते हैं। इसमें सिर्फ़ संक्षिप्त सारांश है, ट्रांसक्रिप्ट नहीं, और 24 घंटे में खत्म हो जाएगा।`)}</p>
      {!familySent.sent && <div className="row"><a className="btn sm" href={share} target="_blank" rel="noreferrer">{L("Share on WhatsApp", "WhatsApp पर भेजें")}</a><button className="btn sm" onClick={() => navigator.clipboard.writeText(familySent.link)}>{L("Copy link", "लिंक कॉपी करें")}</button></div>}
    </>;
  }
  if (contacts && !ready.length) return <><p className="muted">{L("No contact has opted in yet. Alerts only go to people who agreed.", "अभी किसी संपर्क ने सहमति नहीं दी। अलर्ट केवल सहमत लोगों को जाते हैं।")}</p><button className="btn" onClick={() => go("family")}>{L("Manage contacts", "संपर्क प्रबंधित करें")}</button></>;
  return <><Err>{err}</Err><p className="muted">{auto ? L("A Telegram alert will go to your trusted contact when the alert fires.", "अलर्ट बजते ही आपके भरोसेमंद संपर्क को टेलीग्राम पर संदेश जाएगा।") : L("Sends a short Telegram message to a contact who agreed to receive it. Never the full transcript.", "जिसने सहमति दी है उसे टेलीग्राम पर संक्षिप्त संदेश भेजता है, पूरा ट्रांसक्रिप्ट कभी नहीं।")}</p>
    {!auto && <div className="row">{ready.map((c) => <button key={c.id} className="btn dark" disabled={!snap} onClick={() => send(c)}>{L("Alert", "अलर्ट")} {c.name}</button>)}</div>}</>;
}

/* ---------- Family contacts: opt-in happens when the contact taps Start on the Telegram link ---------- */
export function Family({ L, user }) {
  const [list, setList] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(null);
  const load = () => api("/api/contacts", { token: user.token }).then(setList).catch((e) => setErr(e.message));
  useEffect(() => { if (user) load(); /* eslint-disable-next-line */ }, [user]);
  useEffect(() => {                                   // refresh while someone is still to opt in, so the badge turns green by itself
    if (!user || !list.some((c) => !c.consented)) return undefined;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line
  }, [user, list]);
  if (!user) return <div className="wrap page"><h1 className="h1">{L("Family contacts", "परिवार के संपर्क")}</h1><Card><p>{L("Sign in to add trusted contacts.", "भरोसेमंद संपर्क जोड़ने के लिए साइन इन करें।")}</p><button className="btn dark" onClick={() => go("signin")}>{L("Sign in", "साइन इन")}</button></Card></div>;
  async function add(e) { e.preventDefault(); setErr(""); try { await api("/api/contacts", { method: "POST", token: user.token, body: { name, phone } }); setName(""); setPhone(""); load(); } catch (x) { setErr(x.message); } }
  const del = (id) => api(`/api/contacts/${id}`, { method: "DELETE", token: user.token }).then(load);
  const copy = (c, text) => { navigator.clipboard.writeText(text); setCopied(c.id); };
  return <div className="wrap page"><h1 className="h1">{L("Family contacts", "परिवार के संपर्क")}</h1>
    <p className="lead">{L("Alerts go to a contact’s Telegram, and only after they agree. Send each person their link; they agree by tapping Start in Telegram, and can stop any time by sending /stop.", "अलर्ट संपर्क के टेलीग्राम पर जाते हैं, और सिर्फ़ उनकी सहमति के बाद। हर व्यक्ति को उसका लिंक भेजें; वे टेलीग्राम में Start दबाकर सहमति देते हैं और कभी भी /stop भेजकर रोक सकते हैं।")}</p>
    <div className="cols"><Card title={L("Add a contact", "संपर्क जोड़ें")}><Err>{err}</Err>
      <form onSubmit={add} className="form"><label className="lbl" htmlFor="cn">{L("Name", "नाम")}</label><input id="cn" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        <label className="lbl" htmlFor="cp">{L("Phone", "फोन")}</label><input id="cp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" required pattern="[0-9+ ()\-]{5,20}" />
        <button className="btn primary">{L("Add contact", "संपर्क जोड़ें")}</button></form></Card>
      <Card title={L("Your contacts", "आपके संपर्क")}>{list.length === 0 && <p className="muted">{L("No contacts yet.", "अभी कोई संपर्क नहीं।")}</p>}
        {list.map((c) => <div className="contact" key={c.id}><div><b>{c.name}</b> <span className="muted">{c.phone}</span><br />
          <span className={`chip ${c.consented ? "ok" : ""}`}>{c.consented ? (c.telegram ? L("Opted in · Telegram", "सहमत · टेलीग्राम") : L("Opted in", "सहमत")) : L("Waiting for opt-in", "सहमति की प्रतीक्षा")}</span></div>
          <div className="row">
            {!c.consented && c.tg_link && <button className="btn sm" onClick={() => copy(c, c.tg_link)}>{copied === c.id ? L("Copied", "कॉपी हुआ") : L("Copy Telegram link", "टेलीग्राम लिंक कॉपी करें")}</button>}
            {!c.consented && !c.tg_link && c.consent_token && <button className="btn sm" onClick={() => copy(c, `${window.location.origin}/#/consent/${c.consent_token}`)}>{copied === c.id ? L("Copied", "कॉपी हुआ") : L("Copy opt-in link", "सहमति लिंक कॉपी करें")}</button>}
            <button className="btn sm" onClick={() => del(c.id)}>{L("Remove", "हटाएं")}</button></div></div>)}
        {list.some((c) => !c.consented && !c.tg_link) && <p className="note">{L("Telegram is not set up on the server, so the older web opt-in link is shown. See the README to enable Telegram.", "सर्वर पर टेलीग्राम सेट नहीं है, इसलिए पुराना वेब सहमति लिंक दिख रहा है। टेलीग्राम चालू करने के लिए README देखें।")}</p>}</Card></div></div>;
}