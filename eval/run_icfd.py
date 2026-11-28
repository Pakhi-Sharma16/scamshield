"""Evaluate the detector on ICFD-31k (Hugging Face: rishia2220/icfd-31k), streaming-style.
Needs: pip install pandas pyarrow huggingface_hub
Get the data (about 65 MB):
    python -c "from huggingface_hub import snapshot_download; print(snapshot_download(repo_id='rishia2220/icfd-31k', repo_type='dataset'))"
Run (use the printed folder):
    python -m eval.run_icfd --dir <folder> --split test --limit 1000
NOT TESTED on the real files (this was written from the published column names and checked on a mock file).
Check the printed 'splits available' line first. Responsible use: defensive research and education only."""
import argparse
import glob
import math
import random
import re
import statistics
from collections import defaultdict
import pyarrow.dataset as ds
from backend.app.detector import CallState, split_sentences

COLS = ["conversation_uid", "chunk_timestamp", "split", "domain", "case_type", "final_verdict", "cumulative_text"]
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
    ap.add_argument("--split", default="test")
    ap.add_argument("--limit", type=int, default=1000, help="conversations to sample (0 = all)")
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    files = glob.glob(f"{a.dir}/**/streaming_chunks/**/*.parquet", recursive=True) or glob.glob(f"{a.dir}/**/*.parquet", recursive=True)
    if not files:
        raise SystemExit("No parquet files found under --dir")
    data = ds.dataset(files, format="parquet")
    meta = data.to_table(columns=["conversation_uid", "split"]).to_pandas().drop_duplicates()
    print("splits available:", sorted(meta["split"].unique()))
    uids = sorted(meta[meta["split"] == a.split]["conversation_uid"])
    if not uids:
        raise SystemExit(f"No conversations for split '{a.split}'")
    if a.limit and len(uids) > a.limit:
        uids = random.Random(a.seed).sample(uids, a.limit)
    df = data.to_table(columns=COLS, filter=ds.field("conversation_uid").isin(uids)).to_pandas()
    res = []
    for uid, g in df.groupby("conversation_uid"):
        g = g.sort_values("chunk_timestamp")
        st, prev, t_alert = CallState(), "", None
        for ts, text in zip(g["chunk_timestamp"], g["cumulative_text"]):
            text = LABEL.sub("", text)
            new = text[len(prev):] if text.startswith(prev) else text
            prev = text
            for s in split_sentences(new):
                st.add(s)
            if t_alert is None and st.alerted_at is not None:
                t_alert = float(ts)       # first chunk time at which the alert had fired
        r = g.iloc[0]
        res.append({"scam": r["final_verdict"] == "YES", "alert": st.alerted_at is not None, "t": t_alert,
                    "case": r["case_type"], "domain": r["domain"]})
    pos = [x for x in res if x["scam"]]; neg = [x for x in res if not x["scam"]]
    tp = sum(x["alert"] for x in pos); fp = sum(x["alert"] for x in neg)
    prec = tp / (tp + fp) if tp + fp else 0.0; rec = tp / len(pos) if pos else 0.0
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
    rl, rh = wilson(tp, len(pos)); fl, fh = wilson(fp, len(neg))
    print(f"\nICFD-31k split={a.split}: {len(res)} conversations ({len(pos)} fraud, {len(neg)} normal)")
    print(f"  recall {rec:.2f} (95% CI {rl:.2f}-{rh:.2f}) | false alerts {fp}/{len(neg)} = {fp/max(1,len(neg)):.2f} "
          f"(95% CI {fl:.2f}-{fh:.2f}) | precision {prec:.2f} | F1 {f1:.2f}")
    ts = [x["t"] for x in pos if x["alert"] and x["t"] is not None]
    if ts:
        print(f"  Detection latency on caught fraud: mean {statistics.mean(ts):.1f}s, median {statistics.median(ts):.1f}s; "
              f"alerted within 30s: {sum(t <= 30 for t in ts)}/{len(pos)} fraud calls")
    for key in ("case", "domain"):
        g = defaultdict(lambda: [0, 0, 0])
        for x in res:
            k = g[x[key]]; k[0] += 1; k[1] += x["scam"]; k[2] += x["alert"]
        print(f"\n  By {key} (calls, fraud, alerted):")
        for k, (n, f, al) in sorted(g.items()):
            print(f"    {str(k):34} {n:>5} {f:>5} {al:>5}")


if __name__ == "__main__":
    main()
