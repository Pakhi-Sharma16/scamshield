"""Evaluate the detector. Standard library only.
Usage:
  python -m eval.run_eval [--data PATH] [--split dev|test|all] [--field transcript|asr_transcript] [--noise]
Defaults: data/dataset_generated.jsonl, split all, field transcript."""
import argparse
import json
import math
import random
import statistics
from collections import defaultdict
from backend.app.detector import CallState, split_sentences
from eval.noise import to_asr


def wilson(k, n, z=1.96):
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = p + z * z / (2 * n)
    m = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (max(0.0, (c - m) / d), min(1.0, (c + m) / d))


def run_call(text):
    st = CallState()
    chunks = split_sentences(text)
    for c in chunks:
        st.add(c)
    return st, len(chunks)


def evaluate(rows, field="transcript", text_fn=None):
    res = []
    for r in rows:
        text = text_fn(r) if text_fn else r.get(field) or r["transcript"]
        st, n = run_call(text)
        res.append({"r": r, "st": st, "n": n, "alert": st.alerted_at is not None, "flag": st.score >= 25})
    return res


def summarize(res, title):
    scam = [x for x in res if x["r"]["label"] == "scam"]
    ok = [x for x in res if x["r"]["label"] != "scam"]
    tp = sum(x["alert"] for x in scam); fp = sum(x["alert"] for x in ok)
    ftp = sum(x["flag"] for x in scam); ffp = sum(x["flag"] for x in ok)
    prec = tp / (tp + fp) if tp + fp else 0.0
    rl, rh = wilson(tp, len(scam)); fl, fh = wilson(fp, len(ok))
    print(f"\n{title}  ({len(scam)} scam, {len(ok)} not-scam)")
    print(f"  Alert (score>=55):   recall {tp}/{len(scam)} = {tp/max(1,len(scam)):.2f} (95% CI {rl:.2f}-{rh:.2f}) | "
          f"false alerts {fp}/{len(ok)} = {fp/max(1,len(ok)):.2f} (95% CI {fl:.2f}-{fh:.2f}) | precision {prec:.2f}")
    print(f"  Flagged (score>=25): recall {ftp}/{len(scam)} = {ftp/max(1,len(scam)):.2f} | false flags {ffp}/{len(ok)} = {ffp/max(1,len(ok)):.2f}")
    before = same = after = never = 0
    frac = []
    for x in scam:
        st = x["st"]
        if not x["alert"]:
            never += 1; continue
        pay = st.first_stage_at.get("payment")
        before += pay is None or st.alerted_at < pay
        same += pay is not None and st.alerted_at == pay
        after += pay is not None and st.alerted_at > pay
        frac.append(st.alerted_at / max(1, x["n"] - 1))
    med = f"{statistics.median(frac):.0%}" if frac else "n/a"
    print(f"  Time to warning: before payment {before}, same chunk {same}, after {after}, never alerted {never}; "
          f"median point of the call when the alert fires: {med}")
    return res


def by_category(res):
    g = defaultdict(lambda: [0, 0])
    for x in res:
        g[(x["r"]["category"], x["r"]["label"])][0] += 1
        g[(x["r"]["category"], x["r"]["label"])][1] += x["alert"]
    print("\n  Per category (alerts / calls):")
    for (cat, lab), (n, a) in sorted(g.items(), key=lambda kv: (kv[0][1] != "scam", kv[0][0])):
        print(f"    {cat:22} {lab:13} {a:>2}/{n:<2}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data/dataset_generated.jsonl")
    ap.add_argument("--split", default="all")
    ap.add_argument("--field", default="transcript")
    ap.add_argument("--noise", action="store_true")
    ap.add_argument("--list-errors", action="store_true")
    a = ap.parse_args()
    rows = [json.loads(l) for l in open(a.data, encoding="utf-8") if l.strip()]
    if a.split != "all":
        rows = [r for r in rows if r["split"] == a.split]
    res = summarize(evaluate(rows, a.field), f"{a.data} | split={a.split} | text={a.field}")
    by_category(res)
    if a.list_errors:
        print("\n  Errors:")
        for x in res:
            lab = x["r"]["label"]
            if (lab == "scam") != x["alert"]:
                print(f"    {x['r']['id']} {x['r']['category']} {lab} score={round(x['st'].score)} flags={list(x['st'].seen)}")
    if a.noise:
        print("\nNoise robustness (random speech-to-text style errors added to the clean transcript):")
        for rate in (0.0, 0.05, 0.10, 0.20, 0.30):
            rng = random.Random(1)
            rr = evaluate(rows, text_fn=lambda r: to_asr(r["transcript"], rate, rng))
            scam = [x for x in rr if x["r"]["label"] == "scam"]; ok = [x for x in rr if x["r"]["label"] != "scam"]
            print(f"  error rate {rate:>4.0%}: recall {sum(x['alert'] for x in scam)/len(scam):.2f}, "
                  f"false alerts {sum(x['alert'] for x in ok)/len(ok):.2f}")


if __name__ == "__main__":
    main()
