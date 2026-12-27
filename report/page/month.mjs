/** The report on a month: its parts in order, from the saved figures and the post's own words (headline, lede, "did you know"). */
import { STATES } from "../figures.mjs";
import { dots, shares } from "./charts.mjs";
import { parts } from "./parts.mjs";
import { monthName } from "./say.mjs";

export function monthPage(figures, text, lang) {
  const { say, own, fig, pick, extremes, tile, nation, notice, cards, note, oddity, notes } = parts(figures, text, lang);
  const [year, month] = figures.period.split("-");
  const middle = figures.middle.middle;
  const word = middle < 0 ? "cold" : "heat";
  const side = middle < 0 ? "below" : "above";
  const summer = Number(month) >= 5 && Number(month) <= 9;

  const tiles = [
    tile(word, fig("middle.middle", "change"), pick("The middle station, against its own average", "Die mittlere Station, gegenüber ihrem eigenen Mittel"),
      say("About half of {middle.of|count} stations were colder than that, about half warmer.", "Rund die Hälfte von {middle.of|count} Stationen lag darunter, rund die Hälfte darüber.")),
    middle
      ? tile(word, fig(`middle.${side}`, "count"), middle < 0 ? pick("Stations colder than normal", "Stationen kälter als normal") : pick("Stations warmer than normal", "Stationen wärmer als normal"),
          say("Out of {middle.of|count} with an average for 1991–2020.", "Von {middle.of|count} mit einem Mittel 1991–2020."))
      : tile("heat", fig("middle.at", "count"), pick("Stations exactly at their average", "Stationen genau auf ihrem Mittel"), say("Out of {middle.of|count}.", "Von {middle.of|count}.")),
    summer ? nation("heat", "hottestDay", "temp", "The highest temperature", "Die höchste Temperatur") : nation("cold", "coldestNight", "temp", "The lowest temperature", "Die tiefste Temperatur"),
    nation("heat", "gust", "kmh", "The strongest gust", "Die stärkste Böe"),
  ];

  return `<header class="head"><p class="eyebrow">${pick("Austria", "Österreich")} · ${monthName(Number(month), lang)} ${year}</p>
<h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p>${notice}</header>

<section aria-label="${pick("Headlines", "Das Wichtigste")}"><div class="tiles">
${tiles.join("\n")}
</div></section>

<section aria-labelledby="temperature"><h2 id="temperature">${pick("Warm or cold?", "Warm oder kalt?")}</h2>
<p>${own(text.temperature)}</p>
<div class="chart-card"><h3>${pick("Each dot is one station, against its own average 1991–2020", "Jeder Punkt ist eine Station, verglichen mit ihrem eigenen Mittel 1991–2020")}</h3>
${dots(figures, lang, pick("Each station's difference from its own average", "Die Abweichung jeder Station von ihrem eigenen Mittel"))}</div></section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
${extremes()}
<p class="small">${pick("Warmest and coldest go by the average of the whole month. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Monats. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${note}</section>

<section aria-labelledby="rain"><h2 id="rain">${pick("Where did it rain more than usual?", "Wo gab es mehr Niederschlag als sonst?")}</h2>
<p>${own(text.rain)}</p>
<div class="chart-card"><h3>${pick("How a station's rain total compares: percent of a typical month there, the middle one of 1991–2020.", "Der Niederschlag jeder Station in Prozent eines dort typischen Monats, des mittleren der Jahre 1991–2020.")}</h3>
${shares(figures, STATES, lang, pick("Each station's rain as a share of its typical month, by Bundesland", "Der Niederschlag jeder Station als Anteil des typischen Monats, nach Bundesland"))}</div></section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2>
${cards()}</section>

${oddity}${notes}`;
}
