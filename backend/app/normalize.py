"""Text clean-up: runs before the rules (feature 2: robustness to speech-recognition errors)."""
import re
import unicodedata
from difflib import get_close_matches

_ZERO_WIDTH = dict.fromkeys(map(ord, "\u200b\u200c\u200d\u2060\ufeff"), None)
_HOMOGLYPHS = str.maketrans({"\u0430": "a", "\u0435": "e", "\u043e": "o", "\u0440": "p",
                             "\u0441": "c", "\u0445": "x", "\u0456": "i"})
_SPELLING = [
    (r"\bbata+na\b", "batana"),
    (r"\bgiraft(a+r|aari)\b", "giraftar"),
    (r"\bo\.?t\.?p\b", "otp"),
]
# Words the rules care about. Close misspellings (typical speech-to-text errors) are mapped to them.
VOCAB = ["arrest", "digital", "transfer", "police", "officer", "customs", "confidential",
         "investigation", "warrant", "verification", "inspector", "narcotics", "laundering",
         "deposit", "anydesk", "teamviewer", "parcel", "courier"]
_VOCAB_SET = set(VOCAB)
# Common words that look like vocabulary words but are not (e.g. "customer" is not "customs").
COMMON = {"customer", "customers", "office", "offices", "official", "officials", "digit", "digits",
          "carrier", "carriers", "transport", "partner", "partners"}


def _fix_fuzzy(text: str) -> str:
    def fix(m):
        w = m.group(0)
        if len(w) < 5 or w in _VOCAB_SET or w in COMMON:
            return w
        hit = get_close_matches(w, VOCAB, n=1, cutoff=0.8)
        return hit[0] if hit else w
    return re.sub(r"[a-z]+", fix, text)


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFKC", text).translate(_ZERO_WIDTH).translate(_HOMOGLYPHS)
    t = t.replace("\u2019", "'").replace("\u2018", "'").lower()
    # "o t p" or "c.b.i" spelled out letter by letter -> "otp", "cbi"
    t = re.sub(r"\b(?:[a-z][\s.\-]){2,}[a-z]\b", lambda m: re.sub(r"[\s.\-]", "", m.group(0)), t)
    for pat, rep in _SPELLING:
        t = re.sub(pat, rep, t)
    t = _fix_fuzzy(t)
    return re.sub(r"\s+", " ", t).strip()
