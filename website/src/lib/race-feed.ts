/** Build-time adapter. Assemble committed series exports, result archives and offline replays. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Project } from '@/types/registry';
import type { RaceContender, RaceEvent, RaceFeed, SeriesEvidence } from './race-centre';

import { dateOnly, number, obj, read, rows, str, type RecordValue } from './season-data';
import { buildSeason } from './season-history';
import { attachReplays } from './winner-replay';
import { loadTrackRecord } from './trackRecordData';

function market(value: unknown): Map<string, number> {
  const entries = Array.isArray(value)
    ? rows(value).map(row => [str(row.driver), row.probability] as const)
    : Object.entries(obj(value)).map(([code, row]) => [code, obj(row).probability] as const);
  const out = new Map<string, number>();
  for (const [code, value] of entries) {
    const p = number(value);
    if (!code || p === null || p < 0 || p > 1 || out.has(code)) return new Map();
    out.set(code, p);
  }
  return out;
}
export function extractContenders(raw: RecordValue, roster: RecordValue[]): { contenders: RaceContender[]; session: string } {
  // Keep race types/class markets separate: a class win is not an overall win.
  const session = raw.feature ? 'Feature race' : raw.race ? 'Race' : raw.rally ? 'Rally' : 'Race';
  const payload = obj(raw.feature ?? raw.race ?? raw.rally ?? raw);
  const markets = obj(payload.markets);
  const wins = market(markets.win);
  const podium = market(markets.podium);
  if (!wins.size || Math.abs([...wins.values()].reduce((a, b) => a + b, 0) - 1) > 0.02) {
    return { contenders: [], session };
  }
  // A partial or contradictory podium column cannot support comparisons.
  const validPodium = podium.size === wins.size
    && [...wins].every(([code, win]) => (podium.get(code) ?? -1) + 1e-8 >= win)
    && Math.abs([...podium.values()].reduce((a, b) => a + b, 0) - Math.min(3, wins.size)) <= 0.02;
  const names = new Map(roster.map(row => [str(row.code), row]));
  const contenders = [...wins].sort((a, b) => b[1] - a[1]).map(([code, win]) => {
    const driver = names.get(code) ?? {};
    const p = validPodium ? podium.get(code) : undefined;
    return { code, name: str(driver.fullName) ?? str(driver.name) ?? code, team: str(driver.team) ?? '',
      win, podium: p !== undefined && p >= win ? p : null };
  });
  return { contenders, session };
}
const INDEX: Record<string, string> = { 'f1-predictions': 'season', 'formula-e-predictions': 'fe' };
const trackSeries = new Set(['f1', 'f2', 'f3', 'formula-e', 'indycar', 'nascar', 'wrc', 'wec', 'imsa', 'motogp']);
const files = (dir: string) => existsSync(dir) ? readdirSync(dir) : [];
const allowed = (v: RecordValue) => v.placeholder !== true && v.dataSource !== 'synthetic' && !v.synthetic && !v.isSynthetic && v.publicationHold == null;
const yearOf = (value: unknown) => typeof value === 'number' && /^\d{4}$/.test(String(value)) ? value : null;

// A calendar preview is independent of model inputs. A real export always
// supersedes it, even when the published schedule has been revised.
function previews(root: string) {
  const dir = join(root, 'website', 'calendars');
  const calendars = new Map<number, RecordValue>();
  for (const name of files(dir)) {
    const match = /^(\d{4})\.json$/.exec(name);
    if (!match) continue;
    const data = read(join(dir, name));
    if (data.season !== Number(match[1])) throw new Error(`Preview season mismatch for ${name}`);
    calendars.set(Number(match[1]), obj(data.series));
  }
  return calendars;
}

function sources(project: Project, root: string) {
  const key = project.slug.replace(/-predictions$/, '');
  const base = join(root, 'projects', project.slug);
  const data = join(base, 'data');
  const dir = join(base, 'website', 'public', 'data');
  const file = (INDEX[project.slug] ?? key) + '.json';
  const status = read(join(dir, 'publication_status.json'));
  const held = status.status === 'held' || project.tags?.includes('publication-held');
  const active = held ? null : yearOf(read(join(dir, file)).season);
  const published = new Map<number, string>();
  const announced = new Map<number, string>();
  const history = new Map<number, string>();
  for (const path of [join(data, 'history'), join(data, 'seasons'), data, join(root, 'website', 'archive', key)]) {
    for (const name of files(path)) {
      const match = (path === data ? /^history_(\d{4})\.json$/ : /^(\d{4})\.json$/).exec(name);
      if (match && (path !== data || Number(match[1]) !== active)) history.set(Number(match[1]), join(path, name));
    }
  }
  if (!held) {
    for (const name of files(join(dir, 'seasons'))) {
      const sub = join(dir, 'seasons', name);
      if (/^\d{4}$/.test(name) && read(join(sub, file)).season === Number(name)) published.set(Number(name), sub);
    }
    if (active) published.set(active, dir);
  } else {
    // A quarantined season must never reappear via a fallback history file.
    const hold = yearOf(status.season) ?? yearOf(read(join(dir, file)).season);
    for (const year of history.keys()) {
      if ((!hold || year >= hold) || existsSync(join(data, `publication_quarantine_${year}.json`))) history.delete(year);
    }
  }
  if (!held) {
    const calendars = join(data, 'announced_seasons');
    for (const name of files(calendars)) {
      const match = /^(\d{4})\.json$/.exec(name);
      if (!match) continue;
      const year = Number(match[1]);
      const path = join(calendars, name);
      const announcement = read(path);
      if (!history.has(year) && !published.has(year) && announcement.season === year &&
          announcement.placeholder === false && allowed(announcement) && rows(announcement.calendar).length) {
        announced.set(year, path);
      }
    }
  }
  return { key, file, active, published, history, announced, held, holdYear: yearOf(status.season) };
}

export function seasonIndex(projects: Project[], root = join(process.cwd(), '..')) {
  const available = new Set(previews(root).keys());
  const active = new Set<number>();
  for (const project of projects) {
    const source = sources(project, root);
    if (source.active) active.add(source.active);
    for (const year of [...source.history.keys(), ...source.published.keys(), ...source.announced.keys()]) available.add(year);
  }
  const years = [...available].sort((a, b) => b - a);
  const current = new Date().getUTCFullYear();
  return { years, preferred: active.has(current) ? current : years.find(y => active.has(y)) ?? years[0] };
}

function credit(key: string, year: number, history: RecordValue) {
  if (history.source === 'F1DB') return { source: 'F1DB · CC BY 4.0', attribution: 'https://github.com/f1db/f1db' };
  if (key === 'indycar' && history.source_page || history.source === 'Wikipedia') {
    const title = str(history.source_page) ?? `${year} ${key === 'f2' ? 'Formula 2' : 'FIA Formula 3'} Championship`;
    return { source: 'Wikipedia contributors · CC BY-SA 4.0', attribution: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_')) };
  }
  return { source: str(history.source) ?? str(history.generatedFrom) ?? 'Series export' };
}

function forecasts(raw: RecordValue, roster: RecordValue[], race: RecordValue, date: string | null) {
  const fields = Array.isArray(raw.classes) ? rows(raw.classes)
    : raw.feature || raw.sprint ? [obj(raw.feature), obj(raw.sprint)] : [raw];
  return fields.flatMap((field, i) => {
    const sprint = !raw.classes && i === 1;
    const day = sprint ? dateOnly(race.sprintDate) : date;
    if (!day || !allowed(field) || !allowed(obj(field.race ?? field.rally))) return [];
    const result = extractContenders(field, roster);
    if (!result.contenders.length) return [];
    const session = str(field.label) ?? str(field.key) ?? (sprint ? 'Sprint' : raw.feature ? 'Feature race' : result.session);
    return [{ ...result, session, date: day }];
  });
}

export function getRaceFeed(projects: Project[], root = join(process.cwd(), '..'), now = new Date(), year?: number): RaceFeed {
  const events: RaceEvent[] = [];
  const series: SeriesEvidence[] = [];
  const asOf = now.toISOString().slice(0, 10);
  const preview = year ? previews(root).get(year) : undefined;
  for (const project of projects) {
    const { key, file, active, published, history, announced, held, holdYear } = sources(project, root);
    const season = year ?? active;
    const dir = season && published.get(season);
    const archive = season && history.get(season);
    const calendarPath = season && announced.get(season);
    const planned = calendarPath ? read(calendarPath) : obj(preview && preview[key]);
    const previewOnly = !dir && !archive && (!held || !!holdYear && !!year && year > holdYear)
      && allowed(planned) && rows(planned.calendar).length > 0;
    const index: RecordValue = dir ? read(join(dir, file)) : previewOnly ? { calendar: rows(planned.calendar)
      .map(row => ({ ...row, completed: false, featureDate: row.featureDate ?? row.feature })) } : {};
    const past = archive ? read(archive) : {};
    if (archive && past.season !== season) throw new Error(`Season mismatch in ${archive}`);
    if (!allowed(past) || !allowed(index) || year && !archive && !dir && !previewOnly) continue;
    const evidence = dir ? read(join(dir, 'evidence.json')) : {};
    const headline = evidence.season === season ? obj(evidence.headline) : {};
    const href = project.website || `/projects/${project.slug}/`;
    const info = { slug: project.slug, sport: project.sport, accent: project.accent || '#e7102f', href };
    const summary: SeriesEvidence = { ...info, rounds: number(headline.nRounds) ?? 0, scope: str(headline.raceType) ?? undefined,
      verdict: str(headline.verdict) ?? 'unavailable', baseline: str(headline.baselineLabel),
      modelError: headline.metric === 'mean_position_error' ? number(headline.modelMean) : null,
      baselineError: headline.metric === 'mean_position_error' ? number(headline.baselineMean) : null,
      note: str(headline.note) ?? 'A scored model comparison is not available yet.' };
    if (!season) { if (!year) series.push(summary); continue; }
    const calendar = rows(archive ? past.calendar ?? past.fullCalendar ?? past.rounds : index.calendar);
    const records = dir && trackSeries.has(key)
      ? loadTrackRecord(key, dir, now.toISOString()).records.filter(r => r.season === season) : [];
    const f1Standings = dir && key === 'f1' ? read(join(dir, 'standings.json')) : {};
    const standings = archive ? past : key !== 'f1' ? index :
      (f1Standings.season ?? Number(dateOnly(f1Standings.lastUpdated)?.slice(0, 4))) === season ? f1Standings : {};
    // Independent F1 results can extend an older forecast export. Keep a comparison
    // only if the original event date AND every classified rank agree.
    const matches = records.filter(record => {
      if (!archive) return true;
      const event = calendar.find(r => r.round === record.round);
      if (!event || event.date !== record.date) return false;
      const actual = rows(obj(obj(past.results)[record.round])[record.scope]);
      const saved = record.status === 'scored' ? record.positions : record.savedComparison?.positions ?? [];
      return actual.length > 0 && actual.every(r => saved.some(p => p.id === r.code && p.actual === r.position));
    });
    const settled = calendar.filter(race => {
      const date = dateOnly(race.rescheduledDate ?? race.featureDate ?? race.raceDate ?? race.date);
      return allowed(race) && race.status !== 'provisional' && !race.provisional && (!date || date <= asOf);
    });
    const { tables, names, sessions } = buildSeason(key, standings, past, matches, settled);
    const attribution = str(planned.source);
    const source = previewOnly ? { source: 'Announced calendar', preview: true,
      attribution: attribution?.startsWith('https://') ? attribution : undefined } : credit(key, season, past);
    series.push({ ...summary, tables, names, ...source });
    const roster = rows(index.drivers ?? index.driverStandings ?? tables.flatMap(t => t.entries));
    const unique = new Set<number>();
    for (const race of calendar) {
      const round = number(race.round);
      if (!round || !Number.isInteger(round) || round < 1 || !allowed(race) || race.postponed === true && !race.rescheduledDate) continue;
      if (unique.has(round)) throw new Error(`Duplicate ${key} ${season} round ${round}`);
      unique.add(round);
      const recorded = Array.isArray(index.completedRounds) ? index.completedRounds.includes(round)
        : round <= (number(index.completedRounds) ?? 0);
      const date = dateOnly(race.rescheduledDate ?? race.featureDate ?? race.raceDate ?? race.date);
      const completed = (!date || date <= asOf) && (archive ? sessions.has(round) : typeof race.completed === 'boolean' ? race.completed : recorded);
      const raw = dir && !archive && !completed && date && date >= asOf
        ? read(join(dir, 'probabilities', `round_${String(round).padStart(2, '0')}.json`)) : {};
      const start = str(race.raceStartUtc);
      const cutoff = str(raw.generatedAt) ?? str(index.generatedAt);
      const snapshotHeld = dir && !completed && read(join(dir, 'rounds', `round_${String(round).padStart(2, '0')}.json`)).publicationHold != null;
      const valid = raw.season === season && raw.round === round && allowed(raw)
        && (!raw.venueKey || raw.venueKey === race.key) && (!raw.place || raw.place === race.place)
        && (!cutoff || Date.parse(cutoff) <= now.getTime())
        && (!start || Date.parse(start) > now.getTime()) && !snapshotHeld
        && !records.some(r => r.round === round && r.status === 'held');
      const markets = valid ? forecasts(raw, roster, race, date).filter(m => m.date >= asOf) : [];
      const first = markets[0];
      const location = str(race.circuit) ?? str(race.city) ?? str(race.place) ?? str(race.venue) ?? str(race.track) ?? (race.raceName ? str(race.name) : null);
      events.push({ ...info, id: `${project.slug}-${season}-${round}`, round, season, date, start, completed,
        name: str(race.raceName) ?? str(race.event) ?? str(race.name) ?? str(race.track) ?? `Round ${round}`,
        location: [location, str(race.country)].filter(Boolean).join(' · '),
        updatedAt: str(raw.generatedAt) ?? str(index.generatedAt) ?? str(index.lastUpdated),
        contenders: first?.contenders ?? [], session: first?.session ?? 'Race',
        forecasts: markets.length ? markets : undefined, sessions: completed ? sessions.get(round) : undefined,
        calibrated: valid && obj(raw.calibration).applied === true });
    }
  }
  attachReplays(events);
  return { asOf, asOfTime: now.getTime(), season: year, events, series };
}
