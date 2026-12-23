import type { Classification, Ranking, SeasonTable } from './race-centre';
import { number, str, rows, obj, type RecordValue } from './season-data';
import type { WinnerRecord } from './trackRecord';

const LABELS: Record<string, string> = {
  feature: 'Feature race', sprint: 'Sprint', rally: 'Rally', race: 'Race',
  HYPERCAR: 'Hypercar', GTDPRO: 'GTD Pro',
};
function classification(scope: string, label: string, basis: Classification['basis'], field: Classification['rows']) {
  // Dead heats are possible. Never infer a winner from row order or silently merge identities.
  const ids = new Set(field.map(([code]) => code));
  if (field.filter(([, rank]) => rank === 1).length !== 1 || ids.size !== field.length) return;
  return { scope, label, basis, rows: field.sort((a, b) => a[1] - b[1]) };
}

function published(record: WinnerRecord) {
  const verified = record.status === 'scored';
  if (!verified && (record.status === 'held' || record.savedComparison?.status !== 'compared')) return;
  const positions = verified ? record.positions : record.savedComparison!.positions;
  return classification(record.scope, record.scopeLabel, verified ? 'verified' : 'saved',
    positions.flatMap(p => p.actual === null ? [] : [[p.id, p.actual, p.predicted]]));
}

/** Build a single season's roster, unmerged sessions and class-specific tables. */
export function buildSeason(key: string, standings: RecordValue, history: RecordValue,
  records: WinnerRecord[], calendar: RecordValue[]) {
  const names: Record<string, string> = Object.create(null);
  const roster = new Map<string, RecordValue>();
  const sessions = new Map<number, Classification[]>();
  const scopes = new Map<string, Map<string, Ranking>>();
  const labels = new Map(rows(standings.classes).map(row => [str(row.key), str(row.label)]));
  const main = ['f2', 'f3', 'motogp'].includes(key) ? 'feature' : key === 'wrc' ? 'rally' : 'race';
  const tables: SeasonTable[] = [];
  const codeOf = (row: RecordValue) => str(row.code) ?? str(row.driver);
  function remember(row: RecordValue) {
    const code = codeOf(row);
    if (!code) return;
    const name = str(row.name) ?? str(row.driverFullName) ?? str(row.fullName)
      ?? (row.number && row.team ? `${row.team} #${row.number}` : null);
    if (name) names[code] = name;
    if (!roster.has(code) || name) roster.set(code, row);
  }
  const drivers = rows(standings.driverStandings ?? standings.final_standings ?? standings.drivers);
  const byClass = Object.entries(obj(standings.standings));
  for (const row of [...rows(history.entries), ...rows(history.drivers), ...rows(history.riders),
    ...drivers, ...byClass.flatMap(([, list]) => rows(list))]) remember(row);

  for (const race of calendar) {
    const round = number(race.round);
    if (!round || race.completed === false) continue;
    const fields: Classification[] = [];
    for (const record of records.filter(r => r.round === round)) {
      const session = published(record);
      if (!session) continue;
      for (const p of (record.status === 'scored' ? record.positions : record.savedComparison!.positions)) {
        names[p.id] ??= p.name;
      }
      if (Object.keys(history).length) {
        const official = rows(obj(obj(history.results)[round])[session.scope]);
        const classified = new Set(official.map(codeOf));
        session.rows = session.rows.filter(([id]) => classified.has(id));
      }
      fields.push(session);
    }
    // Independent results can supply missing sessions, never predictions or grades.
    const results = Array.isArray(race.results) ? { race: race.results } : obj(obj(history.results)[round]);
    const order = [main, 'sprint', ...Object.keys(results).filter(k => k !== main && k !== 'sprint' && k !== 'stages')];
    for (const scope of order) {
      if (fields.some(field => field.scope === scope)) continue;
      const field: Classification['rows'] = [];
      for (const row of rows(results[scope])) {
        const code = codeOf(row);
        const rank = number(row.position);
        if (!code || !rank || rank <= 0 || !Number.isInteger(rank)) continue;
        if (!names[code]) remember(row);
        field.push([code, rank, null]);
      }
      const session = classification(scope, LABELS[scope] ?? scope, 'results', field);
      if (session) fields.push(session);
    }
    if (fields.length) sessions.set(round, fields);
  }

  function entry(scope: string, code: string): Ranking {
    let list = scopes.get(scope);
    if (!list) { list = new Map(); scopes.set(scope, list); }
    let stats = list.get(code);
    if (!stats) {
      const row = roster.get(code) ?? {};
      stats = { code, name: names[code] ?? code, team: row.number && !row.name && !row.driverFullName
        ? str(row.manufacturer) ?? '' : str(row.team) ?? str(row.manufacturer) ?? '',
        color: str(row.teamColor) ?? undefined, points: null, position: null, history: [], wins: 0, podiums: 0, starts: 0 };
      list.set(code, stats);
    }
    return stats;
  }
  for (const fields of sessions.values()) {
    for (const field of fields) {
      if (field.scope === 'sprint') continue;
      for (const [code, position] of field.rows) {
        const stats = entry(field.scope, code);
        stats.starts++;
        if (position === 1) stats.wins++;
        if (position <= 3) stats.podiums++;
      }
    }
  }
  const lastRound = number(standings.lastUpdatedRound);
  const expectedLength = lastRound ?? Math.max(0, ...sessions.keys());
  for (const [scope, list] of [[main, drivers], ...byClass] as [string, unknown][]) {

    const ranked = rows(list).filter(row => number(row.points) !== null);
    const codes = new Set(ranked.map(codeOf));
    if (codes.has(null) || codes.size !== ranked.length) continue;
    for (const [i, row] of ranked.entries()) {
      const stats = entry(scope, codeOf(row)!);
      stats.position = number(row.position ?? row.pos) ?? i + 1;
      stats.points = number(row.points);
      stats.wins = number(row.wins) ?? stats.wins;
      stats.podiums = number(row.podiums) ?? stats.podiums;
      const path = row.pointsHistory;
      // No guessing which rounds a short or sparse array represents.
      if (Array.isArray(path) && path.length === expectedLength && path.every(n => number(n) !== null)
          && path.at(-1) === stats.points) stats.history = path;
    }
  }
  for (const [scope, list] of scopes) {
    const through = lastRound ?? Math.max(0, ...[...sessions].filter(([, fields]) =>
      fields.some(f => f.scope === scope)).map(([round]) => round));
    const entries = [...list.values()];
    const ranked = entries.some(d => d.position !== null);
    entries.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)
      || b.wins - a.wins || b.podiums - a.podiums || a.name.localeCompare(b.name));
    tables.push({ scope, label: labels.get(scope) ?? LABELS[scope] ?? scope, through,
      basis: ranked ? 'standings' : 'results', entries });
  }
  return { tables, names: { ...names }, sessions };
}
