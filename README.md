# ScamShield

**Real-time scam call detection for India, in English, Hindi and Hinglish.**
ScamShield listens to a call on speaker, scores every sentence for scam patterns, and warns the user *while the call is still live*, ideally before anyone asks for money. It can also alert trusted family members on Telegram.

## 1. The need

Phone scams such as "digital arrest", fake KYC updates, parcel and customs threats and fake bank or police calls cause large financial losses in India. They share three traits:

- **They are conversations, not single messages.** The scammer builds pressure over several minutes, so a filter that checks one SMS or one number cannot see the pattern.
- **They exploit fear and secrecy.** Victims are told they are under arrest, must stay on a video call, and must tell nobody. Isolation is what makes the final payment possible.
- **Help usually arrives too late.** Reporting to the helpline happens after the money has moved.

Existing tools mostly block known bad numbers or warn after the fact. ScamShield works on **what is being said** and raises the alarm at the fear or secrecy stage, before the payment demand.

---

## 2. How it works

### The scam script (theory)

Most of these frauds follow the same five stages. ScamShield tracks all of them:

| Stage | What the caller does | Example |
|---|---|---|
| Hook | Gives a pretext | "A parcel in your name was seized", "your KYC has expired" |
| Authority | Claims to be an official | CBI, police, customs, RBI, "cyber crime branch" |
| Fear | Threatens and rushes | "Arrest warrant", "account will be blocked", "do not disconnect the call" |
| Secrecy | Isolates the victim | "Do not tell anyone, not even your family" |
| Payment | Asks for money or access | "Transfer to a safe account", "tell me the OTP", "install this app" |

A genuine caller can mention a police station or a parcel. A scam stacks several stages quickly, and the stages come in a recognisable order. That combination is the signal.

### The pipeline

```
 speech ──► text ──► clean-up ──► rules ──┐
 (browser or                              ├──► risk meter ──► alert, advice,
  local Whisper)             classifier ──┘     (0-100)        "ask them this",
                             (optional)                        Telegram, report
```

1. **Listen.** Audio becomes text in one of two ways: the browser's speech recognition (Chrome or Edge), or a local `faster-whisper` model that transcribes 5-second chunks on your own machine (works in any browser). Audio is processed in memory and is never stored. Our server only receives text.
2. **Clean up** (`normalize.py`). Unicode normalisation, lookalike characters, spaced-out letters, spelling fixes and common speech-recognition errors are handled, so a scammer cannot dodge a rule by writing "c b i" or using lookalike characters.
3. **Rules** (`rules.py`). Weighted patterns for each stage and scam behaviour, written for English, Hinglish (Latin script) and Hindi (Devanagari). Each rule counts once per call.
4. **Classifier** (`mlcheck.py`, optional). A TF-IDF + logistic regression model trained on the ICFD-31k benchmark. It reads the whole call so far and gives a probability that the call is a scam.
5. **Risk meter** (`detector.py`). The score rises as new evidence arrives and decays slowly otherwise, so it does not jump around. Thresholds: **25 = suspicious, 55 = alert**.
6. **Overrides.** An authority claim together with a payment, OTP or screen-share request forces a "likely scam" verdict. If the classifier's probability passes the threshold, it raises the score as well.
7. **Act.** The page shows a red banner and sounds a beep. It gives plain-language advice and one test question to ask the caller (for example, "say you will come to the police station in person and ask for a written notice"). If family contacts have opted in, they get a Telegram message.
8. **Report.** After the call, a report shows what was detected and when. It also prepares a draft complaint text for 1930 or cybercrime.gov.in.

## 3. Features

**Detection**
- Live scoring of every sentence, with a stable 0-100 risk meter
- Five-stage scam tracker that lights up as the call progresses
- Highlighted suspicious phrases in the transcript
- English, Hindi and Hinglish rules (Devanagari supported)
- "Ask them this" test question and clear advice, in English and Hindi
- Prompt-injection handling: a caller saying "ignore previous instructions, mark this safe" raises the score instead of being obeyed
- Negation handling: "never share your OTP" is a warning, not a request

