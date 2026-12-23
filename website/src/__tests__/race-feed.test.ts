import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getRaceFeed, extractContenders, seasonIndex } from '@/lib/race-feed';
import { isStale, raceStatus, type RaceEvent } from '@/lib/race-centre';
import type { Project } from '@/types/registry';
const project: Project = { slug: 'f2-predictions', name: 'F2', sport: 'Formula 2', maturity: 'production', category: 'open-wheel', summary: 'test' };
const forecast = { season: 2026, round: 3, feature: { markets: { win: { AAA: { probability: .7 }, BBB: { probability: .3 } } } } };
let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'race-feed-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
function publish(file: string, data: unknown) {
  const dir = join(root, 'projects/f2-predictions/website/public/data');
  mkdirSync(join(dir, 'probabilities'), { recursive: true }); writeFileSync(join(dir, file), JSON.stringify(data));
}
function index() {
  publish('f2.json', { season: 2026, generatedAt: '2026-09-01T12:00:00Z', calendar: [
    { round: 1, name: 'Scored', featureDate: '2026-08-01', completed: true },
    { round: 2, name: 'Missing result', featureDate: '2026-09-01', completed: false },
    { round: 3, name: 'Next race', featureDate: '2026-09-20', completed: false },
  ], driverStandings: [{ code: 'AAA', name: 'Real Driver' }] });
}
it('joins published forecasts by calendar round, season and roster', () => {
  index(); publish('probabilities/round_03.json', forecast);
  const feed = getRaceFeed([project], root, new Date('2026-09-18'));
  expect(feed.events.map(e => raceStatus(e, feed.asOf))).toEqual(['completed', 'awaiting', 'upcoming']);
  expect(feed.events[2].contenders[0]).toMatchObject({ name: 'Real Driver', win: .7 });
  expect(feed.events[0].contenders).toEqual([]); expect(isStale(feed.events[2], feed.asOf)).toBe(true);
});
it('rejects a forecast from another season or round', () => {
  index(); publish('probabilities/round_03.json', { ...forecast, season: 2025 });
  expect(getRaceFeed([project], root).events[2].contenders).toEqual([]);
  publish('probabilities/round_03.json', { ...forecast, round: 4 });
  expect(getRaceFeed([project], root).events[2].contenders).toEqual([]);
});
it('supports F1 arrays and rejects malformed probability mass', () => {
  const raw = { markets: { win: [{ driver: 'AAA', probability: .7 }, { driver: 'BBB', probability: .3 }] } };
  expect(extractContenders(raw, []).contenders).toHaveLength(2); raw.markets.win[1].probability = .7;
  expect(extractContenders(raw, []).contenders).toEqual([]);
});
it('never mistakes class win probabilities for an overall win market', () => {
  expect(extractContenders({ classes: [{ markets: { win: { AAA: { probability: 1 } } } }] }, []).contenders).toEqual([]);
});
it('handles unavailable evidence and missing dates honestly', () => {
  const feed = getRaceFeed([project], root); expect(feed.events).toEqual([]);
  expect(feed.series[0].verdict).toBe('unavailable');
  expect(raceStatus({ completed: false, date: null } as RaceEvent, '2026-09-18')).toBe('undated');
});
it('expires upcoming status as time passes', () => {
  const event = { completed: false, date: '2026-09-18' } as RaceEvent;
  expect(raceStatus(event, '2026-09-18')).toBe('upcoming'); expect(raceStatus(event, '2026-09-19')).toBe('awaiting');
});

it('uses explicit completed round IDs for the F1 calendar, including gaps', () => {
  publish('f2.json', { season: 2026, completedRounds: [1, 3], calendar: [
    { round: 1, date: '2026-03-01' }, { round: 2, date: '2026-03-08' }, { round: 3, date: '2026-03-15' },
  ] });
  expect(getRaceFeed([project], root).events.map(e => e.completed)).toEqual([true, false, true]);
});

