import pytest
from backend.app import guard


@pytest.fixture(autouse=True)
def clean():
    guard._state.clear()


def test_password_rules():
    guard.check_password("correct-horse-1")
    for bad in ("short", "password123", "a" * 129):
        with pytest.raises(ValueError):
            guard.check_password(bad)


def test_locks_after_five_failures_and_success_resets():
    e = "a@b.com"
    for _ in range(4):
        guard.record_failure(e)
    assert guard.locked_for(e) == 0
    guard.record_success(e)
    for _ in range(5):
        guard.record_failure(e)
    assert guard.locked_for(e) > 800


def test_lock_expires(monkeypatch):
    e = "a@b.com"
    for _ in range(5):
        guard.record_failure(e)
    now = guard.time.time()
    monkeypatch.setattr(guard.time, "time", lambda: now + guard.LOCK_SECONDS + 1)
    assert guard.locked_for(e) == 0