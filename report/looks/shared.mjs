/** What the three sample looks share: the figures in the order a page needs them, the scales, and the map. Colours are set by each look's own style sheet. */
import { readFileSync } from "node:fs";
import { STATES } from "../figures.mjs";
import { CARD, FEW, parts, ROWS } from "../page/parts.mjs";
import { at, escape, monthName, number, write } from "../page/say.mjs";
import { historyOf } from "../page/year.mjs";
import { OUTLINE, project } from "./outline.mjs";

const PLACES = JSON.parse(readFileSync(new URL("./places.json", import.meta.url), "utf8"));
const NB = "\u00a0";

/** The kind of weather behind each figure. */
export const KIND = { warmest: "hot", hottestDay: "hot", coldest: "cold", coldestNight: "cold", wettest: "rain", wettestDay: "rain", driest: "dry", gust: "wind", hotDays: "hot", tropicalNights: "hot" };

/** Edges between the colours of a scale, from the coldest or driest up. Class names run s0, s1, ... */
export const SCALES = {
  months: [-30, -20, -10, 0, 1, 10, 20, 30],
  stations: [-15, -10, -5, 0, 1, 5, 10, 15],
  rain: [60, 70, 80, 90, 100, 110, 120, 130],
};
export const step = (scale, v) => `s${SCALES[scale].filter((edge) => v >= edge).length}`;

