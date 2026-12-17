"""
SALEC AI — intent classifier o'qitish (to'liq tizim boyicha).

Arxitektura (Python ↔ Node bir xil replika uchun soddalashtirilgan):
  featurize(text) = TF-IDF(word 1-2 gram, sublinear_tf, L2 norm)
  classifier      = LogisticRegression (multi-class)

Chiqish: backend/src/modules/ai/model/intent-model.json
  { version, classes, vocab, idf, weights[][], bias[], threshold }

Ishga tushirish:
  .venv/bin/python train_intent.py
"""
from __future__ import annotations

import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parent
DATA = ROOT / "data"
OUT = ROOT.parent / "backend" / "src" / "modules" / "ai" / "model" / "intent-model.json"

# ─── normalize — backend/src/modules/ai/ai.text.ts normalizeText bilan bir xil ───
CYRILLIC_TO_LATIN = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "j", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "s", "ч": "ch", "ш": "sh", "щ": "sh",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
    "қ": "q", "ғ": "g", "ҳ": "h", "ң": "n",
}
_APOS = re.compile(r"[\u2019\u2018\u0060\u02BB\u02BC]")
_NON_WORD = re.compile(r"[^\w'.:-]+", re.UNICODE)


def normalize(text: str) -> str:
    lowered = _APOS.sub("'", text.lower().replace("\u00a0", " "))
    transliterated = "".join(CYRILLIC_TO_LATIN.get(ch, ch) for ch in lowered)
    return re.sub(r"\s+", " ", _NON_WORD.sub(" ", transliterated)).strip()


def word_ngrams(tokens: list[str], n_max: int = 2) -> list[str]:
    feats: list[str] = []
    for n in range(1, n_max + 1):
        for i in range(len(tokens) - n + 1):
            feats.append("w:" + " ".join(tokens[i : i + n]))
    return feats


def char_ngrams(q: str, n_min: int = 3, n_max: int = 5) -> list[str]:
    """Butun normalize qilingan matn bo‘yicha char n-gram (typo chidamliligi uchun)."""
    feats: list[str] = []
    padded = f" {q} "
    for n in range(n_min, n_max + 1):
        for i in range(len(padded) - n + 1):
            feats.append("c:" + padded[i : i + n])
    return feats


def featurize(text: str) -> Counter:
    q = normalize(text)
    tokens = q.split()
    counts = Counter(word_ngrams(tokens))
    counts.update(char_ngrams(q))
    return counts


# ─── TF-IDF (smooth_idf, sublinear tf, L2) — sklearn bilan mos ───
def fit_tfidf(docs: list[Counter], min_df: int = 3):
    """TF-IDF (sublinear tf, smooth idf, L2) — scipy sparse chiqish."""
    from scipy import sparse

    df: Counter = Counter()
    for c in docs:
        df.update(set(c.keys()))
    vocab = sorted(w for w, n in df.items() if n >= min_df)
    index = {w: i for i, w in enumerate(vocab)}
    n = len(docs)
    idf = np.zeros(len(vocab), dtype=np.float64)
    for w, i in index.items():
        idf[i] = math.log((1.0 + n) / (1.0 + df[w])) + 1.0

    rows: list[int] = []
    cols: list[int] = []
    vals: list[float] = []
    for r, c in enumerate(docs):
        for w, cnt in c.items():
            i = index.get(w)
            if i is not None:
                rows.append(r)
                cols.append(i)
                vals.append((1.0 + math.log(cnt)) * idf[i])
    mat = sparse.csr_matrix((vals, (rows, cols)), shape=(n, len(vocab)), dtype=np.float64)
    # L2 normalize
    norms = np.sqrt(mat.multiply(mat).sum(axis=1)).A1
    norms[norms == 0] = 1.0
    mat = sparse.diags(1.0 / norms) @ mat
    return vocab, idf, mat.tocsr()


