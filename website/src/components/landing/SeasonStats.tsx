'use client';

import { asset } from '@/lib/asset';
import { useState } from 'react';
import type { RaceEvent, SeriesEvidence, SeasonTable, Ranking } from '@/lib/race-centre';
import { Icon } from './Icon';
import { Source } from './RaceDetails';
import { navigate, useSeasonQuery } from './seasonNavigation';

type Props = { series: SeriesEvidence; events: RaceEvent[]; view: 'standings' | 'compare' };

export function SeasonStats({ series, events, view }: Props) {
  const query = useSeasonQuery();
  const tables = series.tables!;
  const table = tables.find(t => t.scope === query.get('scope')) ?? tables[0];
  const left = table.entries.find(e => e.code === query.get('left')) ?? table.entries[0];
  const other = table.entries.filter(e => e !== left);
  const right = other.find(e => e.code === query.get('right')) ?? other[0];
  function compare(a: string, b?: string) {
    const next = new URLSearchParams({ series: series.slug, scope: table.scope, view: 'compare', left: a });
    if (b) next.set('right', b);
    navigate(next, { scroll: view !== 'compare' });
  }
  return <div className="stats-panel">
    <div className="stats-top">
      <div><h3>{series.sport} · {table.basis === 'results' ? 'Race results' : 'Championship'}</h3>
        <p className="source-note">{table.through > 0 && `Through round ${table.through} · `}{table.entries.length} competitors
          {table.basis === 'results' && ' · Ranked by recorded wins and podiums. Championship points unavailable.'}</p>
      </div>
      {tables.length > 1 && <div className="race-view-switch" aria-label="Class">
        {tables.map(t => <button key={t.scope} aria-pressed={table === t}
          onClick={() => navigate(new URLSearchParams({ view, series: series.slug, scope: t.scope }))}>{t.label}</button>)}
      </div>}
    </div>
    {view === 'standings' ? <Leaderboard key={table.scope} table={table} compare={compare} />
      : !right ? <p>Two competitors are needed for a comparison.</p>
      : <Comparison key={table.scope} table={table} events={events} left={left} right={right} compare={compare} />}
    <Source series={series} />
  </div>;
}