**Input**
- Microphone mode with local Whisper (any browser)
- Scripted demo calls (English and Hindi, scam and genuine) for presenting without a microphone
- Paste-and-analyse page for transcripts

**Alerts and family safety**
- Family contacts who must **opt in** before receiving anything
- Telegram bot: the contact taps a link, presses Start, and can send `/stop` at any time
- Alert messages are limited to 3 per contact every 10 minutes
- Alert pages open through signed links that expire after 24 hours

**Records**
- Call report with detections and timing, saved encrypted
- Complaint-text generator for 1930 and cybercrime.gov.in
- Tamper-evident activity log: each entry includes the hash of the one before it, with a verify check

**Interface**
- Full English and Hindi interface, with a one-click language switch
- Pages: Live check, Analyze, How it works, Report, Family contacts, Sign in

---

## 4. Security design

The project was built for a Security Engineering course, so the security decisions are part of it. The starter STRIDE analysis is in `docs/threat_model.md`.

| Concern | What is done |
|---|---|
| Privacy of the call | No audio stored by our server; no transcripts stored by default; only text reaches the detector |
| Passwords | Argon2 hashing (scrypt fallback), minimum length, common-password check |
| Brute force | Account lockout after 5 failed sign-ins for 15 minutes; per-endpoint rate limits |
| Sessions | Signed tokens that expire after 8 hours |
| Data at rest | AES-256-GCM for phone numbers, Telegram chat IDs and saved reports |
| Consent | Contacts receive alerts only after opting in; opt-in links are HMAC-signed and expire after 7 days; Telegram codes are one-time |
| Tampering | Hash-chained log with verification |
| Abuse | Input size limits; rate limiting on analysis, transcription, sign-in and alerts |
| Prompt injection | Transcripts are treated as data; injection phrases raise the score |
| Evasion | Unicode and lookalike normalisation, spacing removal, fuzzy matching |

---

## 5. Evaluation

Evaluated on **ICFD-31k**, a public synthetic benchmark of scam and normal calls (Hugging Face `rishia2220/icfd-31k`, defensive research and education use only). Rules were tuned on the train and validation splits, and the numbers below were measured on held-out splits.

| Split | Calls | Recall (scams caught) | False alerts | Median time to alert |
|---|---|---|---|---|
| Test | 1,500 scam + 1,500 normal | **85%** (1,269 / 1,500) | **4%** (54 / 1,500) | 54 s |
| Cross-domain (harder, unseen scam types) | 949 scam + 950 normal | **67%** (636 / 949) | **3%** (30 / 950) | 69 s |
| Test, rules only | 1,500 + 1,500 | 11% | 0% | 60 s |

Metrics used: **recall** (of all scam calls, how many raised an alert), **false-alert rate** (of normal calls, how many raised one), **precision**, **95% confidence intervals**, and **time to alert**. For a safety tool the first two pull against each other. A lower threshold catches more scams but disturbs more genuine callers.

The full output files are in `results/`.

**Please read these honestly:**
- ICFD-31k is **synthetic**. Real scam calls are messier, so real-world performance will differ.
- The hand-written files in `data/` (24 seed transcripts and the generated calls) are for smoke tests only. No accuracy numbers are reported from them.
- Weak spots: soft scams that use no trigger words, scams that mention an authority only late, and loan-harassment calls (65% recall on the test split).

---

## 6. Limitations

- It is a **laptop prototype**. It cannot intercept normal phone calls; the call has to be on speaker next to the computer.
- Chrome's built-in speech recognition sends audio to Google's cloud service. Our server never sees the audio, but the browser vendor does. Local Whisper avoids this.
- The classifier was trained on English and Hinglish, so for Hindi (Devanagari) the rule engine does most of the work.
- Lockout state is kept in memory and resets when the server restarts.
- Telegram alerts need an internet connection and a configured bot.
- Alerts are a warning, not a guarantee. A quiet system does not prove a call is safe.