def transform(doc: Counter, vocab: list[str], idf: np.ndarray):
    from scipy import sparse

    index = {w: i for i, w in enumerate(vocab)}
    rows: list[int] = []
    cols: list[int] = []
    vals: list[float] = []
    for w, cnt in doc.items():
        i = index.get(w)
        if i is not None:
            rows.append(0)
            cols.append(i)
            vals.append((1.0 + math.log(cnt)) * idf[i])
    vec = sparse.csr_matrix((vals, (rows, cols)), shape=(1, len(vocab)), dtype=np.float64)
    norm = float(np.sqrt(vec.multiply(vec).sum())) if vec.nnz else 1.0
    if not norm:
        norm = 1.0
    return (vec / norm).tocsr()


def train_softmax(x: np.ndarray, y: np.ndarray, classes: list[str]) -> tuple[np.ndarray, np.ndarray]:
    """Multi-class logistic regression (sklearn LBFGS)."""
    from sklearn.linear_model import LogisticRegression

    clf = LogisticRegression(
        max_iter=2000,
        solver="lbfgs",
        C=1.0,
        random_state=42,
    )
    clf.fit(x, y)
    # sklearn classes_ ni sort qiladi — bizning classes tartibiga moslashtiramiz
    order = [list(clf.classes_).index(c) for c in classes]
    w = clf.coef_[order]
    b = clf.intercept_[order]
    train_acc = float((clf.predict(x) == y).mean())
    print(f"  train acc: {train_acc:.3f}")
    return w, b


def main() -> int:
    def load(name: str) -> list[dict]:
        rows = []
        with (DATA / name).open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    rows.append(json.loads(line))
        return rows

    train = load("train.jsonl")
    val = load("val.jsonl")
    test = load("test.jsonl")

    intents_json = json.loads((DATA / "intents.json").read_text(encoding="utf-8"))
    all_intents = [i["name"] for i in intents_json["intents"]]
    train_intents = sorted({r["intent"] for r in train})
    missing = [i for i in all_intents if i not in train_intents]
    if missing:
        print(f"OGOHLANTIRISH — train'da yo'q intentlar: {missing}")

    classes = sorted(set(all_intents) | set(train_intents))
    print(f"Classes: {len(classes)}, train: {len(train)}, val: {len(val)}, test: {len(test)}")

    docs = [featurize(r["text"]) for r in train]
    vocab, idf, x_train = fit_tfidf(docs)
    print(f"Vocab: {len(vocab)}")
    y_train = np.array([r["intent"] for r in train])

    print("Training softmax regression...")
    w, b = train_softmax(x_train, y_train, classes)

    def accuracy(rows: list[dict]) -> float:
        if not rows:
            return 0.0
        from scipy import sparse

        vecs = [transform(featurize(r["text"]), vocab, idf) for r in rows]
        x = sparse.vstack(vecs)
        scores = np.asarray(x @ w.T) + b
        preds = [classes[int(i)] for i in scores.argmax(axis=1)]
        ok = sum(int(p == r["intent"]) for p, r in zip(preds, rows))
        return ok / len(rows)

    acc_val = accuracy(val)
    acc_test = accuracy(test)
    print(f"Val accuracy:  {acc_val:.3f}")
    print(f"Test accuracy: {acc_test:.3f}")

    threshold = 0.45
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # int8 kvantizatsiya: hajm ~6× kamayadi, aniqlik deyarli saqlanadi
    scale = float(np.abs(w).max()) / 127.0 or 1.0
    w_q = np.round(w / scale).astype(int)
    model = {
        "version": 1,
        "classes": classes,
        "vocab": vocab,
        "idf": [round(float(v), 4) for v in idf],
        "weightScale": round(scale, 8),
        "weights": [[int(v) for v in row] for row in w_q],
        "bias": [round(float(v), 4) for v in b],
        "threshold": threshold,
        "metrics": {"val_accuracy": round(acc_val, 4), "test_accuracy": round(acc_test, 4), "train_size": len(train)},
    }
    OUT.write_text(json.dumps(model, ensure_ascii=False), encoding="utf-8")
    size_mb = OUT.stat().st_size / 1e6
    print(f"OK → {OUT} ({size_mb:.2f} MB)")

    if acc_val < 0.85:
        print(f"XATO: val accuracy {acc_val:.3f} < 0.85")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
