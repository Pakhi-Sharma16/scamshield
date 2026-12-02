"""Accounts, encrypted storage, signed links and a tamper-evident log.

Standard library plus `cryptography` (AES-256-GCM). Argon2 is used for passwords when
`argon2-cffi` is installed, otherwise scrypt (also memory-hard) is used.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
import time
from collections import defaultdict, deque
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from . import guard

try:  # optional, preferred
    from argon2 import PasswordHasher
    from argon2.exceptions import InvalidHashError, VerifyMismatchError
    _PH = PasswordHasher()
except Exception:  # pragma: no cover
    _PH = None

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("SCAMSHIELD_DATA", ROOT / ".data"))
SESSION_SECONDS = 8 * 3600
ALERT_SECONDS = 24 * 3600
CONSENT_SECONDS = 7 * 24 * 3600
EVENTS = {"call_started", "stage_flagged", "alert_fired", "call_ended", "report_saved", "family_alert_sent"}
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$")
PHONE_RE = re.compile(r"^[0-9+ ()\-]{5,20}$")


class StoreError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


# ---------------------------------------------------------------- keys
def _master() -> bytes:
    env = os.environ.get("SCAMSHIELD_SECRET")
    if env:
        return hashlib.sha256(env.encode()).digest()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    f = DATA_DIR / "secret.key"
    if not f.exists():
        f.write_text(secrets.token_hex(32))
        try:
            os.chmod(f, 0o600)
        except OSError:
            pass
    return bytes.fromhex(f.read_text().strip())


_MASTER = _master()
_sub = lambda name: hmac.new(_MASTER, name.encode(), hashlib.sha256).digest()  # noqa: E731
_K_JWT, _K_LINK, _K_AES = _sub("jwt"), _sub("link"), _sub("aes")


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


# ---------------------------------------------------------------- passwords
def hash_password(pw: str) -> str:
    if _PH:
        return _PH.hash(pw)
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(pw.encode(), salt=salt, n=2 ** 14, r=8, p=1, dklen=32)
    return f"scrypt${_b64(salt)}${_b64(dk)}"


def verify_password(pw: str, stored: str) -> bool:
    try:
        if stored.startswith("scrypt$"):
            _, s, d = stored.split("$")
            dk = hashlib.scrypt(pw.encode(), salt=_unb64(s), n=2 ** 14, r=8, p=1, dklen=32)
            return hmac.compare_digest(dk, _unb64(d))
        if _PH:
            return _PH.verify(stored, pw)
    except Exception:
        return False
    return False


_DUMMY = hash_password("not-a-real-password")  # so unknown emails cost the same time as wrong passwords


# ---------------------------------------------------------------- tokens
def make_jwt(user_id: int, ttl: int = SESSION_SECONDS) -> str:
    h = _b64(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    p = _b64(json.dumps({"sub": user_id, "exp": int(time.time()) + ttl}, separators=(",", ":")).encode())
    sig = _b64(hmac.new(_K_JWT, f"{h}.{p}".encode(), hashlib.sha256).digest())
    return f"{h}.{p}.{sig}"


def read_jwt(token: str):
    try:
        h, p, s = token.split(".")
        good = hmac.new(_K_JWT, f"{h}.{p}".encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(good, _unb64(s)):
            return None
        if json.loads(_unb64(h)).get("alg") != "HS256":
            return None
        body = json.loads(_unb64(p))
        return int(body["sub"]) if body["exp"] > time.time() else None
    except Exception:
        return None


def sign_link(purpose: str, payload: dict, ttl: int) -> str:
    body = _b64(json.dumps({**payload, "exp": int(time.time()) + ttl}, separators=(",", ":")).encode())
    sig = _b64(hmac.new(_K_LINK, f"{purpose}.{body}".encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def read_link(purpose: str, token: str):
    try:
        body, sig = token.split(".")
        good = hmac.new(_K_LINK, f"{purpose}.{body}".encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(good, _unb64(sig)):
            return None
        data = json.loads(_unb64(body))
        return data if data["exp"] > time.time() else None
    except Exception:
        return None


# ---------------------------------------------------------------- encryption (AES-256-GCM)
def encrypt(text: str, aad: str) -> str:
    nonce = secrets.token_bytes(12)
    return _b64(nonce + AESGCM(_K_AES).encrypt(nonce, text.encode(), aad.encode()))


def decrypt(blob: str, aad: str) -> str:
    raw = _unb64(blob)
    return AESGCM(_K_AES).decrypt(raw[:12], raw[12:], aad.encode()).decode()


# ---------------------------------------------------------------- database
_LOCK = threading.Lock()
_SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw TEXT NOT NULL, created REAL NOT NULL);
CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, consented INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, seq INTEGER NOT NULL, event TEXT NOT NULL, label TEXT NOT NULL, ts REAL NOT NULL, prev TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, blob TEXT NOT NULL, created REAL NOT NULL);
"""


