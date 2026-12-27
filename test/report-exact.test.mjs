import assert from "node:assert/strict";
import { test } from "node:test";
import { divide, hundredths, kmh, middleTwice, tenths } from "../report/lib/exact.mjs";
import { enoughForMean, enoughForSum, longestGap, period } from "../report/lib/period.mjs";

test("ties round to even, below zero too, and nothing is -0", () => {
  assert.deepEqual([16645, 14665, 2305, 2545, -25, -35, -4].map(tenths), [1664, 1466, 230, 254, -2, -4, 0]);
  assert.ok(Object.is(divide(-4, 10), 0));
  assert.throws(() => divide(1, 0));
  assert.throws(() => divide(1.5, 2));
});

test("values are held exactly", () => {
  assert.deepEqual([0.05, 166.45, -8.1, 0.29].map(hundredths), [5, 16645, -810, 29]);
  assert.throws(() => hundredths(1.005));
});

test("gusts in km/h: November 2026's strongest", () => {
  assert.deepEqual([3160, 3530, 2790, 2780, 2090].map(kmh), [114, 127, 100, 100, 75]);
});

test("the middle of an even number of values is the midpoint", () => {
  assert.equal(middleTwice([3, 1, 2]), 4);
  assert.equal(middleTwice([4, 1, 2, 3]), 5);
});

const having = (days, missing) => new Map(days.filter((_, i) => !missing.includes(i + 1)).map((d) => [d, 0]));

test("a month and a year know their days", () => {
  assert.equal(period("2026-11").days.length, 30);
  assert.equal(period("2024").days.length, 366);
  assert.equal(period("2026-12").last, "2026-12-31");
  for (const bad of ["2026-13", "26-01", "", "2026-1"]) assert.throws(() => period(bad));
});

test("days a total needs: 95 % and never three missing in a row; a mean: 80 % and never five", () => {
  const { days, months } = period("2026-11");
  assert.ok(enoughForSum(having(days, [4]), months));
  assert.ok(!enoughForSum(having(days, [4, 20]), months)); // 28 of 30 is 93 %, as at Laterns-Gapfohl
  assert.ok(enoughForMean(having(days, [1, 2, 3, 4, 10, 20]), months));
  assert.ok(!enoughForMean(having(days, [1, 2, 3, 4, 5]), months));
  assert.equal(longestGap(having(days, [29, 30]), days), 2);
});

test("in a year every month must pass by itself", () => {
  const p = period("2026");
  const without = new Map(p.days.filter((d) => !["2026-08-03", "2026-08-20"].includes(d)).map((d) => [d, 0]));
  assert.ok(!enoughForSum(without, p.months)); // 363 of 365 days, but only 29 of August's 31
  assert.ok(enoughForMean(without, p.months));
});
