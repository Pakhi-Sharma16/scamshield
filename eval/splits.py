"""Random, repeatable three-way split of the NORMAL calls (ICFD-31k keeps all normal calls in its train split).
Each call id is hashed into a bucket 0-9, so the split does not depend on the order of the ids:
  buckets 0-5 -> used to TRAIN the classifier
  buckets 6-7 -> DEV: tune the threshold and look at mistakes
  buckets 8-9 -> EVAL: final report only
"""
import hashlib

POOLS = {"train": range(0, 6), "dev": range(6, 8), "eval": range(8, 10)}


def bucket(uid: str) -> int:
    return int(hashlib.md5(str(uid).encode()).hexdigest(), 16) % 10


def in_pool(uid: str, pool: str) -> bool:
    return bucket(uid) in POOLS[pool]
