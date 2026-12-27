import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { period } from "../report/lib/period.mjs";
import { ownRecord, wouldBeFirst } from "../report/figures.mjs";
import { longRecords, middleStation, movedDifference, onSide, rank, rankDriest, rankMeans, rankWettest } from "../report/lib/rankings.mjs";
import { daily, daysFrom, extreme, gustDifference, meanOf, rainShare, rainTotal } from "../report/lib/stations.mjs";

const cases = JSON.parse(readFileSync("test/data/cases.json", "utf8"));
const answer = (values, p, tier = "checked") => ({ points: values.map((value, i) => ({ date: p.days[i], value, tier })) });
const row = (id, value, n = 30, expected = 30) => ({ id, name: id, value, n, expected });
const names = (r) => r.first.map((x) => x.id);

test("equal prints share a place, and all are named", () => {
  const r = rank([row("a", 379), row("b", 379), row("c", 370), row("d", 100)], 1);
  assert.deepEqual(r.all.map((x) => x.place), [1, 1, 3, 4]);
  assert.deepEqual(names(r), ["a", "b"]);
  assert.equal(rank([row("a", 1), row("b", 2)], 1).ranked, false);
});

test("the test failed: Saalbach is not the coldest of March 2022", () => {
  const p = period("2022-03");
  const { byDay } = daily(answer(cases["saalbach-2022-03"], p), p.days);
  assert.equal(byDay.size, 28);
  assert.equal(meanOf(byDay, p.months).tenths, 10);
  assert.equal(meanOf(byDay, p.months, Math.max(...byDay.values())).tenths, 15);
  const rows = [row("saalbach", 10, 28, 31), row("radstadt", 12, 31, 31), row("other", 20, 31, 31), row("fourth", 30, 31, 31)];
  const r = rankMeans(rows, -1, p.months, () => byDay);
  assert.deepEqual(names(r), ["radstadt"]);
  assert.equal(r.of, 3);
  // with three stations and one of them lost there is no ranking: all are named, none has lost
  const three = rankMeans(rows.slice(0, 3), -1, p.months, () => byDay);
  assert.deepEqual([three.ranked, three.of, three.top.length, three.lost], [false, 3, 3, []]);
  assert.deepEqual(r.lost.map((x) => [x.id, x.value, x.worst]), [["saalbach", 10, 15]]);
});

test("the test passed, alone or shared; a station with every day is not tested", () => {
  const p = period("2026-11");
  const one = new Map(p.days.slice(1).map((d, i) => [d, i === 0 ? 100 : 640])); // one day missing, the coldest 1.0
  const filled = meanOf(one, p.months, 100).tenths;
  const run = (rival) => rankMeans([row("a", meanOf(one, p.months).tenths, 29), row("b", rival), row("c", 0), row("d", -5)], 1, p.months, () => one);
  assert.deepEqual(names(run(filled - 1)), ["a"]);
  assert.deepEqual(names(run(filled)), ["a"]);
  assert.deepEqual(names(run(filled + 1)), ["b"]);
  assert.throws(() => rankMeans([row("a", 9), row("b", 1), row("c", 0, 28)].map((r) => ({ ...r, n: 28 })), 1, p.months, () => one), /rests on 28 days/);
});

test("a difference from normal moves by as much as the mean", () => {
  const p = period("2026-11");
  const one = new Map(p.days.slice(1).map((d) => [d, 500]));
  const filled = meanOf(one, p.months, -400); // 29 days at 5.0 and one at -4.0: 4.7
  assert.equal(filled.tenths, 47);
  assert.equal(movedDifference({ value: 12 }, filled, one, p.months), 9);
});

test("a wetter station with too few days wins, at least: Golling, September 2015", () => {
  const p = period("2015-09");
  const rain = (key) => rainTotal(daily(answer(cases[key], p), p.days), p.months);
  const golling = rain("golling-2015-09");
  assert.deepEqual([golling.value, golling.n, golling.enough], [2353, 28, false]);
  const rows = [{ ...golling, id: "golling" }, { ...rain("st-veit-2015-09"), id: "st-veit" }, { id: "x", value: 900, n: 30, expected: 30, enough: true, complete: true }, { id: "dry", value: 100, n: 20, expected: 30, enough: false }];
  const r = rankWettest(rows);
  assert.deepEqual([names(r), r.first[0].atLeast, r.first[0].value, r.of], [["golling"], true, 2353, 3]);
  assert.equal(r.all[1].value, 1608);
  assert.equal(r.all[1].atLeast, false);
});

test("the driest has every day", () => {
  const r = rankDriest([{ id: "gap", value: 172, complete: false }, { id: "a", value: 230, complete: true }, { id: "b", value: 254, complete: true }, { id: "c", value: 257, complete: true }]);
  assert.deepEqual([names(r), r.of], [["a"], 3]);
});

