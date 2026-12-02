# ScamShield: real-time scam call detector (Week 1 starter)

Laptop prototype for Security Engineering (CS1239). This week's code is the detection engine and its tests.
Not included yet: the LLM check (Week 2), the React live screen (Week 3), auth, encryption, Telegram alert,
report and hash-chained log (Week 4).

## What is here
- `backend/app/normalize.py` : text clean-up, spelling and speech-error fixes (feature 2)
- `backend/app/rules.py` : rule engine with weights and scam stages
- `backend/app/detector.py` : streaming detector: stage tracker (1), stable risk meter (3), "ask them this" (4)
- `backend/app/main.py` : FastAPI app: `/health`, `/analyze`, `/transcribe` (local speech-to-text), plus auth, contacts, alerts, log and reports under `/api`
- `backend/app/speech.py` : local speech-to-text with faster-whisper (audio is processed in memory on this computer and never stored)
- `data/dataset.jsonl` : 24 short seed transcripts (used to build the first rules)
- `data/dataset_generated.jsonl` : 160 longer two-speaker calls (80 scam, 80 genuine), English and Hinglish
- `data/dataset_generated_x10.jsonl` : 1,600-call version (same generator, `python data/generate_dataset.py 10`)
- `data/generate_dataset.py` : the generator (change the pools or seed and rerun; argument = size multiplier)
- `eval/run_eval.py`, `eval/noise.py` : metrics, confidence intervals, per-category results, noise sweep
- `eval/run_icfd.py` : evaluates on the public ICFD-31k benchmark (download steps are in the file header; untested on the real files)
- `tests/` : pytest unit and API tests
- `docs/threat_model.md` : starter threat model

## Run it
```
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
pytest                                                   # 13 tests
python data/generate_dataset.py                          # optional: regenerate the dataset
python -m eval.run_eval --split test --list-errors       # test split, clean text
python -m eval.run_eval --field asr_transcript           # speech-to-text style text
python -m eval.run_eval --noise                          # noise-robustness sweep
uvicorn backend.app.main:app --reload
```

## Run the web app (two terminals)
Terminal 1, backend (from the project folder, with `.venv` active):
```
$env:SCAMSHIELD_MODEL = "models/icfd_v3.joblib"     # optional: leave out to run rules only
$env:SCAMSHIELD_THRESHOLD = "0.7"
uvicorn backend.app.main:app --reload
```
Terminal 2, frontend (needs Node.js 18+ from nodejs.org):
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The top bar shows whether the classifier is on.
Microphone mode: if `faster-whisper` is installed, the backend transcribes 5-second audio chunks with a local model
(works in any browser; the first start downloads the model, so wait for it to finish loading). Otherwise it falls back to
Chrome's built-in speech recognition. Set `SCAMSHIELD_WHISPER=small` for better Hindi (slower; default is `base`).
The demo calls are scripted simulations.


## Dataset fields (data/dataset_generated.jsonl)
`id`, `source`, `split` (dev/test), `label` (scam, legit, legit_tricky), `language`, `category`, `difficulty`,
`turns` (list of Caller/Victim lines), `transcript` (all speech joined, no speaker labels, because speech-to-text
does not label speakers), `asr_transcript` (lowercase, no punctuation, a few recognition errors).

## Important: which data to use for what
- `data/dataset_generated*.jsonl` and `data/dataset.jsonl`: written by one author from templates. Use them only for
  smoke tests and speed checks. Do not report accuracy numbers from them.
- ICFD-31k (public benchmark, Hugging Face `rishia2220/icfd-31k`, defensive research and education use only):
  tune rules on a sample of its train/validation splits, and report final numbers only on its test and
  cross-domain splits (`python -m eval.run_icfd --dir <folder> --split test`). The data is synthetic, say so in the report.
- Known weak spots: soft scams with no trigger words, and scams that mention an authority only late.

## Design notes
- Each rule counts once per call. The score rises with new evidence and decays slowly otherwise.
- Alert threshold 55, suspicious 25. Authority plus a payment, OTP or screen-share request forces a scam verdict.
- Screen sharing is treated as a payment-stage escalation, because it often precedes money movement.
- "Never share your OTP" is a warning, not a request: negated OTP matches are skipped.
- Transcripts are untrusted data. A prompt-injection phrase raises the score instead of being obeyed.
- Fuzzy matching uses the standard library (`difflib`); `rapidfuzz` is a possible swap.