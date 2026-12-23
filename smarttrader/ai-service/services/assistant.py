import re
from typing import Any, Dict, List, Optional

DISCLAIMER = "Not financial advice. For educational and simulation purposes only."

DEFAULT_GLOSSARY = {
    "sharpe ratio": "Measures excess return per unit of portfolio volatility.",
    "realized pnl": "Actual profit or loss locked in from completed sell transactions.",
    "idempotency": "Ensures repeated identical order requests execute only once.",
    "markowitz": "Modern Portfolio Theory optimization balancing expected return and variance.",
    "drawdown": "Peak-to-trough percentage decline in portfolio value.",
}


def _tokenize(text: str) -> set:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def answer_with_rag(
    question: str,
    portfolio: Optional[Dict[str, Any]] = None,
    news: Optional[List[Dict[str, Any]]] = None,
    glossary: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    q_tokens = _tokenize(question)
    merged_glossary = {**DEFAULT_GLOSSARY, **{k.lower(): v for k, v in (glossary or {}).items()}}

    chunks: List[Dict[str, Any]] = []

    if portfolio:
        cash = portfolio.get("cashBalance", portfolio.get("cash_balance", 0))
        total = portfolio.get("totalValue", portfolio.get("total_value", cash))
        chunks.append({
            "source": "portfolio",
            "text": f"Portfolio cash balance is ${cash} out of total value ${total}.",
        })
        for pos in portfolio.get("positions", portfolio.get("exposures", [])):
            sym = str(pos.get("symbol", "")).upper()
            qty = pos.get("quantity", 0)
            avg = pos.get("avgBuyPrice", pos.get("avg_buy_price", 0))
            chunks.append({
                "source": f"position:{sym}",
                "text": f"Position {sym}: quantity {qty}, average buy price ${avg}.",
            })

    for item in news or []:
        sym = str(item.get("symbol", "")).upper()
        title = item.get("title", "")
        sentiment = item.get("sentimentLabel", item.get("sentiment", "neutral"))
        chunks.append({
            "source": f"news:{sym}",
            "text": f"News ({sym}, {sentiment}): {title}",
        })

    for term, definition in merged_glossary.items():
        chunks.append({
            "source": f"glossary:{term}",
            "text": f"{term.title()}: {definition}",
        })

    scored = []
    for chunk in chunks:
        c_tokens = _tokenize(chunk["text"] + " " + chunk["source"])
        overlap = len(q_tokens & c_tokens)
        scored.append((overlap, chunk))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    relevant = [c for score, c in scored if score > 0][:4]
    if not relevant and chunks:
        relevant = chunks[:2]

    answer_lines = [c["text"] for c in relevant] if relevant else [
        "No matching portfolio, news, or glossary data was provided to answer this question."
    ]

    return {
        "question": question,
        "answer": " ".join(answer_lines),
        "sources": [c["source"] for c in relevant],
        "grounded": True,
        "disclaimer": DISCLAIMER,
    }
