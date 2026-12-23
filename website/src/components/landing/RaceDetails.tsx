'use client';

import { useState } from 'react';
import { asset } from '@/lib/asset';
import Link from 'next/link';
import { displayDate, isStale, raceStatus, type RaceEvent, type SeriesEvidence, type Classification } from '@/lib/race-centre';
import { ForecastExplorer } from './ForecastExplorer';
import { Icon } from './Icon';
import { PredictionReplay } from './PredictionReplay';
import { navigate, useSeasonQuery } from './seasonNavigation';

const VERDICTS: Record<string, string> = {
  better: 'Beating the baseline', worse: 'Behind the baseline', inconclusive: 'No clear edge yet',
  insufficient: 'Building the evidence', unavailable: 'Not yet benchmarked',
};

export function Source({ series }: { series: SeriesEvidence }) {
  return <p className="source-note">Source · {series.attribution
    ? <a href={series.attribution} target="_blank" rel="noreferrer">{series.source} ↗</a>
    : series.source ?? 'Series export'}</p>;
}

interface Props {
  event: RaceEvent;
  series: SeriesEvidence;
  today: string;
  following: boolean;
  follow: () => void;
  canForecast: boolean;
  seasonPath: boolean;
  replayOptions: RaceEvent[];
}

export function RaceDetails({ event, series, today, following, follow, canForecast, seasonPath, replayOptions }: Props) {
  const [message, setMessage] = useState('');
  const params = useSeasonQuery();
  const scope = params.get('session');
  const replay = params.get('mode') === 'replay';
  const markets = event.forecasts?.filter(m => m.date && m.date >= today) ?? [];
  const market = markets.find(m => m.session === scope) ?? markets[0];
  const result = event.sessions?.find(s => s.label === scope) ?? event.sessions?.[0];
  const labels = result ? event.sessions!.map(s => s.label) : canForecast ? markets.map(m => m.session) : [];
  const table = series.tables?.find(t => t.scope === result?.scope || t.label === market?.session) ?? series.tables?.[0];
  const alternatives = replay && result?.replay
    ? replayOptions.filter(race => race.sessions?.some(s => s.scope === result.scope && s.replay)) : [];
  const another = alternatives.find(race => race.round < event.round) ?? alternatives[0];
  function playAnother() {
    const session = another?.sessions?.find(s => s.scope === result?.scope);
    if (session) navigate(new URLSearchParams({ race: another.id, mode: 'replay', session: session.label }), { scroll: true });
  }
  const updated = event.updatedAt?.slice(0, 10);
  async function share() {
    const url = new URL(location.href);
    if (seasonPath) url.pathname = asset(`/seasons/${event.season}/`);
    const query = new URLSearchParams({ race: event.id });
    const active = result?.label ?? market?.session;
    if (active && labels.length > 1) query.set('session', active);
    if (replay) query.set('mode', 'replay');
    url.search = query.toString();
    url.hash = 'race-centre';
    try { await navigator.clipboard.writeText(url.toString()); setMessage('Race link copied.'); }
    catch { setMessage(url.toString()); }
  }
  return <>
    <div className="race-meta">
      <p className="kicker"><i style={{ background: event.accent }} />{event.sport} · Round {event.round}</p>
      <button className="follow" aria-pressed={following} onClick={follow}
        aria-label={`${following ? 'Unfollow' : 'Follow'} ${event.sport}`}><Icon name="star" filled={following} size={15} />{following ? 'Following' : 'Follow'}</button>
      <button className="icon-button" aria-label="Copy race link" title="Copy race link" onClick={share}><Icon name="share" /></button>
    </div>
    {message && <p role="status" className="source-note">{message}</p>}
    <h3>{event.name}</h3>
    <p className="race-location"><Icon name="calendar" size={14} />{displayDate(event.date)} {event.date?.slice(0, 4)}
      {event.location && <><Icon name="pin" size={14} />{event.location}</>}</p>
    {labels.length > 1 && <div className="race-view-switch" role="group" aria-label="Session">
      {labels.map(label => <button key={label} aria-pressed={label === (result?.label ?? market?.session)} onClick={() => {
        const next = new URLSearchParams(params);
        next.set('session', label);
        setMessage('');
        navigate(next, { replace: true });
      }}>{label}</button>)}
    </div>}
    {series.preview && <p className="source-note">Calendar preview · {series.sport === 'WRC' ? 'Rally start date' : 'Event weekend end date'}. Dates may change.</p>}
    {result?.replay && <div className="race-view-switch replay-switch" role="group" aria-label="Race analysis">
      {['Finish order', 'AI replay'].map((label, i) => <button key={label} aria-pressed={Boolean(i) === replay}
        onClick={() => {
          const next = new URLSearchParams(params);
          if (i) next.set('mode', 'replay'); else next.delete('mode');
          navigate(next, { replace: true });
        }}>{label}</button>)}
    </div>}
    {result?.replay && replay ? <PredictionReplay key={result.scope} result={result} replay={result.replay} series={series} />
      : result ? <FinishTable key={result.scope} result={result} series={series} />
      : canForecast ? <>
        <ForecastExplorer key={market?.session} event={market ? { ...event, ...market } : event} />
        <p className="source-note">{updated && !Number.isNaN(Date.parse(updated)) ? `Data updated ${displayDate(updated)} ${updated.slice(0, 4)}.` : 'Update time unavailable.'}
          {isStale(event, today) && ' This snapshot may be out of date.'}</p>
      </> : <div className="forecast-pending">
        <h4>{event.completed ? 'The result is in.' : raceStatus(event, today) === 'awaiting' ? 'Waiting for the result.' : 'No pre-race forecast available.'}</h4>
        <p>{event.completed ? 'This export does not include a confirmed finishing order.' : 'You can check the series dashboard for session updates.'}</p>
      </div>}
    {another && <button className="secondary more" onClick={playAnother}>Play another race <Icon name="arrow" /></button>}
    {table && <div className="race-actions">
      {(['standings', 'compare'] as const).map(view => <button key={view} className="secondary" onClick={() =>
        navigate(new URLSearchParams({ view, series: series.slug, scope: table.scope }), { scroll: true })}>
        <Icon name={view === 'compare' ? 'chart' : 'trophy'} />{view === 'compare' ? 'Compare' : 'Standings'}</button>)}
    </div>}
    {(!replay || !result?.replay) && (series.rounds > 0 || canForecast) && <div className="race-evidence">
      <p className="kicker">Model performance {series.scope && `· ${series.scope}`}</p>
      <strong>{VERDICTS[series.verdict] ?? VERDICTS.unavailable}</strong>
      {series.modelError !== null && series.baselineError !== null && <div className="evidence-values">
        <span><b>{series.modelError.toFixed(2)}</b>Model</span><span><b>{series.baselineError.toFixed(2)}</b>{series.baseline}</span></div>}
      <p>{series.rounds > 0 ? `Average position error · lower is better · ${series.rounds} paired rounds.` : series.note}</p>
      <details><summary>What this comparison means</summary><p>{series.note}</p>
        <Link href="/track-record">Review model track records →</Link></details>
    </div>}
    <div className="race-bottom"><Source series={series} /><a href={event.href}>Explore {event.sport} <Icon name="launch" size={14} /></a></div>
  </>;
}

