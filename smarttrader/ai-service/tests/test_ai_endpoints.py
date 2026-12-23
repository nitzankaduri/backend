from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_sentiment_analyze():
    res = client.post(
        "/sentiment/analyze",
        json={
            "texts": [
                "Apple beats quarterly profit expectations with strong growth",
                "Company faces lawsuit and revenue decline warning",
                "Board scheduled annual shareholder meeting for Tuesday",
            ]
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["results"]) == 3
    assert body["results"][0]["label"] == "positive"
    assert body["results"][1]["label"] == "negative"
    assert body["results"][2]["label"] == "neutral"


def test_forecast_walk_forward_and_backtest():
    prices = [
        100, 102, 101, 104, 103, 106, 108, 107, 110, 109,
        112, 115, 113, 116, 118, 117, 120, 122, 121, 125,
    ]
    res = client.post("/forecast", json={"symbol": "AAPL", "prices": prices, "fee_rate": 0.001})
    assert res.status_code == 200
    body = res.json()
    assert body["symbol"] == "AAPL"
    assert body["predicted_direction"] in ("up", "down")
    assert body["validation"]["method"] == "walk-forward"
    assert 0.0 <= body["validation"]["directional_accuracy"] <= 1.0
    assert "sharpe_ratio" in body["backtest"]
    assert "buy_and_hold_return_pct" in body["backtest"]
    assert len(body["limitations"]) >= 2


def test_anomalies_detect_isolation_forest():
    observations = [
        {"price_change_pct": 0.005, "volume": 1000},
        {"price_change_pct": -0.004, "volume": 1050},
        {"price_change_pct": 0.003, "volume": 980},
        {"price_change_pct": 0.006, "volume": 1020},
        {"price_change_pct": -0.002, "volume": 990},
        {"price_change_pct": 0.001, "volume": 1010},
        {"price_change_pct": -0.003, "volume": 1040},
        {"price_change_pct": 0.004, "volume": 970},
        {"price_change_pct": 0.002, "volume": 1030},
        {"price_change_pct": 0.18, "volume": 6500},
    ]
    labels = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]
    res = client.post(
        "/anomalies/detect",
        json={"symbol": "NVDA", "observations": observations, "contamination": 0.1, "labels": labels},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["model"] == "IsolationForest"
    assert body["anomaly_count"] >= 1
    assert any(a["index"] == 9 for a in body["anomalies"])
    assert body["metrics"]["precision"] >= 0.5
    assert body["metrics"]["recall"] >= 0.5


def test_portfolio_optimize_markowitz():
    res = client.post(
        "/portfolio/optimize",
        json={
            "returns_by_symbol": {
                "AAPL": [0.01, 0.02, -0.01, 0.015, 0.012, 0.008],
                "MSFT": [0.009, 0.019, -0.008, 0.014, 0.011, 0.007],
                "GLD": [-0.002, 0.001, 0.012, -0.001, 0.003, 0.004],
            },
            "objective": "max_sharpe",
        },
    )
    assert res.status_code == 200
    body = res.json()
    weights = body["weights"]
    assert abs(sum(weights.values()) - 1.0) < 0.01
    assert "sharpe_ratio" in body
    assert len(body["correlation_clusters"]) >= 2


def test_risk_profile_classify():
    res = client.post(
        "/risk-profile/classify",
        json={
            "horizon_years": 12,
            "max_drawdown_pct": 30,
            "experience_level": "advanced",
            "goal": "growth",
        },
    )
    assert res.status_code == 200
    assert res.json()["risk_profile"] == "aggressive"

    res_low = client.post(
        "/risk-profile/classify",
        json={
            "horizon_years": 2,
            "max_drawdown_pct": 5,
            "experience_level": "beginner",
            "goal": "preservation",
        },
    )
    assert res_low.status_code == 200
    assert res_low.json()["risk_profile"] == "conservative"


def test_assistant_chat_rag_and_disclaimer():
    res = client.post(
        "/assistant/chat",
        json={
            "question": "What is my AAPL position and what does Sharpe ratio mean?",
            "portfolio": {
                "cashBalance": 5000,
                "totalValue": 10000,
                "positions": [{"symbol": "AAPL", "quantity": 20, "avgBuyPrice": 180}],
            },
            "news": [{"symbol": "AAPL", "title": "Apple launches new chips", "sentimentLabel": "positive"}],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["grounded"] is True
    assert "AAPL" in body["answer"]
    assert "Not financial advice" in body["disclaimer"]
    assert len(body["sources"]) >= 1
