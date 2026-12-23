from typing import Any, Dict


def classify_risk_profile(answers: Dict[str, Any]) -> Dict[str, Any]:
    score = 0

    horizon = int(answers.get("horizon_years", 3))
    if horizon >= 10:
        score += 30
    elif horizon >= 4:
        score += 18
    else:
        score += 6

    drawdown = float(answers.get("max_drawdown_pct", 15))
    if drawdown >= 25:
        score += 30
    elif drawdown >= 12:
        score += 18
    else:
        score += 6

    exp = str(answers.get("experience_level", "intermediate")).lower()
    exp_map = {"beginner": 6, "intermediate": 14, "advanced": 22}
    score += exp_map.get(exp, 14)

    goal = str(answers.get("goal", "balanced")).lower()
    goal_map = {"preservation": 4, "income": 8, "balanced": 12, "growth": 18}
    score += goal_map.get(goal, 12)

    if score >= 70:
        profile = "aggressive"
        rationale = "Long horizon, high drawdown tolerance, and growth orientation."
    elif score >= 40:
        profile = "moderate"
        rationale = "Balanced trade-off between capital growth and volatility control."
    else:
        profile = "conservative"
        rationale = "Shorter horizon or lower drawdown tolerance prioritizing capital preservation."

    return {
        "risk_profile": profile,
        "score": score,
        "max_score": 100,
        "rationale": rationale,
    }
