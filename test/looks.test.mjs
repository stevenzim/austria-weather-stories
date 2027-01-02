/** The sample looks: every number on them is a saved figure, and both languages show the same ones. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { blend } from "../report/looks/blend.mjs";
import { data } from "../report/looks/data.mjs";
import { SCALES, step } from "../report/looks/shared.mjs";
import { timetable } from "../report/looks/timetable.mjs";
import { weather } from "../report/looks/weather.mjs";
import { checkReport, sameFigures } from "../scripts/lib/report-rules.mjs";

const json = (name) => JSON.parse(readFileSync(new URL(`../report/looks/sample/${name}.json`, import.meta.url), "utf8"));
const [figures, text] = [json("figures"), json("text")];

for (const [name, draw] of Object.entries({ timetable, weather, data, blend })) {
  test(`look "${name}": its numbers are the saved figures, in both languages`, () => {
    const [en, de] = ["en", "de"].map((lang) => checkReport(draw(figures, text, lang), figures, lang));
    assert.deepEqual(en.wrong, []);
    assert.deepEqual(de.wrong, []);
    assert.deepEqual(sameFigures(en.shown, de.shown), []);
    assert.ok(en.shown.length > 200);
  });
}

test("a colour starts at its edge, and grey is only the average itself", () => {
  assert.deepEqual([-1, 0, 1, 4, 5].map((v) => step("stations", v)), ["s3", "s4", "s5", "s5", "s6"]);
  assert.deepEqual([99, 100, 110].map((v) => step("rain", v)), ["s4", "s5", "s6"]);
  for (const edges of Object.values(SCALES)) assert.equal(edges.length, 8);
});