test("raw values, and readings set aside, are missing days", () => {
  const p = period("2026-12");
  const points = [{ date: "2026-12-16", value: -7.8, tier: "provisional" }, { date: "2026-12-17", value: -2.1, tier: "provisional" }, { date: "2026-12-18", value: -20, tier: "raw" }, { date: "2026-12-19", value: null, tier: "checked" }, { date: "2027-01-01", value: -30, tier: "checked" }];
  assert.deepEqual(extreme(daily({ points }, p.days, [{ date: "2026-12-16" }]), Math.min), { value: -210, dates: ["2026-12-17"], n: 1 });
  assert.equal(extreme(daily(null, p.days), Math.min), null);
});

const years = (value, members, extra = {}) => ({ series_id: "s", years: [...members.map((v, i) => ({ year: 1991 + i, value: v, caveats: ["plotted_year_inside_baseline"], baseline_n: members.length })), { year: 2026, value, caveats: [], baseline_n: members.length, ...extra }] });
const own = (value) => ({ value, n: 30, expected: 30, enough: true, complete: true });

test("rain against the typical total is taken of the median, and withheld where that is under 5 mm", () => {
  assert.equal(rainShare(years(49.7, [40, 47.9, 48, 60]), 2026, own(497)).percent, 104); // the median is 47.95
  assert.deepEqual(rainShare(years(20, [1, 4.9, 4.9, 60]), 2026, own(200)), { withheld: "its typical total is under 5 mm" });
  assert.deepEqual(rainShare(years(20, [4.9, 4.9, 4.9, 5]), 2026, own(200)), { withheld: "its typical total is under 5 mm" });
  assert.equal(rainShare(null, 2026, own(1)), null);
  assert.throws(() => rainShare(years(20, [10, 20, 30]), 2026, own(201)), /is not the listed/);
  const short = years(20, [10, 20, 30]);
  short.years[0].caveats = [];
  assert.throws(() => rainShare(short, 2026, own(200)), /2 baseline years, 3 stated/);
});

test("a gust against the average one: Hohe Warte, November 2026", () => {
  const d = gustDifference(years(20.9, [20], { anomaly: -1.6 }), 2026, { value: 2090, n: 30 }, 30);
  assert.deepEqual([d.kmh, d.complete], [-6, true]);
});

test("the middle station; a printed 0.0 is neither above nor below", () => {
  assert.deepEqual(middleStation([-3, -1, 0, 2].map((value) => ({ value }))), { of: 4, middle: 0, below: 2, at: 1, above: 1 });
  assert.equal(middleStation([-3, -2, 0, 2].map((value) => ({ value }))).middle, -1);
});

test("the test does not depend on the order: the best worst case wins", () => {
  const p = period("2026-11");
  // one missing day each; the first day's value is the coldest, so it is what the missing day would get
  const month = (coldest, rest) => new Map(p.days.slice(1).map((d, i) => [d, i === 0 ? coldest : rest]));
  const all = { a: month(400, 1021), b: month(-1720, 1086) };
  const mean = (k) => meanOf(all[k], p.months).tenths;
  assert.deepEqual([mean("a"), mean("b")], [100, 99]);
  const rows = [row("a", 100, 29), row("b", 99, 29), row("c", 97)];
  for (const order of [rows, [...rows].reverse()]) {
    const r = rankMeans(order, 1, p.months, (id) => all[id]);
    assert.deepEqual([names(r), r.first[0].worst, r.lost.length], [["a"], 98, 0]);
  }
});

test("a normal with a year not fully checked is not used: Bad Ischl, 2014", () => {
  const list = years(20, [10, 20, 30]);
  list.years[1].n_provisional_days = 1;
  assert.match(rainShare(list, 2026, own(200)).withheld, /not fully checked/);
});

test("a gust or a rain day set aside moves the comparison with it", () => {
  const list = years(20.9, [20], { anomaly: -1.6 });
  assert.throws(() => gustDifference(list, 2026, { value: 1910, n: 29 }, 30), /is not the listed/);
  assert.equal(gustDifference(list, 2026, { value: 1910, n: 29 }, 30, true).kmh, -12); // -1.6 less 1.8 more: -3.4 m/s
  assert.equal(rainShare(years(49.7, [40, 47.9, 48, 60]), 2026, own(324), true).percent, 68);
});

