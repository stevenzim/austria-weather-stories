/** Sample look 2: one colour for each kind of weather. Red is hot, blue is cold, green is rain, brown is dry, slate is wind; white is kept for snow. */
import { ICON, kit, step } from "./shared.mjs";

export function weather(figures, text, lang) {
  const k = kit(figures, text, lang);
  const { pick, own } = k;
  const cold = figures.middle.middle < 0;
  const words = { hot: pick("hot", "heiß"), cold: pick("cold", "kalt"), rain: pick("rain", "Regen"), dry: pick("dry", "trocken"), wind: pick("wind", "Wind") };
  const block = (g, extra = "") => `<div class="block ${g.kind}${extra}">${ICON[g.kind]}<span class="what">${g.what}</span><span class="big">${g.big}</span><p>${g.more}</p></div>`;
  const row = (r) => `<li class="${r.kind}"><span class="chip">${ICON[r.kind] ?? ""}<b>${r.big}</b></span><span class="where"><span class="what">${r.what}</span>${r.place}</span></li>`;
  const [middle, record, ...extremes] = k.glance;

  return `<header class="hero ${cold ? "cold" : "hot"}"><div class="in"><p class="eyebrow">${pick("Austria · the year", "Österreich · das Jahr")} ${k.year}</p><h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p></div>
<div class="stripes" role="group" aria-label="${pick("The difference from average in each month", "Die Abweichung vom Mittel in jedem Monat")}">${k.months.map((m) => `<div class="${step("months", m.v)}"><b>${m.tenths}</b><abbr title="${m.name}">${m.name.slice(0, 3)}</abbr></div>`).join("")}</div></header>
<div class="page">
<div class="under"><p>${pick("<b>Each stripe is a month:</b> how many °C the middle station was above or below its average 1991–2020. Red is warmer, blue is colder.", "<b>Jeder Streifen ist ein Monat:</b> um wie viel °C die mittlere Station über oder unter ihrem Mittel 1991–2020 lag. Rot ist wärmer, Blau ist kälter.")}</p><p>${own(text.months)}</p>${k.notice}</div>

<ul class="code" aria-label="${pick("What the colours mean", "Was die Farben bedeuten")}">${Object.entries(words).map(([kind, w]) => `<li class="${kind}">${ICON[kind]}${w}</li>`).join("")}</ul>

<section aria-label="${pick("Headlines", "Das Wichtigste")}"><div class="blocks">${extremes.map((g) => block(g)).join("")}</div>
<div class="plain">${[middle, record].map((g) => `<div class="${g.kind}"><span class="big">${g.big}</span><span class="what">${g.what}</span><p>${g.more}</p></div>`).join("")}</div></section>

<section class="band warm" aria-labelledby="history"><h2 id="history">${pick("Was it historic?", "War es historisch?")}</h2><p>${k.history}</p>
<h3>${pick("Each dot is a station: degrees above or below its own average", "Jeder Punkt ist eine Station: Grad über oder unter ihrem eigenen Mittel")}</h3>${k.warmMap()}${k.warmKey()}
<p>${k.summerWords}</p><div class="blocks">${k.summer.map((g) => block(g)).join("")}</div></section>

<section class="band wet" aria-labelledby="rain"><h2 id="rain">${pick("Where was it wet, where dry?", "Wo war es nass, wo trocken?")}</h2><p>${own(text.rain)}</p>
<h3>${pick("Each dot is a station: its rain in percent of a typical year there", "Jeder Punkt ist eine Station: ihr Niederschlag in Prozent eines dort typischen Jahres")}</h3>${k.rainMap()}${k.rainKey()}</section>

<section aria-labelledby="moments"><h2 id="moments">${pick("The year in five moments", "Das Jahr in fünf Momenten")}</h2>
<ol class="moments">${k.moments.map((m) => `<li class="${m.kind}">${ICON[m.kind] ?? ""}<div><b>${m.day}</b><p>${m.words}</p></div></li>`).join("")}</ol></section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
<div class="pairs">${k.extremes.map((e) => `<div class="pair ${e.kind}"><h3>${ICON[e.kind]}${e.what}</h3>${e.sides.map((s) => (s ? `<div><span class="side">${s.side}</span><b>${s.big}</b><span>${s.place}</span>${s.days ? `<span class="small">${s.days}</span>` : ""}</div>` : "<div>–</div>")).join("")}</div>`).join("")}</div>
<p class="small">${pick("Warmest and coldest go by the average of the whole year. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Jahres. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${k.note}</section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2>
<div class="states">${k.states.map((s) => `<div class="state"><h3>${s.name}</h3><ul>${s.below.map(row).join("")}</ul>${s.above.length ? `<details><summary>${k.SIDE.above}</summary><ul>${s.above.map(row).join("")}</ul></details>` : `<p class="small">${k.none}</p>`}</div>`).join("")}</div></section>
${k.oddity}${k.notes}</div>`;
}
