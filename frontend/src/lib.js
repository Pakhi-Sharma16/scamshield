export const STAGES = [
  { id: "hook", label: "Hook" },
  { id: "authority", label: "Authority" },
  { id: "fear", label: "Fear" },
  { id: "secrecy", label: "Secrecy" },
  { id: "payment", label: "Payment ask" },
];

export const LEVELS = {
  safe: { name: "No strong scam signals", tone: "ok" },
  suspicious: { name: "Suspicious", tone: "warn" },
  likely_scam: { name: "Likely scam", tone: "bad" },
};

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Split text into parts so matched phrases can be highlighted. Matching ignores case.
export function highlight(text, phrases) {
  const ps = [...new Set((phrases || []).filter((p) => p && p.trim().length > 2))].sort((a, b) => b.length - a.length);
  if (!ps.length) return [{ t: text, hit: false }];
  const re = new RegExp("(" + ps.map(esc).join("|") + ")", "gi");
  return text.split(re).map((t, i) => ({ t, hit: i % 2 === 1 })).filter((x) => x.t !== "");
}

const DESCRIBE = {
  hook: "mentioned a parcel, KYC or similar pretext",
  authority_impersonation: "claimed to be an official (police, a government agency or a bank)",
  threat: "threatened me with arrest, a case or blocking of my account or number",
  video_call_hold: "said I was under \"digital arrest\" or had to stay on a video call",
  urgency: "pressured me to act immediately",
  isolation: "told me not to tell anyone",
  payment_demand: "asked me to transfer money",
  otp_request: "asked for my OTP or PIN",
  screen_share: "asked me to install an app or share my screen",
};

export function complaintText(flags) {
  const parts = (flags || []).map((f) => DESCRIBE[f.id]).filter(Boolean);
  const what = parts.length ? parts.join("; ") : "[describe what the caller said]";
  return (
    `On [date] at [time] I received a phone call from [caller's number]. During the call, the person ${what}. ` +
    `[Say whether you sent any money or shared any OTP or personal details.] ` +
    `This summary was prepared with the help of an automatic detector and may contain errors.`
  );
}
