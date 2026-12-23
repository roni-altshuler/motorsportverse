'use client';

import Image from 'next/image';
import { useState } from 'react';
import { asset } from '@/lib/asset';
import { displayDate, type RaceFeed } from '@/lib/race-centre';
import { navigate, section } from './seasonNavigation';
import { Icon } from './Icon';

export function Spotlight({ feed }: { feed: RaceFeed }) {
  const [slide, setSlide] = useState(0);
  const slides = ['f1', 'nascar', 'wrc'].flatMap(key => {
    const series = feed.series.find(s => s.slug === key + '-predictions');
    const table = series?.tables?.[0];
    return series && table?.entries.length ? [{ key, series, table }] : [];
  });
  if (!slides.length) {
    const opening = feed.events.find(e => e.slug === 'f1-predictions' && !e.completed);
    if (!opening) return <h1 className="sr-only">{feed.season} race calendar</h1>;
    return <section className="spotlight" aria-label="Season preview">
      <Image src={asset('/brand/f1.webp')} alt="" priority fill sizes="100vw" />
      <div className="spot-copy">
        <p className="kicker"><i className="speed-mark" /> {feed.season} calendar</p>
        <h1>Formula 1</h1>
        <p className="spot-leader"><Icon name="flag" /><strong>{opening.name}</strong><span>{displayDate(opening.date)}</span></p>
        <p className="spot-cutoff">{feed.events.length} events across {feed.series.length} series</p>
        <div className="spot-actions"><button className="primary" onClick={() => navigate(new URLSearchParams({ series: opening.slug }), { scroll: true })}>
          Explore Formula 1 <Icon name="arrow" /></button></div>
      </div>
    </section>;
  }
  const current = slide % slides.length;
  const { key, series, table } = slides[current];
  const lead = table.entries[0];
  const replay = [...feed.events].reverse().find(e => e.slug === series.slug && e.sessions?.[0]?.replay);
  const open = () => navigate(section(new URLSearchParams(), 'standings', series.slug), { scroll: true });
  return <section className="spotlight" aria-label="Season spotlight" aria-roledescription="carousel">
    <Image key={key} src={asset(`/brand/${key}.webp`)} alt="" priority fill sizes="100vw" />
    <div className="spot-copy">
      <p className="kicker"><i className="speed-mark" /> {feed.season} season spotlight</p>
      <div aria-live="polite" aria-atomic="true">
        <h1>{series.sport}</h1>
        <p className="spot-leader"><Icon name="trophy" size={18} /><strong>{lead.name}</strong>
          {lead.points !== null && <span>{lead.points} pts</span>}<span>{lead.wins} wins</span></p>
        <p className="spot-cutoff">{table.basis === 'standings' ? 'Standings' : 'Recorded results'} through round {table.through}</p>
      </div>
      <div className="spot-actions">
        {replay && <button className="primary" onClick={() => navigate(new URLSearchParams({ race: replay.id, mode: 'replay' }), { scroll: true })}>
          Play AI replay <Icon name="arrow" /></button>}
        <button className="secondary" onClick={open}><Icon name="chart" />View standings</button>
      </div>
    </div>
    {slides.length > 1 && <div className="slide-controls">
      <div>{slides.map((s, i) => <button key={s.key} aria-label={`Show ${s.series.sport}`} aria-pressed={i === current} onClick={() => setSlide(i)} />)}</div>
      <button className="icon-button" aria-label="Previous spotlight" onClick={() => setSlide((current + slides.length - 1) % slides.length)}><Icon name="left" /></button>
      <button className="icon-button" aria-label="Next spotlight" onClick={() => setSlide((current + 1) % slides.length)}><Icon name="right" /></button>
    </div>}
  </section>;
}
