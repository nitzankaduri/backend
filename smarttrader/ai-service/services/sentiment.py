import os
import re
from typing import Any, Dict, List

POSITIVE_TERMS = {
    "beat", "beats", "growth", "surge", "surges", "profit", "profits", "upgrade",
    "bullish", "strong", "record", "gain", "gains", "outperform", "rally", "rallying",
    "dividend", "expansion", "optimistic", "exceeds", "exceeded",
}
NEGATIVE_TERMS = {
    "miss", "misses", "drop", "drops", "loss", "losses", "downgrade", "bearish",
    "weak", "decline", "declines", "lawsuit", "cut", "cuts", "warning", "slump",
    "recession", "default", "fraud", "investigation", "underperform", "plunge",
}

_finbert_pipeline = None
_finbert_checked = False


def _load_finbert():
    global _finbert_pipeline, _finbert_checked
    if _finbert_checked:
        return _finbert_pipeline
    _finbert_checked = True

    if os.getenv("ENABLE_FINBERT", "false").lower() != "true":
        return None

    try:
        from transformers import pipeline  # type: ignore

        _finbert_pipeline = pipeline("sentiment-analysis", model="ProsusAI/finbert")
    except Exception:
        _finbert_pipeline = None
    return _finbert_pipeline


def _score_with_lexicon(text: str) -> Dict[str, Any]:
    tokens = re.findall(r"[a-z]+", text.lower())
    pos = sum(1 for t in tokens if t in POSITIVE_TERMS)
    neg = sum(1 for t in tokens if t in NEGATIVE_TERMS)
    total = pos + neg

    if total == 0:
        return {"label": "neutral", "score": 0.0}

    score = round((pos - neg) / total, 4)
    if score > 0.15:
        label = "positive"
    elif score < -0.15:
        label = "negative"
    else:
        label = "neutral"
    return {"label": label, "score": score}


def analyze_sentiment(texts: List[str]) -> Dict[str, Any]:
    pipe = _load_finbert()
    results = []

    if pipe is not None:
        raw_outputs = pipe(texts, truncation=True)
        for text, out in zip(texts, raw_outputs):
            label = str(out["label"]).lower()
            conf = float(out["score"])
            signed = conf if label == "positive" else (-conf if label == "negative" else 0.0)
            results.append({"text": text, "label": label, "score": round(signed, 4)})
        return {
            "model": "ProsusAI/finbert",
            "fallback": False,
            "results": results,
        }

    for text in texts:
        scored = _score_with_lexicon(text)
        results.append({"text": text, **scored})

    return {
        "model": "local-financial-lexicon",
        "fallback": True,
        "fallback_reason": "FinBERT disabled or unavailable locally (set ENABLE_FINBERT=true with transformers/torch installed).",
        "results": results,
    }