test("the same print, but a worse worst case: no share of the place, and not counted", () => {
  const p = period("2026-11");
  const gap = new Map(p.days.slice(1).map((d, i) => [d, i === 0 ? 400 : 1021])); // 10.0, at worst 9.8
  const r = rankMeans([row("full", 100), row("gap", 100, 29), row("c", 50), row("d", 40)], 1, p.months, () => gap);
  assert.deepEqual([names(r), r.of, r.lost.map((x) => x.id)], [["full"], 3, ["gap"]]);
  const two = rankMeans([row("full", 90), row("gap", 100, 29)], 1, p.months, () => gap);
  assert.deepEqual([two.ranked, two.of, two.lost], [false, 2, []]);
});

test("nobody is named above normal when every station was below", () => {
  assert.equal(onSide(rank([row("a", 0), row("b", -1), row("c", -5)], 1), 1).nobody, true);
  assert.equal(onSide(rank([], 1), 1).nobody, undefined);
  const lostOne = { ...rank([row("a", 0), row("b", -1), row("c", -5)], 1), lost: [row("d", 1, 28)] };
  assert.deepEqual([onSide(lostOne, 1).nobody, onSide(lostOne, 1).first], [undefined, []]);
  assert.deepEqual(names(onSide(rank([row("a", 101), row("b", 90), row("c", 80)], 1), 1, 100)), ["a"]);
});

test("percent of typical: a wetter station with too few days counts there too", () => {
  const share = (id, value, enough) => ({ id, value, enough, n: enough ? 30 : 28, expected: 30 });
  const r = rankWettest([share("tamsweg", 141, true), share("b", 100, true), share("mariapfarr", 155, false), share("d", 150, false)]);
  assert.deepEqual([names(r), r.of], [["mariapfarr"], 3]);
  assert.equal(rankWettest([share("d", 150, false)]).of, 0);
});

test("hot days: 30.0 °C counts, 29.9 does not, and a month short of days leaves the count without a place", () => {
  const p = period("2026");
  const all = new Map(p.days.map((d, i) => [d, i < 3 ? 3000 : i < 6 ? 2995 : 1000]));
  assert.deepEqual(daysFrom({ byDay: all }, 3000, p.months), { value: 3, n: 365, expected: 365, enough: true });
  for (let k = 1; k <= 7; k += 1) all.delete(`2026-07-0${k}`);
  assert.equal(daysFrom({ byDay: all }, 3000, p.months).enough, false);
  assert.equal(daysFrom({ byDay: new Map() }, 3000, p.months), null);
});

test("the warmest year at n of N stations: only records of fifty years or more", () => {
  const rows = [{ place: 1, of: 140, tied: false, provisional: false }, { place: 1, of: 50, tied: true, provisional: true }, { place: 1, of: 49 }, { place: 10, of: 80 }, { place: 11, of: 80 }];
  assert.deepEqual(longRecords(rows, 50), { of: 4, first: 2, shared: 1, provisional: 1, ten: 3, tenProvisional: 1 });
});

test("a year is ranked among the years up to its own", () => {
  const answer = { years: [[2023, 2], [2024, 1], [2022, 4], [2025, 3], [2020, null]].map(([year, rank]) => ({ year, rank, tier: "checked" })) };
  assert.deepEqual(ownRecord(answer, 2023), { place: 1, of: 2, tied: false, provisional: false });
  assert.deepEqual(ownRecord(answer, 2025), { place: 3, of: 4, tied: false, provisional: false });
  assert.equal(ownRecord(answer, 2020), undefined);
});

test("a station too short of days, but colder even at its worst, is reported", () => {
  const p = period("2026-11");
  const points = p.days.slice(10).map((date, i) => ({ date, value: i ? -9 : -5, tier: "checked" }));
  const stations = [{ series_id: "b", display_name: "B", state_code: "AT-7", elevation_m: 3437, value: null, n: 20 }];
  const read = (name) => (name === "map/tmean" ? { stations } : { points });
  const group = (coldest) => ({ above: { warmest: { ranked: true, first: [{ value: 33 }] }, coldest: { ranked: true, first: [{ value: coldest }] } } });
  const found = (coldest, rows = [], aside = []) => wouldBeFirst(p, read, { austria: group(coldest), states: { "AT-7": group(-900) } }, rows, aside).map((x) => [x.where, x.key, x.worst]);
  assert.deepEqual(found(-70), [["austria", "coldest", -75]]); // 19 days at -9.0 and 11 at -5.0
  assert.deepEqual(found(-80), []);
  assert.deepEqual(found(-70, [{ id: "b", mean: { value: -88 } }]), []); // it has a mean, so it is in the ranking itself
  // served with a mean, but without one since a reading was set aside: no row.mean, so it is looked at
  stations[0].value = -8.8;
  assert.deepEqual(found(-70, [{ id: "b" }], [{ station: "b", parameter: "tmean", date: p.days[11] }]), [["austria", "coldest", -74]]);
});
