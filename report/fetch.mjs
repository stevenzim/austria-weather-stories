/**
 * Fetches what the report on a month (2026-12) or a year (2026) needs: `node report/fetch.mjs 2026-12`.
 * A second word, a day such as 2026-12-23, goes on with the answers kept on that day.
 * Stops with a plain sentence if the source has changed, or if the period's last day has not arrived. Changes nothing in this repo.
 */
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { lastDayArrived } from "./lib/arrived.mjs";
import { whatIsGone } from "./lib/needs.mjs";
import { period } from "./lib/period.mjs";
import * as q from "./lib/questions.mjs";
import { RAW_FOLDER, Source } from "./lib/source.mjs";

const own = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const NO_THERMOMETER = own("no-thermometer.json").stations;
const NAMES = { rr: "Rain", fx: "Gusts", tmax: "Highs", tmin: "Lows" };
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" }).format(new Date());

export const runFolder = (key, day = today()) => join(RAW_FOLDER, "runs", key, day);

export async function fetchPeriod(p, source, say = console.log) {
  if (p.last >= today()) throw new Error(`${p.key} is not over yet.`);
  await source.all([q.description]);
  const gone = whatIsGone(JSON.parse(readFileSync(source.file(q.description.name), "utf8")));
  if (gone.length) throw new Error(`The data source has changed. A report cannot be built until the scripts follow it:\n${gone.join("\n")}`);

  await source.all(["tmean", "tmax", "tmin"].map((m) => q.map(p, m)));
  const mean = source.read("map/tmean");
  if (mean.period_status !== "complete") throw new Error(`The source does not count ${p.key} as over yet. Run it again tomorrow.`);
  const ids = [...new Set(["tmean", "tmax", "tmin"].flatMap((m) => source.read(`map/${m}`).stations.map((s) => s.series_id)).concat(NO_THERMOMETER))].sort();
  say(`${ids.length} stations.`);

  await source.all(ids.map(q.station));
  const about = new Map(ids.map((id) => [id, source.read(`station/${id}`)]));
  for (const m of q.DAILY) {
    const measuring = ids.filter((id) => q.measures(about.get(id), m));
    await source.all(measuring.map((id) => q.days(p, m, id)));
    const { reported, there, ok } = lastDayArrived(measuring.map((id) => source.read(`${m}/${id}`)), p.first, p.last);
    say(`${NAMES[m]}: ${there} of ${reported} stations have ${p.last}.`);
    if (!ok) {
      rmSync(join(source.folder, m), { recursive: true }); // asked again next time: these answers are too early
      throw new Error(`${p.last} has not arrived yet (${NAMES[m].toLowerCase()}: ${there} of ${reported} stations). Run it again tomorrow.`);
    }
  }
  const aside = own("set-aside.json").filter((a) => a.parameter === "tmean").map((a) => a.station);
  // Days missing: for the test of a first place, and for a station too short of days that would be first all the same.
  const gaps = mean.stations.filter((s) => s.n > 0 && (s.n < s.n_expected || aside.includes(s.series_id))).map((s) => s.series_id);
  await source.all(gaps.map((id) => q.days(p, "tmean", id)));
  for (const m of ["rr", "fx"]) await source.all(ids.filter((id) => q.hasNormal(about.get(id), m)).map((id) => q.years(p, m, id)));
  if (p.kind === "year") {
    await source.all(q.monthMaps(p));
    await source.all(ids.map((id) => q.longRecord(p, id, about.get(id))).filter(Boolean));
  }
  say(`Done: ${source.asked} requests.`);
}

if (import.meta.main ?? process.argv[1]?.endsWith("report/fetch.mjs")) {
  try {
    const p = period(process.argv[2] ?? "");
    await fetchPeriod(p, new Source(runFolder(p.key, process.argv[3])));
  } catch (e) {
    console.error(`\nSTOPPED. ${e.message}\n`);
    process.exit(1);
  }
}
