"""Evaluate the detector on ICFD-31k (Hugging Face: rishia2220/icfd-31k), streaming-style.
Needs: pip install pandas pyarrow huggingface_hub

What the public splits really contain (checked with eval/inspect_icfd.py):
  - validation, test, cross_domain: fraud calls only (no normal calls)
  - train: all the normal calls (Clear Normal and Ambiguous but Ultimately Normal), plus fraud
So this script takes FRAUD calls from the split you choose (to measure recall and speed) and
NORMAL calls from the train split (to measure false alerts). The normal calls are split at random (by hashing the call id, see eval/splits.py) into train / dev / eval parts:
the classifier trains on 'train', you tune on 'dev', and only the final report uses 'eval'.

Typical use:
  tuning : python -m eval.run_icfd --dir <folder> --split validation --limit 200 --normals 200 --normals-pool dev
  final  : python -m eval.run_icfd --dir <folder> --split test --limit 1000 --normals 1000 --normals-pool eval
  other  : --split cross_domain
A call is fraud if its LAST chunk says YES (the verdict column changes during a call).
Responsible use: defensive research and education only (see the dataset card)."""
import argparse
import glob
import math
import random
import re
import statistics
from collections import defaultdict
import pyarrow.dataset as ds
from backend.app.detector import CallState, split_sentences
from eval.splits import in_pool

LABEL = re.compile(r"\b(Agent|Customer):\s*")


def wilson(k, n, z=1.96):
    if n == 0:
        return (0.0, 0.0)
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n)
    m = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (max(0.0, (c - m) / d), min(1.0, (c + m) / d))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--split", default="test", help="split to take FRAUD calls from")
    ap.add_argument("--limit", type=int, default=500, help="fraud calls to sample (0 = all)")
    ap.add_argument("--normals", type=int, default=500, help="normal calls to sample from the train split (0 = none)")
    ap.add_argument("--normals-pool", choices=["dev", "eval"], default="eval")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--model", default=None, help="path to a trained classifier (from eval.train_icfd)")
    ap.add_argument("--threshold", type=float, default=0.8, help="classifier probability needed to alert")
    a = ap.parse_args()
    files = glob.glob(f"{a.dir}/**/streaming_chunks/**/*.parquet", recursive=True) or glob.glob(f"{a.dir}/**/*.parquet", recursive=True)
    if not files:
        raise SystemExit("No parquet files found under --dir")
    data = ds.dataset(files, format="parquet")
    meta = data.to_table(columns=["conversation_uid", "split", "case_type", "chunk_timestamp", "final_verdict"]).to_pandas()
    last = meta.sort_values("chunk_timestamp").groupby("conversation_uid").tail(1)
    print("splits available:", sorted(last["split"].unique()))
    fraud_uids = sorted(last[(last["split"] == a.split) & (last["final_verdict"] == "YES")]["conversation_uid"])
    if not fraud_uids:
        raise SystemExit(f"No fraud calls found in split '{a.split}'")
    if a.limit and len(fraud_uids) > a.limit:
        fraud_uids = random.Random(a.seed).sample(fraud_uids, a.limit)
    normal_uids = []
    if a.normals:
        pool = sorted(last[(last["split"] == "train") & last["case_type"].str.contains("Normal", na=False)]["conversation_uid"])
        pool = [u for u in pool if in_pool(u, a.normals_pool)]
        normal_uids = random.Random(a.seed).sample(pool, min(a.normals, len(pool))) if pool else []
    ml = None
    if a.model:
        from backend.app.mlcheck import MLCheck
        ml = MLCheck(a.model)
    wanted = set(fraud_uids) | set(normal_uids)
    fraud_set = set(fraud_uids)
    df = data.to_table(columns=["conversation_uid", "chunk_timestamp", "final_verdict", "case_type", "domain", "cumulative_text"],
                       filter=ds.field("conversation_uid").isin(list(wanted))).to_pandas()
    res = []
    for uid, g in df.groupby("conversation_uid"):
        g = g.sort_values("chunk_timestamp")
        st, prev, t_alert = CallState(ml, a.threshold), "", None
        for ts, text in zip(g["chunk_timestamp"], g["cumulative_text"]):
            text = LABEL.sub("", text)
            new = text[len(prev):] if text.startswith(prev) else text
            prev = text
            for s in split_sentences(new):
                st.add(s)
            if t_alert is None and st.alerted_at is not None:
                t_alert = float(ts)
        verdicts = list(g["final_verdict"])
        onset = next((float(t) for t, v in zip(g["chunk_timestamp"], verdicts) if v == "YES"), None)
        r = g.iloc[-1]
        res.append({"scam": uid in fraud_set, "alert": st.alerted_at is not None, "t": t_alert, "onset": onset,
                    "case": r["case_type"], "domain": r["domain"]})
    pos = [x for x in res if x["scam"]]; neg = [x for x in res if not x["scam"]]
    tp = sum(x["alert"] for x in pos); fp = sum(x["alert"] for x in neg)
    rec = tp / len(pos) if pos else 0.0
    far = fp / len(neg) if neg else 0.0
    rl, rh = wilson(tp, len(pos)); fl, fh = wilson(fp, len(neg))
    print(f"\nMode: {'rules + trained classifier (threshold ' + str(a.threshold) + ')' if ml else 'rules only'}")
    print(f"ICFD-31k | fraud from '{a.split}': {len(pos)} calls | normal from train split, '{a.normals_pool}' part: {len(neg)} calls")
    print(f"  Recall (fraud calls that raised an alert): {tp}/{len(pos)} = {rec:.2f} (95% CI {rl:.2f}-{rh:.2f})")
    if neg:
        print(f"  False alerts (normal calls that raised an alert): {fp}/{len(neg)} = {far:.2f} (95% CI {fl:.2f}-{fh:.2f})")
        if tp + fp:
            print(f"  Precision if fraud and normal calls were equally common: {rec / (rec + far):.2f}" if rec + far else "")
    ts = [x["t"] for x in pos if x["alert"] and x["t"] is not None]
    if ts:
        print(f"  Time of alert in caught fraud calls: median {statistics.median(ts):.0f}s, mean {statistics.mean(ts):.0f}s; "
              f"within 30s: {sum(t <= 30 for t in ts)}/{len(pos)} of all fraud calls")
    lag = [x["t"] - x["onset"] for x in pos if x["alert"] and x["t"] is not None and x["onset"] is not None]
    if lag:
        print(f"  Alert time minus the time the dataset first marks the call fraud: median {statistics.median(lag):+.0f}s "
              f"(negative = earlier than the dataset)")
    g = defaultdict(lambda: [0, 0])
    for x in pos:
        g[x["domain"]][0] += 1; g[x["domain"]][1] += x["alert"]
    print("\n  Fraud calls by scam type (alerted / calls):")
    for k, (n, al) in sorted(g.items()):
        print(f"    {str(k):34} {al:>4}/{n:<4} {al / n:.2f}")
    if neg:
        g = defaultdict(lambda: [0, 0])
        for x in neg:
            g[x["case"]][0] += 1; g[x["case"]][1] += x["alert"]
        print("\n  Normal calls (false alerts / calls):")
        for k, (n, al) in sorted(g.items()):
            print(f"    {str(k):34} {al:>4}/{n:<4} {al / n:.2f}")


if __name__ == "__main__":
    main()
