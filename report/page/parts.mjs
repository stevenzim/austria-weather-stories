/** What the reports share: the table of extremes, the cards of the Bundesländer, the tiles, the notes. */
import { readFileSync } from "node:fs";
import { STATES } from "../figures.mjs";
import { at, corrections, mark, sentence } from "./say.mjs";

const LABELS = JSON.parse(readFileSync(new URL("../labels.json", import.meta.url), "utf8"));
const WORD = { summit: { en: "summit", de: "Gipfel" }, valley: { en: "valley", de: "Tal" } };
const label = (id) => Object.keys(WORD).find((k) => LABELS[k].includes(id));

const SIDES = {
  below: { en: "Below 1,000 m", de: "Unter 1.000 m" },
  above: { en: "1,000 m and up", de: "Ab 1.000 m" },
};
export const ROWS = [
  ["warmest", "Warmest", "Am wärmsten", "temp"],
  ["coldest", "Coldest", "Am kältesten", "temp"],
  ["hottestDay", "Highest temperature", "Höchste Temperatur", "temp"],
  ["coldestNight", "Lowest temperature", "Tiefste Temperatur", "temp"],
  ["wettest", "Wettest", "Am nassesten", "mm"],
  ["driest", "Driest", "Am trockensten", "mm"],
  ["wettestDay", "Most rain in a day", "Meister Niederschlag an einem Tag", "mm"],
  ["gust", "Strongest gust", "Stärkste Böe", "kmh"],
];
export const CARD = ["warmest", "coldest", "wettest", "driest", "gust"];
/** What a card says where one or two stations leave no ranking. */
export const FEW = [
  ["warmest", "Mean temperature", "Mitteltemperatur", "temp"],
  ["wettest", "Rain and melted snow", "Niederschlag", "mm"],
  ["gust", "Strongest gust", "Stärkste Böe", "kmh"],
];

