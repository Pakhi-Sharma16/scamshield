"""Local speech-to-text with faster-whisper. Audio is decoded and transcribed on THIS computer.
Nothing is stored: each audio chunk lives in memory only while it is being transcribed.
Install: pip install faster-whisper     Model size: set SCAMSHIELD_WHISPER=base (default, fast) or small (better Hindi, slower)."""
import io
import os
import threading

MODEL_SIZE = os.environ.get("SCAMSHIELD_WHISPER", "base")
# A short Roman-script Hinglish sample nudges Whisper to write Hindi speech in Roman letters,
# which is what the detector's rules and classifier understand.
HINGLISH_PROMPT = "Hello sir, main bank se bol raha hoon. Aapka account abhi block ho jayega, OTP bata dijiye."
_NOISE = {"thanks for watching", "thank you for watching", "thank you", "subscribe", "you"}

_state = {"model": None, "loading": False, "error": None}
_load_lock = threading.Lock()
_infer_lock = threading.Lock()


def available() -> bool:
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


def status() -> dict:
    return {"available": available(), "model": MODEL_SIZE, "ready": _state["model"] is not None,
            "loading": _state["loading"], "error": _state["error"]}


def load() -> None:
    """Load (and on first run download) the model. Safe to call more than once."""
    with _load_lock:
        if _state["model"] is not None or _state["loading"]:
            return
        _state["loading"] = True
    try:
        from faster_whisper import WhisperModel
        _state["model"] = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
        _state["error"] = None
    except Exception as e:  # keep the app running; the screen shows that speech is unavailable
        _state["error"] = str(e)[:200]
    finally:
        _state["loading"] = False


def _keep(seg) -> bool:
    if seg.no_speech_prob > 0.6 and seg.avg_logprob < -1.0:
        return False                                   # probably silence or noise
    return seg.text.strip().strip(".!").lower() not in _NOISE


def transcribe(data: bytes, mode: str = "en") -> str:
    model = _state["model"]
    if model is None:
        raise RuntimeError("speech model is not ready")
    kw = dict(beam_size=1, vad_filter=True, condition_on_previous_text=False, temperature=0.0)
    if mode == "hinglish":
        kw.update(language="hi", initial_prompt=HINGLISH_PROMPT)
    else:
        kw.update(language="en")
    with _infer_lock:                                  # one chunk at a time keeps the laptop responsive
        segments, _ = model.transcribe(io.BytesIO(data), **kw)
        parts = [s.text.strip() for s in segments if _keep(s)]
    return " ".join(p for p in parts if p).strip()