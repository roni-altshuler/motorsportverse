'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { displayDate, raceStatus, type RaceEvent, type RaceFeed } from '@/lib/race-centre';
import { Icon } from './Icon';
import { Spotlight } from './Spotlight';
import { RaceDetails } from './RaceDetails';
import { SeasonStats } from './SeasonStats';
import { goToSeason, navigate, section, useSeasonQuery } from './seasonNavigation';

const STORAGE = 'motorsportverse:favourite-series:v1';
const STATUS = { upcoming: 'Upcoming', completed: 'Results recorded', awaiting: 'Awaiting results', undated: 'Schedule pending' };
const subscribePrefs = () => () => {};
const readPrefs = () => {
  try { return localStorage.getItem(STORAGE) ?? '[]'; } catch { return '[]'; }
};
function parsePrefs(text: string): string[] {
  try {
    const ids: unknown = JSON.parse(text);
    if (Array.isArray(ids)) return ids.filter(id => typeof id === 'string');
  } catch { /* Ignore broken preferences. */ }
  return [];
}
function subscribeTime(fn: () => void) {
  const timer = window.setInterval(fn, 30000);
  return () => window.clearInterval(timer);
}
const clock = () => Math.floor(Date.now() / 1000) * 1000;
const tabs = [['recent', 'Results'], ['upcoming', 'Upcoming'], ['all', 'Full calendar']] as const;

export function RaceCentre({ feed, years = [] }: { feed: RaceFeed; years?: number[] }) {
  const params = useSeasonQuery();
  const saved = useSyncExternalStore(subscribePrefs, readPrefs, () => '[]');
  const [prefs, setPrefs] = useState<string[]>();
  const favourites = prefs ?? parsePrefs(saved);
  const view = params.get('view');
  const stats = view === 'standings' || view === 'compare';
  const linked = feed.events.find(e => e.id === params.get('race'));
  const requested = linked?.slug ?? params.get('series') ?? undefined;
  const laterSeason = years.filter(y => feed.season && y > feed.season).at(-1);
  const choices = feed.series.filter(s => stats ? s.tables?.length : feed.events.some(e => e.slug === s.slug));
  const active = choices.find(s => s.slug === requested);
  const series = stats ? active ?? choices[0] : active;
  const filter = series?.slug ?? (requested === 'favourites' ? 'favourites' : 'all');
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const selected = rail.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]');
    if (selected && rail.current) {
      const offset = selected.getBoundingClientRect().left - rail.current.getBoundingClientRect().left;
      if (offset < 0 || offset + selected.offsetWidth > rail.current.clientWidth) {
        rail.current.scrollLeft += offset - (rail.current.clientWidth - selected.offsetWidth) / 2;
      }
    }
  }, [filter, view]);
  const heading = !stats ? 'Race centre' : view === 'standings' ? 'Standings' : 'Head to head';
  function selectSeries(slug: string) {
    const next = section(params, stats ? view : 'races', slug);
    next.delete('schedule');
    navigate(next);
  }
  function selectYear(year: number) {
    const next = section(params, stats ? view : 'races', requested);
    for (const key of ['schedule', 'left', 'right']) next.delete(key);
    goToSeason(year, next);
  }
  return <div className="shell hub">
    <Spotlight feed={feed} />
    <section id="race-centre" aria-labelledby="race-centre-title">
      <div className="workspace-title">
        <h2 id="race-centre-title">{heading}</h2>
        {years.length > 0 && <label className="season-picker">
          <Icon name="calendar" />
          <select aria-label="Season" value={feed.season} onChange={e => selectYear(Number(e.target.value))}>
            {years.map(year => <option key={year} value={year}>{year} season</option>)}
          </select><Icon name="down" size={14} />
        </label>}
      </div>
      {choices.length > 0 && <div className="series-filters" ref={rail} role="group" aria-label="Filter by racing series">
        {!stats && <>
          <button aria-pressed={filter === 'all'} onClick={() => selectSeries('all')}>All series</button>
          <button aria-label="★ Following" aria-pressed={filter === 'favourites'} onClick={() => selectSeries('favourites')}><Icon name="star" size={14} />Following</button>
        </>}
        {choices.map(s => <button key={s.slug} aria-pressed={filter === s.slug} onClick={() => selectSeries(s.slug)}>
          <i style={{ background: s.accent }} />{s.sport}</button>)}
      </div>}
      {choices.length > 0 && requested && !active && !['all', 'favourites'].includes(requested) &&
        <p className="source-note">{requested.replace('-predictions', '').toUpperCase()} has no published {stats ? 'table' : 'calendar'} for {feed.season}. Showing available series.</p>}
      {stats ? series ? <SeasonStats key={series.slug} view={view} series={series} events={feed.events.filter(e => e.slug === series.slug)} />
        : <div className="empty-state"><p>Season statistics will appear once results are available.</p>
          <button className="secondary" onClick={() => navigate(new URLSearchParams())}>Explore the calendar</button></div>
        : <Schedule key={filter + (linked?.id ?? '')} laterSeason={laterSeason} feed={feed} favourites={favourites} setPrefs={setPrefs} filter={filter} linked={linked} />}
      <div className="hub-links"><Link href="/projects">Explore all series <Icon name="arrow" /></Link>
        <Link href="/docs">How predictions work <Icon name="arrow" /></Link></div>
    </section>
  </div>;
}

