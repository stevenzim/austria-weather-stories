import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { figures } from "../report/figures.mjs";
import { period } from "../report/lib/period.mjs";
import { monthPage } from "../report/page/month.mjs";
import { number, sentence, typedNumbers, UNITS } from "../report/page/say.mjs";
import { blocks, reviewSheet } from "../report/review.mjs";
import { article, checkReport, sameFigures } from "../scripts/lib/report-rules.mjs";

const { rows, means } = JSON.parse(readFileSync("test/data/november-2026.json", "utf8"));
const f = { fetched: "2026-12-23", ...figures(period("2026-11"), rows, (id) => new Map(Object.entries(means[id]))) };
const both = (en, de) => ({ en, de });
const text = {
  headline: both("Cold.", "Kalt."),
  lede: both("Only {middle.above|count} were warmer.", "Nur {middle.above|count} waren wärmer."),
  temperature: both("The coldest November since 1993.", "Der kälteste November seit 1993."),
  rain: both("Uneven.", "Ungleich."),
};
const page = (lang, t = text, g = f) => monthPage(g, t, lang);

test("numbers in both languages: marks, a real minus sign, whole tenths", () => {
  assert.deepEqual(["en", "de"].map((l) => number(-84, 1, l)), ["−8.4", "−8,4"]);
  assert.deepEqual(["en", "de"].map((l) => number(23711, 1, l)), ["2,371.1", "2.371,1"]);
  assert.deepEqual([number(0, 1, "en", true), number(6, 1, "en", true), number(-5, 1, "de")], ["0.0", "+0.6", "−0,5"]);
  assert.equal(UNITS.percent(104, "de"), "104\u00a0%");
  assert.equal(UNITS.dates(["2026-01-04", "2026-01-11"], "de"), "4. Jänner und 11. Jänner");
});

test("a typed number stops the page; years, periods and the line do not", () => {
  assert.deepEqual(typedNumbers("1991–2020, 1,000 m, 1.000\u00a0m, der 1.000-m-Grenze, 2026, 7 am, 7 Uhr"), []);
  assert.deepEqual(typedNumbers("It was 39.7 °C"), ["39.7"]);
  assert.deepEqual(typedNumbers("30 °C or more, ab 30 °C, nie unter 20 °C"), []);
  assert.deepEqual(typedNumbers("It fell to −20 °C and Vienna reached 30 °C"), ["20", "30"]);
  assert.throws(() => sentence(both("It was 39.7 °C.", "Es waren 39,7 °C."), f, "en"), /typed number/);
});

test("the two languages must use the same figures, and a figure must exist", () => {
  assert.throws(() => sentence(both("{middle.of|count}", "keine"), f, "en"), /different figures/);
  assert.throws(() => sentence(both("{middle.off|count}", "{middle.off|count}"), f, "en"), /hold no "middle.off"/);
  assert.throws(() => sentence(both("{middle.of|kelvin}", "{middle.of|kelvin}"), f, "en"), /not a unit/);
});

test("the page of November 2026 shows its saved figures and no other number", () => {
  const seen = ["en", "de"].map((l) => checkReport(page(l), f, l));
  assert.deepEqual(seen.map((s) => s.wrong), [[], []]);
  assert.deepEqual(sameFigures(seen[0].shown, seen[1].shown), []);
  assert.ok(seen[0].shown.includes("austria.below.warmest.first.0.value|temp"));
  assert.match(page("de"), />6,4\u00a0°C</);
});

test("a figure that changed after the page was written is found, and so is a stray number", () => {
  const changed = structuredClone(f);
  changed.austria.below.warmest.first[0].value = 65;
  assert.match(checkReport(page("en"), changed, "en").wrong.join("\n"), /shows "6\.4\u00a0°C" where the saved figure is "6\.5\u00a0°C"/);
  assert.match(checkReport(page("en").replace("Uneven.", "Uneven, 12 mm."), f, "en").wrong.join("\n"), /the number 12 /);
  assert.deepEqual(sameFigures(["a|temp", "a|temp"], ["a|temp"]), ["a|temp"]);
  assert.equal(article("<article class=\"story\">old</article>"), null);
});

test("a station with a day missing is wettest with \"at least\", and a side without stations says so", () => {
  const de = page("de");
  assert.match(de, /mindestens <span class="num" data-f="states\.AT-4\.above\.wettest\.top\.0\.value"/);
  assert.equal(de.split("Von hier haben wir keine Werte ab 1.000 m.").length - 1, 3);
  assert.match(page("en"), /We have no figures from 1,000 m or higher here\./);
});

test("a warm month turns the tiles round", () => {
  const warm = structuredClone(f);
  Object.assign(warm.middle, { middle: 12, below: 3, at: 1, above: 135 });
  assert.match(page("en", text, warm), /Stations warmer than normal/);
});

test("the review sheet lists the first three, a lost place, claims and every German sentence", () => {
  const sheet = reviewSheet(f, text);
  assert.match(sheet, /1\. Bregenz 6\.4\u00a0°C, 30 of 30 days<br>2\. Dornbirn 6\.0/);
  assert.match(sheet, /\*\*Laterns-Gapfohl\*\* prints better .* lost the place: 1 day/);
  assert.match(sheet, /- \[ \] \(de\) Der kälteste November seit 1993\./);
  assert.match(sheet, /\| Der kälteste November seit 1993\. \| The coldest November since 1993\. \|/);
  assert.equal(blocks(page("en")).length, blocks(page("de")).length);
});

test("a correction is shown with its date, and may quote the old number", () => {
  const t = { ...text, corrections: [{ date: "2027-02-03", en: "Bregenz had 6.4 °C, not 6.3.", de: "Bregenz hatte 6,4 °C, nicht 6,3." }] };
  assert.match(page("de", t), /Korrigiert am 3\. Februar 2027\.<\/strong> Bregenz hatte 6,4/);
  assert.deepEqual(checkReport(page("en", t), f, "en").wrong, []);
});

test("a reading shared by a low and a high station names both, with their days", () => {
  const g = structuredClone(f);
  const high = g.nation.gust.first[0];
  g.nation.gust.first.push({ ...g.austria.below.gust.first[0], value: high.value, dates: ["2026-11-18"] });
  const html = page("en", text, g).replace(/<[^>]+>/g, "");
  assert.match(html, /Kölnbreinsperre, 19 November; Jauerling, 18 November\./);
});

test("the zero line is drawn in a warm month too", () => {
  for (const shift of [0, 40, 60]) {
    const g = structuredClone(f);
    for (const d of g.differences) d.value += shift;
    g.middle.middle += shift;
    assert.match(page("en", text, g), /data-axis="">0\.0°<\/text>/);
  }
});
