/** Sample look 1: a printed railway timetable. Yellow head, black rules, striped rows, numbers first. */
import { kit } from "./shared.mjs";

export function timetable(figures, text, lang) {
  const k = kit(figures, text, lang);
  const { pick, say, own } = k;
  const tone = (kind) => (kind === "hot" ? "up" : kind === "cold" ? "down" : "");
  const most = Math.max(...k.months.map((m) => Math.abs(m.v)));
  const lowest = Math.min(0, ...k.months.map((m) => m.v));
  const span = Math.max(0, ...k.months.map((m) => m.v)) - lowest || most;
  const bar = (v) => `left:${(((Math.min(v, 0) - lowest) / span) * 100).toFixed(1)}%;width:${((Math.abs(v) / span) * 100).toFixed(1)}%`;
  const tabs = [["glance", "At a glance", "Auf einen Blick"], ["months", "Months", "Monate"], ["moments", "Five moments", "Fünf Momente"], ["history", "History", "Geschichte"], ["rain", "Rain", "Niederschlag"], ["extremes", "Extremes", "Extreme"], ["states", "Bundesländer", "Bundesländer"]];
  const rows = (list) => list.map((r) => `<tr><th scope="row">${r.what}</th><td class="n">${r.big}</td><td class="p">${r.place} <span class="of">${r.of}</span></td></tr>`).join("");

  return `<header class="plate"><div class="in"><h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p>
<p class="facts"><span>${pick("Austria", "Österreich")}</span><span>${pick("The year", "Das Jahr")} ${k.year}</span><span>${say("{stations.all|count} stations", "{stations.all|count} Stationen")}</span><span>${pick("compared with 1991–2020", "verglichen mit 1991–2020")}</span></p></div></header>
<nav class="tabs" aria-label="${pick("Parts of the report", "Teile des Berichts")}"><ul>${tabs.map(([id, en, de]) => `<li><a href="#${id}">${pick(en, de)}</a></li>`).join("")}</ul></nav>
<div class="page">
${k.notice}

<section aria-labelledby="glance"><h2 id="glance">${pick("At a glance", "Auf einen Blick")}</h2>
<dl class="board">${k.glance.map((g) => `<div><dt>${g.what}</dt><dd class="n ${tone(g.kind)}">${g.big}</dd><dd class="p">${g.more}</dd></div>`).join("")}</dl></section>

<section aria-labelledby="months"><h2 id="months">${pick("When was it warm?", "Wann war es warm?")}</h2><p>${own(text.months)}</p>
<table class="months"><thead><tr><th scope="col">${pick("Month", "Monat")}</th><th scope="col" class="n">${pick("°C to average", "°C zum Mittel")}</th><th scope="col"><span class="vh">${pick("As a bar", "Als Balken")}</span></th><th scope="col" class="n">${pick("Warmer at", "Wärmer an")}</th></tr></thead><tbody>
${k.months.map((m) => `<tr><th scope="row">${m.name}</th><td class="n ${m.v < 0 ? "down" : "up"}">${m.tenths}</td><td class="bar"><span><i class="${m.v < 0 ? "down" : "up"}" style="${bar(m.v)}"></i><u style="left:${((-lowest / span) * 100).toFixed(1)}%"></u></span></td><td class="n q">${m.warmer}<span class="of"> / ${m.of}</span></td></tr>`).join("\n")}
</tbody></table>
<p class="cap">${pick("The middle station of each month against its average 1991–2020, and the number of stations that were warmer than normal.", "Die mittlere Station jedes Monats gegenüber ihrem Mittel 1991–2020, und die Zahl der Stationen, die wärmer als normal waren.")}</p></section>

<section aria-labelledby="moments"><h2 id="moments">${pick("The year in five moments", "Das Jahr in fünf Momenten")}</h2>
<ol class="line">${k.moments.map((m) => `<li><b>${m.day}</b><span>${m.words}</span></li>`).join("")}</ol></section>

<section aria-labelledby="history"><h2 id="history">${pick("Was it historic?", "War es historisch?")}</h2><p>${k.history}</p>
<h3>${pick("Each square is one station, against its own average 1991–2020", "Jedes Quadrat ist eine Station, verglichen mit ihrem eigenen Mittel 1991–2020")}</h3>${k.stacks()}
<p>${k.summerWords}</p><dl class="board two">${k.summer.map((g) => `<div><dt>${g.what}</dt><dd class="n">${g.big}</dd><dd class="p">${g.more}</dd></div>`).join("")}</dl></section>

<section aria-labelledby="rain"><h2 id="rain">${pick("Where was it wet, where dry?", "Wo war es nass, wo trocken?")}</h2><p>${own(text.rain)}</p>
<h3>${pick("Each dot is one station: its rain in percent of a typical year there", "Jeder Punkt ist eine Station: ihr Niederschlag in Prozent eines dort typischen Jahres")}</h3>${k.strips()}</section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
<div class="pairs">${k.extremes.map((e) => `<h3>${e.what}</h3>${e.sides.map((s) => (s ? `<div><span class="side">${s.side}</span><b class="n">${s.big}</b><span class="p">${s.place}${s.days ? `<br>${s.days}` : ""}</span></div>` : "<div>–</div>")).join("")}`).join("")}</div>
<p class="cap">${pick("Warmest and coldest go by the average of the whole year. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Jahres. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${k.note}</section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2><p class="cap">${pick("Tap a Bundesland to open it.", "Zum Öffnen auf ein Bundesland tippen.")}</p>
${k.states.map((s) => `<details><summary><b>${s.name}</b></summary><table><caption>${k.SIDE.below}</caption><tbody>${rows(s.below)}</tbody></table>${s.above.length ? `<table><caption>${k.SIDE.above}</caption><tbody>${rows(s.above)}</tbody></table>` : `<p class="cap">${k.none}</p>`}</details>`).join("\n")}</section>
${k.oddity}${k.notes}</div>`;
}