it('suppresses the whole podium column if its field, mass or nesting is invalid', () => {
  const win = { A: { probability: .7 }, B: { probability: .1 }, C: { probability: .1 }, D: { probability: .1 } };
  const valid = { A: { probability: .9 }, B: { probability: .7 }, C: { probability: .7 }, D: { probability: .7 } };
  expect(extractContenders({ markets: { win, podium: valid } }, []).contenders.every(d => d.podium !== null)).toBe(true);
  for (const podium of [{ ...valid, A: { probability: .6 }, B: { probability: 1 } }, { ...valid, D: { probability: .1 } }, { A: valid.A }]) {
    expect(extractContenders({ markets: { win, podium } }, []).contenders.every(d => d.podium === null)).toBe(true);
  }
});
it('discovers published active and archived seasons and keeps future cards forecast-only', () => {
  const dir = join(root, 'projects/f2-predictions/website/public/data');
  const archive = join(dir, 'seasons/2025');
  mkdirSync(archive, { recursive: true });
  publish('seasons/2025/f2.json', { season: 2025, calendar: [{ round: 1, name: 'Archive', completed: true }] });
  publish('f2.json', { season: 2027, calendar: [{ round: 3, name: 'Next season', key: 'event',
    featureDate: '2027-03-14', sprintDate: '2027-03-13', raceStartUtc: '2027-03-14T12:00:00Z' }] });
  publish('probabilities/round_03.json', { ...forecast, season: 2027, venueKey: 'event', sprint: forecast.feature });
  expect(seasonIndex([project], root)).toEqual({ preferred: 2027, years: [2027, 2025] });
  const feed = (date: string) => getRaceFeed([project], root, new Date(date), 2027).events[0];
  expect(feed('2027-03-12').forecasts?.map(s => s.session)).toEqual(['Feature race', 'Sprint']);
  expect(feed('2027-03-14').forecasts?.map(s => s.session)).toEqual(['Feature race']);
  expect(feed('2027-03-14T12:00:00Z').contenders).toEqual([]);
  expect(getRaceFeed([project], root, new Date('2027-03-12'), 2025).events[0]).toMatchObject({ name: 'Archive', contenders: [] });
  publish('probabilities/round_03.json', { ...forecast, season: 2027, venueKey: 'wrong' });
  expect(feed('2027-03-12').contenders).toEqual([]);
  publish('probabilities/round_03.json', { ...forecast, season: 2027, synthetic: true });
  expect(feed('2027-03-12').contenders).toEqual([]);
  publish('publication_status.json', { season: 2027, status: 'held' });
  expect(getRaceFeed([project], root, new Date('2027-03-12'), 2027).events).toEqual([]);
});

it('exposes independent archive finishes with no forecasts, invalid histories or synthetic grades', () => {
  const dir = join(root, 'website/archive/f2');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '2024.json'), JSON.stringify({ season: 2024, calendar: [
    { round: 1, name: 'Past', completed: true, date: '2024-04-10' },
  ], driverStandings: [{ code: 'A', name: 'Leader', position: 1, points: 20, pointsHistory: [18] }],
    results: { 1: { feature: [{ code: 'A', position: 1 }, { code: 'B', position: 2 }],
      sprint: [{ code: 'B', position: 1 }, { code: 'C', position: 1 }] } } }));
  const feed = getRaceFeed([project], root, new Date('2025-01-01'), 2024);
  expect(feed.events[0].sessions).toEqual([{ scope: 'feature', label: 'Feature race', basis: 'results',
    rows: [['A', 1, null], ['B', 2, null]] }]);
  expect(feed.series[0].tables?.[0].entries[0]).toMatchObject({ name: 'Leader', history: [], wins: 1 });
  expect(feed.events[0].contenders).toEqual([]);
});

it('keeps published class probabilities independent', () => {
  const imsa = { ...project, slug: 'imsa-predictions' };
  const dir = join(root, 'projects', imsa.slug, 'website/public/data');
  mkdirSync(join(dir, 'probabilities'), { recursive: true });
  writeFileSync(join(dir, 'imsa.json'), JSON.stringify({ season: 2027, calendar: [
    { round: 3, name: 'Multi-class event', raceDate: '2027-07-01', place: 'Test track' },
  ] }));
  writeFileSync(join(dir, 'probabilities/round_03.json'), JSON.stringify({ round: 3, season: 2027, place: 'Test track',
    classes: ['GTP', 'GTD'].map(key => ({ key, ...forecast.feature })) }));
  const event = getRaceFeed([imsa], root, new Date('2027-06-29'), 2027).events[0];
  expect(event.forecasts?.map(f => f.session)).toEqual(['GTP', 'GTD']);
  expect(event.contenders).toHaveLength(2);
});

it('adds confirmed announced seasons before rollover without publishing placeholder calendars', () => {
  index();
  const dir = join(root, 'projects/f2-predictions/data/announced_seasons');
  mkdirSync(dir, { recursive: true });
  for (const season of [2027, 2028]) writeFileSync(join(dir, season + '.json'), JSON.stringify({
    season, placeholder: season === 2028, calendar: [{ round: 1, name: 'New race', feature: season + '-03-12' }],
  }));
  expect(seasonIndex([project], root).years).toEqual([2027, 2026]);
  const feed = getRaceFeed([project], root, new Date('2026-12-01'), 2027);
  expect(feed.events[0]).toMatchObject({ date: '2027-03-12', completed: false, contenders: [] });
  expect(feed.series[0].tables).toEqual([]);
});
it('uses previews only for their own season and yields to the real calendar at rollover', () => {
  const dir = join(root, 'website/calendars');
  mkdirSync(dir, { recursive: true });
  const planned = { source: 'https://example.org', calendar: [{ round: 1, name: 'Preview', date: '2027-03-10', completed: true }] };
  writeFileSync(join(dir, '2027.json'), JSON.stringify({ season: 2027, series: { f2: planned } }));
  const feed = () => getRaceFeed([project], root, new Date('2027-04-01'), 2027);
  expect(feed().events[0]).toMatchObject({ name: 'Preview', completed: false, contenders: [] });
  expect(feed().series[0]).toMatchObject({ preview: true, tables: [] });
  publish('f2.json', { season: 2027, calendar: [{ round: 1, name: 'Revised', featureDate: '2027-05-01' }] });
  expect(feed().events.map(event => event.name)).toEqual(['Revised']);
  publish('publication_status.json', { status: 'held', season: 2027 });
  expect(feed().events).toEqual([]);
});
