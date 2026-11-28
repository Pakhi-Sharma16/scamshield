"""Speech-to-text style text: lowercase, no punctuation, and recognition errors.
Used by the dataset generator and by the noise-robustness test (feature 2)."""
import random
import re

CONFUSIONS = {
    "arrest": ["arrst", "arest"], "police": ["polise", "polis"], "transfer": ["transferr", "transfar"],
    "officer": ["ofiser", "officr"], "customs": ["kustoms", "custum"], "verification": ["verifikation", "verificaton"],
    "inspector": ["inspektor", "inspecter"], "confidential": ["confidencial", "confidentail"],
    "batana": ["bataana", "batanaa"], "digital": ["digitl", "digtal"], "parcel": ["parsel", "parcell"],
    "otp": ["o t p", "o.t.p"], "account": ["acount", "akount"], "deposit": ["deposite", "depozit"],
    "giraftar": ["giraftaar", "giraftr"], "warrant": ["warant", "worrant"], "illegal": ["ilegal", "illgal"],
}


def to_asr(text: str, rate: float = 0.04, rng: random.Random = None) -> str:
    rng = rng or random.Random(0)
    words = re.sub(r"[.,?!;:\"]", " ", text.lower()).split()
    out = []
    for w in words:
        r = rng.random()
        if r < rate * 0.3:
            continue                                   # dropped word
        if r < rate and w in CONFUSIONS:
            out.append(rng.choice(CONFUSIONS[w]))      # known recognition error
        elif r < rate * 1.5 and len(w) >= 5:
            i = rng.randrange(1, len(w) - 1)           # random typo: swap two letters
            out.append(w[:i] + w[i + 1] + w[i] + w[i + 2:])
        else:
            out.append(w)
    return " ".join(out)
