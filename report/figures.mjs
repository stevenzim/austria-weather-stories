/**
 * Fetched answers to the figures of one report: `node report/figures.mjs 2026-12` writes drafts/2026-12/figures.json.
 * No network. Every rule is the methodology's section 15; the numbers are whole tenths (or whole km/h and per cent), as printed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { divide, hundredths, kmh, tenths } from "./lib/exact.mjs";
import { enoughForMean, period } from "./lib/period.mjs";
import { isHigh, longRecords, middleStation, movedDifference, onSide, rank, rankDriest, rankMeans, rankWettest } from "./lib/rankings.mjs";
import { LONG } from "./lib/questions.mjs";
import { daily, daysFrom, extreme, gustDifference, meanOf, rainShare, rainTotal } from "./lib/stations.mjs";
import { RAW_FOLDER, Source } from "./lib/source.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const STATES = { "AT-1": "Burgenland", "AT-2": "Kärnten", "AT-3": "Niederösterreich", "AT-4": "Oberösterreich", "AT-5": "Salzburg", "AT-6": "Steiermark", "AT-7": "Tirol", "AT-8": "Vorarlberg", "AT-9": "Wien" };
const T = (v) => tenths(hundredths(v));

const NO_THERMOMETER = JSON.parse(readFileSync(join(HERE, "no-thermometer.json"), "utf8")).stations;

/** A high or a low set aside takes that day's mean with it, and a mean can only be built again from its days. Anything else stops here. */
function checkSetAside(p, setAside, read) {
  for (const { station, parameter, date } of setAside.filter((a) => a.date >= p.first && a.date <= p.last)) {
    if (["tmax", "tmin"].includes(parameter) && !setAside.some((a) => a.station === station && a.parameter === "tmean" && a.date === date)) {
      throw new Error(`set-aside.json: ${station}, ${date}: with ${parameter} the day's tmean must be set aside too`);
    }
    if (parameter === "tmean" && (read("map/tmean").stations.find((s) => s.series_id === station)?.value ?? null) !== null && !read(`tmean/${station}`)) throw new Error(`set-aside.json: ${station}, ${date}: its daily means are not here. Fetch again.`);
  }
}