export function kit(figures, text, lang) {
  const p = parts(figures, text, lang);
  const { say, fig, pick, value, mixed } = p;
  const year = figures.period;

  const same = (r) => r.first.every((x) => String(x.dates) === String(r.first[0].dates));
  /** Every station that shares a first place, with its days; the days only once where they are the same. */
  const places = (base) => {
    const r = at(figures, base);
    const name = (i) => fig(`${base}.first.${i}.name`, "text") + mixed(r, i);
    const days = (i) => fig(`${base}.first.${i}.dates`, "dates");
    if (!r.first[0].dates) return r.first.map((_, i) => name(i)).join(", ");
    return same(r) ? `${r.first.map((_, i) => name(i)).join(", ")}; ${days(0)}` : r.first.map((_, i) => `${name(i)}, ${days(i)}`).join("; ");
  };

  /** The year in six figures. */
  const cold = figures.middle.middle < 0;
  const long = figures.long;
  const glance = [
    { kind: cold ? "cold" : "hot", big: fig("middle.middle", "change"), what: pick("The middle station, against its own average", "Die mittlere Station, gegenüber ihrem eigenen Mittel"), more: say("About half of {middle.of|count} stations were colder than that, about half warmer.", "Rund die Hälfte von {middle.of|count} Stationen lag darunter, rund die Hälfte darüber.") },
    !long.ten
      ? { kind: "cold", big: fig("middle.below", "count"), what: pick("Stations colder than normal", "Stationen kälter als normal"), more: say("Out of {middle.of|count} with an average for 1991–2020.", "Von {middle.of|count} mit einem Mittel 1991–2020.") }
      : { kind: "hot", big: fig(long.first ? "long.first" : "long.ten", "count"), what: long.first ? pick("Stations with their warmest year on record", "Stationen mit ihrem wärmsten Jahr der Messreihe") : pick("Stations where it was among the ten warmest years", "Stationen, an denen es unter die zehn wärmsten Jahre kam"), more: say("Out of {long.of|count} with at least half a century of data.", "Von {long.of|count} mit Daten aus mindestens einem halben Jahrhundert.") },
    ...[
      ["hottestDay", "temp", "Highest temperature", "Höchste Temperatur"],
      ["coldestNight", "temp", "Lowest temperature", "Tiefste Temperatur"],
      ["wettestDay", "mm", "Most rain in a day", "Meister Niederschlag an einem Tag"],
      ["gust", "kmh", "Strongest gust", "Stärkste Böe"],
    ].map(([key, unit, en, de]) => ({ kind: KIND[key], big: fig(`nation.${key}.first.0.value`, unit), what: pick(en, de), more: places(`nation.${key}`) })),
  ];

  /** "6 January: a gust of ..." parted into its day and its words, with the kind of weather it tells of. */
  const moments = text.moments.map((m) => {
    const cut = Object.fromEntries(["en", "de"].map((l) => [l, /^(\{[^{}]+\|dates\}): ([\s\S]+)$/.exec(m[l])]));
    const key = /\.(hottestDay|coldestNight|wettestDay|gust)\./.exec(m.en)?.[1];
    if (!cut.en || !cut.de) return { kind: KIND[key] ?? "", day: "", words: p.own(m) };
    const up = (s) => s[0].toUpperCase() + s.slice(1);
    return { kind: KIND[key] ?? "", day: say(cut.en[1], cut.de[1]), words: say(up(cut.en[2]), up(cut.de[2])) };
  });

  const months = figures.months.map((m, i) => ({
    i,
    v: m.middle,
    name: monthName(i + 1, lang),
    tenths: fig(`months.${i}.middle`, "tenths"),
    change: fig(`months.${i}.middle`, "change"),
    warmer: fig(`months.${i}.above`, "count"),
    of: fig(`months.${i}.of`, "count"),
  }));

  const SIDE = { below: pick("Below 1,000 m", "Unter 1.000 m"), above: pick("1,000 m and up", "Ab 1.000 m") };
  /** The extremes of Austria: one entry a question, each with its winner below and above the line. */
  const extremes = ROWS.map(([key, en, de, unit]) => ({
    key,
    kind: KIND[key],
    what: pick(en, de),
    sides: ["below", "above"].map((side) => {
      const base = `austria.${side}.${key}`;
      const r = at(figures, base);
      return !r.ranked || !r.first.length ? null : { side: SIDE[side], big: value(`${base}.first.0`, unit, r), place: r.first.map((_, i) => p.station(`${base}.first.${i}`) + mixed(r, i) + (r.first[i].dates && !same(r) ? `<br><span class="small">${fig(`${base}.first.${i}.dates`, "dates")}</span>` : "")).join("<br>"), days: r.first[0].dates && same(r) ? fig(`${base}.first.0.dates`, "dates") : "", of: say(`of {${base}.of|count} stations`, `von {${base}.of|count} Stationen`) };
    }),
  }));

  /** The winners of one Bundesland on one side of the line; single values where one or two stations leave no ranking. */
  const stateRows = (code, side) => {
    const base = `states.${code}.${side}`;
    const all = at(figures, base);
    return [
      ...ROWS.filter(([k]) => CARD.includes(k) && all[k].ranked && all[k].first.length).map(([key, en, de, unit]) => ({
        key, kind: KIND[key], what: pick(en, de), big: value(`${base}.${key}.first.0`, unit, all[key]), place: all[key].first.map((_, i) => fig(`${base}.${key}.first.${i}.name`, "text") + mixed(all[key], i)).join(", "), of: say(`of {${base}.${key}.of|count}`, `von {${base}.${key}.of|count}`),
      })),
      ...FEW.filter(([k]) => !all[k].ranked && all[k].of).flatMap(([key, en, de, unit]) =>
        all[key].top.map((_, i) => ({ key, kind: key === "warmest" ? "" : KIND[key], what: pick(en, de), big: value(`${base}.${key}.top.${i}`, unit), place: fig(`${base}.${key}.top.${i}.name`, "text"), of: "" }))),
    ];
  };
  const states = Object.entries(STATES).map(([code, name]) => ({ code, name, below: stateRows(code, "below"), above: stateRows(code, "above") }));
  const none = pick("We have no figures from 1,000 m or higher here.", "Von hier haben wir keine Werte ab 1.000 m.");

  const axis = (words) => `<span data-axis="">${words}</span>`;
  const degrees = (v, d = 0) => `${number(v, d, lang, true)}°`;
  const percent = (v) => (lang === "en" ? `${v}%` : `${v}${NB}%`);

  /** A map with a dot for each station. `names`: the stations named on it, by their place in the list. */
  const map = ({ list, get, unit, scale, names = [], about }) => {
    const all = figures[list];
    const dot = (d, i) => {
      const [x, y] = project(...PLACES[d.id]);
      const title = `${d.name}: ${write(figures, `${list}.${i}.${get}`, unit, lang)}`;
      return `<circle class="${step(scale, d[get])}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.6"><title>${escape(title)}</title></circle>`;
    };
    const tag = (i) => {
      const d = all[i];
      const [x, y] = project(...PLACES[d.id]);
      const end = x > 215;
      return `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.6"/><text x="${(x + (end ? -10 : 10)).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${end ? "end" : "start"}" data-f="${list}.${i}.name" data-u="text">${escape(d.name)}</text>`;
    };
    return `<svg class="map" viewBox="8 2 388 205" role="img" aria-label="${escape(about)}"><path class="land" d="${OUTLINE}"/>${all.map(dot).join("")}${names.map(tag).join("")}</svg>`;
  };
  /** The key under a map: a box for each colour, its edges written between them. */
  const key = (scale, kind, ends) => {
    const all = SCALES[scale];
    // the grey box holds only the value 0, so its word stands under its middle
    const words = all.map((v, i) => [v === 0 ? i + 1.5 : i + 1, kind === "percent" ? percent(v) : v % 10 ? degrees(v, 1) : degrees(v / 10)]).filter((_, i) => all[i] !== 1 && (kind !== "percent" || all[i] % 20 === 0));
    return `<div class="key" aria-hidden="true"><span class="ends"><span>${ends[0]}</span><span>${ends[1]}</span></span><span class="boxes">${Array.from({ length: all.length + 1 }, (_, i) => `<i class="s${i}"></i>`).join("")}</span><span class="edges">${words.map(([x, w]) => `<span data-axis="" style="left:${((x / (all.length + 1)) * 100).toFixed(2)}%">${w}</span>`).join("")}</span></div>`;
  };
  const extreme = (list, get) => {
    const v = figures[list].map((d) => d[get]);
    return [v.indexOf(Math.min(...v)), v.indexOf(Math.max(...v))];
  };
  const rainMap = () => map({ list: "shares", get: "percent", unit: "percent", scale: "rain", names: extreme("shares", "percent"), about: pick("Map: each station's rain as a share of its typical year", "Karte: der Niederschlag jeder Station als Anteil des dort typischen Jahres") });
  const warmMap = () => map({ list: "differences", get: "value", unit: "change", scale: "stations", about: pick("Map: each station's difference from its own average", "Karte: die Abweichung jeder Station von ihrem eigenen Mittel") });
  const rainKey = () => key("rain", "percent", pick(["drier than typical", "wetter than typical"], ["trockener als typisch", "nasser als typisch"]));
  const warmKey = () => key("stations", "degrees", pick(["colder than average", "warmer than average"], ["kälter als im Mittel", "wärmer als im Mittel"]));

  /** Bars for the months, drawn as boxes, so their words keep one size on every screen. Up is warmer. */
  const columns = () => {
    const values = months.map((m) => m.v);
    const hi = Math.max(10, Math.ceil(Math.max(...values) / 10) * 10);
    const lo = Math.min(0, Math.floor(Math.min(...values) / 10) * 10);
    const y = (v) => ((hi - v) / (hi - lo)) * 100;
    const by = hi - lo > 80 ? 20 : 10;
    const ticks = [];
    for (let v = Math.ceil(lo / by) * by; v <= hi; v += by) ticks.push(`<div class="grid${v ? "" : " zero"}" style="top:${y(v).toFixed(2)}%">${axis(degrees(v / 10))}</div>`);
    const bars = months.map((m) => `<div class="col"><i class="${m.v < 0 ? "down" : "up"} ${step("months", m.v)}" style="top:${y(Math.max(m.v, 0)).toFixed(2)}%;height:${((Math.abs(m.v) / (hi - lo)) * 100).toFixed(2)}%"></i><b style="top:${y(m.v).toFixed(2)}%" class="${m.v < 0 ? "under" : "over"}">${m.tenths}</b></div>`).join("");
    return `<div class="columns"><div class="plot">${ticks.join("")}<div class="cols">${bars}</div></div><div class="names">${months.map((m) => `<span><abbr title="${m.name}">${m.name.slice(0, 3)}</abbr></span>`).join("")}</div></div>`;
  };

  /** Every station stacked over its own difference, in tenths of a degree. */
  const stacks = () => {
    const values = figures.differences.map((d) => d.value);
    const by = Math.max(...values) - Math.min(...values) > 40 ? 10 : 5;
    const lo = Math.min(-by, Math.floor(Math.min(...values) / by) * by);
    const hi = Math.max(by, Math.ceil(Math.max(...values) / by) * by + (by === 5 ? 1 : 0));
    const n = hi - lo + 1;
    const cols = Array.from({ length: n }, (_, k) => {
      const v = lo + k;
      const dots = figures.differences.map((d, i) => [d, i]).filter(([d]) => d.value === v).map(([d, i]) => `<i class="${step("stations", v)}" title="${escape(`${d.name}: ${write(figures, `differences.${i}.value`, "change", lang)}`)}"></i>`).join("");
      return `<span class="stack${v === 0 ? " zero" : ""}">${dots}</span>`;
    }).join("");
    let marks = "";
    for (let v = Math.ceil(lo / by) * by; v <= hi; v += by) marks += `<span data-axis="" style="left:${(((v - lo + 0.5) / n) * 100).toFixed(2)}%">${degrees(v, 1)}</span>`;
    const m = ((figures.middle.middle - lo + 0.5) / n) * 100;
    return `<div class="stacks" style="--n:${n}"><p class="middle" style="--at:${m.toFixed(2)}%"><span>${pick("middle station", "mittlere Station")} ${fig("middle.middle", "change")}</span></p><div class="field">${cols}</div><div class="marks">${marks}</div></div>`;
  };

  /** Rain by Bundesland: a dot for each station; the scale begins at the last round 50 below the driest. */
  const strips = () => {
    const most = Math.max(150, Math.ceil(Math.max(...figures.shares.map((s) => s.percent)) / 50) * 50);
    const least = Math.min(50, Math.floor(Math.min(...figures.shares.map((s) => s.percent)) / 50) * 50);
    const left = (v) => `${(((v - least) / (most - least)) * 100).toFixed(2)}%`;
    const rows = Object.entries(STATES).map(([code, name]) => {
      const set = [];
      const dots = figures.shares.map((s, i) => [s, i]).filter(([s]) => s.state === code).map(([s, i]) => {
        const lanes = [0, 1, -1, 2, -2, 3, -3];
        const lane = lanes.find((l) => !set.some((d) => d.lane === l && Math.abs(d.at - s.percent) < (most - least) * 0.04)) ?? 0;
        set.push({ at: s.percent, lane });
        const words = `${s.name}: ${write(figures, `shares.${i}.percent`, "percent", lang)} (${s.atLeast ? pick("at least ", "mindestens ") : ""}${write(figures, `shares.${i}.total`, "mm", lang)})`;
        return `<i class="${step("rain", s.percent)}" style="left:${left(s.percent)};--lane:${lane}" title="${escape(words)}"></i>`;
      }).join("");
      return `<div class="strip"><b>${name}</b><span class="track"><u style="left:${left(100)}"></u>${dots}</span></div>`;
    }).join("");
    const marks = Array.from({ length: (most - least) / 50 + 1 }, (_, i) => least + i * 50).map((v) => `<span data-axis="" style="left:${left(v)}"${v === 100 ? ' class="typical"' : ""}>${percent(v)}</span>`).join("");
    return `<div class="strips">${rows}<div class="strip foot"><b></b><span class="track marks">${marks}</span></div></div>`;
  };

  const summer = [["hotDays", "Most hot days, 30 °C or more", "Meiste Hitzetage, ab 30 °C"], ["tropicalNights", "Most nights that stayed at 20 °C or more", "Meiste Nächte, in denen es nie unter 20 °C ging"]].flatMap(([key, en, de]) => {
    const base = `austria.below.${key}`;
    const r = figures.austria.below[key];
    return r?.first.length ? [{ kind: "hot", big: value(`${base}.first.0`, "count", r), what: pick(en, de), more: `${r.first.map((_, i) => fig(`${base}.first.${i}.name`, "text")).join(", ")}, ${say(`of {${base}.of|count} stations below 1,000 m`, `von {${base}.of|count} Stationen unter 1.000 m`)}` }] : [];
  });
  const summerWords = say("{hotStations|count} of {hotCounted|count} stations had at least one hot day, {tropicalStations|count} of {tropicalCounted|count} at least one tropical night.", "{hotStations|count} von {hotCounted|count} Stationen hatten mindestens einen Hitzetag, {tropicalStations|count} von {tropicalCounted|count} mindestens eine Tropennacht.");

  return { ...p, year, glance, moments, months, extremes, states, none, SIDE, summer, summerWords, history: historyOf(figures, say), rainMap, warmMap, rainKey, warmKey, columns, stacks, strips, axis, degrees, percent };
}

export const ICON = {
  hot: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></svg>',
  cold: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.2 10.4l3.4-.9-.9-3.4M20.8 13.6l-3.4.9.9 3.4M20.8 10.4l-3.4-.9.9-3.4M3.2 13.6l3.4.9-.9 3.4"/></svg>',
  rain: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c4 5 6.5 8.300 6.500 11.700a6.500 6.500 0 0 1-13 0C5.500 10.800 8 7.500 12 2.500z"/></svg>',
  dry: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7h20M8 7l2 4-3 4 2 6M10 11l6 2 1 8M16 13l4-3"/></svg>',
  wind: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.500h11.500a3 3 0 1 0-3-3M2 12.500h16.500a3 3 0 1 1-3 3M2 16.500h8a2.500 2.500 0 1 1-2.500 2.500"/></svg>',
};
