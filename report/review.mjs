/**
 * The sheet to read before a report is published: `node report/review.mjs 2026-12` writes drafts/2026-12/review.md.
 * Every ranking's first three with their days, anything odd, every German sentence, and every sentence that claims a first, a most or a record.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { STATES } from "./figures.mjs";
import { period } from "./lib/period.mjs";
import { monthPage } from "./page/month.mjs";
import { yearPage } from "./page/year.mjs";
import { write } from "./page/say.mjs";

const RANKINGS = {
  warmest: ["Warmest (mean)", "temp"],
  coldest: ["Coldest (mean)", "temp"],
  hottestDay: ["Highest temperature", "temp"],
  coldestNight: ["Lowest temperature", "temp"],
  wettest: ["Wettest", "mm"],
  driest: ["Driest", "mm"],
  wettestDay: ["Most rain in a day", "mm"],
  gust: ["Strongest gust", "kmh"],
  hotDays: ["Hot days, 30 °C or more", "count"],
  tropicalNights: ["Nights that stayed at 20 °C or more", "count"],
  aboveNormal: ["Furthest above normal", "change"],
  belowNormal: ["Furthest below normal", "change"],
  wetterThanTypical: ["Most rain against a typical total", "percent"],
  drierThanTypical: ["Least rain against a typical total", "percent"],
  gustAbove: ["Gust furthest above its average", "kmh"],
  gustBelow: ["Gust furthest below its average", "kmh"],
};
const ON_CARDS = ["warmest", "coldest", "wettest", "driest", "gust"]; // what the page shows for a Bundesland
const SIDE = { below: "below 1,000 m", above: "1,000 m and up" };
/** How far ahead of the second a first place may be before it is worth a second look, in printed units (tenths, km/h, per cent). */
const FAR = { warmest: 15, coldest: 30, hottestDay: 20, coldestNight: 40, wettest: 500, gust: 25, aboveNormal: 10, belowNormal: 10, wetterThanTypical: 50 };

const CLAIMS = {
  en: /\b(first|last|since|most|least|worst|best|record|ever|never|only|every|all|none|nobody|any other|\w+est)\b/i,
  de: /\b(erst\w*|letzt\w*|zuletzt|seit|größt\w*|höchst\w*|meist\w*|wenigst\w*|rekord\w*|nie|noch nie|nur|jede\w*|alle\w*|kein\w*|am \w+sten|\w+ste[nrs]?)\b/i,
};
const NUMBER_WORDS = {
  en: /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|twice|double)\b/i,
  de: /\b(zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|hälfte|doppelt|zweimal)\b/i,
};

const cell = (s) => String(s).replace(/\|/g, "\\|");

