"""Telegram alerts for trusted contacts.

Setup: create a bot with @BotFather, then set two environment variables:
    SCAMSHIELD_TELEGRAM_TOKEN   the token BotFather gives you (keep it secret)
    SCAMSHIELD_BOT_USERNAME     the bot's username, with or without @
Optional: SCAMSHIELD_PUBLIC_URL (e.g. https://your-site.vercel.app) adds a details link to each alert.

The contact opts in by tapping Start on a one-time link. Alerts carry only a risk score, a stage and signal labels,
never the transcript. The bot token is part of every Telegram URL, so errors are logged by type only, never in full."""
import logging
import os
import re
import threading
import time
from pathlib import Path

import httpx

def _load_env_file() -> None:
    """Read KEY=VALUE lines from <project>/.env (and ./.env) so the bot works without setting shell variables.
    Variables already set in the shell win. Values are never logged."""
    for base in (Path(__file__).resolve().parents[2], Path.cwd()):
        f = base / ".env"
        if not f.is_file():
            continue
        for line in f.read_text(encoding="utf-8-sig").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.replace("export ", "").strip()
            v = v.strip().strip('"').strip("'")
            if k.startswith("SCAMSHIELD_") and v and not os.environ.get(k):
                os.environ[k] = v


_load_env_file()
log = logging.getLogger("scamshield.telegram")
API = "https://api.telegram.org"
LEVEL_WORDS = {"safe": "low risk", "suspicious": "suspicious", "likely_scam": "likely scam"}
STAGES = {"hook", "authority", "fear", "secrecy", "payment"}
LABEL_OK = re.compile(r"^[\w ,()'/\-]{1,60}$")   # no ':' '.' '@' so a crafted label cannot carry a link


def _token() -> str:
    return os.environ.get("SCAMSHIELD_TELEGRAM_TOKEN", "").strip()


def bot_username() -> str:
    return os.environ.get("SCAMSHIELD_BOT_USERNAME", "").lstrip("@")


def missing() -> list:
    """Names (never values) of the settings that are still empty."""
    return [n for n, v in (("SCAMSHIELD_TELEGRAM_TOKEN", _token()), ("SCAMSHIELD_BOT_USERNAME", bot_username())) if not v]


def enabled() -> bool:
    return bool(_token() and bot_username())


def link_for(code: str) -> str:
    return f"https://t.me/{bot_username()}?start={code}"


def _call(method: str, payload: dict, timeout: float = 10):
    r = httpx.post(f"{API}/bot{_token()}/{method}", json=payload, timeout=timeout)
    r.raise_for_status()
    return r.json()


def send(chat_id: str, text: str) -> bool:
    try:
        _call("sendMessage", {"chat_id": chat_id, "text": text, "disable_web_page_preview": True})
        return True
    except Exception as e:
        log.warning("telegram send failed: %s", type(e).__name__)   # never log the exception text: it contains the token
        return False


def alert_text(who: str, level: str, score: int, stage, labels: list, url: str = "") -> str:
    who = re.sub(r"[^\w.\-]", "", who)[:40] or "Your contact"
    signals = ", ".join(l for l in labels if isinstance(l, str) and LABEL_OK.match(l))[:300]
    lines = [
        "⚠️ ScamShield alert",
        f"{who} may be on a scam call right now.",
        f"Risk: {score}/100 ({LEVEL_WORDS.get(level, level)})" + (f", stage: {stage}" if stage in STAGES else ""),
    ]
    if signals:
        lines.append(f"Signals: {signals}")
    lines += [
        "Please call them now and ask them to hang up. Real agencies never arrest anyone over a call or ask for money. If money was sent, call 1930.",
        "कृपया उन्हें अभी कॉल करके फोन काटने को कहें। पैसे भेज दिए हों तो 1930 पर कॉल करें।",
    ]
    if url:
        lines.append(f"Details: {url}")
    return "\n".join(lines)


def handle_update(update: dict, bind, unlink) -> None:
    """One message from Telegram. `bind(code, chat_id)` returns the owner's name or None; `unlink(chat_id)` returns bool."""
    msg = update.get("message") or {}
    chat = msg.get("chat") or {}
    text = (msg.get("text") or "").strip()
    if chat.get("type") != "private" or "id" not in chat:
        return
    cid = str(chat["id"])
    if text.startswith("/start"):
        parts = text.split(maxsplit=1)
        owner = bind(parts[1].strip(), cid) if len(parts) > 1 else None
        if owner:
            send(cid, f"You are connected. You will get a short alert here if {owner} may be on a scam call. Send /stop any time to stop.\n"
                      f"अब अगर {owner} किसी ठगी कॉल पर होंगे तो आपको यहाँ अलर्ट मिलेगा। रोकने के लिए /stop भेजें।")
        else:
            send(cid, "This link is invalid, expired or already used. Ask your contact to send a new one.")
    elif text.startswith("/stop"):
        send(cid, "Stopped. You will not get any more alerts." if unlink(cid) else "You are not connected to anyone.")
    else:
        send(cid, "I send scam-call alerts for people who added you as a trusted contact. Send /stop to stop getting them.")


def run_poller(bind, unlink, stop: threading.Event = None) -> None:
    offset = 0
    while not (stop and stop.is_set()):
        try:
            data = _call("getUpdates", {"offset": offset, "timeout": 25, "allowed_updates": ["message"]}, timeout=35)
            for u in data.get("result", []):
                offset = u["update_id"] + 1
                try:
                    handle_update(u, bind, unlink)
                except Exception as e:
                    log.warning("telegram update failed: %s", type(e).__name__)
        except Exception as e:
            log.warning("telegram poll failed: %s", type(e).__name__)
            time.sleep(5)


def start_poller(bind, unlink):
    """Listens for Start and /stop taps in the background. Run the backend with ONE worker (Telegram allows one poller)."""
    if not enabled():
        return None
    t = threading.Thread(target=run_poller, args=(bind, unlink), daemon=True)
    t.start()
    return t