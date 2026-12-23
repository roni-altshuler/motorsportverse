'use client';

import { useState } from 'react';
import type { Classification, Replay, SeriesEvidence } from '@/lib/race-centre';
import { Icon } from './Icon';

interface Props {
  replay: Replay;
  result: Classification;
  series: SeriesEvidence;
}

export function PredictionReplay({ replay, result, series }: Props) {
  const [pick, setPick] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [full, setFull] = useState(false);
  const name = (code: string) => series.names?.[code] ?? code;
  const { probabilities, evaluated, hits, baselineHits } = replay;
  const favourite = probabilities[0][0];
  const winner = result.rows[0][0];
  const missing = !probabilities.some(([code]) => code === winner);
  const shown = full ? probabilities : probabilities.slice(0, 5);
  return <section className="replay" aria-label="Prediction replay">
    <p className="kicker">Historical backtest · {result.label}</p>
    <h4>Who would you pick?</h4>
    <p className="source-note">The model learned from {replay.rounds} earlier results in this season and assumes the previous field returns. These chances were reconstructed after the event.</p>
    <div className="play-pick">
      <select aria-label="Your winner" disabled={revealed} value={pick} onChange={e => setPick(e.target.value)}>
        <option value="">Choose a winner</option>
        {probabilities.map(([code]) => <option key={code} value={code}>{name(code)}</option>)}
      </select>
      <button className="primary" onClick={() => { setRevealed(!revealed); if (revealed) setPick(''); }}>
        {revealed ? 'Try again' : 'Reveal winner'} <Icon name="arrow" />
      </button>
    </div>
    {revealed && <div className="reveal-answer" role="status">
      <strong><Icon name="trophy" />{name(winner)} won</strong>
      <p>{pick && (pick === winner ? 'You picked the winner. ' : 'Your pick missed. ')}
        {winner === favourite ? 'The model picked the winner.' : 'The model missed.'}
        {missing && ' The winner was absent from the previous field.'}</p>
    </div>}
    <ol aria-label="Model win probabilities">
      {shown.map(([code, p]) => <li key={code}>
        <span>{name(code)} {code === pick && <small>My pick</small>}</span><b>{(p * 100).toFixed(1)}%</b>
        <span className="probability-track"><span style={{ width: `${p * 100}%`, background: 'var(--teal)' }} /></span>
      </li>)}
    </ol>
    {probabilities.length > 5 && <button className="expand" aria-expanded={full} onClick={() => setFull(!full)}>
      {full ? 'Show top five' : `Show all ${probabilities.length} chances`} <Icon name="down" size={14} /></button>}
    <p className="source-note">Model pick · {name(favourite)}<br />Previous winner · {name(replay.baseline)}</p>
    <div className="race-evidence">
      <p className="kicker">Earlier backtests · {result.label}</p>
      {evaluated ? <><div className="evidence-values">
        <span><b>{hits}/{evaluated}</b>Model hits</span><span><b>{baselineHits}/{evaluated}</b>Previous winner hits</span>
      </div><p>{hits === baselineHits ? 'The two methods are level.' : hits > baselineHits ? 'The model has more hits.' : 'The previous winner has more hits.'} Only earlier rounds are counted.</p></>
        : <p>This is the first eligible round after three rounds of training.</p>}
      <details><summary>How this replay works</summary><p>Before each round the model weighs recent finishes, average finishing position, wins and podiums. It learns again after the result. Each class and session starts fresh every season. Entrants missing from the previous field cannot be picked. The probabilities are uncalibrated and excluded from the verified forecast record.</p></details>
    </div>
  </section>;
}
