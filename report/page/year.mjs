/** The report on a year: its parts in order, from the saved figures and the post's own words (headline, lede, the year's moments). */
import { STATES } from "../figures.mjs";
import { dots, monthBars, shares } from "./charts.mjs";
import { parts } from "./parts.mjs";

const TOP = [
  ["hotDays", "Most hot days, 30 °C or more", "Meiste Hitzetage, ab 30 °C"],
  ["tropicalNights", "Most nights that stayed at 20 °C or more", "Meiste Nächte, in denen es nie unter 20 °C ging"],
];

/** Where the year stands among all years at the stations with at least half a century of data. */
export function historyOf(figures, say) {
  const [many, open, left] = figures.long.first ? ["long.first", "long.provisional", figures.long.provisional] : ["long.ten", "long.tenProvisional", figures.long.tenProvisional];
  const provisional = left
    ? ` ${say(`At {${open}|count} of these {${many}|count} stations, the year holds days that are not fully checked yet.`, `An {${open}|count} dieser {${many}|count} Stationen enthält das Jahr Tage, die noch nicht vollständig geprüft sind.`)}`
    : "";
  const shared = figures.long.shared ? ` ${say("At {long.shared|count} of them it shares the place with an earlier year.", "An {long.shared|count} davon teilt es sich den Platz mit einem früheren Jahr.")}` : "";
  return figures.long.first
    ? say("It was the warmest year on record at {long.first|count} of the {long.of|count} stations with at least half a century of data.", "Es war das wärmste Jahr der Messreihe an {long.first|count} der {long.of|count} Stationen mit Daten aus mindestens einem halben Jahrhundert.") + shared + provisional
    : say("It was among the ten warmest years at {long.ten|count} of the {long.of|count} stations with at least half a century of data, and the warmest at none.", "An {long.ten|count} der {long.of|count} Stationen mit Daten aus mindestens einem halben Jahrhundert zählte es zu den zehn wärmsten Jahren, an keiner war es das wärmste.") + provisional;
}

export function yearPage(figures, text, lang) {
  const { say, own, fig, pick, value, extremes, tile, nation, notice, cards, note, oddity, notes } = parts(figures, text, lang);
  const year = figures.period;
  const cold = figures.middle.middle < 0;

  if (text.moments.length !== 5) throw new Error(`"The year in five moments" has ${text.moments.length}`);
  const record = !figures.long.ten
    ? tile("cold", fig("middle.below", "count"), pick("Stations colder than normal", "Stationen kälter als normal"), say("Out of {middle.of|count} with an average for 1991–2020.", "Von {middle.of|count} mit einem Mittel 1991–2020."))
    : figures.long.first
    ? tile("heat", fig("long.first", "count"), pick("Stations with their warmest year on record", "Stationen mit ihrem wärmsten Jahr der Messreihe"), say("Out of {long.of|count} with at least half a century of data.", "Von {long.of|count} mit Daten aus mindestens einem halben Jahrhundert."))
    : tile("heat", fig("long.ten", "count"), pick("Stations where it was among the ten warmest years", "Stationen, an denen es unter die zehn wärmsten Jahre kam"), say("Out of {long.of|count} with at least half a century of data.", "Von {long.of|count} mit Daten aus mindestens einem halben Jahrhundert."));
  const tiles = [
    tile(cold ? "cold" : "heat", fig("middle.middle", "change"), pick("The middle station, against its own average", "Die mittlere Station, gegenüber ihrem eigenen Mittel"), say("About half of {middle.of|count} stations were colder than that, about half warmer.", "Rund die Hälfte von {middle.of|count} Stationen lag darunter, rund die Hälfte darüber.")),
    record,
    nation("heat", "hottestDay", "temp", "The highest temperature", "Die höchste Temperatur"),
    nation("heat", "gust", "kmh", "The strongest gust", "Die stärkste Böe"),
  ];

  const history = historyOf(figures, say);

  const summer = TOP.map(([key, en, de]) => {
    const r = figures.austria.below[key];
    if (!r?.first.length) return "";
    const base = `austria.below.${key}`;
    const names = r.first.map((_, i) => fig(`${base}.first.${i}.name`, "text")).join(", ");
    return `<div><span class="v">${value(`${base}.first.0`, "count", r)}</span><h3>${pick(en, de)}</h3><p>${names}, ${say(`of {${base}.of|count} stations below 1,000 m`, `von {${base}.of|count} Stationen unter 1.000 m`)}</p></div>`;
  }).join("");

  return `<header class="head"><p class="eyebrow">${pick(`Austria · the year ${year}`, `Österreich · das Jahr ${year}`)}</p>
<h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p>${notice}</header>

<section aria-label="${pick("Headlines", "Das Wichtigste")}"><div class="tiles">
${tiles.join("\n")}
</div></section>

<section aria-labelledby="months"><h2 id="months">${pick("When was it warm?", "Wann war es warm?")}</h2>
<p>${own(text.months)}</p>
<div class="chart-card"><h3>${pick("Each month's middle station, against its average 1991–2020, in °C", "Die mittlere Station jedes Monats gegenüber ihrem Mittel 1991–2020, in °C")}</h3>
${monthBars(figures, lang, pick("The difference from normal in each month", "Die Abweichung vom Mittel in jedem Monat"))}</div></section>

<section aria-labelledby="moments"><h2 id="moments">${pick("The year in five moments", "Das Jahr in fünf Momenten")}</h2>
<ol class="moments">
${text.moments.map((m) => `<li><p>${own(m)}</p></li>`).join("\n")}
</ol></section>

<section aria-labelledby="history"><h2 id="history">${pick("Was it historic?", "War es historisch?")}</h2>
<p>${history}</p>
<div class="chart-card"><h3>${pick("Each dot is one station, against its own average 1991–2020", "Jeder Punkt ist eine Station, verglichen mit ihrem eigenen Mittel 1991–2020")}</h3>
${dots(figures, lang, pick("Each station's difference from its own average", "Die Abweichung jeder Station von ihrem eigenen Mittel"))}</div></section>

<section aria-labelledby="summer"><h2 id="summer">${pick("How was the summer?", "Wie war der Sommer?")}</h2>
<p>${say("{hotStations|count} of {hotCounted|count} stations had at least one hot day, {tropicalStations|count} of {tropicalCounted|count} at least one tropical night.", "{hotStations|count} von {hotCounted|count} Stationen hatten mindestens einen Hitzetag, {tropicalStations|count} von {tropicalCounted|count} mindestens eine Tropennacht.")}</p>
<div class="trio two">${summer}</div></section>

<section aria-labelledby="rain"><h2 id="rain">${pick("Where was it wet, where dry?", "Wo war es nass, wo trocken?")}</h2>
<p>${own(text.rain)}</p>
<div class="chart-card"><h3>${pick("How a station's rain total compares: percent of a typical year there, the middle one of 1991–2020.", "Der Niederschlag jeder Station in Prozent eines dort typischen Jahres, des mittleren von 1991–2020.")}</h3>
${shares(figures, STATES, lang, pick("Each station's rain as a share of its typical year, by Bundesland", "Der Niederschlag jeder Station als Anteil des typischen Jahres, nach Bundesland"))}</div></section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
${extremes()}
<p class="small">${pick("Warmest and coldest go by the average of the whole year. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Jahres. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${note}</section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2>
${cards()}</section>

${oddity}${notes}`;
}
