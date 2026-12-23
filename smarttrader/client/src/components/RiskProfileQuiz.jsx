import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client';
import { setRiskProfile } from '../store/authSlice';

export function RiskProfileQuiz() {
  const dispatch = useDispatch();
  const currentProfile = useSelector((s) => s.auth.riskProfile);
  const [horizonYears, setHorizonYears] = useState(5);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(15);
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [goal, setGoal] = useState('balanced');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const data = await api.classifyRiskProfile({
        horizon_years: Number(horizonYears),
        max_drawdown_pct: Number(maxDrawdownPct),
        experience_level: experienceLevel,
        goal,
      });
      setResult(data);
      dispatch(setRiskProfile(data.risk_profile));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Risk Profile Quiz</h3>
        <span className="badge badge-live">{currentProfile}</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="row">
          <div className="field">
            <label htmlFor="rp-horizon">Horizon (Years)</label>
            <input
              id="rp-horizon"
              type="number"
              min="1"
              value={horizonYears}
              onChange={(e) => setHorizonYears(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rp-dd">Max Drawdown (%)</label>
            <input
              id="rp-dd"
              type="number"
              min="1"
              max="80"
              value={maxDrawdownPct}
              onChange={(e) => setMaxDrawdownPct(e.target.value)}
            />
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="rp-exp">Experience</label>
            <select
              id="rp-exp"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rp-goal">Goal</label>
            <select id="rp-goal" value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="preservation">Preservation</option>
              <option value="income">Income</option>
              <option value="balanced">Balanced</option>
              <option value="growth">Growth</option>
            </select>
          </div>
        </div>
        <button type="submit" style={{ width: '100%' }}>
          Classify Risk Profile
        </button>
      </form>
      {result && (
        <div className="alert alert-ok">
          <strong>{result.risk_profile.toUpperCase()}</strong> ({result.score}/100) — {result.rationale}
        </div>
      )}
      {error && <div className="alert alert-err">{error}</div>}
    </div>
  );
}
