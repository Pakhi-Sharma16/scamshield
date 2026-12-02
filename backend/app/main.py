import os
import re
import threading
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import speech, store, telegram
from .detector import analyze
from .normalize import _fix_fuzzy

_ML = None
if os.environ.get("SCAMSHIELD_MODEL"):            # e.g. set SCAMSHIELD_MODEL=models/icfd_tfidf.joblib
    from .mlcheck import MLCheck
    _ML = MLCheck(os.environ["SCAMSHIELD_MODEL"])
_THRESHOLD = float(os.environ.get("SCAMSHIELD_THRESHOLD", "0.8"))

app = FastAPI(title="ScamShield")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST", "DELETE"], allow_headers=["Content-Type", "Authorization"])


MAX_AUDIO_BYTES = 3_000_000      # one 5-second chunk is only about 40 KB


@app.on_event("startup")
def _warm_up_speech():
    """Start loading the local speech model in the background (the first run downloads it)."""
    if speech.available():
        threading.Thread(target=speech.load, daemon=True).start()
    telegram.start_poller(store.bind_telegram, store.unlink_telegram)


@app.exception_handler(store.StoreError)
async def _store_error(_req, exc: store.StoreError):
    return JSONResponse(status_code=exc.status, content={"detail": exc.message})


def client_ip(request: Request) -> str:
    """The address rate limits are counted against.
    Behind a hosting proxy (Render, Railway, Vercel) every request appears to come from the proxy, so set
    SCAMSHIELD_TRUST_PROXY=1 there. The LAST X-Forwarded-For entry is the one the proxy itself added;
    earlier entries can be forged by the client, so they are ignored."""
    if os.environ.get("SCAMSHIELD_TRUST_PROXY") == "1":
        fwd = request.headers.get("x-forwarded-for")
        if fwd:
            return fwd.split(",")[-1].strip()
    return request.client.host if request.client else "?"


def limit(group: str, n: int):
    def dep(request: Request):
        if not store.RATE.allow(f"{group}:{client_ip(request)}", n):
            raise HTTPException(429, "Too many requests. Please wait a minute and try again.")
    return dep


def current_user(authorization: Optional[str] = Header(default=None)) -> int:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Please sign in.")
    uid = store.read_jwt(authorization[7:].strip())
    if uid is None:
        raise HTTPException(401, "Your session has expired. Please sign in again.")
    return uid


# ---------------------------------------------------------------- detector
class AnalyzeRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=20000)


def cleaned_pairs(text: str) -> list:
    """Words the clean-up step corrected (e.g. a speech-to-text typo of 'arrest'), for display."""
    out = []
    for w in sorted(set(re.findall(r"[a-z]{5,}", text.lower()))):
        fixed = _fix_fuzzy(w)
        if fixed != w:
            out.append({"from": w, "to": fixed})
    return out[:10]


@app.get("/health")
def health():
    return {"status": "ok", "classifier": _ML is not None, "threshold": _THRESHOLD if _ML is not None else None,
            "speech": speech.status(), "telegram": telegram.enabled(), "telegram_missing": telegram.missing()}


@app.post("/analyze", dependencies=[Depends(limit("analyze", 120))])
def analyze_endpoint(req: AnalyzeRequest):
    result = analyze(req.transcript, _ML, _THRESHOLD)
    result["cleaned"] = cleaned_pairs(req.transcript)
    return result


# ---------------------------------------------------------------- local speech-to-text
@app.post("/transcribe", dependencies=[Depends(limit("transcribe", 60))])
async def transcribe_endpoint(request: Request, lang: str = "en"):
    """Turn one short audio chunk (sent as the raw request body) into text, locally."""
    if lang not in ("en", "hinglish"):
        raise HTTPException(status_code=422, detail="lang must be 'en' or 'hinglish'")
    if not request.headers.get("content-type", "").startswith(("audio/", "video/webm", "application/octet-stream")):
        raise HTTPException(status_code=415, detail="send audio as the request body")
    if int(request.headers.get("content-length") or 0) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="audio chunk too large")
    data = await request.body()
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="audio chunk too large")
    if len(data) < 500:
        return {"text": ""}
    st = speech.status()
    if not st["available"]:
        raise HTTPException(status_code=501, detail="speech-to-text is not installed (pip install faster-whisper)")
    if not st["ready"]:
        raise HTTPException(status_code=503, detail="speech model is still loading")
    try:
        text = await run_in_threadpool(speech.transcribe, data, lang)
    except Exception:
        raise HTTPException(status_code=422, detail="could not read this audio")
    return {"text": text}


