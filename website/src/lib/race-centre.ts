/** Serializable, shared contract for the static race feed and its browser filters. */
export interface RaceContender {
  code: string;
  name: string;
  team: string;
  win: number;
  podium: number | null;
}
export interface Ranking {
  code: string;
  name: string;
  team: string;
  color?: string;
  points: number | null;
  history: number[];
  position: number | null;
  wins: number;
  podiums: number;
  starts: number;
}
export interface SeasonTable {
  scope: string;
  label: string;
  through: number;
  basis: 'standings' | 'results';
  entries: Ranking[];
}
export interface Replay {
  // Each score is computed from earlier sessions in the same series, year and scope.
  probabilities: [code: string, chance: number][];
  baseline: string;
  rounds: number;
  hits: number;
  baselineHits: number;
  evaluated: number;
}
export interface Classification {
  replay?: Replay;
  scope: string;
  label: string;
  basis: 'verified' | 'saved' | 'results';
  // Compact on the wire. Names shared across a season live in the roster.
  rows: [code: string, finish: number, predicted: number | null][];
}
export interface RaceEvent {
  id: string;
  slug: string;
  sport: string;
  accent: string;
  round: number;
  season: number;
  name: string;
  location: string;
  date: string | null;
  completed: boolean;
  updatedAt: string | null;
  href: string;
  contenders: RaceContender[];
  session: string;
  calibrated: boolean;
  sessions?: Classification[];
  forecasts?: { session: string; contenders: RaceContender[]; date: string | null }[];
  start?: string | null;
}
export interface SeriesEvidence {
  slug: string;
  sport: string;
  accent: string;
  href: string;
  rounds: number;
  verdict: string;
  baseline: string | null;
  modelError: number | null;
  baselineError: number | null;
  note: string;
  scope?: string;
  source?: string;
  preview?: boolean;
  attribution?: string;
  names?: Record<string, string>;
  tables?: SeasonTable[];
}
export interface RaceFeed {
  asOf: string;
  season?: number;
  asOfTime?: number;
  events: RaceEvent[];
  series: SeriesEvidence[];
}
export type RaceStatus = 'upcoming' | 'awaiting' | 'completed' | 'undated';
export function raceStatus(event: RaceEvent, today: string): RaceStatus {
  if (event.completed) return 'completed';
  if (!event.date) return 'undated';
  return event.date < today ? 'awaiting' : 'upcoming';
}
export function isStale(event: RaceEvent, today: string): boolean {
  if (!event.updatedAt) return true;
  const age = Date.parse(`${today}T00:00:00Z`) - Date.parse(event.updatedAt);
  return !Number.isFinite(age) || age > 14 * 86400000 || age < -86400000;
}
export function displayDate(date: string | null): string {
  if (!date) return 'Date to be confirmed';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`));
}
