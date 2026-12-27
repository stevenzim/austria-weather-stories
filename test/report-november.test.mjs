import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { figures } from "../report/figures.mjs";
import { period } from "../report/lib/period.mjs";

// Every station's own figures for November 2026, worked out from the answers of 23 to 27 December (methodology, section 15.6).
const { rows, means } = JSON.parse(readFileSync("test/data/november-2026.json", "utf8"));
const f = figures(period("2026-11"), rows, (id) => new Map(Object.entries(means[id])));
const first = (side, key) => {
  const r = f.austria[side][key];
  return [r.first.map((x) => x.name).join(), r.first[0]?.value, r.of];
};

for (const [key, below, above] of [
  ["warmest", ["Bregenz", 64, 187], ["Steinach am Brenner", 33, 48]],
  ["coldest", ["Liebenau-Gugu", 3, 187], ["Brunnenkogel", -84, 48]],
  ["hottestDay", ["Leibnitz-Wagna", 183, 188], ["Brand", 153, 48]],
  ["coldestNight", ["Liebenau-Gugu", -137, 188], ["Brunnenkogel", -178, 48]],
  ["wettest", ["Alberschwende", 1664, 182], ["Schröcken", 1466, 45]],
  ["driest", ["Laa an der Thaya Kläranlage", 230, 181], ["Obertauern", 254, 44]],
  ["gust", ["Jauerling", 114, 185], ["Kölnbreinsperre", 127, 49]],
  ["belowNormal", ["Jauerling", -20, 112], ["Kanzelhöhe", -18, 27]],
  ["aboveNormal", ["Bregenz", 6, 112], ["Holzgau", 1, 27]],
  ["wetterThanTypical", ["Kollerschlag", 168, 108], ["Sillian", 132, 27]],
  ["drierThanTypical", ["Zell am See", 44, 107], ["Brenner", 49, 27]],
]) {
  test(`November 2026, ${key}`, () => assert.deepEqual([first("below", key), first("above", key)], [below, above]));
}

test("November 2026: the middle station, and how many were below, at and above normal", () => {
  assert.deepEqual(f.middle, { of: 139, middle: -10, below: 131, at: 4, above: 4 });
  assert.equal(f.shares.find((s) => s.id === "at.wien.hohe-warte").percent, 104);
});

test("November 2026: Gallspach, 17.2 mm on 22 of 30 days, is not the driest", () => {
  const g = rows.find((r) => r.name === "Gallspach").rain;
  assert.deepEqual([g.value, g.n, g.complete], [172, 22, false]);
  assert.ok(g.value < f.austria.below.driest.first[0].value);
});

test("November 2026: equal prints share a place", () => {
  const shared = f.austria.below.gust.top.filter((x) => x.value === 100).map((x) => [x.place, x.name]);
  assert.deepEqual(shared, [[3, "Bad Vöslau"], [3, "Wien Jubiläumswarte"]]);
});

test("a Bundesland with nothing up high, and one with a single station, has no ranking there", () => {
  assert.equal(f.states["AT-9"].above.warmest.of, 0);
  const one = f.states["AT-4"].above.warmest;
  assert.deepEqual([one.of, one.ranked, one.top[0].name], [1, false, "Dachstein-Schladminger Gletscher"]);
});

test("November 2026: Laterns-Gapfohl prints the lowest mean of Vorarlberg's high stations, but a missing day costs it the place", () => {
  const r = f.states["AT-8"].above.coldest;
  assert.deepEqual([r.first.map((x) => [x.name, x.value]), r.of], [[["Mittelberg", 25]], 4]);
  assert.deepEqual(r.lost.map((x) => [x.name, x.value, x.worst, x.n]), [["Laterns-Gapfohl", 24, 26, 29]]);
});

test("stations without a thermometer take part in rain and gusts", () => {
  const of = (id) => rows.find((r) => r.id === id);
  assert.ok(of("at.oberoesterreich.dachstein-hunerkogel").gust);
  assert.ok(of("at.tirol.hahnenkamm-sonnenrast").rain);
  assert.deepEqual([f.stations.all, f.stations.provisional, f.stations.mean], [240, 209, 235]);
});
