"""Sign-in hardening used by store.py: password rules and lockout after repeated failures.
Self-contained (standard library only). Lockout state is kept in memory, so it resets when the server restarts."""
import threading
import time

MAX_FAILS = 5
LOCK_SECONDS = 15 * 60
MIN_PW, MAX_PW = 10, 128
COMMON = {"password", "password1", "1234567890", "12345678910", "qwertyuiop", "iloveyou123",
          "admin12345", "welcome123", "letmein123", "abc1234567", "password123", "qwerty12345"}

_lock = threading.Lock()
_state = {}  # email -> [failed_count, locked_until, last_seen]


def check_password(pw: str) -> None:
    """Raises ValueError with a user-facing message if the password is not acceptable."""
    if len(pw) < MIN_PW:
        raise ValueError(f"Password must be at least {MIN_PW} characters.")
    if len(pw) > MAX_PW:
        raise ValueError(f"Password must be at most {MAX_PW} characters.")
    if pw.lower() in COMMON:
        raise ValueError("That password is too common. Please choose another.")


def locked_for(email: str) -> int:
    """Seconds left on the lock for this email, or 0 if it is not locked."""
    with _lock:
        s = _state.get(email)
        return max(0, int(s[1] - time.time())) if s else 0


def record_failure(email: str) -> None:
    """Count a failed sign-in. Unknown emails are counted too, so locking never reveals which accounts exist."""
    now = time.time()
    with _lock:
        if len(_state) > 10000:  # keep memory bounded against email-spraying
            for k in [k for k, v in _state.items() if v[1] < now and v[2] < now - LOCK_SECONDS]:
                del _state[k]
        s = _state.setdefault(email, [0, 0.0, now])
        s[2] = now
        s[0] += 1
        if s[0] >= MAX_FAILS:
            s[0] = 0
            s[1] = now + LOCK_SECONDS


def record_success(email: str) -> None:
    with _lock:
        _state.pop(email, None)