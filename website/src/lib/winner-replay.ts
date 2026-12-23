/** Offline walk-forward experiment. No seals, promotion, or production writes. */
import type { RaceEvent, Replay } from './race-centre';

type Form = { pace: number; recent: number; wins: number; podiums: number; count: number };
const initial = (): Form => ({ pace: 0, recent: 0, wins: 0, podiums: 0, count: 0 });

/** Online conditional logistic regression, one group per contest.
 * Forecast the winner from the previous field before seeing any target entries.
 * Missing winners count as misses for both methods. Only train the conditional
 * model when the actual winner was in its candidate set.
 */
class FormModel {
  private weights = [0, 0, 0, 0];
  private form = new Map<string, Form>();
  private field: string[] = [];
  private rounds = 0;
  private hits = 0;
  private baselineHits = 0;
  private evaluated = 0;

  private features(id: string) {
    const d = this.form.get(id)!;
    return [d.pace / (d.count + 2), d.recent, d.wins / (d.count + 2), d.podiums / (d.count + 2)];
  }

  predict(): Replay | undefined {
    if (this.field.length < 2) return;
    const scores = this.field.map(id => {
      const strength = this.features(id).reduce((total, v, i) => total + v * this.weights[i], 0);
      return { id, score: Math.exp(strength) };
    });
    const sum = scores.reduce((total, d) => total + d.score, 0);
    scores.sort((a, b) => b.score - a.score);
    return { probabilities: scores.map(({ id, score }) => [id, score / sum]), baseline: this.field[0],
      rounds: this.rounds, hits: this.hits, baselineHits: this.baselineHits, evaluated: this.evaluated };
  }

  learn(rows: [string, number, number | null][], forecast?: Replay) {
    const winner = rows[0][0];
    if (forecast) {
      if (this.rounds >= 3) {
        this.evaluated++;
        if (forecast.baseline === winner) this.baselineHits++;
        if (forecast.probabilities[0][0] === winner) this.hits++;
      }
      if (this.field.includes(winner)) {
        const gradient = this.features(winner);
        for (const [code, chance] of forecast.probabilities) {
          this.features(code).forEach((v, i) => { gradient[i] -= chance * v; });
        }
        this.weights = this.weights.map((w, i) => .98 * w + .75 * gradient[i]);
      }
    }
    this.field = rows.map(([code]) => code);
    this.rounds++;
    const max = Math.max(2, ...rows.map(([, rank]) => rank));
    for (const [code, rank] of rows) {
      const d = this.form.get(code) ?? initial();
      const pace = 1 - 2 * (rank - 1) / (max - 1);
      d.pace += pace;
      d.recent = .5 * d.recent + .5 * pace;
      d.count++;
      if (rank === 1) d.wins++;
      if (rank <= 3) d.podiums++;
      this.form.set(code, d);
    }
  }
}

export function attachReplays(events: RaceEvent[]) {
  const models = new Map<string, FormModel>();
  const ordered = [...events].sort((a, b) => a.round - b.round);
  const latest = new Map<string, string>();
  for (const event of ordered) {
    if (!event.completed) continue;
    for (const session of event.sessions ?? []) {
      const key = [event.slug, event.season, session.scope].join('/');
      // Round order is the only timeline available to some endurance feeds.
      // Skip out-of-order or same-day rounds where start order is ambiguous.
      const last = latest.get(key);
      if (event.date && last && event.date <= last) continue;
      if (event.date) latest.set(key, event.date);
      const model = models.get(key) ?? new FormModel();
      const forecast = model.predict();
      if (forecast && forecast.rounds >= 3) session.replay = forecast;
      model.learn(session.rows, forecast);
      models.set(key, model);
    }
  }
}
