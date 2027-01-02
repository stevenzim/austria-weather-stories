/** Sample look 3: a data page in the manner of Our World in Data. Every picture is a card that stands by itself: a finding as its title, what is shown, the picture, its source, and the numbers as a table. */
import { at } from "../page/say.mjs";
import { KIND, kit } from "./shared.mjs";

const MEASURES = [["warmest", "temp"], ["coldest", "temp"], ["wettest", "mm"], ["driest", "mm"], ["gust", "kmh"]];

export function data(figures, text, lang) {
  const k = kit(figures, text, lang);
  const { pick, say, own, fig, value } = k;
  const card = ({ id, title, sub, body, table = "", note = "" }) => {
    return `<figure class="card" id="${id}"><figcaption><h3>${title}</h3><p>${sub}</p></figcaption>${body}${note ? `<p class="note"><b>${pick("Note:", "Hinweis:")}</b> ${note}</p>` : ""}<p class="source"><b>${pick("Data source:", "Datenquelle:")}</b> GeoSphere Austria, CC BY 4.0. ${pick("Own calculations.", "Eigene Berechnungen.")}</p>${table ? `<details><summary>${pick("Show as a table", "Als Tabelle zeigen")}</summary><div class="scroll">${table}</div></details>` : ""}</figure>`;
  };
  const table = (heads, rows) => `<table><thead><tr>${heads.map((h, i) => `<th scope="col"${i ? ' class="n"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="n">${c}</td>` : `<th scope="row">${c}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;
  const stationTable = (list, heads, cells) => table(heads, figures[list].map((_, i) => i).sort((a, b) => figures[list][a].name.localeCompare(figures[list][b].name, "de")).map((i) => [fig(`${list}.${i}.name`, "text"), ...cells(i)]));

  /** One bar a Bundesland, longest first; the switch above chooses the question and needs no code in the browser. */
  const ranked = MEASURES.map(([key, unit], m) => {
    const list = k.states.map((s) => ({ s, base: `states.${s.code}.below.${key}`, r: at(figures, `states.${s.code}.below.${key}`) })).filter(({ r }) => r.ranked && r.first.length);
    const values = list.map(({ r }) => r.first[0].value);
    const top = Math.max(...values);
    const low = Math.min(...values);
    // a bar needs a zero; a temperature has none, so it is a point on a line
    const mark = (v) => (unit === "temp" ? `class="point ${KIND[key]}" style="left:${(6 + ((v - low) / (top - low || 1)) * 88).toFixed(1)}%"` : `class="${KIND[key]}" style="width:${((v / top) * 100).toFixed(1)}%"`);
    list.sort((a, b) => (["coldest", "driest"].includes(key) ? 1 : -1) * (a.r.first[0].value - b.r.first[0].value));
    return `<div class="panel p${m}">${list.map(({ s, base, r }) => `<div class="bar"><b>${s.name}</b><span class="rail"><i ${mark(r.first[0].value)}></i></span><span class="v">${value(`${base}.first.0`, unit, r)}</span><span class="at">${r.first.map((_, i) => fig(`${base}.first.${i}.name`, "text") + k.mixed(r, i)).join(", ")}</span></div>`).join("")}</div>`;
  });
  const names = MEASURES.map(([key]) => k.extremes.find((e) => e.key === key).what);
  const chooser = `<div class="choose">${MEASURES.map((_, m) => `<input type="radio" name="measure" id="m${m}"${m ? "" : " checked"}>`).join("")}<div class="labels" role="group" aria-label="${pick("Choose a question", "Frage wählen")}">${names.map((w, m) => `<label for="m${m}">${w}</label>`).join("")}</div>${ranked.join("")}</div>`;
  const stateTable = (side) => `<table><caption>${k.SIDE[side]}</caption><thead><tr><th scope="col">Bundesland</th>${names.map((w) => `<th scope="col">${w}</th>`).join("")}</tr></thead><tbody>${k.states.filter((s) => s[side].length).map((s) => `<tr><th scope="row">${s.name}</th>${MEASURES.map(([key]) => `<td>${s[side].filter((r) => r.key === key).map((r) => `<b>${r.big}</b><br>${r.place}`).join("<br>") || "–"}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  const body = {
    months: card({
      id: "c-months", title: pick(`How warm was each month of ${k.year}?`, `Wie warm war jeder Monat ${k.year}?`),
      sub: pick("Difference between the middle station and its average 1991–2020, in °C.", "Abstand der mittleren Station von ihrem Mittel 1991–2020, in °C."), body: k.columns(),
      table: table([pick("Month", "Monat"), pick("Difference", "Abstand"), pick("Stations warmer than normal", "Stationen wärmer als normal"), pick("Of", "Von")], k.months.map((m) => [m.name, m.change, m.warmer, m.of])),
    }),
    warm: card({
      id: "c-warm", title: say("{middle.above|count} of {middle.of|count} stations were warmer than their average", "{middle.above|count} von {middle.of|count} Stationen waren wärmer als in ihrem Mittel"),
      sub: pick(`Each dot is a station. The colour shows how far ${k.year} was from that station's own average 1991–2020, in °C.`, `Jeder Punkt ist eine Station. Die Farbe zeigt den Abstand des Jahres ${k.year} vom eigenen Mittel 1991–2020, in °C.`), body: k.warmMap() + k.warmKey(),
      table: stationTable("differences", ["Station", pick("Difference", "Abstand")], (i) => [fig(`differences.${i}.value`, "change")]),
    }),
    spread: card({
      id: "c-spread", title: pick("How far from average were the stations?", "Wie weit vom Mittel lagen die Stationen?"),
      sub: pick("The same stations, stacked by their difference in °C.", "Dieselben Stationen, gestapelt nach ihrem Abstand in °C."), body: k.stacks(),
    }),
    rain: card({
      id: "c-rain", title: pick("Where was it wet, where dry?", "Wo war es nass, wo trocken?"),
      sub: pick("Rain and melted snow in percent of a typical year at the same station, the middle one of 1991–2020.", "Niederschlag in Prozent eines typischen Jahres an derselben Station, des mittleren von 1991–2020."), body: k.rainMap() + k.rainKey() + `<details class="more"><summary>${pick("The same by Bundesland", "Dasselbe nach Bundesland")}</summary>${k.strips()}</details>`,
      note: pick("Gauges catch too little in wind and snow.", "Messgeräte fangen bei Wind und Schnee zu wenig auf."),
      table: stationTable("shares", ["Station", pick("Of a typical year", "Vom typischen Jahr"), pick("Total", "Summe")], (i) => [fig(`shares.${i}.percent`, "percent"), (figures.shares[i].atLeast ? pick("at least ", "mindestens ") : "") + fig(`shares.${i}.total`, "mm")]),
    }),
    states: card({
      id: "c-states", title: pick("The extremes in each Bundesland", "Die Extreme in jedem Bundesland"),
      sub: pick("Stations below 1,000 m. Choose a question.", "Stationen unter 1.000 m. Wählen Sie eine Frage."), body: chooser, table: stateTable("below") + stateTable("above"),
    }),
    extremes: card({
      id: "c-extremes", title: pick("The extremes in all of Austria", "Die Extreme in ganz Österreich"),
      sub: pick("Among our stations, in the valleys and on the mountains. Warmest and coldest go by the average of the whole year.", "Unter unseren Stationen, in den Tälern und auf den Bergen. Am wärmsten und am kältesten: nach dem Mittel des ganzen Jahres."),
      body: `<div class="ext">${k.extremes.map((e) => `<h4>${e.what}</h4>${e.sides.map((s) => (s ? `<div><span class="side">${s.side}</span><b>${s.big}</b><span>${s.place}</span>${s.days ? `<span class="day">${s.days}</span>` : ""}</div>` : "<div>–</div>")).join("")}`).join("")}</div>`,
    }),
  };
  const contents = [["insights", "Key insights", "Das Wichtigste"], ["temperature", "Temperature", "Temperatur"], ["rain", "Rain", "Niederschlag"], ["moments", "Five moments", "Fünf Momente"], ["states", "Your Bundesland", "Ihr Bundesland"], ["extremes", "Extremes", "Extreme"]];

  return `<header class="top"><div class="in"><p class="crumb">${pick("Austria", "Österreich")} <span aria-hidden="true">›</span> ${pick("Yearly reports", "Jahresberichte")} <span aria-hidden="true">›</span> ${k.year}</p><h1>${own(text.headline)}</h1><p class="lede">${own(text.lede)}</p></div></header>
<div class="page"><nav class="toc" aria-label="${pick("Contents", "Inhalt")}"><b>${pick("Contents", "Inhalt")}</b><ul>${contents.map(([id, en, de]) => `<li><a href="#${id}">${pick(en, de)}</a></li>`).join("")}</ul></nav>
<div class="flow">${k.notice}
<section aria-labelledby="insights"><h2 id="insights">${pick("Key insights", "Das Wichtigste")}</h2><dl class="insights">${k.glance.map((g) => `<div class="${g.kind}"><dt>${g.what}</dt><dd class="big">${g.big}</dd><dd>${g.more}</dd></div>`).join("")}</dl></section>
<section aria-labelledby="temperature"><h2 id="temperature">${pick("Temperature", "Temperatur")}</h2><p>${own(text.months)}</p>${body.months}<p>${k.history}</p>${body.warm}${body.spread}<p>${k.summerWords}</p><dl class="insights">${k.summer.map((g) => `<div class="${g.kind}"><dt>${g.what}</dt><dd class="big">${g.big}</dd><dd>${g.more}</dd></div>`).join("")}</dl></section>
<section aria-labelledby="rain"><h2 id="rain">${pick("Rain", "Niederschlag")}</h2><p>${own(text.rain)}</p>${body.rain}</section>
<section aria-labelledby="moments"><h2 id="moments">${pick("The year in five moments", "Das Jahr in fünf Momenten")}</h2><ol class="moments">${k.moments.map((m) => `<li><b>${m.day}</b><p>${m.words}</p></li>`).join("")}</ol></section>
<section aria-labelledby="states"><h2 id="states">${pick("What about where you live?", "Und bei Ihnen?")}</h2>${body.states}</section>
<section aria-labelledby="extremes"><h2 id="extremes">${pick("Extremes", "Extreme")}</h2>${body.extremes}<p class="small">${pick("These are the extremes among our stations; Austria has more.", "Das sind die Extreme unter unseren Stationen; in Österreich gibt es noch andere.")}</p>${k.note}</section>
${k.oddity}${k.notes}</div></div>`;
}
