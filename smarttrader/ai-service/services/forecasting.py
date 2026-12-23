import math
from typing import Any, Dict, List
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier

try:
    from xgboost import XGBClassifier  # type: ignore

    HAS_XGBOOST = True
except Exception:
    HAS_XGBOOST = False


def _build_features(prices: List[float]):
    arr = np.asarray(prices, dtype=float)
    returns = np.diff(arr) / arr[:-1]
    X, y, next_returns = [], [], []

    for i in range(3, len(returns) - 1):
        r1 = returns[i]
        r3_mean = float(np.mean(returns[i - 2 : i + 1]))
        r3_std = float(np.std(returns[i - 2 : i + 1]))
        momentum = float((arr[i + 1] - arr[i - 2]) / arr[i - 2])
        X.append([r1, r3_mean, r3_std, momentum])
        next_ret = float(returns[i + 1])
        next_returns.append(next_ret)
        y.append(1 if next_ret > 0 else 0)

    return np.asarray(X, dtype=float), np.asarray(y, dtype=int), np.asarray(next_returns, dtype=float)


def _fit_and_predict(X_train, y_train, X_test):
    if len(np.unique(y_train)) < 2:
        return int(y_train[0]), "majority-class-fallback"

    if HAS_XGBOOST:
        model = XGBClassifier(
            n_estimators=20,
            max_depth=2,
            learning_rate=0.1,
            eval_metric="logloss",
            random_state=42,
        )
        model.fit(X_train, y_train)
        return int(model.predict(X_test)[0]), "xgboost"

    model = GradientBoostingClassifier(n_estimators=20, max_depth=2, random_state=42)
    model.fit(X_train, y_train)
    return int(model.predict(X_test)[0]), "sklearn-gradient-boosting-fallback"


def forecast_and_backtest(
    symbol: str,
    prices: List[float],
    fee_rate: float = 0.001,
) -> Dict[str, Any]:
    X, y, next_returns = _build_features(prices)
    n_samples = len(X)
    min_train = max(5, int(n_samples * 0.5))

    preds: List[int] = []
    actuals: List[int] = []
    strat_returns: List[float] = []
    model_used = "xgboost" if HAS_XGBOOST else "sklearn-gradient-boosting-fallback"

    prev_pos = 0
    for idx in range(min_train, n_samples):
        pred, model_used = _fit_and_predict(X[:idx], y[:idx], X[idx : idx + 1])
        preds.append(pred)
        actuals.append(int(y[idx]))

        turnover = abs(pred - prev_pos)
        net_ret = (pred * float(next_returns[idx])) - (turnover * fee_rate)
        strat_returns.append(net_ret)
        prev_pos = pred

    # Predict next-step direction using all available labeled rows
    arr = np.asarray(prices, dtype=float)
    returns = np.diff(arr) / arr[:-1]
    latest_x = np.asarray(
        [[
            float(returns[-1]),
            float(np.mean(returns[-3:])),
            float(np.std(returns[-3:])),
            float((arr[-1] - arr[-4]) / arr[-4]),
        ]],
        dtype=float,
    )
    next_pred, model_used = _fit_and_predict(X, y, latest_x)

    correct = sum(1 for p, a in zip(preds, actuals) if p == a)
    directional_accuracy = round(correct / len(actuals), 4) if actuals else 0.0

    strat_arr = np.asarray(strat_returns, dtype=float)
    strategy_cum_return = float(np.prod(1.0 + strat_arr) - 1.0) if len(strat_arr) else 0.0

    eval_returns = next_returns[min_train:]
    buy_hold_cum_return = (
        float(np.prod(1.0 + eval_returns) - 1.0) - fee_rate if len(eval_returns) else 0.0
    )

    std_ret = float(np.std(strat_arr)) if len(strat_arr) > 1 else 0.0
    sharpe = (
        round((float(np.mean(strat_arr)) / std_ret) * math.sqrt(252), 4)
        if std_ret > 0
        else 0.0
    )

    return {
        "symbol": symbol.upper(),
        "model": model_used,
        "predicted_direction": "up" if next_pred == 1 else "down",
        "validation": {
            "method": "walk-forward",
            "train_initial_size": min_train,
            "eval_steps": len(actuals),
            "directional_accuracy": directional_accuracy,
        },
        "backtest": {
            "fee_rate": fee_rate,
            "strategy_return_pct": round(strategy_cum_return * 100, 2),
            "buy_and_hold_return_pct": round(buy_hold_cum_return * 100, 2),
            "outperformed_baseline": strategy_cum_return > buy_hold_cum_return,
            "sharpe_ratio": sharpe,
        },
        "limitations": [
            "Short-horizon lag features cannot anticipate sudden macro shocks or earnings surprises.",
            "Walk-forward evaluation on small sample windows has high variance in Sharpe ratio.",
            "Simulated backtest uses constant fee_rate and ignores bid-ask spread and slippage.",
        ],
    }