/** One row a station. `read(name)` gives a fetched answer or null. */
export function stationRows(p, read, setAside = []) {
  const map = read("map/tmean");
  const known = new Map(["tmin", "tmax", "tmean"].flatMap((m) => read(`map/${m}`).stations.map((s) => [s.series_id, s])));
  for (const id of NO_THERMOMETER) {
    const s = read(`station/${id}`);
    if (!s) throw new Error(`${id} was not asked for. Fetch again.`);
    if (!known.has(id)) known.set(id, s);
  }
  checkSetAside(p, setAside, read);
  const means = new Map(map.stations.map((s) => [s.series_id, s]));
  const out = [];
  for (const [id, s] of known) {
    const aside = (m) => setAside.filter((a) => a.station === id && a.parameter === m);
    const inPeriod = (m) => aside(m).some((a) => a.date >= p.first && a.date <= p.last);
    const day = (m) => daily(read(`${m}/${id}`), p.days, aside(m));
    const row = { id, name: s.display_name, state: s.state_code, elevation: s.elevation_m };
    const mean = means.get(id);
    if (mean && (mean.value ?? null) !== null) {
      row.mean = { value: T(mean.value), n: mean.n, expected: mean.n_expected, provisional: mean.n_provisional_days };
      if (mean.status === "ok") row.difference = { value: T(mean.anomaly), n: mean.n, expected: mean.n_expected };
      if (inPeriod("tmean")) withoutSetAside(row, daily(read(`tmean/${id}`), p.days), day("tmean"), p.months);
    }
    for (const [m, pick] of [["tmax", Math.max], ["tmin", Math.min]]) {
      const e = extreme(day(m), pick);
      if (e) row[m] = { value: tenths(e.value), dates: e.dates, n: e.n, expected: p.days.length };
    }
    row.provisional = Boolean(row.mean?.provisional) || ["rr", "fx", "tmax", "tmin"].some((m) => day(m).provisional > 0);
    const rainDay = extreme(day("rr"), Math.max);
    if (rainDay) row.rainDay = { value: tenths(rainDay.value), dates: rainDay.dates, n: rainDay.n, expected: p.days.length };
    if (p.kind === "year") {
      const [hot, tropical] = [daysFrom(day("tmax"), 3000, p.months), daysFrom(day("tmin"), 2000, p.months)];
      if (hot) row.hot = hot;
      if (tropical) row.tropical = tropical;
      if (!inPeriod("tmean")) row.long = ownRecord(read(`long/${id}`), p.year);
    }
    const rain = rainTotal(day("rr"), p.months);
    if (rain) row.rain = rain;
    const share = rainShare(read(`years/rr/${id}`), p.year, rain, inPeriod("rr"));
    if (share) row.share = share;
    const gust = extreme(day("fx"), Math.max);
    if (gust) row.gust = { value: kmh(gust.value), ms: gust.value, dates: gust.dates, n: gust.n, expected: p.days.length };
    const wind = gustDifference(read(`years/fx/${id}`), p.year, gust, p.days.length, inPeriod("fx"));
    if (wind) row.gustDifference = wind;
    if (["mean", "tmax", "tmin", "rain", "gust"].some((k) => row[k])) out.push(row); // a silent station is not one of ours this time
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The year's place in the station's own record, from the warm end (section 3.5), among the years up to its own: later ones do not count. */
export function ownRecord(answer, year) {
  const years = (answer?.years ?? []).filter((x) => x.year <= year && x.rank !== null);
  const r = years.find((x) => x.year === year);
  if (!r) return undefined;
  return { place: 1 + years.filter((x) => x.rank < r.rank).length, of: years.length, tied: years.some((x) => x !== r && x.rank === r.rank), provisional: r.tier !== "checked" };
}

/**
 * Stations too short of days for a mean that would be warmest or coldest even at their worst (section 15.2). They have no place, but the
 * page must not call another station the coldest without a word about them.
 */
export function wouldBeFirst(p, read, result, rows, setAside = []) {
  const out = [];
  const placed = new Set(rows.filter((r) => r.mean).map((r) => r.id)); // a mean lost to a reading set aside is missing here too
  for (const s of read("map/tmean").stations.filter((x) => !placed.has(x.series_id) && x.n > 0)) {
    const { byDay } = daily(read(`tmean/${s.series_id}`), p.days, setAside.filter((a) => a.station === s.series_id && a.parameter === "tmean"));
    if (!byDay.size) continue;
    for (const [group, where] of [[result.austria, "austria"], [result.states[s.state_code], s.state_code]]) {
      const side = isHigh({ elevation: s.elevation_m }) ? "above" : "below";
      for (const [key, d] of [["warmest", 1], ["coldest", -1]]) {
        const r = group[side][key];
        const worst = meanOf(byDay, p.months, d > 0 ? Math.min(...byDay.values()) : Math.max(...byDay.values())).tenths;
        if (r.ranked && d * (worst - r.first[0].value) > 0) out.push({ where, side, key, id: s.series_id, name: s.display_name, worst, n: byDay.size, expected: p.days.length });
      }
    }
  }
  return out;
}

/** The twelve months: the middle station of each, from the month's own map. */
export const monthly = (p, read, setAside = []) => p.months.map((days, i) => ({ month: i + 1, ...middleStation(read(`months/${i + 1}`).stations.filter((s) => s.status === "ok" && !setAside.some((a) => a.station === s.series_id && a.parameter === "tmean" && days.includes(a.date))).map((s) => ({ value: T(s.anomaly) }))) }));

/** A day of the mean set aside: the mean is built again without it, and the difference moves by as much. */
function withoutSetAside(row, all, kept, months) {
  if (!enoughForMean(kept.byDay, months)) {
    delete row.mean;
    delete row.difference;
    return;
  }
  const before = meanOf(all.byDay, months);
  const after = meanOf(kept.byDay, months);
  const now = { n: kept.byDay.size, expected: months.flat().length };
  row.mean = { ...now, value: after.tenths, provisional: kept.provisional };
  if (row.difference) row.difference = { ...now, value: divide(row.difference.value * after.days + after.total - before.total, after.days) };
}

/** Rows of one measurement, flat, for a ranking. */
const pick = (rows, key, value = "value") => rows.filter((r) => r[key] && r[key][value] !== undefined).map((r) => ({ id: r.id, name: r.name, state: r.state, elevation: r.elevation, ...r[key], value: r[key][value] }));

/** All rankings among these stations, which are on one side of the line. */
export function rankings(p, rows, days) {
  const mean = pick(rows, "mean");
  const difference = pick(rows, "difference");
  const rain = pick(rows, "rain");
  const share = pick(rows, "share", "percent");
  const gust = pick(rows, "gustDifference", "kmh");
  return {
    warmest: rankMeans(mean, 1, p.months, days),
    coldest: rankMeans(mean, -1, p.months, days),
    hottestDay: rank(pick(rows, "tmax"), 1),
    coldestNight: rank(pick(rows, "tmin"), -1),
    wettest: rankWettest(rain),
    driest: rankDriest(rain),
    wettestDay: onSide(rank(pick(rows, "rainDay"), 1), 1),
    gust: rank(pick(rows, "gust"), 1),
    ...(p.kind === "year" && { hotDays: onSide(rankWettest(pick(rows, "hot")), 1), tropicalNights: onSide(rankWettest(pick(rows, "tropical")), 1) }),
    aboveNormal: onSide(rankMeans(difference, 1, p.months, days, movedDifference), 1),
    belowNormal: onSide(rankMeans(difference, -1, p.months, days, movedDifference), -1),
    wetterThanTypical: onSide(rankWettest(share), 1, 100),
    drierThanTypical: onSide(rankDriest(share), -1, 100),
    gustAbove: onSide(rank(gust, 1), 1),
    gustBelow: onSide(rankDriest(gust), -1),
  };
}

/** What is kept of a ranking: the number ranked, the winners, and the first three places for the review sheet. */
function brief(r) {
  const cut = ({ id, name, elevation, state, value, n, expected, dates, atLeast, worst, place, ms }) =>
    ({ place, id, name, state, elevation, value, n, expected, ...(dates && { dates }), ...(ms && { ms }), ...(atLeast && { atLeast }), ...(n < expected && worst !== undefined && { worst }) });
  return { of: r.of, ranked: r.ranked, ...(r.nobody && { nobody: true }), first: r.first.map(cut), top: r.top.map(cut), ...(r.lost?.length && { lost: r.lost.map(cut) }) };
}

export function figures(p, rows, days) {
  const sides = (set) => Object.fromEntries([["below", (r) => !isHigh(r)], ["above", isHigh]].map(([side, on]) => {
    const here = set.filter(on);
    return [side, Object.fromEntries(Object.entries(rankings(p, here, days)).map(([k, r]) => [k, brief(r)]))];
  }));
  const withMean = rows.filter((r) => r.mean);
  const normal = rows.filter((r) => r.difference);
  return {
    period: p.key,
    from: p.first,
    to: p.last,
    stations: { mean: withMean.length, all: rows.length, provisional: rows.filter((r) => r.provisional).length, normal: normal.length, rain: rows.filter((r) => r.rain?.enough).length, gust: rows.filter((r) => r.gust).length },
    ...(p.kind === "year" && {
      long: longRecords(rows.map((r) => r.long).filter(Boolean), LONG),
      hotStations: rows.filter((r) => r.hot?.value > 0).length,
      tropicalStations: rows.filter((r) => r.tropical?.value > 0).length,
      hotCounted: rows.filter((r) => r.hot?.enough || r.hot?.value > 0).length,
      tropicalCounted: rows.filter((r) => r.tropical?.enough || r.tropical?.value > 0).length,
    }),
    middle: middleStation(normal.map((r) => r.difference)),
    nation: Object.fromEntries([["hottestDay", "tmax", 1], ["coldestNight", "tmin", -1], ["wettestDay", "rainDay", 1], ["gust", "gust", 1]].map(([k, key, d]) => [k, brief(rank(pick(rows, key), d))])),
    austria: sides(rows),
    states: Object.fromEntries(Object.keys(STATES).map((s) => [s, sides(rows.filter((r) => r.state === s))])),
    withheld: rows.filter((r) => r.share?.withheld).map((r) => ({ id: r.id, name: r.name, why: r.share.withheld })),
    differences: normal.map((r) => ({ id: r.id, name: r.name, state: r.state, high: isHigh(r), value: r.difference.value })).sort((a, b) => a.value - b.value || (a.id < b.id ? -1 : 1)),
    shares: rows.filter((r) => r.share?.enough).map((r) => ({ id: r.id, name: r.name, state: r.state, high: isHigh(r), percent: r.share.percent, typical: r.share.typical, total: r.rain.value, ...(!r.share.complete && { atLeast: true }) })).sort((a, b) => a.percent - b.percent || (a.id < b.id ? -1 : 1)),
  };
}

export function newestRun(key) {
  const folder = join(RAW_FOLDER, "runs", key);
  const runs = existsSync(folder) ? readdirSync(folder).filter((f) => /^\d{4}-\d\d-\d\d$/.test(f)).sort() : [];
  if (!runs.length) throw new Error(`Nothing has been fetched for ${key} yet.`);
  return join(folder, runs.at(-1));
}

export function reader(folder) {
  const source = new Source(folder, { base: "" });
  return (name) => (existsSync(source.file(name)) ? source.read(name) : null);
}

if (process.argv[1]?.endsWith("report/figures.mjs")) {
  const p = period(process.argv[2] ?? "");
  const folder = newestRun(p.key);
  const read = reader(folder);
  const setAside = JSON.parse(readFileSync(join(HERE, "set-aside.json"), "utf8"));
  const rows = stationRows(p, read, setAside);
  const days = (id) => daily(read(`tmean/${id}`), p.days, setAside.filter((a) => a.station === id && a.parameter === "tmean")).byDay;
  const out = { fetched: folder.split("/").at(-1), setAside: setAside.filter((a) => a.date >= p.first && a.date <= p.last), ...figures(p, rows, days), ...(p.kind === "year" && { months: monthly(p, read, setAside) }) };
  out.wouldBeFirst = wouldBeFirst(p, read, out, rows, setAside);
  const file = join("drafts", p.key, "figures.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`${file}: ${out.stations.mean} stations, ${out.stations.normal} with a normal.`);
}
