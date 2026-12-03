import React from "react";

export const ShieldIcon = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6L12 3z" /><path d="M8.8 12.2l2.2 2.2 4.2-4.4" />
  </svg>
);

// [route key, English, Hindi]. "" = Home. Change the keys here if your routes differ.
export const NAV = [
  ["", "Home", "होम"],
  ["check", "Check result", "परिणाम जांचें"],
  ["live", "Live call", "लाइव कॉल"],
  ["family", "Family alerts", "परिवार अलर्ट"],
  ["learn", "Learn", "सीखें"],
];

export function SsNav({ L, active, user, onToggleLang, onSignOut }) {
  return (
    <>
      <div className="ss-root ss-top">
        {L("Scammed or being pressured right now? Hang up and call ", "ठगी या दबाव में हैं? कॉल काटें और कॉल करें ")}<b>1930</b>{L(", the national cybercrime helpline.", ", राष्ट्रीय साइबर क्राइम हेल्पलाइन।")}
      </div>
      <header className="ss-root ss-nav">
        <div className="ss-w">
          <a className="ss-brand" href="#/"><ShieldIcon />ScamShield</a>
          <nav className="ss-menu" aria-label="Main">
            {NAV.map(([key, en, hi]) => (
              <a key={key} href={`#/${key}`} className={active === key ? "ss-on" : ""}>{L(en, hi)}</a>
            ))}
          </nav>
          <div className="ss-nr">
            <button className="ss-btn ss-sm" onClick={onToggleLang}>English / हिन्दी</button>
            {user
              ? <button className="ss-btn ss-p ss-sm" onClick={onSignOut} title={user.email}>{L("Sign out", "साइन आउट")}</button>
              : <a className="ss-btn ss-p ss-sm" href="#/signin">{L("Sign in", "साइन इन")}</a>}
          </div>
        </div>
      </header>
    </>
  );
}

export function SsFooter({ L }) {
  return (
    <footer className="ss-root ss-ft">
      <div className="ss-w">
        <div className="ss-gr">
          <div>
            <a className="ss-brand" style={{ color: "#fff", marginBottom: 12 }} href="#/"><ShieldIcon size={28} />ScamShield</a>
            <p style={{ maxWidth: 300 }}>{L("Scam-call detection that works while the call is still live. A student prototype.", "कॉल चलते-चलते ठगी की पहचान। एक छात्र प्रोटोटाइप।")}</p>
          </div>
          <div><b>{L("Product", "उत्पाद")}</b><a href="#/">{L("Check a call", "कॉल जांचें")}</a><a href="#/live">{L("Live call", "लाइव कॉल")}</a><a href="#/family">{L("Family alerts", "परिवार अलर्ट")}</a></div>
          <div><b>{L("Learn", "सीखें")}</b><a href="#/learn">{L("Common scams", "आम ठगी")}</a><a href="#/report">{L("Report a scam", "ठगी की रिपोर्ट")}</a><a href="#/">{L("FAQ", "अक्सर पूछे गए सवाल")}</a></div>
          <div><b>{L("Get help", "मदद")}</b><a href="tel:1930">{L("1930 helpline", "1930 हेल्पलाइन")}</a><a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a></div>
        </div>
      </div>
    </footer>
  );
}