export function parts(figures, text, lang) {
  const say = (en, de) => sentence({ en, de }, figures, lang);
  const own = (both) => sentence(both, figures, lang);
  const fig = (path, unit) => mark(figures, path, unit, lang);
  const pick = (en, de) => (lang === "en" ? en : de);
  /** A station with its height, and "summit" or "valley" where that is clear. */
  const station = (path) => {
    const word = label(at(figures, `${path}.id`));
    return `${fig(`${path}.name`, "text")} <span class="small">(${word ? `${WORD[word][lang]}, ` : ""}${fig(`${path}.elevation`, "metres")})</span>`;
  };
  /** A place shared by a station with a day missing and one with every day: the word goes beside the name. */
  const mixed = (r, i) => (r.first[i].atLeast && !r.first.every((x) => x.atLeast) ? ` <span class="small">${pick("(at least)", "(mindestens)")}</span>` : "");
  const value = (path, unit, r = null) => ((r ? r.first.every((x) => x.atLeast) : at(figures, path).atLeast) ? say(`at least {${path}.value|${unit}}`, `mindestens {${path}.value|${unit}}`) : fig(`${path}.value`, unit));

  const extremes = () => {
    const cell = (side, key, unit) => {
      const base = `austria.${side}.${key}`;
      const r = at(figures, base);
      if (!r.ranked || !r.first.length) return "<td>–</td>";
      const winners = r.first.map((_, i) => {
        const dates = r.first[i].dates ? `<br><span class="small">${fig(`${base}.first.${i}.dates`, "dates")}</span>` : "";
        return `${station(`${base}.first.${i}`)}${mixed(r, i)}${dates}`;
      });
      return `<td><b>${value(`${base}.first.0`, unit, r)}</b><br>${winners.join("<br>")}<br><span class="small">${say(`of {${base}.of|count} stations`, `von {${base}.of|count} Stationen`)}</span></td>`;
    };
    const rows = ROWS.map(([key, en, de, unit]) => `<tr><th scope="row">${pick(en, de)}</th>${cell("below", key, unit)}${cell("above", key, unit)}</tr>`).join("\n");
    return `<div class="scroll"><table class="extremes"><thead><tr><td></td><th scope="col">${SIDES.below[lang]}</th><th scope="col">${SIDES.above[lang]}</th></tr></thead><tbody>\n${rows}\n</tbody></table></div>`;
  };

  const card = (code) => {
    const side = (s) => {
      const base = `states.${code}.${s}`;
      const all = at(figures, base);
      if (!Math.max(...FEW.map(([k]) => all[k].of))) return s === "above" ? `<p class="small">${pick("We have no figures from 1,000 m or higher here.", "Von hier haben wir keine Werte ab 1.000 m.")}</p>` : "";
      const line = (word, what) => `<dt>${word}</dt><dd>${what}</dd>`;
      const winner = ([key, en, de, unit]) => {
        const r = all[key];
        if (!r.ranked) return "";
        return line(pick(en, de), `<b>${value(`${base}.${key}.first.0`, unit, r)}</b> ${r.first.map((_, i) => fig(`${base}.${key}.first.${i}.name`, "text") + mixed(r, i)).join(", ")} <span class="small">${say(`of {${base}.${key}.of|count}`, `von {${base}.${key}.of|count}`)}</span>`);
      };
      const named = ([key, en, de, unit]) => {
        const r = all[key];
        if (r.ranked || !r.of) return "";
        return line(pick(en, de), r.top.map((_, i) => `<b>${value(`${base}.${key}.top.${i}`, unit)}</b> ${fig(`${base}.${key}.top.${i}.name`, "text")}`).join("<br>"));
      };
      const lines = ROWS.filter(([k]) => CARD.includes(k)).map(winner).join("") + FEW.map(named).join("");
      return `<h4>${SIDES[s][lang]}</h4><dl class="facts2">${lines}</dl>`;
    };
    return `<div class="state"><h3>${STATES[code]}</h3>${side("below")}${side("above")}</div>`;
  };

  const tile = (kind, big, what, more) => `<div class="tile ${kind}"><span class="big">${big}</span><span class="what">${what}</span><p>${more}</p></div>`;
  /** The single most extreme reading of all our stations, every station that shares it with its days. */
  const nation = (kind, key, unit, en, de) => {
    const r = figures.nation[key];
    return tile(kind, fig(`nation.${key}.first.0.value`, unit), pick(`${en} at our stations`, `${de} an unseren Stationen`), r.first.map((_, i) => say(`{nation.${key}.first.${i}.name|text}, {nation.${key}.first.${i}.dates|dates}`, `{nation.${key}.first.${i}.name|text}, {nation.${key}.first.${i}.dates|dates}`)).join("; ") + ".");
  };
  const span = figures.period.length === 4 ? ["the year", "des Jahres"] : ["the month", "des Monats"];
  const notice = figures.stations.provisional
    ? `<p class="notice">${say(`Not final yet: at {stations.provisional|count} of our {stations.all|count} stations, some days of ${span[0]} are not fully quality-checked and may still change slightly.`,
        `Noch nicht endgültig: An {stations.provisional|count} unserer {stations.all|count} Stationen sind einzelne Tage ${span[1]} noch nicht vollständig qualitätsgeprüft und können sich leicht ändern.`)}</p>`
    : "";
  const cards = () => `<div class="states">\n${Object.keys(STATES).map(card).join("\n")}\n</div>`;
  const note = text.note ? `<p class="small">${own(text.note)}</p>` : "";
  const oddity = text.oddity ? `<section aria-labelledby="oddity"><h2 id="oddity">${pick("Did you know?", "Wussten Sie das?")}</h2>\n<p>${own(text.oddity)}</p></section>\n` : "";
  const notes = `<div class="notes">
${corrections(text, lang)}
<p>${say("Average means the average of 1991–2020 at the same station. Gauges catch too little in wind and snow. Stations have moved and got new instruments; the figures are not adjusted for that.",
    "Mittel heißt das Mittel 1991–2020 derselben Station. Messgeräte fangen bei Wind und Schnee zu wenig auf. Stationen wurden verlegt und bekamen neue Geräte; um solche Brüche sind die Werte nicht bereinigt.")} <a href="${pick("/how-we-count/", "/de/wie-wir-zaehlen/")}">${pick("How we count", "Wie wir zählen")}</a></p></div>`;
  return { say, own, fig, pick, value, station, mixed, extremes, tile, nation, notice, cards, note, oddity, notes };
}