/** The text of a page, paragraph by paragraph, without pictures, tables and lists of values. The two languages have the same ones. */
export function blocks(html) {
  return html
    .replace(/<(svg|table|dl)\b[\s\S]*?<\/\1>/g, " ")
    .replace(/<span class="big">[\s\S]*?<\/span><\/span>/g, " ")
    .replace(/<(p|h1|h2|h3|h4|span class="what")[ >]/g, "\n$&")
    .replace(/<\/(p|h1|h2|h3|h4)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const sentences = (list) => [...new Set(list.flatMap((l) => l.split(/(?<=[a-zäöüß%C)][.!?])\s+(?=[A-ZÄÖÜ])/)))];

export function reviewSheet(figures, text) {
  const out = [`# Review sheet: ${figures.period}`, "", `Fetched ${figures.fetched}. ${figures.stations.all} stations, ${figures.stations.normal} with a normal; ${figures.stations.provisional} still have days that are not fully checked.`, ""];
  const odd = [];
  const table = (base, where) => {
    const rows = [];
    for (const [side, words] of Object.entries(SIDE)) {
      const group = base.split(".").reduce((o, k) => o[k], figures)[side];
      for (const [key, [title, unit]] of Object.entries(RANKINGS)) {
        if (where !== "Austria" && !ON_CARDS.includes(key)) continue;
        const r = group[key];
        if (!r?.of) continue;
        const name = `${title}, ${words}`;
        const places = r.top.map((t, i) => `${t.place}. ${t.name} ${write(figures, `${base}.${side}.${key}.top.${i}.value`, unit, "en")}${t.dates ? ` (${t.dates.join(", ")})` : ""}, ${t.n} of ${t.expected} days`);
        rows.push(`| ${cell(name)} | ${r.of} | ${cell(places.join("<br>"))} |`);
        const [a, b] = [r.top[0], r.top.find((t) => t.place > 1)];
        for (const w of r.first) if (w.n < w.expected) odd.push(`${where}: **${w.name}** is first for "${name}" with ${w.expected - w.n} day(s) missing.`);
        if (r.first.length > 1 && where === "Austria") odd.push(`${where}: a shared first place for "${name}": ${r.first.map((t) => t.name).join(", ")}.`);
        if (a && b && FAR[key] && Math.abs(a.value - b.value) >= FAR[key] * (key === "wettest" && figures.period.length === 4 ? 12 : 1)) odd.push(`${where}: **${a.name}** is far ahead of ${b.name} for "${name}". A faulty reading?`);
        for (const l of r.lost ?? []) odd.push(`${where}: **${l.name}** prints better for "${name}", but lost the place: ${l.expected - l.n} day(s) missing.`);
        if (r.nobody) odd.push(`${where}: nobody for "${name}": no station was on that side.`);
      }
    }
    return rows;
  };
  const main = table("austria", "Austria");
  const states = Object.entries(STATES).map(([code, name]) => [name, table(`states.${code}`, name)]);
  for (const w of figures.wouldBeFirst ?? []) {
    const other = (w.where === "austria" ? figures.austria : figures.states[w.where])[w.side][w.key].first[0].name;
    odd.push(`${STATES[w.where] ?? "Austria"}: the page calls **${other}** the ${w.key} ${SIDE[w.side]}, but **${w.name}**, ${w.n} of ${w.expected} days, is ${w.key} even at its worst. Say so in text.json's "note".`);
  }
  for (const w of figures.withheld) odd.push(`${w.name} has no percentage of a typical total: ${w.why}.`);
  for (const a of figures.setAside ?? []) odd.push(`Set aside by hand: ${a.station}, ${a.parameter}, ${a.date}: ${a.reason}.`);

  const [en, de] = ["en", "de"].map((l) => blocks((figures.period.length === 4 ? yearPage : monthPage)(figures, text, l)));
  out.push("## Odd, or worth a second look", "", ...(odd.length ? odd.map((o) => `- ${o}`) : ["Nothing."]), "");
  out.push("## Before publishing, by hand", "", "- [ ] Hold the extremes against GeoSphere's own review: about 50 of its stations are not in our data.", "- [ ] Someone whose first language is German has read the sentences below.", "- [ ] Every claim below is true.", "");
  out.push("## Sentences that claim a first, a most or a record, or hold a number as a word", "");
  for (const [l, list] of [["en", en], ["de", de]]) for (const s of sentences(list)) if (CLAIMS[l].test(s) || NUMBER_WORDS[l].test(s)) out.push(`- [ ] (${l}) ${s}`);
  out.push("", "## Every German sentence, with the English", "", "| Deutsch | English |", "|---|---|");
  const seen = new Set();
  for (let i = 0; i < Math.max(en.length, de.length); i += 1) if (de[i] !== en[i] && !seen.has(de[i]) && seen.add(de[i])) out.push(`| ${cell(de[i] ?? "–")} | ${cell(en[i] ?? "–")} |`);
  const head = ["", "| Ranking | Stations | First three |", "|---|---|---|"];
  out.push("", "## Austria: the first three", ...head, ...main);
  for (const [name, rows] of states) out.push("", `## ${name}`, ...head, ...rows);
  return `${out.join("\n")}\n`;
}

if (process.argv[1]?.endsWith("report/review.mjs")) {
  const p = period(process.argv[2] ?? "");
  const folder = join("drafts", p.key);
  const json = (f) => JSON.parse(readFileSync(join(folder, f), "utf8"));
  if (!existsSync(join(folder, "figures.json"))) throw new Error(`There is no draft for ${p.key}.`);
  const file = join(folder, "review.md");
  writeFileSync(file, reviewSheet(json("figures.json"), json("text.json")));
  console.log(file);
}