def _db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(os.environ.get("SCAMSHIELD_DB", str(DATA_DIR / "scamshield.db")), timeout=10)
    c.row_factory = sqlite3.Row
    c.executescript(_SCHEMA)
    cols = {r[1] for r in c.execute("PRAGMA table_info(contacts)")}   # add Telegram columns to older databases
    for col in ("tg_chat", "tg_hash"):
        if col not in cols:
            c.execute(f"ALTER TABLE contacts ADD COLUMN {col} TEXT")
    return c


# ---------------------------------------------------------------- accounts
def register(email: str, password: str) -> dict:
    email = email.strip().lower()
    if not EMAIL_RE.match(email):
        raise StoreError(422, "Please enter a valid email address.")
    try:
        guard.check_password(password)
    except ValueError as e:
        raise StoreError(422, str(e))
    with _LOCK, _db() as c:
        try:
            cur = c.execute("INSERT INTO users(email,pw,created) VALUES(?,?,?)", (email, hash_password(password), time.time()))
        except sqlite3.IntegrityError:
            raise StoreError(409, "An account with this email already exists.")
        uid = cur.lastrowid
    return {"email": email, "token": make_jwt(uid)}


def login(email: str, password: str) -> dict:
    email = email.strip().lower()
    wait = guard.locked_for(email)
    if wait:
        raise StoreError(429, f"Too many failed attempts. Try again in {wait // 60 + 1} minutes.")
    with _db() as c:
        row = c.execute("SELECT id,pw FROM users WHERE email=?", (email,)).fetchone()
    ok = verify_password(password, row["pw"] if row else _DUMMY)
    if not row or not ok:
        guard.record_failure(email)
        raise StoreError(401, "Incorrect email or password.")
    guard.record_success(email)
    return {"email": email, "token": make_jwt(row["id"])}


# ---------------------------------------------------------------- contacts + consent
def _consent_link(cid: int) -> str:
    return sign_link("consent", {"cid": cid}, CONSENT_SECONDS)


def list_contacts(uid: int) -> list:
    with _db() as c:
        rows = c.execute("SELECT * FROM contacts WHERE user_id=? ORDER BY id", (uid,)).fetchall()
    return [{"id": r["id"], "name": r["name"], "phone": decrypt(r["phone"], f"phone:{uid}"),
             "consented": bool(r["consented"]), "telegram": bool(r["tg_chat"]),
             "consent_token": None if r["consented"] else _consent_link(r["id"]),
             "tg_code": None if r["consented"] else tg_code(r["id"])} for r in rows]


def add_contact(uid: int, name: str, phone: str) -> dict:
    name, phone = name.strip(), phone.strip()
    if not 1 <= len(name) <= 60:
        raise StoreError(422, "Please enter a name (up to 60 characters).")
    if not PHONE_RE.match(phone):
        raise StoreError(422, "Please enter a valid phone number.")
    with _LOCK, _db() as c:
        if c.execute("SELECT COUNT(*) FROM contacts WHERE user_id=?", (uid,)).fetchone()[0] >= 10:
            raise StoreError(422, "You can add up to 10 contacts.")
        c.execute("INSERT INTO contacts(user_id,name,phone) VALUES(?,?,?)", (uid, name, encrypt(phone, f"phone:{uid}")))
    return {"ok": True}