# ---------------------------------------------------------------- auth
class Credentials(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=128)


@app.post("/api/auth/register", dependencies=[Depends(limit("auth", 10))])
def register(body: Credentials):
    return store.register(body.email, body.password)


@app.post("/api/auth/login", dependencies=[Depends(limit("auth", 10))])
def login(body: Credentials):
    return store.login(body.email, body.password)


# ---------------------------------------------------------------- contacts and consent
class ContactIn(BaseModel):
    name: str = Field(max_length=60)
    phone: str = Field(max_length=20)


@app.get("/api/contacts", dependencies=[Depends(limit("api", 60))])
def contacts(uid: int = Depends(current_user)):
    rows = store.list_contacts(uid)
    for r in rows:
        code = r.pop("tg_code", None)
        r["tg_link"] = telegram.link_for(code) if code and telegram.enabled() else None
    return rows


@app.post("/api/contacts", dependencies=[Depends(limit("api", 60))])
def add_contact(body: ContactIn, uid: int = Depends(current_user)):
    return store.add_contact(uid, body.name, body.phone)


@app.delete("/api/contacts/{contact_id}", dependencies=[Depends(limit("api", 60))])
def delete_contact(contact_id: int, uid: int = Depends(current_user)):
    return store.delete_contact(uid, contact_id)


@app.post("/api/consent/{token}", dependencies=[Depends(limit("consent", 20))])
def consent(token: str):
    return store.give_consent(token)


# ---------------------------------------------------------------- family alerts
class AlertIn(BaseModel):
    contact_id: int
    level: str = Field(pattern="^(safe|suspicious|likely_scam)$")
    score: int = Field(ge=0, le=100)
    stage: Optional[str] = Field(default=None, max_length=20)
    labels: List[str] = Field(default_factory=list, max_length=12)


@app.post("/api/alerts", dependencies=[Depends(limit("api", 60))])
def make_alert(body: AlertIn, uid: int = Depends(current_user)):
    labels = [l[:80] for l in body.labels]
    r = store.make_alert(uid, body.contact_id, body.level, body.score, body.stage, labels)
    chat, who, cid = r.pop("_chat"), r.pop("_who"), r.pop("_cid")
    r["sent"], r["limited"] = False, False
    if chat and telegram.enabled():
        if store.RATE.allow(f"tg:{cid}", 3, 600):          # at most 3 Telegram messages per contact per 10 minutes
            base = os.environ.get("SCAMSHIELD_PUBLIC_URL", "").rstrip("/")
            url = f"{base}/#/alert/{r['token']}" if base else ""
            r["sent"] = telegram.send(chat, telegram.alert_text(who, body.level, body.score, body.stage, labels, url))
        else:
            r["limited"] = True
    return r


@app.get("/api/alerts/{token}", dependencies=[Depends(limit("consent", 20))])
def read_alert(token: str):
    return store.read_alert(token)


# ---------------------------------------------------------------- tamper-evident log
class LogIn(BaseModel):
    event: str = Field(max_length=30)
    label: str = Field(default="", max_length=120)


@app.get("/api/log", dependencies=[Depends(limit("api", 60))])
def get_log(uid: int = Depends(current_user)):
    return store.read_log(uid)


@app.post("/api/log", dependencies=[Depends(limit("log", 120))])
def post_log(body: LogIn, uid: int = Depends(current_user)):
    return store.append_log(uid, body.event, body.label)


@app.get("/api/log/verify", dependencies=[Depends(limit("api", 60))])
def verify_log(uid: int = Depends(current_user)):
    return store.verify_log(uid)


# ---------------------------------------------------------------- encrypted reports
class ReportIn(BaseModel):
    level: str = Field(pattern="^(safe|suspicious|likely_scam)$")
    score: int = Field(ge=0, le=100)
    labels: List[str] = Field(default_factory=list, max_length=12)
    complaint: str = Field(default="", max_length=4000)
    timeline: List[dict] = Field(default_factory=list, max_length=30)


@app.get("/api/reports", dependencies=[Depends(limit("api", 60))])
def get_reports(uid: int = Depends(current_user)):
    return store.list_reports(uid)


@app.post("/api/reports", dependencies=[Depends(limit("api", 60))])
def post_report(body: ReportIn, uid: int = Depends(current_user)):
    return store.save_report(uid, body.model_dump())