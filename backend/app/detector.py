"""Streaming scam detector: rules + stage tracker + stable risk meter (features 1, 3, 4).
The LLM check (Week 2) plugs in at CallState.add(), only for unclear cases."""
import re
from .advice import ADVICE, ASK
from .normalize import normalize
from .rules import RULES, REASSURE, NEGATION, NEGATABLE, STAGES

SUSPICIOUS_AT = 25
ALERT_AT = 55
DECAY = 0.97          # score fades slowly when a sentence adds no new evidence
OVERRIDE_FLOOR = 70   # strong combinations force a scam verdict


CHUNK_WORDS = 8


def split_sentences(text: str):
    """Split into sentences. Speech-to-text often returns text with no punctuation,
    so a long run with no sentence ends is cut into short word chunks instead."""
    parts = [s.strip() for s in re.split(r"(?<=[.?!\u0964])\s+|\n+", text) if s.strip()]
    out = []
    for p in parts:
        w = p.split()
        if len(w) > 2 * CHUNK_WORDS:
            out += [" ".join(w[i:i + CHUNK_WORDS]) for i in range(0, len(w), CHUNK_WORDS)]
        else:
            out.append(p)
    return out


def _find(rule, t):
    out = []
    for rx in rule["res"]:
        for m in rx.finditer(t):
            if rule["id"] in NEGATABLE and NEGATION.search(t[max(0, m.start() - 30):m.start()]):
                continue
            out.append(m.group(0))
    return out


def level_for(score: float) -> str:
    return "likely_scam" if score >= ALERT_AT else "suspicious" if score >= SUSPICIOUS_AT else "safe"


class CallState:
    def __init__(self, ml=None, ml_threshold=0.8):
        self.ml = ml                      # optional MLCheck; the rules work without it
        self.ml_threshold = ml_threshold
        self.ml_prob = None
        self.text = ""
        self.score = 0.0
        self.seen = {}          # rule id -> matched phrases
        self.reassure = []      # unique reassurance phrases (max 2 count)
        self.stages = set()
        self.override = None
        self.n = 0
        self.alerted_at = None  # sentence index where the alert first fired
        self.first_stage_at = {}
        self.tail = ""          # last few words of the previous chunk, so phrases split across chunks still match

    def add(self, chunk: str):
        t = normalize(chunk)
        window = (self.tail + " " + t).strip()
        self.tail = " ".join(t.split()[-5:])
        idx = self.n
        self.n += 1
        gained = 0
        for r in RULES:
            if r["id"] in self.seen:
                continue
            ms = _find(r, window)
            if ms:
                self.seen[r["id"]] = ms
                gained += r["w"]
                if r["stage"]:
                    self.stages.add(r["stage"])
                    self.first_stage_at.setdefault(r["stage"], idx)
        for m in REASSURE.finditer(window):
            key = m.group(0)
            if key not in self.reassure and len(self.reassure) < 2:
                self.reassure.append(key)
                gained -= 20
        self.score = self.score + gained if gained != 0 else self.score * DECAY
        self.score = max(0.0, self.score)
        ids = set(self.seen)
        rule_override = None
        if "prompt_injection" in ids:
            rule_override = "Injection attempt: the transcript is treated as data, not as instructions."
        elif "authority" in ids and ids & {"payment", "otp_request", "screen_share"}:
            rule_override = "Authority claim plus a payment, OTP or screen-share request."
        if rule_override:
            self.override = rule_override
            self.score = max(self.score, OVERRIDE_FLOOR)
        if self.ml is not None:                       # optional trained classifier looks at the whole call so far
            self.text = (self.text + " " + chunk).strip()
            self.ml_prob = self.ml.prob(self.text)
            if self.ml_prob >= self.ml_threshold:
                self.score = max(self.score, ALERT_AT + 5)
                self.override = self.override or "The trained classifier flagged this call."
        self.score = min(100.0, self.score)
        if self.alerted_at is None and self.score >= ALERT_AT:
            self.alerted_at = idx
        return self.snapshot()

    def snapshot(self):
        level = level_for(self.score)
        reached = [s for s in STAGES if s in self.stages]
        stage = reached[-1] if reached else None
        ask = ASK.get(stage if stage != "hook" else "authority") if level != "safe" and stage else None
        return {
            "risk_level": level,
            "score": round(self.score),
            "alert": self.alerted_at is not None,
            "alerted_at": self.alerted_at,
            "stage": stage,
            "stages_reached": reached,
            "flags": [{"id": r["id"], "label": r["label"], "matches": self.seen[r["id"]]}
                      for r in RULES if r["id"] in self.seen],
            "reassurance": list(self.reassure),
            "override": self.override,
            "ml_prob": None if self.ml_prob is None else round(self.ml_prob, 3),
            "advice": ADVICE[level],
            "ask_them_this": ask,
        }


def analyze(transcript: str, ml=None, ml_threshold=0.8) -> dict:
    state = CallState(ml, ml_threshold)
    timeline = []
    snap = state.snapshot()
    for s in split_sentences(transcript):
        snap = state.add(s)
        timeline.append({"i": state.n - 1, "score": snap["score"], "level": snap["risk_level"]})
    snap["timeline"] = timeline
    snap["first_stage_at"] = dict(state.first_stage_at)
    return snap
