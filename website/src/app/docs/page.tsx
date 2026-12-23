import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Docs — MotorsportVerse",
  description: "Documentation for the MotorsportVerse ecosystem, packages, and contribution flow.",
};

const SECTIONS = [
  {
    title: "Season explorer",
    body: "Archive coverage, source credits, replay model and validation.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/season-explorer.md",
  },
  {
    title: "Architecture",
    body: "How motorsport-core and motorsport-data layer beneath each sport project.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/architecture.md",
  },
  {
    title: "Adding a sport",
    body: "Scaffold a new prediction project from the template and wire it to the shared core.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/adding-a-sport.md",
  },
  {
    title: "motorsport-core API",
    body: "Calibration, model registry, drift, promotion, driver-skill ratings, and evaluation reference.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/core-api.md",
  },
  {
    title: "Data schema",
    body: "The canonical Season / Round / Competitor / Result / Prediction models.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/data-schema.md",
  },
  {
    title: "Design system",
    body: "Tokens, components, and the shared visual identity.",
    href: "https://github.com/roni-altshuler/motorsportverse/blob/main/docs/design-system.md",
  },
];

export default function DocsPage() {
  return (
    <div className="shell section">
      <p className="eyebrow eyebrow-accent eyebrow-tick">Documentation</p>
      <h1 className="display mt-3 text-5xl">How predictions work</h1>
      <p className="lead mt-4 max-w-2xl">
        Each series publishes its own forecasts. The race centre shows win and podium
        chances when a matching forecast is available before the race.
      </p>
      <section className="my-10 max-w-3xl space-y-4 text-[var(--ink-muted)]">
        <h2 className="text-3xl">Reading the numbers</h2>
        <p>A 20% win chance means the model expects about one win in five comparable races.
          Podium chances include wins. Each class and each sprint has its own field.</p>
        <p>Saved picks show the order in a stored snapshot. These can change after a race.
          Verified forecasts require an independent record of publication before the start.</p>
        <h2 className="text-3xl">Playing an AI replay</h2>
        <p>Choose a past race and make your pick. The replay model uses earlier finishes
          in the same season, including recent form, wins and podiums.
          It assumes the previous field returns, so newcomers can surprise it.</p>
        <p>Reveal the winner to see how the model did. The comparison below the replay
          counts earlier rounds where each approach picked the winner. The baseline
          picks the previous winner. These historical backtests are separate from verified forecasts.</p>
      </section>
      <h2 className="text-3xl">Sources and development</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <a
            key={s.title}
            href={s.href}
            target="_blank"
            rel="noreferrer"
            className="card-surface card-pop group p-6"
          >
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">{s.body}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent-bright)] transition-transform group-hover:translate-x-1">
              Open in new tab
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
