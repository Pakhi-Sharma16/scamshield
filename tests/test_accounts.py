import pytest
from fastapi.testclient import TestClient

from backend.app import guard, store
from backend.app.main import app

GOOD = {"email": "Asha@Example.com", "password": "correct-horse-1"}


@pytest.fixture()
def c(tmp_path, monkeypatch):
    monkeypatch.setenv("SCAMSHIELD_DB", str(tmp_path / "t.db"))
    guard._state.clear()
    store.RATE.hits.clear()
    return TestClient(app)


def post(c, path, body):
    return c.post(f"/api/auth/{path}", json=body)


def test_register_and_login(c):
    r = post(c, "register", GOOD)
    assert r.status_code == 200 and r.json()["email"] == "asha@example.com" and r.json()["token"]
    assert post(c, "login", GOOD).status_code == 200


def test_short_and_common_passwords_rejected(c):
    assert post(c, "register", {**GOOD, "password": "short1234"}).status_code == 422
    assert post(c, "register", {**GOOD, "password": "password123"}).status_code == 422


def test_wrong_password_and_unknown_email_identical(c):
    post(c, "register", GOOD)
    a = post(c, "login", {**GOOD, "password": "wrong-password"})
    b = post(c, "login", {"email": "nobody@example.com", "password": "wrong-password"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()


def test_account_locks_even_for_correct_password(c):
    post(c, "register", GOOD)
    for _ in range(5):
        assert post(c, "login", {**GOOD, "password": "nope-nope-nope"}).status_code == 401
    r = post(c, "login", GOOD)
    assert r.status_code == 429 and "Try again" in r.json()["detail"]


def test_unknown_email_locks_too_so_lock_does_not_reveal_accounts(c):
    ghost = {"email": "ghost@example.com", "password": "whatever-123"}
    for _ in range(5):
        assert post(c, "login", ghost).status_code == 401
    assert post(c, "login", ghost).status_code == 429


def test_success_resets_failure_count(c):
    post(c, "register", GOOD)
    for _ in range(4):
        post(c, "login", {**GOOD, "password": "nope-nope-nope"})
    assert post(c, "login", GOOD).status_code == 200
    for _ in range(4):
        assert post(c, "login", {**GOOD, "password": "nope-nope-nope"}).status_code == 401


def test_forwarded_ip_only_trusted_when_enabled(c, monkeypatch):
    from backend.app.main import client_ip

    class R:
        headers = {"x-forwarded-for": "6.6.6.6, 1.2.3.4"}
        client = type("C", (), {"host": "10.0.0.1"})()

    assert client_ip(R) == "10.0.0.1"
    monkeypatch.setenv("SCAMSHIELD_TRUST_PROXY", "1")
    assert client_ip(R) == "1.2.3.4"