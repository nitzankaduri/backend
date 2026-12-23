import statistics
from typing import List
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="SmartTrader AI Service")

DISCLAIMER = "Not financial advice. For educational and simulation purposes only."


class PredictSignalRequest(BaseModel):
    symbol: str
    prices: List[float] = Field(min_length=2)


class AnomalyCheckRequest(BaseModel):
    symbol: str
    values: List[float] = Field(min_length=2)
    latest_value: float
    metric: str = "volume"
    z_threshold: float = Field(default=2.0, gt=0)


class ExposureItem(BaseModel):
    symbol: str
    value: float
    exposure_pct: float


class ExplainPortfolioRequest(BaseModel):
    portfolio_id: str
    cash_balance: float
    total_value: float
    exposures: List[ExposureItem] = Field(default_factory=list)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict-signal")
def predict_signal(req: PredictSignalRequest):
    if req.prices[0] <= 0:
        raise HTTPException(status_code=400, detail="Initial price must be positive")

    long_ma = statistics.mean(req.prices)
    short_window = min(3, len(req.prices))
    short_ma = statistics.mean(req.prices[-short_window:])
    buy_and_hold_pct = ((req.prices[-1] - req.prices[0]) / req.prices[0]) * 100

    if short_ma > long_ma:
        direction = "bullish"
    elif short_ma < long_ma:
        direction = "bearish"
    else:
        direction = "neutral"

    return {
        "symbol": req.symbol.upper(),
        "direction": direction,
        "baseline_comparison": {
            "buy_and_hold_return_pct": round(buy_and_hold_pct, 2),
            "long_moving_average": round(long_ma, 4),
            "short_moving_average": round(short_ma, 4),
        },
        "limitations": [
            "Uses a simple moving-average heuristic on historical prices only.",
            "Does not account for news, macro events, transaction fees, or regime shifts.",
            "Not guaranteed to outperform a passive Buy & Hold baseline.",
        ],
        "disclaimer": DISCLAIMER,
    }


@app.post("/anomaly-check")
def anomaly_check(req: AnomalyCheckRequest):
    mean_val = statistics.mean(req.values)
    std_val = statistics.pstdev(req.values)
    z_score = 0.0 if std_val == 0 else (req.latest_value - mean_val) / std_val

    return {
        "symbol": req.symbol.upper(),
        "metric": req.metric,
        "latest_value": req.latest_value,
        "mean": round(mean_val, 4),
        "std": round(std_val, 4),
        "z_score": round(z_score, 4),
        "threshold": req.z_threshold,
        "is_anomaly": abs(z_score) >= req.z_threshold,
    }


@app.post("/explain-portfolio")
def explain_portfolio(req: ExplainPortfolioRequest):
    cash_pct = round((req.cash_balance / req.total_value) * 100, 2) if req.total_value > 0 else 100.0
    top = max(req.exposures, key=lambda x: x.exposure_pct, default=None)

    highlights = [
        f"Portfolio holds {len(req.exposures)} active position(s) with total value {round(req.total_value, 2)}.",
        f"Cash allocation is {cash_pct}% ({round(req.cash_balance, 2)}).",
    ]
    if top:
        highlights.append(
            f"Largest single-asset exposure is {top.symbol.upper()} at {round(top.exposure_pct, 2)}%."
        )

    return {
        "portfolio_id": req.portfolio_id,
        "cash_allocation_pct": cash_pct,
        "top_exposure": top.symbol.upper() if top else None,
        "highlights": highlights,
        "disclaimer": DISCLAIMER,
    }
