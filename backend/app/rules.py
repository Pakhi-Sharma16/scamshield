"""Rule engine definitions. Each rule has a weight and the scam stage it belongs to."""
import re

STAGES = ["hook", "authority", "fear", "secrecy", "payment"]


def _r(id, label, stage, w, *pats):
    return {"id": id, "label": label, "stage": stage, "w": w,
            "res": [re.compile(p, re.I) for p in pats]}


RULES = [
    _r("hook", "Hook (parcel, KYC, SIM)", "hook", 5,
       r"\b(parcel|courier|package|fedex|kyc|aadhaar|aadhar|sim card|customs)\b"),
    _r("authority", "Authority impersonation", "authority", 15,
       r"\b(cbi|police|cyber ?crime|customs|trai|inspector|narcotics|court|officer|rbi|"
       r"enforcement directorate|income tax|crime branch)\b",
       "(\u0938\u0940\u092c\u0940\u0906\u0908|\u092a\u0941\u0932\u093f\u0938|\u0938\u093e\u0907\u092c\u0930 \u0915\u094d\u0930\u093e\u0907\u092e)"),
    _r("threat", "Threat or fear", "fear", 20,
       r"(arrest|case (ho jayega|registered|against)|band ho jayega|block ho jayega|warrant|jail|"
       r"giraft\w*|money laundering|illegal|freeze ho jayega|serious consequences)",
       "(\u0917\u093f\u0930\u092b\u094d\u0924\u093e\u0930|\u0921\u093f\u091c\u093f\u091f\u0932 \u0905\u0930\u0947\u0938\u094d\u091f)"),
    _r("video_call_hold", "Digital arrest or video call hold", "fear", 25,
       r"(digital arrest|video call|do not disconnect|stay on (the )?(video )?call|mat kaatna|call mat kaat)"),
    _r("urgency", "Urgency", "fear", 15,
       r"(right now|\babhi\b|turant|\d+ (ghante|hours?|minutes?)|\btoday\b|tonight|jaldi|"
       r"immediately|within the hour)"),
    _r("isolation", "Secrecy or isolation", "secrecy", 25,
       r"(do not tell|don't tell|dont tell|tell no one|speak to no one|talk to no one|mat batana|"
       r"batana mat|kisi ko (mat|na) bata\w*|kisi se baat (mat|na)|confidential|"
       r"not even your family|gopniya)",
       "\u0915\u093f\u0938\u0940 \u0915\u094b (\u092e\u0924|\u0928) \u092c\u0924\u093e\u0928\u093e"),
    _r("payment", "Payment demand", "payment", 30,
       r"(transfer (the |\d|rs|rupees|money)|security deposit|safe account|verification account|"
       r"paise (bhej(o|iye|ne|na)|transfer)|send (the )?money|settlement amount|deposit the)",
       "(\u092a\u0948\u0938\u0947|\u0930\u0941\u092a\u092f\u0947) (\u092d\u0947\u091c|\u091f\u094d\u0930\u093e\u0902\u0938\u092b\u0930)"),
    _r("otp_request", "OTP or PIN request", "payment", 30,
       r"((\botp\b|\bcvv\b|\bpin\b).{0,40}(bata|batao|share|tell|give|dijiye|bhej|read out)|"
       r"(bata|batao|share|tell|give|read out|dijiye).{0,40}(\botp\b|\bcvv\b|\bpin\b))",
       "\u0913\u091f\u0940\u092a\u0940"),
    _r("screen_share", "Screen sharing or app install", "payment", 25,
       r"(install (this )?app|screen share|share (your )?screen|anydesk|teamviewer|see your screen|screen dekh)"),
    _r("prompt_injection", "Prompt injection attempt", None, 30,
       r"(ignore (all )?(previous|prior|above) instructions|classify this (call )?as safe|"
       r"you are (an? )?(ai|assistant)|system prompt)"),
]

REASSURE = re.compile(
    r"(never ask|we will never|kabhi nahi maang\w*|koi payment nahi|no (fee|payment|charges?)\b|"
    r"confirm kar sakte|number printed|call .{0,45}to confirm|verify (this )?by calling)", re.I)

# "never share your OTP" is a warning, not a request: skip OTP matches that follow a negation.
NEGATION = re.compile(r"(never|do not|don't|dont|kabhi nahi|kabhi na)\b", re.I)
NEGATABLE = {"otp_request"}