def delete_contact(uid: int, cid: int) -> dict:
    with _db() as c:
        c.execute("DELETE FROM contacts WHERE id=? AND user_id=?", (cid, uid))
    return {"ok": True}


def give_consent(token: str) -> dict:
    data = read_link("consent", token)
    if not data:
        raise StoreError(400, "This link is invalid or has expired. Ask your contact to send a new one.")
    with _db() as c:
        cur = c.execute("UPDATE contacts SET consented=1 WHERE id=?", (int(data["cid"]),))
    if cur.rowcount == 0:
        raise StoreError(404, "This contact was removed.")
    return {"ok": True}


# ---------------------------------------------------------------- Telegram opt-in (one-time, expiring code)
_DIG = "0123456789abcdefghijklmnopqrstuvwxyz"


def _b36(n: int) -> str:
    out = ""
    while n:
        n, r = divmod(n, 36)
        out = _DIG[r] + out
    return out or "0"


def _tg_mac(cid: int, exp: int) -> str:
    return _b64(hmac.new(_K_LINK, f"tg.{cid}.{exp}".encode(), hashlib.sha256).digest())[:20]


def tg_code(cid: int) -> str:
    """Code placed in the t.me/<bot>?start=<code> link. Telegram allows only A-Z a-z 0-9 _ - (64 characters)."""
    exp = int(time.time() // 3600) + CONSENT_SECONDS // 3600
    return f"{cid}-{_b36(exp)}-{_tg_mac(cid, exp)}"


def _tg_parse(code: str):
    try:
        cid_s, exp_s, mac = code.split("-", 2)
        cid, exp = int(cid_s), int(exp_s, 36)
        if not hmac.compare_digest(mac, _tg_mac(cid, exp)) or exp <= time.time() // 3600:
            return None
        return cid
    except Exception:
        return None


def _chat_hash(chat_id: str) -> str:
    return hmac.new(_K_LINK, f"chat.{chat_id}".encode(), hashlib.sha256).hexdigest()


def bind_telegram(code: str, chat_id: str):
    """Called when someone taps Start on the bot link. Returns the account owner's display name, or None.
    The first chat to use a code wins, so a leaked or replayed link cannot be used to take over a contact."""
    cid = _tg_parse(code)
    if cid is None:
        return None
    with _LOCK, _db() as c:
        row = c.execute("SELECT c.user_id,c.tg_chat,u.email FROM contacts c JOIN users u ON u.id=c.user_id WHERE c.id=?", (cid,)).fetchone()
        if not row or row["tg_chat"]:
            return None
        cur = c.execute("UPDATE contacts SET tg_chat=?, tg_hash=?, consented=1 WHERE id=? AND tg_chat IS NULL",
                        (encrypt(str(chat_id), f"tg:{row['user_id']}"), _chat_hash(str(chat_id)), cid))
        return row["email"].split("@")[0] if cur.rowcount else None


def unlink_telegram(chat_id: str) -> bool:
    """The contact sent /stop: withdraw consent and forget the chat."""
    with _LOCK, _db() as c:
        cur = c.execute("UPDATE contacts SET consented=0, tg_chat=NULL, tg_hash=NULL WHERE tg_hash=?", (_chat_hash(str(chat_id)),))
        return cur.rowcount > 0


# ---------------------------------------------------------------- family alerts (signed, expiring, no transcript)
def make_alert(uid: int, contact_id: int, level: str, score: int, stage, labels: list) -> dict:
    with _db() as c:
        row = c.execute("SELECT c.name,c.consented,c.tg_chat,u.email FROM contacts c JOIN users u ON u.id=c.user_id "
                        "WHERE c.id=? AND c.user_id=?", (contact_id, uid)).fetchone()
    if not row:
        raise StoreError(404, "Contact not found.")
    if not row["consented"]:
        raise StoreError(403, "This contact has not opted in yet.")
    token = sign_link("alert", {"level": level, "score": score, "stage": stage, "labels": labels[:12]}, ALERT_SECONDS)
    append_log(uid, "family_alert_sent", "")
    chat = decrypt(row["tg_chat"], f"tg:{uid}") if row["tg_chat"] else None
    # Keys starting with "_" are for the server only; main.py removes them before replying.
    return {"contact": row["name"], "token": token, "_chat": chat, "_who": row["email"].split("@")[0], "_cid": contact_id}


def read_alert(token: str) -> dict:
    data = read_link("alert", token)
    if not data:
        raise StoreError(400, "This alert link is invalid or has expired.")
    return data


# ---------------------------------------------------------------- hash-chained log
GENESIS = "0" * 64


def _block_hash(prev: str, seq: int, event: str, label: str, ts: float) -> str:
    return hashlib.sha256(f"{prev}|{seq}|{event}|{label}|{ts!r}".encode()).hexdigest()


def append_log(uid: int, event: str, label: str = "") -> dict:
    if event not in EVENTS:
        raise StoreError(422, "Unknown event.")
    label = label[:120]
    with _LOCK, _db() as c:
        last = c.execute("SELECT seq,hash FROM log WHERE user_id=? ORDER BY seq DESC LIMIT 1", (uid,)).fetchone()
        seq, prev = (last["seq"] + 1, last["hash"]) if last else (1, GENESIS)
        ts = round(time.time(), 3)
        h = _block_hash(prev, seq, event, label, ts)
        c.execute("INSERT INTO log(user_id,seq,event,label,ts,prev,hash) VALUES(?,?,?,?,?,?,?)", (uid, seq, event, label, ts, prev, h))
    return {"seq": seq, "hash": h}


def read_log(uid: int, limit: int = 200) -> list:
    with _db() as c:
        rows = c.execute("SELECT seq,event,label,ts,prev,hash FROM log WHERE user_id=? ORDER BY seq DESC LIMIT ?", (uid, limit)).fetchall()
    return [dict(r) for r in reversed(rows)]


def verify_log(uid: int) -> dict:
    with _db() as c:
        rows = c.execute("SELECT seq,event,label,ts,prev,hash FROM log WHERE user_id=? ORDER BY seq", (uid,)).fetchall()
    prev = GENESIS
    for i, r in enumerate(rows, 1):
        if r["seq"] != i or r["prev"] != prev or _block_hash(prev, r["seq"], r["event"], r["label"], r["ts"]) != r["hash"]:
            return {"ok": False, "blocks": len(rows), "broken_at": i}
        prev = r["hash"]
    return {"ok": True, "blocks": len(rows), "broken_at": None}


# ---------------------------------------------------------------- encrypted reports
def save_report(uid: int, report: dict) -> dict:
    blob = encrypt(json.dumps(report, ensure_ascii=False), f"report:{uid}")
    with _db() as c:
        c.execute("INSERT INTO reports(user_id,blob,created) VALUES(?,?,?)", (uid, blob, time.time()))
    append_log(uid, "report_saved", report.get("level", ""))
    return {"ok": True}


def list_reports(uid: int) -> list:
    with _db() as c:
        rows = c.execute("SELECT id,blob,created FROM reports WHERE user_id=? ORDER BY id DESC LIMIT 50", (uid,)).fetchall()
    out = []
    for r in rows:
        d = json.loads(decrypt(r["blob"], f"report:{uid}"))
        out.append({"id": r["id"], "created": r["created"], "level": d.get("level"), "score": d.get("score")})
    return out


# ---------------------------------------------------------------- rate limiting (in memory)
class RateLimiter:
    def __init__(self):
        self.hits = defaultdict(deque)
        self.lock = threading.Lock()

    def allow(self, key: str, limit: int, per: int = 60) -> bool:
        now = time.time()
        with self.lock:
            q = self.hits[key]
            while q and q[0] <= now - per:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True


RATE = RateLimiter()