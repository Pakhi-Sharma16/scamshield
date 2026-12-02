from fastapi.testclient import TestClient
from backend.app.main import app

c = TestClient(app)


def test_health():
    j = c.get("/health").json()
    assert j["status"] == "ok" and j["classifier"] is False


def test_analyze_returns_verdict():
    r = c.post("/analyze", json={"transcript": "This is the CBI. Transfer the security deposit today."})
    assert r.status_code == 200 and r.json()["risk_level"] == "likely_scam"


def test_analyze_rejects_empty_and_oversized():
    assert c.post("/analyze", json={"transcript": ""}).status_code == 422
    assert c.post("/analyze", json={"transcript": "a" * 20001}).status_code == 422


def test_transcribe_rejects_bad_requests(monkeypatch):
    from backend.app import speech
    monkeypatch.setattr(speech, "status", lambda: {"available": True, "model": "base", "ready": True, "loading": False, "error": None})
    assert c.post("/transcribe?lang=xx", content=b"x" * 600, headers={"Content-Type": "audio/webm"}).status_code == 422
    assert c.post("/transcribe", content=b"x" * 600, headers={"Content-Type": "text/plain"}).status_code == 415
    assert c.post("/transcribe", content=b"x" * 3_100_000, headers={"Content-Type": "audio/webm"}).status_code == 413
    assert c.post("/transcribe", content=b"x" * 10, headers={"Content-Type": "audio/webm"}).json() == {"text": ""}


def test_transcribe_not_ready_and_ready(monkeypatch):
    from backend.app import speech
    monkeypatch.setattr(speech, "status", lambda: {"available": True, "model": "base", "ready": False, "loading": True, "error": None})
    assert c.post("/transcribe", content=b"x" * 600, headers={"Content-Type": "audio/webm"}).status_code == 503
    monkeypatch.setattr(speech, "status", lambda: {"available": True, "model": "base", "ready": True, "loading": False, "error": None})
    monkeypatch.setattr(speech, "transcribe", lambda data, mode: "hello from the stub")
    r = c.post("/transcribe?lang=hinglish", content=b"x" * 600, headers={"Content-Type": "audio/webm;codecs=opus"})
    assert r.status_code == 200 and r.json() == {"text": "hello from the stub"}


def test_speech_filter_drops_silence_noise():
    from types import SimpleNamespace
    from backend.app.speech import _keep
    assert not _keep(SimpleNamespace(text=" Thank you.", no_speech_prob=0.1, avg_logprob=-0.2))
    assert not _keep(SimpleNamespace(text="blah", no_speech_prob=0.9, avg_logprob=-1.5))
    assert _keep(SimpleNamespace(text="you are under digital arrest", no_speech_prob=0.05, avg_logprob=-0.3))