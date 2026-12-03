import React from "react";

// Each text is [English, Hindi]
const SCAMS = [
  [["Fake police", "फर्ज़ी पुलिस"], ["Digital arrest", "डिजिटल अरेस्ट"], ["a parcel with illegal items is in your name; stay on the video call.", "आपके नाम पर गैरकानूनी सामान वाला पार्सल है; वीडियो कॉल पर बने रहें।"], ["hang up. No agency arrests anyone over a call.", "कॉल काट दें। कोई एजेंसी कॉल पर गिरफ्तारी नहीं करती।"]],
  [["Fake bank", "फर्ज़ी बैंक"], ["KYC or card blocked", "KYC या कार्ड ब्लॉक"], ["your KYC expired or your account will be blocked; share the OTP.", "आपका KYC खत्म हो गया है या खाता ब्लॉक हो जाएगा; OTP बताइए।"], ["never share an OTP. Call the number on your card.", "OTP कभी न बताएं। कार्ड पर छपे नंबर पर कॉल करें।"]],
  [["Fake telecom", "फर्ज़ी टेलीकॉम"], ["SIM or number disconnected", "SIM या नंबर बंद होना"], ["your number will be cut off in two hours unless you verify.", "दो घंटे में आपका नंबर बंद हो जाएगा, जब तक आप वेरिफाई न करें।"], ["hang up and contact your operator directly.", "कॉल काटें और अपने ऑपरेटर से सीधे संपर्क करें।"]],
];
const STEPS = [
  [["1. Call 1930", "1. 1930 पर कॉल करें"], ["Report the same hour if you can, so banks can try to freeze the money.", "हो सके तो उसी घंटे रिपोर्ट करें, ताकि बैंक पैसा रोकने की कोशिश कर सकें।"]],
  [["2. File at cybercrime.gov.in", "2. cybercrime.gov.in पर शिकायत करें"], ["ScamShield prepares the complaint text from what it heard.", "जो सुना गया उससे ScamShield शिकायत का टेक्स्ट तैयार करता है।"]],
  [["3. Tell your bank", "3. अपने बैंक को बताएं"], ["Ask them to block cards and note the transaction numbers.", "कार्ड ब्लॉक करने को कहें और ट्रांज़ैक्शन नंबर नोट कर लें।"]],
];

export default function Learn({ L }) {
  const t = (p) => L(p[0], p[1]);
  return (
    <div className="ss-root">
      <div className="ss-ph1"><div className="ss-w">
        <h1>{L("Common scam calls in India", "भारत में आम ठगी वाली कॉल")}</h1>
        <p>{L("Know the script and you will spot it in the first minute.", "स्क्रिप्ट पहचान लें तो पहले ही मिनट में ठगी समझ आ जाएगी।")}</p>
      </div></div>
      <div className="ss-w ss-body">
        <div className="ss-g3">
          {SCAMS.map(([tag, h, say, d]) => (
            <div className="ss-cd" key={h[0]}>
              <span className="ss-tag">{t(tag)}</span><h3>{t(h)}</h3>
              <p><b>{L("They say:", "वे कहते हैं:")}</b> {t(say)}</p>
              <p style={{ marginTop: 10 }}><b>{L("Do:", "आप करें:")}</b> {t(d)}</p>
            </div>))}
        </div>
        <div className="ss-sh" style={{ marginTop: 56 }}><h2>{L("If you were ", "अगर आपके साथ ")}<em>{L("scammed", "ठगी हुई")}</em></h2></div>
        <div className="ss-g3">
          {STEPS.map(([h, p]) => (<div className="ss-cd" key={h[0]}><h3>{t(h)}</h3><p>{t(p)}</p></div>))}
        </div>
      </div>
    </div>
  );
}