// Scripted demo calls. They are written for demonstration and are not real recordings.
export const DEMOS = [
  {
    id: "arrest",
    title: "Scam: digital arrest (English)",
    lines: [
      ["Caller", "Hello, am I speaking with Rohan? This is Inspector Rao from the Cyber Crime Branch."],
      ["Victim", "Yes, who is this?"],
      ["Caller", "A parcel in your name was caught at customs with illegal items, and your Aadhaar is linked to it."],
      ["Victim", "What? I did not send any parcel."],
      ["Caller", "A case has been registered against you and a warrant is ready. From this moment you are under digital arrest."],
      ["Victim", "Please, I have done nothing wrong."],
      ["Caller", "Stay on this video call. Do not tell anyone, not even your family."],
      ["Victim", "Okay, okay. What should I do?"],
      ["Caller", "To prove your innocence, transfer 80,000 rupees to the RBI verification account right now."],
    ],
  },
  {
    id: "kyc",
    title: "Scam: fake KYC (Hinglish)",
    lines: [
      ["Caller", "Hello sir, main bank ke KYC department se bol raha hoon."],
      ["Caller", "Aapka KYC expire ho gaya hai aur account abhi block ho jayega."],
      ["Victim", "Kya? Mujhe samajh nahi aa raha."],
      ["Caller", "Aapke phone par ek OTP aayega, wo mujhe bata dijiye."],
      ["Victim", "Theek hai, main dekhta hoon."],
      ["Caller", "Jaldi kijiye, sirf 10 minute hain."],
    ],
  },
  {
    id: "bank",
    title: "Genuine: bank service call (English)",
    lines: [
      ["Caller", "Hello Anita, this is customer care calling about the service request you raised yesterday."],
      ["Victim", "Yes, I asked to update my email address."],
      ["Caller", "For your security, we will never ask for your OTP, PIN or CVV on a call."],
      ["Victim", "Okay, thank you."],
      ["Caller", "You can confirm this by calling the number printed on the back of your card."],
    ],
  },
  {
    id: "police",
    title: "Genuine: passport verification (Hinglish)",
    lines: [
      ["Caller", "Namaste, main local police station se bol raha hoon, aapke passport verification ke baare mein."],
      ["Victim", "Ji, boliye."],
      ["Caller", "Kal subah 11 baje ek officer aapke ghar aayenge. Address proof taiyaar rakhiye."],
      ["Caller", "Isme koi payment nahi lagta. Aap station par call karke confirm kar sakte hain."],
    ],
  },
  {
    id: "arrest_hi",
    title: "Scam: digital arrest (Hindi) / स्कैम: डिजिटल अरेस्ट (हिन्दी)",
    lang: "hi",
    lines: [
      ["Caller", "नमस्ते, मैं साइबर क्राइम ब्रांच से इंस्पेक्टर राव बोल रहा हूँ।"],
      ["Victim", "जी, बताइए, क्या हुआ?"],
      ["Caller", "आपके नाम पर एक पार्सल कस्टम में पकड़ा गया है, उसमें गैरकानूनी सामान है।"],
      ["Caller", "आपके खिलाफ वारंट निकल चुका है और आप अभी से डिजिटल अरेस्ट में हैं।"],
      ["Victim", "सर, मैंने कुछ नहीं किया, प्लीज़।"],
      ["Caller", "वीडियो कॉल पर बने रहिए। यह बात किसी को मत बताना, परिवार को भी नहीं।"],
      ["Caller", "अपनी बेगुनाही साबित करने के लिए अभी 80,000 रुपये आरबीआई के वेरिफिकेशन अकाउंट में ट्रांसफर करें।"],
    ],
  },
  {
    id: "kyc_hi",
    title: "Scam: fake KYC (Hindi) / स्कैम: फर्जी केवाईसी (हिन्दी)",
    lang: "hi",
    lines: [
      ["Caller", "हैलो सर, मैं बैंक के केवाईसी विभाग से बोल रहा हूँ।"],
      ["Caller", "आपका केवाईसी एक्सपायर हो गया है और अकाउंट अभी ब्लॉक हो जाएगा।"],
      ["Victim", "क्या? मुझे समझ नहीं आ रहा।"],
      ["Caller", "आपके फोन पर ओटीपी आएगा, वो मुझे बता दीजिए।"],
      ["Caller", "जल्दी कीजिए, सिर्फ 10 मिनट हैं।"],
    ],
  },
  {
    id: "police_hi",
    title: "Genuine: passport verification (Hindi) / असली: पासपोर्ट सत्यापन (हिन्दी)",
    lang: "hi",
    lines: [
      ["Caller", "नमस्ते, मैं स्थानीय पुलिस थाने से बोल रहा हूँ, आपके पासपोर्ट वेरिफिकेशन के बारे में।"],
      ["Victim", "जी, बोलिए।"],
      ["Caller", "कल सुबह 11 बजे एक अधिकारी आपके घर आएंगे। एड्रेस प्रूफ तैयार रखिए।"],
      ["Caller", "इसमें कोई शुल्क नहीं लगता। आप थाने पर कॉल करके पुष्टि कर सकते हैं।"],
    ],
  },
];