function FinishTable({ result, series }: { result: Classification; series: SeriesEvidence }) {
  const [full, setFull] = useState(false);
  const hasModel = result.basis !== 'results';
  const verified = result.basis === 'verified';
  const shown = full ? result.rows : result.rows.slice(0, 5);
  return <div className="finish">
    <table className="rank-table">
      <caption className="sr-only">{result.label} finishing order</caption>
      <thead><tr><th>Pos</th><th>Competitor</th>{hasModel && <><th>{verified ? 'Forecast' : 'Saved pick'}</th><th>Gain</th></>}</tr></thead>
      <tbody>{shown.map(([code, actual, predicted]) => {
        const gain = predicted === null ? null : predicted - actual;
        return <tr key={code}><td><span className="rank" data-rank={actual}>{actual}</span></td>
          <th scope="row">{series.names?.[code] ?? code}</th>
          {hasModel && <><td>{predicted ?? '—'}</td>
            <td className={!gain ? '' : gain > 0 ? 'gain' : 'loss'}>{gain === null ? '—' : gain > 0 ? '+' + gain : gain}</td></>}
        </tr>;
      })}</tbody>
    </table>
    {result.rows.length > 5 && <button className="expand" aria-expanded={full} onClick={() => setFull(!full)}>
      {full ? 'Show top five' : `Show all ${result.rows.length} positions`} <Icon name="down" size={14} /></button>}
    {hasModel && <p className="source-note">{verified ? 'Verified pre-race forecast.' : 'Historical comparison. Saved picks may have changed after the race.'} Positive gains mean a better finish than the model picked.</p>}
  </div>;
}
