/** The report on a month: its parts in order, from the saved figures and the post's own words (headline, lede, "did you know"). */
import { readFileSync } from "node:fs";
import { STATES } from "../figures.mjs";
import { dots, shares } from "./charts.mjs";
import { at, corrections, mark, monthName, sentence } from "./say.mjs";

const LABELS = JSON.parse(readFileSync(new URL("../labels.json", import.meta.url), "utf8"));
const WORD = { summit: { en: "summit", de: "Gipfel" }, valley: { en: "valley", de: "Tal" } };
const label = (id) => Object.keys(WORD).find((k) => LABELS[k].includes(id));

const SIDES = {
  below: { en: "Below 1,000 m", de: "Unter 1.000 m" },
  above: { en: "1,000 m and up", de: "Ab 1.000 m" },
};
const ROWS = [
  ["warmest", "Warmest", "Am wärmsten", "temp"],
  ["coldest", "Coldest", "Am kältesten", "temp"],
  ["hottestDay", "Highest temperature", "Höchste Temperatur", "temp"],
  ["coldestNight", "Lowest temperature", "Tiefste Temperatur", "temp"],
  ["wettest", "Wettest", "Am nassesten", "mm"],
  ["driest", "Driest", "Am trockensten", "mm"],
  ["gust", "Strongest gust", "Stärkste Böe", "kmh"],
];
const CARD = ["warmest", "coldest", "wettest", "driest", "gust"];
/** What a card says where one or two stations leave no ranking. */
const FEW = [
  ["warmest", "Mean temperature", "Mitteltemperatur", "temp"],
  ["wettest", "Rain and melted snow", "Niederschlag", "mm"],
  ["gust", "Strongest gust", "Stärkste Böe", "kmh"],
];

export function monthPage(figures, text, lang) {
  const say = (en, de) => sentence({ en, de }, figures, lang);
  const own = (both) => sentence(both, figures, lang);
  const fig = (path, unit) => mark(figures, path, unit, lang);
  const pick = (en, de) => (lang === "en" ? en : de);
  const month = Number(figures.period.slice(5));
  const [mEn, mDe] = [monthName(month, "en"), monthName(month, "de")];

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
      if (!r.ranked) return "<td>–</td>";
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
      if (!Math.max(...FEW.map(([k]) => all[k].of))) return s === "above" ? `<p class="small">${pick("We have no station at 1,000 m or higher here.", "Wir haben hier keine Station ab 1.000 m.")}</p>` : "";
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
  const colder = figures.middle.middle < 0;
  const word = colder ? "cold" : "heat";
  const most = figures.middle.middle === 0 ? null : colder ? "below" : "above";
  const strongest = figures.austria.above.gust.first[0].value > figures.austria.below.gust.first[0].value ? "above" : "below";
  const lowest = figures.austria.above.coldestNight.first[0].value < figures.austria.below.coldestNight.first[0].value ? "above" : "below";
  const g = `austria.${strongest}.gust.first.0`;
  const c = `austria.${lowest}.coldestNight.first.0`;
  const tiles = [
    tile(word, fig("middle.middle", "change"), pick("The middle station, against its own average", "Die mittlere Station, gegenüber ihrem eigenen Mittel"),
      say("About half of {middle.of|count} stations were colder than that, about half warmer.", "Rund die Hälfte von {middle.of|count} Stationen lag darunter, rund die Hälfte darüber.")),
    most
      ? tile(word, fig(`middle.${most}`, "count"), colder ? pick("Stations colder than normal", "Stationen kälter als normal") : pick("Stations warmer than normal", "Stationen wärmer als normal"),
          say(`Out of {middle.of|count} with an average for 1991–2020.`, `Von {middle.of|count} mit einem Mittel 1991–2020.`))
      : tile("heat", fig("middle.at", "count"), pick("Stations exactly at their average", "Stationen genau auf ihrem Mittel"), say("Out of {middle.of|count}.", "Von {middle.of|count}.")),
    tile("cold", fig(`${c}.value`, "temp"), pick("The coldest reading", "Der tiefste Wert"), say(`{${c}.name|text}, {${c}.dates|dates}.`, `{${c}.name|text}, {${c}.dates|dates}.`)),
    tile("heat", fig(`${g}.value`, "kmh"), pick("The strongest gust", "Die stärkste Böe"), say(`{${g}.name|text}, {${g}.dates|dates}.`, `{${g}.name|text}, {${g}.dates|dates}.`)),
  ];

  const provisional = figures.stations.provisional
    ? `<p class="notice">${say("Not final yet: at {stations.provisional|count} of our {stations.all|count} stations, some days of the month are not fully quality-checked and may still change slightly.",
        "Noch nicht endgültig: An {stations.provisional|count} unserer {stations.all|count} Stationen sind einzelne Tage des Monats noch nicht vollständig qualitätsgeprüft und können sich leicht ändern.")}</p>`
    : "";
  const cards = { en: "How a station's rain total compares: percent of a typical month there, the middle one of 1991–2020.", de: "Der Niederschlag jeder Station in Prozent eines dort typischen Monats, des mittleren der Jahre 1991–2020." };

  return `<header class="head"><p class="eyebrow">${pick(`Austria · ${mEn} ${figures.period.slice(0, 4)}`, `Österreich · ${mDe} ${figures.period.slice(0, 4)}`)}</p>
<h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p>${provisional}</header>

<section aria-label="${pick("Headlines", "Das Wichtigste")}"><div class="tiles">
${tiles.join("\n")}
</div></section>

<section aria-labelledby="temperature"><h2 id="temperature">${pick("Warm or cold?", "Warm oder kalt?")}</h2>
<p>${own(text.temperature)}</p>
<div class="chart-card"><h3>${pick("Each dot is one station, against its own average 1991–2020", "Jeder Punkt ist eine Station, verglichen mit ihrem eigenen Mittel 1991–2020")}</h3>
${dots(figures, lang, pick("Each station's difference from its own average", "Die Abweichung jeder Station von ihrem eigenen Mittel"))}</div></section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
${extremes()}
<p class="small">${pick("Warmest and coldest go by the average of the whole month. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Monats. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p></section>

<section aria-labelledby="rain"><h2 id="rain">${pick("Where did it rain more than usual?", "Wo gab es mehr Niederschlag als sonst?")}</h2>
<p>${own(text.rain)}</p>
<div class="chart-card"><h3>${cards[lang]}</h3>
${shares(figures, STATES, lang, pick("Each station's rain as a share of its typical month, by Bundesland", "Der Niederschlag jeder Station als Anteil des typischen Monats, nach Bundesland"))}</div></section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2>
<div class="states">
${Object.keys(STATES).map(card).join("\n")}
</div></section>

${text.oddity ? `<section aria-labelledby="oddity"><h2 id="oddity">${pick("Did you know?", "Wussten Sie das?")}</h2>\n<p>${own(text.oddity)}</p></section>\n` : ""}
<div class="notes">
${corrections(text, lang)}
<p>${say("Average means the average of 1991–2020 at the same station. Gauges catch too little in wind and snow. Stations have moved and got new instruments; the figures are not adjusted for that.",
    "Mittel heißt das Mittel 1991–2020 derselben Station. Messgeräte fangen bei Wind und Schnee zu wenig auf. Stationen wurden verlegt und bekamen neue Geräte; um solche Brüche sind die Werte nicht bereinigt.")} <a href="${pick("/how-we-count/", "/de/wie-wir-zaehlen/")}">${pick("How we count", "Wie wir zählen")}</a></p></div>`;
}
