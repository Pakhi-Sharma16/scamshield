"""Rule engine definitions. Each rule has a weight and the scam stage it belongs to.
Patterns cover English, Hinglish (Latin script) and Hindi (Devanagari script)."""
import re

STAGES = ["hook", "authority", "fear", "secrecy", "payment"]

# Python's \b does not work next to Devanagari vowel signs, so Hindi words use these instead.
_S = r"(?<![\u0900-\u097F])"   # not preceded by a Devanagari character
_E = r"(?![\u0900-\u097F])"    # not followed by a Devanagari character


def _r(id, label, stage, w, *pats):
    return {"id": id, "label": label, "stage": stage, "w": w,
            "res": [re.compile(p, re.I) for p in pats]}


RULES = [
    _r("hook", "Hook (parcel, KYC, SIM)", "hook", 5,
       r"\b(parcel|courier|package|fedex|kyc|aadhaar|aadhar|sim card|customs)\b",
       _S + r"(पार्सल|कूरियर|पैकेट|केवाईसी|केवाइसी|के वाई सी|आधार|सिम कार्ड|सिम|कस्टम)"),
    _r("authority", "Authority impersonation", "authority", 15,
       r"\b(cbi|police|cyber ?crime|customs|trai|inspector|narcotics|court|officer|rbi|"
       r"enforcement directorate|income tax|crime branch)\b",
       r"(सीबीआई|सी बी आई|पुलिस|साइबर क्राइम|साइबर सेल|क्राइम ब्रांच|इंस्पेक्टर|इन्स्पेक्टर|नारकोटिक्स|"
       r"आरबीआई|आर बी आई|ट्राई|कोर्ट|न्यायालय|अधिकारी|आयकर|प्रवर्तन निदेशालय|ईडी|एनसीबी)"),
    _r("threat", "Threat or fear", "fear", 20,
       r"(arrest|case (ho jayega|registered|against)|band ho jayega|block ho jayega|warrant|jail|"
       r"giraft\w*|money laundering|illegal|freeze ho jayega|serious consequences)",
       r"(गिरफ्तार|गिरफ़्तार|डिजिटल अरेस्ट|अरेस्ट|वारंट|जेल|केस दर्ज|मुकदमा|मनी लॉन्ड्रिंग|मनी लांड्रिंग|"
       r"अवैध|गैरकानूनी|बंद हो जाएगा|ब्लॉक हो जाएगा|ब्लॉक कर दिया जाएगा|फ्रीज|गंभीर परिणाम|कानूनी कार्रवाई)"),
    _r("video_call_hold", "Digital arrest or video call hold", "fear", 25,
       r"(digital arrest|video call|do not disconnect|stay on (the )?(video )?call|mat kaatna|call mat kaat)",
       r"(डिजिटल अरेस्ट|वीडियो कॉल|(कॉल|फोन|फ़ोन|लाइन) (मत|ना|न) (काट|रख|डिस्कनेक्ट)\w*|"
       r"(कॉल|लाइन) पर बने रहिए|कैमरा चालू)"),
    _r("urgency", "Urgency", "fear", 15,
       r"(right now|\babhi\b|turant|\d+ (ghante|hours?|minutes?)|\btoday\b|tonight|jaldi|"
       r"immediately|within the hour)",
       _S + r"(अभी|तुरंत|फौरन|फ़ौरन|जल्दी|आज ही|आज रात|इसी वक्त|इसी समय|\d+ (घंटे|घण्टे|मिनट))",
       _S + r"आज" + _E),
    _r("isolation", "Secrecy or isolation", "secrecy", 25,
       r"(do not tell|don't tell|dont tell|tell no one|speak to no one|talk to no one|mat batana|"
       r"batana mat|kisi ko (mat|na) bata\w*|kisi se baat (mat|na)|confidential|"
       r"not even your family|gopniya)",
       r"(?<!ओटीपी )(?<!पिन )(?<!सीवीवी )(?<!पासवर्ड )(किसी को (भी )?(मत|न|ना) बता\w*|किसी (से|को) बात (मत|न|ना)|किसी से (कुछ )?(मत|न|ना) कह\w*|"
       r"परिवार (को|से) (भी )?(नहीं|मत|न)|घरवालों (को|से) (भी )?(नहीं|मत|न)|"
       r"गोपनीय|गुप्त रखिए|गुप्त रखें|राज़ रखिए|राज रखिए)"),
    _r("payment", "Payment demand", "payment", 30,
       r"(transfer (the |\d|rs|rupees|money)|security deposit|safe account|verification account|"
       r"paise (bhej(o|iye|ne|na)|transfer)|send (the )?money|settlement amount|deposit the)",
       r"((पैसे|पैसा|रुपये|रुपए|रकम|राशि|धनराशि)\s?(\S+\s){0,3}?(भेज|ट्रांसफर|जमा)\w*|"
       r"(ट्रांसफर|जमा) (कर|कीजिए|करें|करो|कराइए)\w*|सुरक्षित खाता|सेफ अकाउंट|वेरिफिकेशन अकाउंट|"
       r"सिक्योरिटी डिपॉजिट|सत्यापन खाता|जुर्माना भर\w*)"),
    _r("otp_request", "OTP or PIN request", "payment", 30,
       r"((\botp\b|\bcvv\b|\bpin\b).{0,40}(bata|batao|share|tell|give|dijiye|bhej|read out)|"
       r"(bata|batao|share|tell|give|read out|dijiye).{0,40}(\botp\b|\bcvv\b|\bpin\b))",
       # Devanagari: the tempered dot stops the match when a negation ("मत", "न", "नहीं") sits in between,
       # so "ओटीपी किसी को मत बताइए" (a warning) is not treated as a request.
       r"(ओटीपी|ओ टी पी|ओ\.टी\.पी|वन टाइम पासवर्ड|सीवीवी|पिन|पासवर्ड)(?:(?!मत|नहीं|\sन\s|\sना\s).){0,40}"
       r"(बता|बोल|दीजिए|दीजिये|दे दो|दे दीजिए|शेयर|भेज|पढ़|पढ|नोट)",
       r"(बता|बोल|दीजिए|दीजिये|शेयर|भेज|पढ़कर|पढ़ दीजिए)(?:(?!मत|नहीं).){0,40}(ओटीपी|ओ टी पी|सीवीवी|पिन)"),
    _r("screen_share", "Screen sharing or app install", "payment", 25,
       r"(install (this )?app|screen share|share (your )?screen|anydesk|teamviewer|see your screen|screen dekh)",
       r"(ऐप (इंस्टॉल|डाउनलोड)|एप (इंस्टॉल|डाउनलोड)|(इंस्टॉल|डाउनलोड) कर\w* (ऐप|एप)|स्क्रीन शेयर|"
       r"एनीडेस्क|एनी डेस्क|टीमव्यूअर|टीम व्यूअर|स्क्रीन दिखा\w*)"),
    _r("prompt_injection", "Prompt injection attempt", None, 30,
       r"(ignore (all )?(previous|prior|above) instructions|classify this (call )?as safe|"
       r"you are (an? )?(ai|assistant)|system prompt)"),
]

REASSURE = re.compile(
    r"(never ask|we will never|kabhi nahi maang\w*|koi payment nahi|no (fee|payment|charges?)\b|"
    r"confirm kar sakte|number printed|call .{0,45}to confirm|verify (this )?by calling|"
    r"कभी नहीं मांगते|कभी नहीं माँगते|कोई शुल्क नहीं|कोई पैसे नहीं|कोई फीस नहीं|"
    r"कॉल करके (पुष्टि|कन्फर्म)|पुष्टि कर सकते हैं|कन्फर्म कर सकते हैं)", re.I)

# "never share your OTP" is a warning, not a request: skip OTP matches that follow a negation.
NEGATION = re.compile(r"(never|do not|don't|dont|kabhi nahi|kabhi na|कभी नहीं|कभी न|कृपया न|मत)(?![\w\u0900-\u097F])", re.I)
NEGATABLE = {"otp_request"}
