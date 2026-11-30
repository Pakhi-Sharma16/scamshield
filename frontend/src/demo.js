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
];
