from typing import Any, Dict, List, Optional
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.metrics import precision_score, recall_score


def _evaluate_on_synthetic() -> Dict[str, Any]:
    rng = np.random.default_rng(42)
    normal = rng.normal(loc=[0.0, 1000.0], scale=[0.01, 150.0], size=(40, 2))
    spikes = np.array([
        [0.12, 4800.0],
        [-0.15, 5200.0],
        [0.18, 6100.0],
        [-0.11, 4500.0],
    ])
    X_syn = np.vstack([normal, spikes])
    y_true = np.array([0] * len(normal) + [1] * len(spikes))

    model = IsolationForest(contamination=0.1, random_state=42)
    y_pred = (model.fit_predict(X_syn) == -1).astype(int)

    return {
        "evaluation_set": "synthetic_benchmark",
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
    }


def detect_anomalies(
    symbol: str,
    observations: List[Dict[str, float]],
    contamination: float = 0.1,
    labels: Optional[List[int]] = None,
) -> Dict[str, Any]:
    X = np.array(
        [[obs["price_change_pct"], obs["volume"]] for obs in observations],
        dtype=float,
    )
    mean_ret, mean_vol = float(np.mean(X[:, 0])), float(np.mean(X[:, 1]))
    std_ret = float(np.std(X[:, 0])) or 1e-6
    std_vol = float(np.std(X[:, 1])) or 1e-6

    model = IsolationForest(contamination=contamination, random_state=42)
    raw_preds = model.fit_predict(X)
    scores = model.decision_function(X)
    binary_preds = (raw_preds == -1).astype(int)

    anomalies = []
    for idx, (pred, score, obs) in enumerate(zip(binary_preds, scores, observations)):
        if pred == 1:
            z_ret = abs((obs["price_change_pct"] - mean_ret) / std_ret)
            z_vol = abs((obs["volume"] - mean_vol) / std_vol)
            if z_ret > 1.5 and z_vol > 1.5:
                reason = "Combined abnormal price move and volume spike"
            elif z_vol >= z_ret:
                reason = "Unusual trading volume surge relative to baseline"
            else:
                reason = "Unusual price move relative to recent returns"

            anomalies.append({
                "index": idx,
                "price_change_pct": obs["price_change_pct"],
                "volume": obs["volume"],
                "anomaly_score": round(float(score), 4),
                "explanation": reason,
            })

    if labels is not None and len(labels) == len(observations):
        metrics = {
            "evaluation_set": "provided_labels",
            "precision": round(float(precision_score(labels, binary_preds, zero_division=0)), 4),
            "recall": round(float(recall_score(labels, binary_preds, zero_division=0)), 4),
        }
    else:
        metrics = _evaluate_on_synthetic()

    return {
        "symbol": symbol.upper(),
        "model": "IsolationForest",
        "total_points": len(observations),
        "anomaly_count": len(anomalies),
        "anomalies": anomalies,
        "metrics": metrics,
    }
