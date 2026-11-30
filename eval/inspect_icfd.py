"""Show what ICFD-31k really contains (how many fraud / normal calls per split).
Usage: python -m eval.inspect_icfd --dir "<folder printed by snapshot_download>" """
import argparse
import glob
import pyarrow.dataset as ds

ap = argparse.ArgumentParser()
ap.add_argument("--dir", required=True)
a = ap.parse_args()
files = glob.glob(f"{a.dir}/**/*.parquet", recursive=True)
print("parquet files found:", len(files))
data = ds.dataset(files, format="parquet")
print("columns:", data.schema.names)
cols = [c for c in ("conversation_uid", "split", "case_type", "final_verdict", "chunk_timestamp", "domain") if c in data.schema.names]
df = data.to_table(columns=cols).to_pandas()
print("rows (chunks):", len(df), "| conversations:", df["conversation_uid"].nunique())
last = df.sort_values("chunk_timestamp").groupby("conversation_uid").tail(1)
print("\nConversations by split / case_type / verdict at the LAST chunk:")
print(last.groupby(["split", "case_type", "final_verdict"]).size().to_string())
print("\nDistinct verdict values:", sorted(df["final_verdict"].astype(str).unique()))
