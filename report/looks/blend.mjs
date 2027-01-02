/** Sample look 4: the timetable with the weather colours. Yellow head, black rules and rows as in look 1; stripes, maps and a colour for each kind of weather as in look 2. */
import { ICON, kit, step } from "./shared.mjs";

export function blend(figures, text, lang) {
  const k = kit(figures, text, lang);
  const { pick, say, own } = k;
  const sign = (kind) => `<span class="sign ${kind}">${ICON[kind] ?? ""}</span>`;
  const chip = (kind, big) => `<span class="chip ${kind}">${ICON[kind] ?? ""}<b>${big}</b></span>`;
  const board = (list) => `<dl class="board">${list.map((g) => `<div><dt>${g.what}</dt><dd class="c">${chip(g.kind, g.big)}</dd><dd class="p">${g.more}</dd></div>`).join("")}</dl>`;
  const rows = (list) => `<tbody>${list.map((r) => `<tr><td class="c">${chip(r.kind, r.big)}</td><td><b>${r.what}</b><br>${r.place} <span class="of">${r.of}</span></td></tr>`).join("")}</tbody>`;
  const tabs = [["glance", "At a glance", "Auf einen Blick"], ["history", "Temperature", "Temperatur"], ["rain", "Rain", "Niederschlag"], ["moments", "Five moments", "Fünf Momente"], ["extremes", "Extremes", "Extreme"], ["states", "Bundesländer", "Bundesländer"]];

  return `<header class="plate"><div class="in"><h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p>
<p class="facts"><span>${pick("Austria", "Österreich")}</span><span>${pick("The year", "Das Jahr")} ${k.year}</span><span>${say("{stations.all|count} stations", "{stations.all|count} Stationen")}</span><span>${pick("compared with 1991–2020", "verglichen mit 1991–2020")}</span></p></div></header>
<nav class="tabs" aria-label="${pick("Parts of the report", "Teile des Berichts")}"><ul>${tabs.map(([id, en, de]) => `<li><a href="#${id}">${pick(en, de)}</a></li>`).join("")}</ul></nav>
<div class="stripes" role="group" aria-label="${pick("The difference from average in each month", "Die Abweichung vom Mittel in jedem Monat")}">${k.months.map((m) => `<div class="${step("months", m.v)}"><b>${m.tenths}</b><abbr title="${m.name}">${m.name.slice(0, 3)}</abbr></div>`).join("")}</div>
<div class="page">
<section aria-label="${pick("The months", "Die Monate")}"><p>${pick("<b>Each stripe is a month:</b> how many °C the middle station was above or below its average 1991–2020. Red is warmer, blue is colder.", "<b>Jeder Streifen ist ein Monat:</b> um wie viel °C die mittlere Station über oder unter ihrem Mittel 1991–2020 lag. Rot ist wärmer, Blau ist kälter.")}</p><p>${own(text.months)}</p>
<details><summary>${pick("The months as a table", "Die Monate als Tabelle")}</summary><table class="months"><thead><tr><th scope="col">${pick("Month", "Monat")}</th><th scope="col" class="n">${pick("°C to average", "°C zum Mittel")}</th><th scope="col" class="n">${pick("Stations warmer than normal", "Stationen wärmer als normal")}</th></tr></thead><tbody>${k.months.map((m) => `<tr><th scope="row">${m.name}</th><td class="n ${m.v < 0 ? "down" : "up"}">${m.tenths}</td><td class="n q">${m.warmer}<span class="of"> / ${m.of}</span></td></tr>`).join("")}</tbody></table></details>
${k.notice}</section>

<section aria-labelledby="glance"><h2 id="glance">${pick("At a glance", "Auf einen Blick")}</h2>${board(k.glance)}</section>

<section class="warm" aria-labelledby="history"><h2 id="history">${pick("Was it historic?", "War es historisch?")}</h2><p>${k.history}</p>
<h3>${pick("Each dot is a station: degrees above or below its own average", "Jeder Punkt ist eine Station: Grad über oder unter ihrem eigenen Mittel")}</h3><div class="mapbox">${k.warmMap()}${k.warmKey()}</div>
<p>${k.summerWords}</p>${board(k.summer)}</section>

<section class="wet" aria-labelledby="rain"><h2 id="rain">${pick("Where was it wet, where dry?", "Wo war es nass, wo trocken?")}</h2><p>${own(text.rain)}</p>
<h3>${pick("Each dot is a station: its rain in percent of a typical year there", "Jeder Punkt ist eine Station: ihr Niederschlag in Prozent eines dort typischen Jahres")}</h3><div class="mapbox">${k.rainMap()}${k.rainKey()}</div>
<details><summary>${pick("The same by Bundesland", "Dasselbe nach Bundesland")}</summary>${k.strips()}</details></section>

<section aria-labelledby="moments"><h2 id="moments">${pick("The year in five moments", "Das Jahr in fünf Momenten")}</h2>
<ol class="line">${k.moments.map((m) => `<li>${sign(m.kind)}<div><b>${m.day}</b><p>${m.words}</p></div></li>`).join("")}</ol></section>

<section aria-labelledby="extremes"><h2 id="extremes">${pick("Who was warmest, wettest, windiest?", "Wo war es am wärmsten, nassesten, windigsten?")}</h2>
<div class="pairs">${k.extremes.map((e) => `<h3>${sign(e.kind)}${e.what}</h3>${e.sides.map((s) => (s ? `<div><span class="side">${s.side}</span><b class="n">${s.big}</b><span class="p">${s.place}${s.days ? `<br><span class="small">${s.days}</span>` : ""}</span></div>` : "<div>–</div>")).join("")}`).join("")}</div>
<p class="cap">${pick("Warmest and coldest go by the average of the whole year. These are the extremes among our stations; Austria has more.", "Am wärmsten und am kältesten: nach dem Mittel des ganzen Jahres. Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${k.note}</section>

<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2><p class="cap">${pick("Tap a Bundesland to open it.", "Zum Öffnen auf ein Bundesland tippen.")}</p>
<div>${k.states.map((s) => `<details><summary>${s.name}</summary><table><caption>${k.SIDE.below}</caption>${rows(s.below)}</table>${s.above.length ? `<table><caption>${k.SIDE.above}</caption>${rows(s.above)}</table>` : `<p class="cap">${k.none}</p>`}</details>`).join("\n")}</div></section>
${k.oddity}${k.notes}</div>`;
}
