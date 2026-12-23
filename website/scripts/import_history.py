"""Build small attributed season snapshots from local CSV/HTML downloads.

See docs/season-explorer.md. This optional import is independent of the Next build.
"""
import argparse
import csv
import io
import json
import re
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "archive"


def write(series, year, data):
    path = OUTPUT / series / f"{year}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    for event in data["calendar"]:
        for field in data["results"][event["round"]].values():
            positions = [i["position"] for i in field]
            # The FIA recorded a dead heat for eighth in the 2024 Monza sprint.
            if field and positions.count(1) != 1:
                raise ValueError(f"Invalid ranks in {series} {year} {event}")
    path.write_text(json.dumps(dict(season=year, **data), ensure_ascii=False,
                               separators=(",", ":")) + "\n", encoding="utf-8")


def f1db(path, start, end):
    with zipfile.ZipFile(path) as db:
        def read(name):
            with db.open(f"f1db-{name}.csv") as f:
                yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8"))

        names = {k: {r["id"]: r["fullName" if k == "grands-prix" else "name"]
                     for r in read(k)}
                 for k in ("drivers", "constructors", "circuits", "grands-prix")}
        abbreviations = {d["id"]: d["abbreviation"] or d["id"] for d in read("drivers")}
        data = defaultdict(lambda: defaultdict(list))
        for table in ("races", "races-race-results", "races-sprint-race-results",
                      "races-driver-standings", "seasons-driver-standings"):
            for row in read(table):
                if start <= int(row["year"]) <= end:
                    data[int(row["year"])][table].append(row)

    for year in range(start, end + 1):
        season = data[year]
        calendar = [dict(round=int(r["round"]), date=r["date"],
                         name=names["grands-prix"][r["grandPrixId"]],
                         circuit=names["circuits"][r["circuitId"]], completed=True)
                    for r in season["races"]]
        results = defaultdict(lambda: defaultdict(list))
        def key_for(driver):
            return abbreviations[driver]

        teams = {}
        for key, table in (("sprint", "races-sprint-race-results"), ("race", "races-race-results")):
            for r in season[table]:
                code = r["driverId"]
                teams[code] = names["constructors"][r["constructorId"]]
                if r["positionNumber"]:
                    results[int(r["round"])][key].append(
                        dict(code=key_for(code), position=int(r["positionNumber"])))
        if not calendar or not all(results[e["round"]]["race"] for e in calendar):
            raise ValueError(f"Expected a completed F1 season for {year}")
        history = defaultdict(dict)
        for r in season["races-driver-standings"]:
            history[r["driverId"]][int(r["round"])] = float(r["points"])
        drivers = []
        for r in season["seasons-driver-standings"]:
            if not r["positionNumber"]:
                continue
            code = r["driverId"]
            drivers.append(dict(code=key_for(code), name=names["drivers"][code], team=teams.get(code, ""),
                                position=int(r["positionNumber"]), points=float(r["points"]),
                                pointsHistory=[history[code].get(e["round"]) for e in calendar]))
        if len({d["code"] for d in drivers}) != len(drivers):
            raise ValueError(f"Duplicate abbreviation for {year}")
        write("f1", year, dict(source="F1DB", calendar=calendar, results=results,
                               driverStandings=drivers))


def feeder(path, series, year):
    # Parse only numeric classified positions. "Ret", "C", etc. are not ranks.
    from bs4 import BeautifulSoup

    doc = BeautifulSoup(path.read_bytes(), "html.parser", from_encoding="utf-8")
    for elem in doc.select("sup, .sortkey"):
        elem.decompose()
    calendar, drivers = [], []
    results = defaultdict(lambda: defaultdict(list))
    for table in doc.select("table.wikitable"):
        rows = [[c.get_text(" ", strip=True) for c in row.select("td,th")]
                for row in table.select("tr")]
        if rows[0][:3] == ["Round", "Circuit", "Sprint race"]:
            for row in rows[1:]:
                if not row[0].isdigit():
                    continue
                circuit, _, city = row[1].partition(" , ")
                date = datetime.strptime(f"{row[3]} {year}", "%d %B %Y").date().isoformat()
                calendar.append(dict(round=int(row[0]), name=city or circuit,
                                     circuit=circuit, date=date, completed=True))
        if rows[0][:2] != ["Pos.", "Driver"]:
            continue
        for row in rows[2:]:
            if not row[0].isdigit():
                continue
            if len(row) != 3 + 2 * len(calendar):
                raise ValueError("Unexpected championship table")
            name = row[1]
            drivers.append(dict(code=name, name=name, position=int(row[0]), points=float(row[-1])))
            for i, value in enumerate(row[2:-1]):
                match = re.fullmatch(r"(\d+)\s*†?", value)
                if match:
                    results[i // 2 + 1][("sprint", "feature")[i % 2]].append(
                        dict(code=name, position=int(match[1])))
    if not drivers or not calendar or len(results) != len(calendar):
        raise ValueError("Missing championship results")
    write(series, year, dict(source="Wikipedia", calendar=calendar, results=results,
                             driverStandings=drivers))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("series", choices=["f1", "f2", "f3"])
    parser.add_argument("file", type=Path)
    parser.add_argument("year", type=int)
    parser.add_argument("--end", type=int)
    args = parser.parse_args()
    if args.series == "f1":
        f1db(args.file, args.year, args.end or args.year)
    else:
        feeder(args.file, args.series, args.year)