function Schedule({ feed, filter, linked, favourites, setPrefs, laterSeason }: {
  feed: RaceFeed; filter: string; linked?: RaceEvent; laterSeason?: number; favourites: string[]; setPrefs: (ids: string[]) => void;
}) {
  const params = useSeasonQuery();
  const time = useSyncExternalStore(subscribeTime, clock, () => feed.asOfTime ?? Date.parse(feed.asOf));
  const today = new Date(time).toISOString().slice(0, 10);
  const [query, setQuery] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);
  const [limit, setLimit] = useState(8);
  const [picked, setPicked] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLElement>(null);
  const scoped = feed.events.filter(e => filter === 'all' || filter === e.slug || filter === 'favourites' && favourites.includes(e.slug));
  const upcoming = (e: RaceEvent) => raceStatus(e, today) === 'upcoming' && (!e.start || Date.parse(e.start) > time);
  const defaultView = scoped.some(upcoming) ? 'upcoming' : scoped.some(e => e.completed) ? 'recent' : 'all';
  const schedule = linked ? linked.completed ? 'recent' : upcoming(linked) ? 'upcoming' : 'all'
    : tabs.find(([id]) => params.get('schedule') === id)?.[0] ?? defaultView;
  const ready = (e: RaceEvent) => upcoming(e) && e.contenders.length > 0 && (!e.forecasts || e.forecasts.some(m => m.date && m.date >= today));
  const term = query.toLowerCase().trim();
  const filtered = scoped.filter(e =>
    (schedule === 'all' || (schedule === 'upcoming' ? upcoming(e) : e.completed))
    && (!readyOnly || ready(e))
    && `${e.name} ${e.sport} ${e.location}`.toLowerCase().includes(term))
    .sort((a, b) => {
      const order = schedule === 'recent' ? -1 : 1;
      return Number(!a.date) - Number(!b.date) || order * ((a.date ?? '').localeCompare(b.date ?? '') || a.round - b.round)
        || a.sport.localeCompare(b.sport);
    });
  const selected = filtered.find(e => e.id === (picked ?? linked?.id)) ?? filtered[0];
  const visible = filtered.slice(0, limit);
  if (selected && !visible.includes(selected)) visible.unshift(selected);
  const series = feed.series.find(s => s.slug === selected?.slug);
  const pool = scoped.filter(e => e.id !== selected?.id && e.slug === selected?.slug && e.sessions?.some(s => s.replay))
    .sort((a, b) => b.round - a.round);
  function playAnother() {
    const race = pool.find(e => e.round < selected.round) ?? pool[0];
    if (!race) return;
    const session = race.sessions!.find(s => s.replay)!;
    navigate(new URLSearchParams({ race: race.id, mode: 'replay', session: session.label }), { scroll: true });
  }
  const following = selected && favourites.includes(selected.slug);
  const emptyFavourites = filter === 'favourites' && !scoped.length;
  function follow() {
    const next = following ? favourites.filter(id => id !== selected.slug) : [...favourites, selected.slug];
    setPrefs(next);
    try { localStorage.setItem(STORAGE, JSON.stringify(next)); } catch { /* Session-only. */ }
  }
  function switchTab(tab: string, only = false) {
    const next = section(params, 'races', filter);
    next.set('schedule', tab);
    setReadyOnly(only); setPicked(undefined); setLimit(8);
    navigate(next, { replace: true });
  }
  useEffect(() => { if (list.current) list.current.scrollTop = 0; }, [schedule, query, readyOnly]);
  useEffect(() => {
    if (linked && window.matchMedia?.('(max-width: 760px)').matches) detail.current?.scrollIntoView();
  }, [linked]);
  function pick(event: RaceEvent) {
    setPicked(event.id);
    if (window.matchMedia?.('(max-width: 760px)').matches) {
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView();
    }
  }
  return <>
    <div className="race-toolbar">
      <div className="race-view-switch" role="group" aria-label="Race schedule view">
        {tabs.map(([id, label]) => <button key={id} aria-pressed={id === schedule} onClick={() => switchTab(id)}>{label}</button>)}
      </div>
      <label className="ready-filter" hidden={schedule !== 'upcoming' && !scoped.some(ready)}>
        <input type="checkbox" checked={readyOnly} onChange={e => switchTab('upcoming', e.target.checked)} /> Forecasts ready
      </label>
      <label className="race-search"><Icon name="search" />
        <input type="search" aria-label="Search races" placeholder="Search races or circuits" value={query} onChange={e => { setQuery(e.target.value); setLimit(8); }} /></label>
    </div>
    {!selected || !series ? <div className="empty-state">
      <h3>{emptyFavourites ? 'Build your own grid.' : 'No races in this view.'}</h3>
      <p>{emptyFavourites ? 'Choose a race, then follow its series to keep it here.' : schedule === 'upcoming' && !term ? 'No more races match this schedule. Browse results or switch seasons.' : 'Try another series or clear your search.'}</p>
      {laterSeason && schedule === 'upcoming' && !term && !emptyFavourites &&
        <Link className="primary" href={`/seasons/${laterSeason}/#race-centre`}>See the {laterSeason} calendar <Icon name="arrow" /></Link>}
      <button className="secondary" onClick={() => { setQuery(''); setReadyOnly(false); navigate(new URLSearchParams({ schedule: 'all' })); }}>Explore the calendar</button>
    </div> : <div className="race-workspace">
      <div className="race-list" ref={list} aria-label="Races">
        {visible.map(event => {
          const [day, month] = event.date ? displayDate(event.date).split(' ') : ['R' + event.round, 'TBC'];
          return <button key={event.id} className="race-row" aria-pressed={selected.id === event.id} onClick={() => pick(event)}>
            <span className="race-date">{day}<small>{month}</small></span>
            <span className="race-row-main">
              <span><i style={{ background: event.accent }} /><span className="race-sport">{event.sport}</span> · R{String(event.round).padStart(2, '0')}</span>
              <strong>{event.name}</strong>
              <small>{ready(event) ? 'Forecast available' : event.location || STATUS[raceStatus(event, today)]}</small>
            </span>
            <span className="sr-only">{STATUS[raceStatus(event, today)]}</span><Icon name="right" />
          </button>;
        })}
        {filtered.length > limit && <button className="secondary more" onClick={() => setLimit(n => n + 12)}>Show more races ({filtered.length - limit})</button>}
        <p className="source-note" aria-live="polite">{filtered.length} events · Calendar dates</p>
      </div>
      <aside className="race-focus" aria-label="Selected race" tabIndex={-1} ref={detail}>
        <button className="back-list" onClick={() => { list.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus(); list.current?.scrollIntoView(); }}>
          <Icon name="left" />Back to races</button>
        <RaceDetails key={selected.id} event={selected} seasonPath={!!feed.season}
          playAnother={pool.length ? playAnother : undefined} series={series} following={following} follow={follow}
          today={today} canForecast={ready(selected)} />
      </aside>
    </div>}
  </>;
}
