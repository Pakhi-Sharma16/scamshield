"""Train the local text classifier on the ICFD-31k TRAIN split.
Needs: pip install scikit-learn joblib pandas pyarrow
Run:   python -m eval.train_icfd --dir "<folder>" --conversations 4000
Data used: fraud calls from the train split + a random 60% of the normal calls (the dev and eval parts are never touched).
Each call contributes a few 'call so far' snapshots, labelled with the dataset's verdict at that moment."""
import argparse
import glob
import random
import re
import numpy as np
import joblib
import pyarrow.dataset as ds
from eval.splits import in_pool
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

LABEL = re.compile(r"\b(Agent|Customer):\s*")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--conversations", type=int, default=4000, help="total calls to train on (half fraud, half normal)")
    ap.add_argument("--snapshots", type=int, default=6, help="'call so far' snapshots per call")
    ap.add_argument("--out", default="models/icfd_tfidf.joblib")
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    files = glob.glob(f"{a.dir}/**/*.parquet", recursive=True)
    data = ds.dataset(files, format="parquet")
    meta = data.to_table(columns=["conversation_uid", "split", "case_type", "chunk_timestamp", "final_verdict"]).to_pandas()
    last = meta.sort_values("chunk_timestamp").groupby("conversation_uid").tail(1)
    rng = random.Random(a.seed)
    fraud = sorted(last[(last["split"] == "train") & (last["final_verdict"] == "YES")]["conversation_uid"])
    pool = sorted(last[(last["split"] == "train") & last["case_type"].str.contains("Normal", na=False)]["conversation_uid"])
    normal = [u for u in pool if in_pool(u, "train")]     # random 60% of normal calls; dev and eval parts are never used
    half = a.conversations // 2
    fraud = rng.sample(fraud, min(half, len(fraud)))
    normal = rng.sample(normal, min(half, len(normal)))
    print(f"training on {len(fraud)} fraud and {len(normal)} normal calls")
    df = data.to_table(columns=["conversation_uid", "chunk_timestamp", "final_verdict", "cumulative_text"],
                       filter=ds.field("conversation_uid").isin(fraud + normal)).to_pandas()
    texts, labels, groups = [], [], []
    for uid, g in df.groupby("conversation_uid"):
        g = g.sort_values("chunk_timestamp").reset_index(drop=True)
        for i in sorted(set(np.linspace(0, len(g) - 1, a.snapshots).astype(int))):
            texts.append(LABEL.sub("", g.loc[i, "cumulative_text"]))
            labels.append(int(g.loc[i, "final_verdict"] == "YES"))
            groups.append(uid)
    print(f"{len(texts)} training snapshots; fraud share {np.mean(labels):.2f}")
    uids = sorted(set(groups))
    rng.shuffle(uids)
    hold = set(uids[: len(uids) // 5])                    # 20% of CALLS held out to check the model
    tr = [i for i, g in enumerate(groups) if g not in hold]
    te = [i for i, g in enumerate(groups) if g in hold]
    vec = TfidfVectorizer(ngram_range=(1, 2), min_df=3, max_features=200000, sublinear_tf=True)
    X = vec.fit_transform([texts[i] for i in tr])
    clf = LogisticRegression(C=4, max_iter=1000, class_weight="balanced").fit(X, [labels[i] for i in tr])
    acc = clf.score(vec.transform([texts[i] for i in te]), [labels[i] for i in te])
    print(f"accuracy on held-out snapshots from calls it never saw: {acc:.3f}")
    X = vec.fit_transform(texts)                           # refit on everything for the saved model
    clf = LogisticRegression(C=4, max_iter=1000, class_weight="balanced").fit(X, labels)
    import os
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    joblib.dump({"vec": vec, "clf": clf}, a.out)
    print("saved", a.out)


if __name__ == "__main__":
    main()
