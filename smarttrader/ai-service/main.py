import statistics
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from services.sentiment import analyze_sentiment
from services.forecasting import forecast_and_backtest
from services.anomalies import detect_anomalies
from services.portfolio_opt import optimize_portfolio
from services.risk_profile import classify_risk_profile
from services.assistant import answer_with_rag, DISCLAIMER

app = FastAPI(title="SmartTrader AI Service")


# --- S6 Models (kept for backward compatibility with server/aiClient) ---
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


# --- S10 Models ---
class SentimentRequest(BaseModel):
    texts: List[str] = Field(min_length=1)


class ForecastRequest(BaseModel):
    symbol: str
    prices: List[float] = Field(min_length=12)
    fee_rate: float = Field(default=0.001, ge=0)


class ObservationItem(BaseModel):
    price_change_pct: float
    volume: float = Field(ge=0)


class AnomalyDetectRequest(BaseModel):
    symbol: str
    observations: List[ObservationItem] = Field(min_length=5)
    contamination: float = Field(default=0.1, gt=0, le=0.5)
    labels: Optional[List[int]] = None


class PortfolioOptimizeRequest(BaseModel):
    returns_by_symbol: Dict[str, List[float]]
    objective: str = Field(default="max_sharpe")
    risk_free_rate: float = Field(default=0.02)
    cluster_threshold: float = Field(default=0.7, ge=-1.0, le=1.0)


class RiskProfileRequest(BaseModel):
    horizon_years: int = Field(ge=0)
    max_drawdown_pct: float = Field(ge=0, le=100)
    experience_level: str = "intermediate"
    goal: str = "balanced"


class AssistantChatRequest(BaseModel):
    question: str = Field(min_length=2)
    portfolio: Optional[Dict[str, Any]] = None
    news: Optional[List[Dict[str, Any]]] = None
    glossary: Optional[Dict[str, str]] = None


@app.get("/health")
def health():
    return {"status": "ok"}


# --- S10 Endpoints ---
@app.post("/sentiment/analyze")
def sentiment_analyze(req: SentimentRequest):
    return analyze_sentiment(req.texts)


@app.post("/forecast")
def forecast(req: ForecastRequest):
    if any(p <= 0 for p in req.prices):
        raise HTTPException(status_code=400, detail="All prices must be positive")
    return forecast_and_backtest(req.symbol, req.prices, fee_rate=req.fee_rate)


@app.post("/anomalies/detect")
def anomalies_detect(req: AnomalyDetectRequest):
    obs = [item.model_dump() for item in req.observations]
    return detect_anomalies(
        req.symbol,
        obs,
        contamination=req.contamination,
        labels=req.labels,
    )


@app.post("/portfolio/optimize")
def portfolio_optimize(req: PortfolioOptimizeRequest):
    if not req.returns_by_symbol:
        raise HTTPException(status_code=400, detail="returns_by_symbol cannot be empty")
    lengths = {len(v) for v in req.returns_by_symbol.values()}
    if len(lengths) != 1 or next(iter(lengths)) < 2:
        raise HTTPException(status_code=400, detail="All symbols must have equal return series of length >= 2")
    if req.objective not in ("max_sharpe", "min_variance"):
        raise HTTPException(status_code=400, detail="objective must be max_sharpe or min_variance")
    return optimize_portfolio(
        req.returns_by_symbol,
        objective=req.objective,
        risk_free_rate=req.risk_free_rate,
        cluster_threshold=req.cluster_threshold,
    )


@app.post("/risk-profile/classify")
def risk_profile_classify(req: RiskProfileRequest):
    return classify_risk_profile(req.model_dump())


@app.post("/assistant/chat")
def assistant_chat(req: AssistantChatRequest):
    return answer_with_rag(
        question=req.question,
        portfolio=req.portfolio,
        news=req.news,
        glossary=req.glossary,
    )


# --- S6 Compatibility Endpoints ---
@app.post("/predict-signal")
def predict_signal(req: PredictSignalRequest):
    if req.prices[0] <= 0:
        raise HTTPException(status_code=400, detail="Initial price must be positive")

    long_ma = statistics.mean(req.prices)
    short_window = min(3, len(req.prices))
    short_ma = statistics.mean(req.prices[-short_window:])
    buy_and_hold_pct = ((req.prices[-1] - req.prices[0]) / req.prices[0]) * 100
    direction = "bullish" if short_ma > long_ma else ("bearish" if short_ma < long_ma else "neutral")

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
