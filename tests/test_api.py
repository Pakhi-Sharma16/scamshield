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