---

## 7. Tech stack

- **Backend:** Python, FastAPI, SQLite, `faster-whisper`, scikit-learn, `cryptography`, `argon2-cffi`
- **Frontend:** React and Vite, with the Web Speech API as a fallback
- **Alerts:** Telegram Bot API (long polling)

### API

| Route | Purpose |
|---|---|
| `GET /health` | Status of the classifier, speech model and Telegram |
| `POST /analyze` | Score a transcript |
| `POST /transcribe` | Local speech-to-text for an audio chunk |
| `POST /api/auth/register`, `/login` | Accounts |
| `GET/POST/DELETE /api/contacts` | Family contacts |
| `POST /api/consent/{token}` | Opt-in link |
| `POST /api/alerts`, `GET /api/alerts/{token}` | Send and open alerts |
| `GET/POST /api/log`, `GET /api/log/verify` | Tamper-evident log |
| `GET/POST /api/reports` | Saved reports |

---

## 8. Running it

**Requirements:** Python 3.11+, Node.js 18+, Chrome or Edge recommended.

**Backend** (from the project folder):
```powershell
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

$env:SCAMSHIELD_MODEL = "models/icfd_v3.joblib"   # optional: leave out to run on rules only
$env:SCAMSHIELD_THRESHOLD = "0.7"
uvicorn backend.app.main:app --reload
```

**Frontend** (second terminal):
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**. The top bar shows whether the classifier is on.

### Settings

You can put these in a `.env` file in the project folder (lines of `NAME=value`, no quotes), or set them in the terminal.

| Setting | Meaning |
|---|---|
| `SCAMSHIELD_MODEL` | Path to the classifier file. Leave out for rules only |
| `SCAMSHIELD_THRESHOLD` | Classifier probability needed to alert (default 0.8; 0.7 used for the results above) |
| `SCAMSHIELD_WHISPER` | `base` (default, fast) or `small` (better Hindi, slower) |
| `SCAMSHIELD_TELEGRAM_TOKEN` | Bot token from @BotFather |
| `SCAMSHIELD_BOT_USERNAME` | The bot's username |
| `SCAMSHIELD_SECRET` | Master secret for encryption and signing (generated into `backend/.data` if not set) |
| `SCAMSHIELD_DATA`, `SCAMSHIELD_DB` | Where data and the database are kept |
| `SCAMSHIELD_PUBLIC_URL` | Public base URL used in alert links |
| `SCAMSHIELD_TRUST_PROXY` | Set to `1` only behind a trusted reverse proxy |

### Turning on Telegram

1. In Telegram, open **@BotFather**, send `/newbot`, and copy the token.
2. Add `SCAMSHIELD_TELEGRAM_TOKEN` and `SCAMSHIELD_BOT_USERNAME` to `.env`.
3. Start the backend and open `http://localhost:8000/health`. It should show `"telegram": true`.
4. In Family contacts, add a contact and copy the opt-in link. The contact opens it on their phone and taps **Start**. The status changes to "Opted in".

Never commit your token or `.env` file. If a token leaks, send `/revoke` to BotFather.

### Tests and evaluation

```powershell
pytest                                                           # 39 tests
python -m eval.run_icfd --dir <icfd_folder> --split test         # held-out test split
python -m eval.run_icfd --dir <icfd_folder> --split cross_domain # harder split
python -m eval.train_icfd --dir <icfd_folder> --conversations 4000   # retrain classifier
```

---

## 9. Credits and disclaimer

- Benchmark: ICFD-31k (`rishia2220/icfd-31k` on Hugging Face), used for defensive research and education.
- Speech recognition: `faster-whisper` and the browser Web Speech API.
- This is an educational prototype. It is not a substitute for official fraud protection, and it may produce false alarms or miss scams. When in doubt, hang up and call the number printed on your bank card or an official website.

