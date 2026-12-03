import React, { useEffect, useState } from "react";
import { loadUser, saveUser } from "./api.js";
import { useCall } from "./engine.js";
import { Analyze, Live, Report, How, Family, SignIn, AlertView, Consent } from "./pages.jsx";
import Learn from "./Learn.jsx";                
import Home from "./Home.jsx";                  
import { SsNav, SsFooter } from "./Chrome.jsx"; 
import "./home.css";                            
import "./pages-theme.css";                    
const USE_NEW_HOME = true;                   

// Routes live in the URL hash: #/  #/live  #/report  #/how  #/family  #/signin  #/alert/<token>  #/consent/<token>
function parseHash() {
  const h = window.location.hash.replace(/^#\/?/, "");
  const [page, ...rest] = h.split("/");
  return { page: page || "", arg: decodeURIComponent(rest.join("/")) };
}

const NAV = [
  ["", "Analyze", "जांचें"],
  ["how", "How it works", "यह कैसे काम करता है"],
  ["report", "Report a scam", "ठगी की रिपोर्ट"],
  ["family", "Family contacts", "परिवार के संपर्क"],
];

const Logo = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0F5C55" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6L12 3z" /><path d="M8.8 12.2l2.2 2.2 4.2-4.4" />
  </svg>
);

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [lang, setLang] = useState("en");
  const [user, setUserState] = useState(loadUser);
  const call = useCall(user);
  const L = (en, hi) => (lang === "hi" ? hi : en);

  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === "hi" ? "ScamShield | कॉल चलते-चलते स्कैम की पहचान" : "ScamShield | Scams caught while the call is still live";
  }, [lang]);

  const setUser = (u) => { saveUser(u); setUserState(u); };
  const signOut = () => { setUser(null); window.location.hash = "#/"; };

  // Switching language during a microphone call ends it, so the next call listens in the new language.
  function toggleLang() {
    setLang(lang === "en" ? "hi" : "en");
    if (call.phase === "running" && call.source === "mic") call.endCall();
  }

  const { page, arg } = route;
  const isPublic = page === "alert" || page === "consent";   // opened by a family member from a link
  const offline = call.health && call.health.offline;
  const active = page === "live" ? "" : page;

  let view;
  if (page === "alert") view = <AlertView token={arg} />;
  else if (page === "consent") view = <Consent token={arg} />;
  else if (page === "live") view = <Live L={L} lang={lang} user={user} call={call} />;
  else if (page === "report") view = <Report L={L} lang={lang} user={user} call={call} />;
  else if (page === "how") view = <How L={L} />;
  else if (page === "family") view = <Family L={L} user={user} />;
  else if (page === "signin") view = <SignIn L={L} onUser={setUser} />;
  else if (USE_NEW_HOME && page === "learn") view = <Learn L={L} />;                                               // NEW: Learn page
  else if (USE_NEW_HOME && page === "check") view = <Analyze L={L} lang={lang} user={user} call={call} />;   // NEW: old Analyze page lives at #/check
  else if (USE_NEW_HOME && page === "") view = <Home L={L} lang={lang} call={call} />;                        // NEW: home page
  else view = <Analyze L={L} lang={lang} user={user} call={call} />;

  return (
    <div className="app">
      {USE_NEW_HOME && !isPublic && <SsNav L={L} active={page} user={user} onToggleLang={toggleLang} onSignOut={signOut} />}
      {!USE_NEW_HOME && <header className="nav">
        <div className="wrap">
          <a className="brand" href="#/"><Logo />ScamShield</a>
          {!isPublic && (
            <nav className="links" aria-label="Main">
              {NAV.map(([key, en, hi]) => <a key={key} href={`#/${key}`} className={active === key ? "on" : ""}>{L(en, hi)}</a>)}
            </nav>
          )}
          {!isPublic && (
            <div className="nav-r">
              <button className="btn" onClick={toggleLang} aria-label="Switch language">English / हिन्दी</button>
              {user
                ? <><span className="muted small who-in" title={user.email}>{user.email}</span><button className="btn dark" onClick={signOut}>{L("Sign out", "साइन आउट")}</button></>
                : <a className="btn dark" href="#/signin">{L("Sign in", "साइन इन")}</a>}
            </div>
          )}
        </div>
      </header>}
      {offline && !isPublic && (
        <div className="wrap"><div className="err offline">
          <b>{L("The detector is not running. ", "डिटेक्टर चालू नहीं है। ")}</b>
          {L("Start the backend with ", "बैकएंड इस कमांड से चालू करें: ")}<code>uvicorn backend.app.main:app --reload</code>
        </div></div>
      )}
      <main>{view}</main>
      {USE_NEW_HOME && !isPublic && <SsFooter L={L} />}
    </div>
  );
}