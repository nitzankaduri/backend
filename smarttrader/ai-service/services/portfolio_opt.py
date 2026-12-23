from typing import Any, Dict, List
import numpy as np
from scipy.optimize import minimize


def _cluster_by_correlation(symbols: List[str], corr: np.ndarray, threshold: float = 0.7) -> List[List[str]]:
    visited = set()
    clusters: List[List[str]] = []

    for i in range(len(symbols)):
        if i in visited:
            continue
        stack = [i]
        group = []
        while stack:
            node = stack.pop()
            if node in visited:
                continue
            visited.add(node)
            group.append(symbols[node])
            for j in range(len(symbols)):
                if j not in visited and corr[node, j] >= threshold:
                    stack.append(j)
        clusters.append(sorted(group))

    return clusters


def optimize_portfolio(
    returns_by_symbol: Dict[str, List[float]],
    objective: str = "max_sharpe",
    risk_free_rate: float = 0.02,
    cluster_threshold: float = 0.7,
) -> Dict[str, Any]:
    symbols = [s.upper() for s in returns_by_symbol.keys()]
    matrix = np.array([returns_by_symbol[s] for s in returns_by_symbol.keys()], dtype=float)
    n_assets = len(symbols)

    mean_returns = np.mean(matrix, axis=1) * 252.0
    cov_matrix = np.cov(matrix) * 252.0
    if n_assets == 1:
        cov_matrix = np.array([[float(np.var(matrix[0])) * 252.0]])

    corr_matrix = np.corrcoef(matrix) if n_assets > 1 else np.array([[1.0]])
    corr_matrix = np.nan_to_num(corr_matrix, nan=0.0)

    def portfolio_stats(weights):
        ret = float(np.dot(weights, mean_returns))
        vol = float(np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights))))
        sharpe = (ret - risk_free_rate) / vol if vol > 1e-12 else 0.0
        return ret, vol, sharpe

    def loss_fn(weights):
        ret, vol, sharpe = portfolio_stats(weights)
        if objective == "min_variance":
            return vol ** 2
        return -sharpe

    init_weights = np.full(n_assets, 1.0 / n_assets)
    bounds = tuple((0.0, 1.0) for _ in range(n_assets))
    constraints = ({"type": "eq", "fun": lambda w: np.sum(w) - 1.0},)

    result = minimize(loss_fn, init_weights, method="SLSQP", bounds=bounds, constraints=constraints)
    weights = result.x if result.success else init_weights
    weights = np.clip(weights, 0.0, 1.0)
    weights = weights / np.sum(weights)

    exp_ret, exp_vol, sharpe = portfolio_stats(weights)
    clusters = _cluster_by_correlation(symbols, corr_matrix, threshold=cluster_threshold)

    return {
        "objective": objective,
        "weights": {sym: round(float(w), 4) for sym, w in zip(symbols, weights)},
        "expected_annual_return": round(exp_ret, 4),
        "expected_annual_volatility": round(exp_vol, 4),
        "sharpe_ratio": round(sharpe, 4),
        "correlation_clusters": clusters,
    }
