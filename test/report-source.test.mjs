import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { lastDayArrived } from "../report/lib/arrived.mjs";
import { whatIsGone } from "../report/lib/needs.mjs";
import { longRecord } from "../report/lib/questions.mjs";
import { period } from "../report/lib/period.mjs";
import { Source, untilQuiet } from "../report/lib/source.mjs";

const at = (h, m, s) => Date.UTC(2026, 11, 28, h, m, s);

/** A source with a clock of its own: waiting moves the clock, nothing really waits. */
function pretend(answers, start = at(8, 3, 0)) {
  const clock = { t: start };
  const starts = [];
  const get = async (url) => {
    starts.push([clock.t, url]);
    const a = answers(url, starts.length);
    if (a instanceof Error) throw a;
    return { status: a.status ?? 200, text: async () => a.text ?? JSON.stringify({ data: a.data ?? 1 }) };
  };
  const source = new Source(mkdtempSync(join(tmpdir(), "report-")), { base: "https://example.org", get, now: () => clock.t, pause: async (ms) => { clock.t += Math.max(0, ms); } });
  return { source, starts };
}

test("never more than 150 questions a minute, and none around a full ten minutes", async () => {
  const { source, starts } = pretend(() => ({}), at(8, 8, 30));
  await source.all(Array.from({ length: 400 }, (_, i) => ({ name: `q${i}`, path: `/${i}` })));
  assert.equal(starts.length, 400);
  const times = starts.map(([t]) => t).sort((a, b) => a - b);
  for (let i = 150; i < times.length; i += 1) assert.ok(times[i] - times[i - 150] >= 59000);
  for (const t of times) assert.equal(untilQuiet(t), 0);
  assert.equal(untilQuiet(at(8, 10, 0)), 75000);
  assert.equal(untilQuiet(at(8, 9, 50)), 85000);
});

test("an answer that is kept is not asked for again; none (404, 422) is kept as none", async () => {
  const { source, starts } = pretend((url) => (url.endsWith("none") ? { status: 422, text: "{}" } : { data: 7 }));
  const both = [{ name: "a/x", path: "/x" }, { name: "a/none", path: "/none" }];
  await source.all(both);
  await source.all(both);
  assert.equal(starts.length, 2);
  assert.equal(source.read("a/x"), 7);
  assert.equal(source.read("a/none"), null);
});

test("a failure is tried again, then named without the address", async () => {
  const once = pretend((_, n) => (n === 1 ? new TypeError("x") : { data: 1 }));
  await once.source.all([{ name: "a", path: "/a" }]);
  assert.equal(once.starts.length, 2);
  const never = pretend(() => ({ status: 503, text: "" }));
  await assert.rejects(never.source.all([{ name: "a", path: "/a" }]), (e) => /a: answer 503/.test(e.message) && !e.message.includes("example.org"));
  assert.equal(never.starts.length, 4);
});

const doc = {
  paths: { "/x": { get: { parameters: [{ name: "year" }], responses: { 200: { content: { "application/json": { schema: { $ref: "#/components/schemas/Envelope" } } } } } } } },
  components: { schemas: {
    Envelope: { properties: { data: { $ref: "#/components/schemas/Data" } } },
    Data: { properties: { stations: { type: "array", items: { oneOf: [{ $ref: "#/components/schemas/A" }, { $ref: "#/components/schemas/B" }] } }, note: { anyOf: [{ type: "string" }, { type: "null" }] } } },
    A: { properties: { value: {} } }, B: { properties: { reason: {} } },
  } },
};

test("a field the source no longer has stops the run, by name", () => {
  const need = (names) => ({ "/x": { asks: ["year"], data: ["stations", "note"], "data.stations": names } });
  assert.deepEqual(whatIsGone(doc, need(["value", "reason"])), []);
  assert.deepEqual(whatIsGone(doc, need(["value", "anomaly"])), ['/x: the answer no longer holds "anomaly" (in data.stations)']);
  assert.deepEqual(whatIsGone(doc, { "/y": { asks: [], data: [] } }), ["the question /y"]);
  assert.match(whatIsGone(doc, { "/x": { asks: ["month"], data: [] } })[0], /no longer be asked by "month"/);
});

test("the last day has arrived when 90 % of the stations that reported have it", () => {
  const station = (dates, tier = "provisional") => ({ points: dates.map((date) => ({ date, value: 0, tier })) });
  const full = Array.from({ length: 9 }, () => station(["2026-11-29", "2026-11-30"]));
  const range = ["2026-11-01", "2026-11-30"];
  assert.deepEqual(lastDayArrived([...full, station(["2026-11-29"])], ...range), { reported: 10, there: 9, ok: true });
  assert.equal(lastDayArrived([...full, station(["2026-11-29"]), station(["2026-11-29"])], ...range).ok, false);
  // a station silent all month does not count, and a raw value is not an arrival
  assert.deepEqual(lastDayArrived([...full, station(["2026-10-01"]), null], ...range), { reported: 9, there: 9, ok: true });
  assert.equal(lastDayArrived([station(["2026-11-30"], "raw")], ...range).ok, false);
});

test("every station that can have fifty years is asked for its rank, whatever its normals", () => {
  const p = period("2024");
  const station = (first, ...baselines) => ({ parameters: [{ parameter_id: "tmean", first_date: first }], baselines: baselines.map((period_id) => ({ parameter_id: "tmean", period_id, eligible: true })) });
  assert.match(longRecord(p, "a", station("1886-10-01", "por", "1991-2020")).path, /period=ANN&baseline=1991-2020$/);
  assert.match(longRecord(p, "a", station("1975-06-01", "por")).path, /baseline=por$/); // no 1991-2020 normal: its whole record
  assert.equal(longRecord(p, "a", station("1976-01-01", "por")), null); // 49 years at most
  assert.equal(longRecord(p, "a", station("1950-01-01")), null); // the source refuses a station without any baseline
});