type Compare = (a: string, b?: string) => void;
function Leaderboard({ table, compare }: { table: SeasonTable; compare: Compare }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'wins' | 'podiums' | 'points' | 'rank'>('rank');
  const list = table.entries.filter(e => `${e.name} ${e.team} ${e.code}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort !== 'rank') list.sort((a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity));
  const hasPoints = table.basis === 'standings';
  const max = Math.max(1, ...table.entries.map(e => hasPoints ? e.points ?? 0 : e.podiums));
  return <>
    <div className="table-tools">
      <label className="race-search"><Icon name="search" /><input type="search" aria-label="Find a competitor" placeholder="Find a competitor or team" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <span>Choose a name to compare</span>
    </div>
    <table className="rank-table standings">
      <thead><tr>
        <th><button onClick={() => setSort('rank')}>{hasPoints ? 'Pos' : '#'}</button></th>
        <th>Competitor</th>
        {(['wins', 'podiums', 'points'] as const).map(k => k === 'points' && !hasPoints ? null :
          <th key={k} aria-sort={sort === k ? 'descending' : 'none'}><button onClick={() => setSort(sort === k ? 'rank' : k)}>{k}{sort === k && ' ↓'}</button></th>)}
      </tr></thead>
      <tbody>{list.map(e => <tr key={e.code}>
        <td><span className="rank" data-rank={e.position}>{hasPoints ? e.position ?? '—' : table.entries.indexOf(e) + 1}</span></td>
        <th scope="row"><button aria-label={`Compare ${e.name}`} onClick={() => compare(e.code)}>
          <i style={{ background: e.color || 'var(--hairline-strong)' }} /><span>{e.name}{e.team && <small>{e.team}</small>}</span><Icon name="chart" size={14} /></button>
          <div className="stand-bar"><span style={{ width: `${100 * Math.max(0, hasPoints ? e.points ?? 0 : e.podiums) / max}%`, background: e.color || 'var(--silver)' }} /></div>
        </th><td>{e.wins}</td><td>{e.podiums}</td>{hasPoints && <td>{e.points ?? '—'}</td>}
      </tr>)}</tbody>
    </table>
    {!list.length && <p className="empty-state">No competitors match this search.</p>}
  </>;
}

interface ComparisonProps { table: SeasonTable; left: Ranking; right: Ranking; events: RaceEvent[]; compare: Compare }
function Comparison({ table, left, right, events, compare }: ComparisonProps) {
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState('points');
  const shared = events.flatMap(e => {
    const session = e.sessions?.find(s => s.scope === table.scope);
    if (!session) return [];
    const a = session.rows.find(([id]) => id === left.code)?.[1];
    const b = session.rows.find(([id]) => id === right.code)?.[1];
    return a && b ? [{ round: e.round, name: e.name, a, b, id: e.id, session: session.label }] : [];
  }).sort((a, b) => a.round - b.round);
  const points = left.history.length > 0 && left.history.length === right.history.length
    ? left.history.map((a, i) => {
      const event = events.find(e => e.round === i + 1);
      const session = event?.sessions?.find(s => s.scope === table.scope);
      return { round: i + 1, name: event?.name ?? '', id: session && event?.id, session: session?.label, a, b: right.history[i] };
    }) : [];
  const showPoints = points.length > 0 && (mode === 'points' || !shared.length);
  const wins = shared.filter(r => r.a < r.b).length;
  const losses = shared.filter(r => r.b < r.a).length;
  function pick(a: string, b: string) { setMessage(''); compare(a, b); }
  async function copy() {
    const url = new URL(location.href);
    if (events.length) url.pathname = asset(`/seasons/${events[0].season}/`);
    url.search = new URLSearchParams({ view: 'compare', series: events[0]?.slug ?? '', scope: table.scope, left: left.code, right: right.code }).toString();
    try { await navigator.clipboard.writeText(url.href); setMessage('Comparison copied.'); }
    catch { setMessage(url.href); }
  }
  return <>
    <div className="pair">
      {[left, right].map((entry, i) => <div key={i} className="driver-choice">
        <label><i /><select aria-label={i ? 'Second competitor' : 'First competitor'} value={entry.code}
          onChange={e => i ? pick(left.code, e.target.value) : pick(e.target.value, right.code)}>
          {table.entries.map(d => <option key={d.code} value={d.code} disabled={d === (i ? left : right)}>{d.name}</option>)}
        </select></label>
        <p>{entry.team || entry.name}</p>
        <div>{entry.points !== null && <span><b>{entry.points}</b>Points</span>}<span><b>{entry.wins}</b>Wins</span><span><b>{entry.podiums}</b>Podiums</span></div>
      </div>)}
      <button className="icon-button" aria-label="Swap competitors" onClick={() => pick(right.code, left.code)}><Icon name="swap" /></button>
    </div>
    <div className="chart-top">
      <h4>{showPoints ? 'Season points' : 'Finishing positions'}</h4>
      {points.length > 0 && shared.length > 0 && <div className="race-view-switch">
        <button aria-pressed={showPoints} onClick={() => setMode('points')}>Points</button>
        <button aria-pressed={!showPoints} onClick={() => setMode('finish')}>Finishes</button>
      </div>}
    </div>
    <Chart key={showPoints ? 'points' : 'finish'} points={showPoints} samples={showPoints ? points : shared} left={left} right={right} />
    <div className="head-to-head">
      <span><b>{wins} – {losses}</b> · Finishes ahead in {shared.length} shared {table.label.toLowerCase()} results{shared.length > wins + losses && ` · ${shared.length - wins - losses} tied`}</span>
      <button className="secondary" onClick={copy}><Icon name="share" />Copy comparison</button>
    </div>
    {message && <p className="source-note" role="status">{message}</p>}
    {!points.length && <p className="source-note">Complete round-by-round points are unavailable for this pair. Only rounds with both finishes are plotted.</p>}
  </>;
}

interface Sample { round: number; name: string; a: number; b: number; id?: string; session?: string }
function Chart({ samples, points, left, right }: { samples: Sample[]; points: boolean; left: Ranking; right: Ranking }) {
  const [index, setIndex] = useState<number>();
  if (!samples.length) return <p className="empty-state">These two competitors have no shared results in this class.</p>;
  const last = samples.length - 1;
  const at = Math.min(index ?? last, last);
  const sample = samples[at];
  const max = Math.max(points ? 1 : 2, ...samples.flatMap(s => [s.a, s.b]));
  const x = (i: number) => last ? i * 1000 / last : 500;
  const y = (n: number) => points ? 200 - (n / max) * 200 : (n - 1) / (max - 1) * 200;
  const gap = Math.abs(sample.a - sample.b);
  return <div className="history-chart">
    <div className="chart-readout">
      <span>{left.name} <b>{!points && 'P'}{sample.a}</b></span>
      <span>{gap ? `${Number(gap.toFixed(2))} ${points ? 'pts' : 'places'} apart` : 'Level'}</span>
      <span>{right.name} <b>{!points && 'P'}{sample.b}</b></span>
    </div>
    <div className="plot" onPointerMove={e => {
      if (e.pointerType === 'touch') return;
      const box = e.currentTarget.getBoundingClientRect();
      setIndex(Math.max(0, Math.round((e.clientX - box.left) / box.width * last)));
    }}>
      <span>{points ? max : 'P1'}</span><span>{points ? 0 : 'P' + max}</span>
      <svg aria-hidden viewBox="0 0 1000 200" preserveAspectRatio="none">
        {[0, 50, 100, 150, 200].map(n => <path key={n} d={`M0 ${n}H1000`} stroke="var(--hairline-strong)" vectorEffect="non-scaling-stroke" />)}
        <path d={`M${x(at)} 0v200`} stroke="var(--silver)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
        {(['a', 'b'] as const).map(key => <polyline key={key} points={samples.map((s, i) => `${x(i)},${y(s[key])}`).join(' ')}
          fill="none" stroke={key === 'a' ? 'var(--left)' : 'var(--right)'} strokeWidth="3" strokeDasharray={key === 'a' ? undefined : '8 4'} vectorEffect="non-scaling-stroke" />)}
      </svg>
      {(['a', 'b'] as const).map(key => <i key={key} style={{ left: x(at) / 10 + '%', top: y(sample[key]) / 2 + '%' }} />)}
      {last > 0 && <input type="range" aria-label="Explore rounds" aria-valuetext={`Round ${sample.round}, ${left.name} ${sample.a}, ${right.name} ${sample.b}`}
        min="0" max={last} value={at} onChange={e => setIndex(Number(e.target.value))} />}
    </div>
    <div className="round-switch">
      <button className="icon-button" aria-label="Previous round" disabled={!at} onClick={() => setIndex(at - 1)}><Icon name="left" /></button>
      <button className="round-link" disabled={!sample.id} onClick={() => {
        if (sample.id && sample.session) navigate(new URLSearchParams({ race: sample.id, session: sample.session }), { scroll: true });
      }}>R{sample.round} · {sample.name} <Icon name="arrow" size={14} /></button>
      <button className="icon-button" aria-label="Next round" disabled={at === last} onClick={() => setIndex(at + 1)}><Icon name="right" /></button>
    </div>
  </div>;
}
