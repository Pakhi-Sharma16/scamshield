from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import os
from .detector import analyze

_ML = None
if os.environ.get("SCAMSHIELD_MODEL"):            # e.g. set SCAMSHIELD_MODEL=models/icfd_tfidf.joblib
    from .mlcheck import MLCheck
    _ML = MLCheck(os.environ["SCAMSHIELD_MODEL"])
_THRESHOLD = float(os.environ.get("SCAMSHIELD_THRESHOLD", "0.8"))

app = FastAPI(title="ScamShield")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


class AnalyzeRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=20000)


@app.get("/health")
def health():
    return {"status": "ok", "classifier": _ML is not None, "threshold": _THRESHOLD if _ML is not None else None}


@app.post("/analyze")
def analyze_endpoint(req: AnalyzeRequest):
    return analyze(req.transcript, _ML, _THRESHOLD)
