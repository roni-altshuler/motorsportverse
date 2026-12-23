# Season explorer

The hub exports one static page per available year at `/seasons/<year>/`. The home page opens the active season. A shared race or comparison link pins the year so it survives rollover. The selector carries the series across seasons when available. A season may span two calendar years.

## Coverage

These are the source ranges used in the initial import. Individual calendars, classifications and points histories can be incomplete. The app shows the last available round and omits a points chart when either selected competitor lacks a value for any round. Finishes use only rounds where both competitors have a recorded position in the same session or class. Wins and podiums come from published tables when available. Otherwise the app counts recorded main races, rallies or class results, excluding sprints.

| Competition | Seasons with data | Results source |
| --- | --- | --- |
| Formula 1 | 2012–2026 | [F1DB](https://github.com/f1db/f1db) |
| Formula 2 | 2024–2026 | Wikipedia contributors for [2024](https://en.wikipedia.org/wiki/2024_Formula_2_Championship) and [2025](https://en.wikipedia.org/wiki/2025_Formula_2_Championship), then the published series export |
| Formula 3 | 2024–2026 | Wikipedia contributors for [2024](https://en.wikipedia.org/wiki/2024_FIA_Formula_3_Championship) and [2025](https://en.wikipedia.org/wiki/2025_FIA_Formula_3_Championship), then the published series export |
| IndyCar | 2012–2026 | [Curated history and Wikipedia credits](../projects/indycar-predictions/data/SOURCES.md), then the published export |
| NASCAR | 2018–2026 | Cup series snapshots from cf.nascar.com and the published export |
| Formula E | 2019–2026 | Formula E results API snapshots and the published export |
| WRC | 2021–2026 | WRC results snapshots and the published export |
| MotoGP | 2021–2025 | MotoGP results API snapshots. [2026 publication hold](../projects/motogp-predictions/data/PUBLICATION_HOLD.md) |
| FIA WEC | 2021–2026 | Al Kamel results and the published export, including Le Mans by class |
| IMSA | 2022–2026 | Al Kamel results and the published export |

The Le Mans project is still in development. Find the 24 Hours of Le Mans by searching the WEC calendar for “Le Mans”. Undated events appear after dated ones. Archived results omit retirements without numeric positions. A race can have just a sprint or just a feature classification. Tied finishes are preserved, including the [2024 Monza sprint dead heat for eighth](https://www.fia.com/sites/default/files/decision-document/2024%20Monza%20Event%20-%20F2%20Race%201%20%28Sprint%29%20-%20final%20classification.pdf). A valid comparison requires a unique winner and unique competitor IDs.

### Attribution and refresh

F1DB contributors provide the original CSVs under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The snapshots in `website/archive/f1/` adapt the race calendars, numeric classifications, constructor and driver names, season points and end-of-round points tables. The last recorded constructor is used for the season summary. The separate series dashboard may have an earlier cutoff. Stored model positions only join an independent classification when the season, event date, round and classified ranks agree.

The Formula 2 and 3 snapshots adapt the calendar and numeric driver championship tables from the Wikipedia articles linked above, accessed 22 December 2026. The derived snapshots and adapted IndyCar data retain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Article history pages list contributors. Times, flags, references and nonnumeric results were omitted. Calendar dates use the scheduled main race date even if only the sprint was classified.

To refresh snapshots, download the [F1DB CSV release](https://github.com/f1db/f1db/releases) or save the relevant Wikipedia season article as HTML. Run the optional importer from the repository root with local files. Only the HTML importer requires Beautiful Soup 4. Review changes before committing. The build itself has no network-dependent data collection.

```sh
python3 website/scripts/import_history.py f1 /tmp/f1db-csv.zip 2012 --end 2026
python3 website/scripts/import_history.py f2 /tmp/f2-2025.html 2025
python3 website/scripts/import_history.py f3 /tmp/f3-2025.html 2025
```

## Calendar previews

The [2027 calendar](../website/calendars/2027.json) lists 180 scheduled championship events across ten series as of 22 December 2026. It contains no projected standings, results, driver lists or forecasts. Dates indicate the last scheduled day of the event weekend, except for rally starts. A published series export replaces its preview in full. Announced schedules are subject to change.

- [Formula 1 schedule](https://www.formula1.com/en/racing/2027) and the [FIA announcement](https://www.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced). The [F2](https://www.fiaformula2.com/en/latest/article/fia-formula-2-championship-announce-2027-season-calendar.4wnKwYRPord5JXNqtqUefN) and [F3](https://www.fiaformula3.com/en/latest/article/fia-formula-3-unveils-2027-calendar.2byRPUZdMVH5gh7ida48qF) rounds are matched to the announced F1 weekends.
- [Formula E](https://www.fiaformulae.com/en/calendar?season=13), [IndyCar](https://www.indycar.com/-/media/Files/Current-Schedule.pdf?d=20261124T145530Z&rev=e692abeafefb4c609563abc961afb6ed&vs=1) and [NASCAR](https://www.nascar.com/news-media/2026/08/26/2027-nascar-schedule-confirmed-dates-tracks-for-all-three-national-series/). The Cup calendar excludes non-championship events.
- [MotoGP](https://www.motogp.com/en/news/2026/11/02/motogp-2027-schedule-race-dates-circuits-how-to-sync-calendar/1184232), [WEC](https://www.fiawec.com/en/news/fia-wec-reveals-nine-round-2027-calendar-as-series-expands/13598), [IMSA](https://www.imsa.com/2027/schedule?series=imsa-weathertech-sportscar-championship), [WRC](https://www.wrc.com/en/calendar/) and the [FIA rally announcement](https://www.fia.com/news/fia-world-rally-championship-set-landmark-expansion-us-and-uk-return-calendar-2027). The MotoGP preview is a separate calendar for the next year and contains no data from the held season.

## Adding a season

1. A confirmed calendar can be previewed under `projects/<slug>/data/announced_seasons/<year>.json` with numeric `season`, `placeholder: false`, and a nonempty `calendar`. Each event needs a unique positive integer round, a name, and an ISO date if known. Placeholder schedules and rosters are excluded.
2. Use the competition's existing rollover process to preserve the prior export in `website/public/data/seasons/<year>/` inside that project before changing the active export. Keep the calendar, round files, verified publication receipts and their source artifacts, probabilities, evidence and standings together. The hub reads each year independently.
3. The active index lives in the project's `website/public/data/`. Use `season.json` for F1, `fe.json` for Formula E and `<series>.json` otherwise. Season and round IDs must match the forecast. Class markets and sprints stay separate. A dated market is retired after its UTC day or at a known race start. A date alone cannot establish that a race has started.
4. The hub also discovers result-only files under each project's `data/history/<year>.json`, `data/seasons/<year>.json` and `data/history_<year>.json`. Independent imported snapshots under `website/archive/<series>/<year>.json` take precedence for results. Only import completed seasons there. Never install a simulated schedule as history.
5. Rebuild the hub to regenerate the page list and sitemap. No year constants need to change. For a new sport, register its adapter and check event identities and class keys before enabling saved model comparisons.

## Winner replay

The build trains a separate conditional logistic regression for each season, series and race type or class. A competitor's inputs are average normalized finish, recent form, win frequency and podium frequency. A two-race prior shrinks the averages toward zero. Recent form gives the newest observation half the weight. Each contest updates the weights with a single regularized likelihood step after generating the pick.

The field comes from the previous available classification. Competitors absent from that field cannot be selected. A new winner is counted as a miss for both methods and supplies no conditional training target. The baseline repeats the previous winner. Each model warms up for three eligible rounds. Round order controls training, and non-increasing known dates are skipped. Gaps are allowed. The displayed evidence includes only earlier eligible rounds in that scope.

These probabilities are uncalibrated retrospective estimates. The exercise uses archived data, which may contain later corrections. The replay cannot establish real-world forecasting accuracy. It does not change production rankings, the [verified winner record](winner-track-record.md), or model promotion decisions.

## Checks

From `website/` run `npm test -- --runInBand`, `npm run lint`, `npm run typecheck`, `PAGES_BASE_PATH=/motorsportverse npm run build` and `node scripts/verify-race-centre.mjs`. The browser check expects Playwright Chromium and the committed 2025 archive. It serves only the local static export and writes screenshots under the system temporary directory.
