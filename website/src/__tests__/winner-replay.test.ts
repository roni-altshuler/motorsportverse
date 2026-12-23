import { attachReplays } from '@/lib/winner-replay';
import type { RaceEvent, Classification } from '@/lib/race-centre';

function season(year = 2025) {
  return ['ABC', 'BAC', 'ABC', 'DAC', 'BCD'].map((field, i) => ({
    slug: 'f1-predictions', round: i + 1, season: year, completed: true,
    sessions: [{ scope: 'race', label: 'Race', basis: 'results',
      rows: Array.from(field, (code, j) => [code, j + 1, null]) } as Classification],
  } as RaceEvent));
}

it('predicts before learning and counts a new winner as a miss', () => {
  const races = season();
  const previous = season(2024);
  const changed = season();
  changed[3].sessions![0].rows = [['X', 1, 1], ['Y', 2, 2]];
  attachReplays([...previous, ...races].reverse());
  attachReplays(changed);
  expect(races.slice(0, 3).every(e => !e.sessions![0].replay)).toBe(true);
  const replay = races[3].sessions![0].replay!;
  expect(replay).toEqual(changed[3].sessions![0].replay);
  expect(replay.probabilities.map(([code]) => code).sort()).toEqual(['A', 'B', 'C']);
  expect(replay.probabilities.reduce((sum, [, p]) => sum + p, 0)).toBeCloseTo(1);
  expect(races[4].sessions![0].replay).toMatchObject({ evaluated: 1, hits: 0, baselineHits: 0, baseline: 'D' });
});

it('keeps scopes and series separate, ignoring future and out-of-order events', () => {
  const races = season();
  races[1].sessions![0].scope = 'sprint';
  races[2].slug = 'f2-predictions';
  races[3].completed = false;
  attachReplays(races);
  expect(races.every(e => !e.sessions![0].replay)).toBe(true);
  const dated = season();
  dated.forEach((event, i) => { event.date = '2025-02-' + (20 - i); });
  attachReplays(dated);
  expect(dated.every(e => !e.sessions![0].replay)).toBe(true);
});
