import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app import guard, store, telegram
from backend.app.main import app

PW = "correct-horse-1"


@pytest.fixture()
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("SCAMSHIELD_DB", str(tmp_path / "t.db"))
    monkeypatch.setenv("SCAMSHIELD_TELEGRAM_TOKEN", "123:SECRET")
    monkeypatch.setenv("SCAMSHIELD_BOT_USERNAME", "@TestBot")
    guard._state.clear()
    store.RATE.hits.clear()
    sent = []
    monkeypatch.setattr(telegram, "_call", lambda method, payload, timeout=10: sent.append((method, payload)) or {"ok": True, "result": []})
    c = TestClient(app)
    tok = c.post("/api/auth/register", json={"email": "asha@example.com", "password": PW}).json()["token"]
    c.headers["Authorization"] = f"Bearer {tok}"
    c.post("/api/contacts", json={"name": "Chiya", "phone": "9521841559"})
    contact = c.get("/api/contacts").json()[0]
    return c, contact, sent


def tap_start(code, chat="777"):
    telegram.handle_update({"message": {"chat": {"id": int(chat), "type": "private"}, "text": f"/start {code}"}},
                           store.bind_telegram, store.unlink_telegram)


def code_of(contact):
    return contact["tg_link"].split("start=")[1]


def alert(c, contact, labels=("Authority impersonation", "Secrecy or isolation")):
    return c.post("/api/alerts", json={"contact_id": contact["id"], "level": "likely_scam", "score": 82,
                                       "stage": "secrecy", "labels": list(labels)})


def test_contact_gets_a_telegram_link_and_it_fits_telegram_limits(env):
    c, contact, _ = env
    assert contact["tg_link"].startswith("https://t.me/TestBot?start=")
    code = code_of(contact)
    assert len(code) <= 64 and all(ch.isalnum() or ch in "_-" for ch in code)
    assert "tg_code" not in contact


def test_start_tap_opts_the_contact_in_and_chat_id_is_encrypted(env):
    c, contact, sent = env
    tap_start(code_of(contact))
    after = c.get("/api/contacts").json()[0]
    assert after["consented"] and after["telegram"] and after["tg_link"] is None
    assert any("You are connected" in p["text"] for m, p in sent if m == "sendMessage")
    with store._db() as con:
        raw = con.execute("SELECT tg_chat, tg_hash FROM contacts").fetchone()
    assert "777" not in raw["tg_chat"] and "777" not in raw["tg_hash"]


def test_code_works_once_and_cannot_be_hijacked(env):
    c, contact, _ = env
    code = code_of(contact)
    tap_start(code, chat="777")
    assert store.bind_telegram(code, "999") is None


def test_tampered_or_garbage_codes_rejected(env):
    _, contact, _ = env
    code = code_of(contact)
    cid, exp, mac = code.split("-", 2)
    for bad in (f"{cid}-{exp}-{'A' * 20}", f"{int(cid) + 1}-{exp}-{mac}", "garbage", "", "1-2"):
        assert store.bind_telegram(bad, "5") is None


def test_alert_is_sent_to_telegram_without_transcript(env):
    c, contact, sent = env
    tap_start(code_of(contact))
    sent.clear()
    r = alert(c, contact).json()
    assert r["sent"] is True and "_chat" not in r and "_who" not in r
    method, payload = sent[-1]
    assert payload["chat_id"] == "777"
    assert "asha may be on a scam call" in payload["text"].lower() and "82/100" in payload["text"]
    assert "Authority impersonation" in payload["text"]


def test_crafted_labels_cannot_inject_links(env):
    c, contact, sent = env
    tap_start(code_of(contact))
    alert(c, contact, labels=("Click http://evil.example now", "Secrecy or isolation"))
    text = sent[-1][1]["text"]
    assert "evil" not in text and "http" not in text and "Secrecy or isolation" in text


def test_alert_flood_is_limited_per_contact(env):
    c, contact, sent = env
    tap_start(code_of(contact))
    results = [alert(c, contact).json() for _ in range(5)]
    assert [r["sent"] for r in results] == [True, True, True, False, False] and results[3]["limited"]


def test_alert_needs_opt_in(env):
    c, contact, _ = env
    assert alert(c, contact).status_code == 403


def test_stop_withdraws_consent(env):
    c, contact, _ = env
    tap_start(code_of(contact))
    telegram.handle_update({"message": {"chat": {"id": 777, "type": "private"}, "text": "/stop"}}, store.bind_telegram, store.unlink_telegram)
    assert c.get("/api/contacts").json()[0]["consented"] is False
    assert alert(c, contact).status_code == 403


def test_group_chats_ignored(env):
    _, contact, sent = env
    sent.clear()
    telegram.handle_update({"message": {"chat": {"id": 5, "type": "group"}, "text": f"/start {code_of(contact)}"}}, store.bind_telegram, store.unlink_telegram)
    assert sent == []


def test_failed_send_does_not_leak_the_bot_token(env, monkeypatch, caplog):
    def boom(*a, **k):
        raise httpx.ConnectError("failed for https://api.telegram.org/bot123:SECRET/sendMessage")
    monkeypatch.undo()
    monkeypatch.setenv("SCAMSHIELD_TELEGRAM_TOKEN", "123:SECRET")
    monkeypatch.setattr(telegram.httpx, "post", boom)
    assert telegram.send("1", "hi") is False
    assert "SECRET" not in caplog.text