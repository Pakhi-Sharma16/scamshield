"""Optional trained text classifier (TF-IDF + logistic regression) that looks at the whole call so far.
It runs locally: no audio or text leaves the computer. Train it with: python -m eval.train_icfd"""
import joblib


class MLCheck:
    def __init__(self, path: str):
        d = joblib.load(path)
        self.vec, self.clf = d["vec"], d["clf"]

    def prob(self, text: str) -> float:
        """Probability (0 to 1) that the text so far is a fraud call."""
        return float(self.clf.predict_proba(self.vec.transform([text]))[0, 1])
