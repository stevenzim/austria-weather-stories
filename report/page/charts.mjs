/** Pictures drawn while building, so a page needs no code in the browser. Colours are the names set in style.css. */
import { at, escape, monthName, number, write } from "./say.mjs";

const line = (x1, y1, x2, y2, colour = "var(--line)", w = 1) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${colour}" stroke-width="${w}"/>`;
const label = (x, y, text, anchor = "start", strong = false, extra = "") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${strong ? ' class="lbl-strong"' : ""}${extra}>${escape(text)}</text>`;
const axis = ' data-axis=""'; // a scale, not a figure
const svg = (w, h, about, inner) => `<svg viewBox="0 0 ${w} ${Math.ceil(h)}" role="img" aria-label="${escape(about)}">${inner}</svg>`;
const W = 640;

/** One dot a station: its difference from its own normal, in tenths of a degree. */
export function dots(figures, lang, about) {
  const all = figures.differences;
  const values = all.map((d) => d.value);
  const lo = Math.min(-5, Math.floor((Math.min(...values) - 1) / 5) * 5);
  const hi = Math.max(5, Math.ceil((Math.max(...values) + 1) / 5) * 5);
  const left = 14;
  const x = (v) => left + ((v - lo) / (hi - lo)) * (W - 2 * left);
  const r = Math.min(5, (x(1) - x(0)) / 2 - 0.5);
  const stacks = new Map();
  for (const [i, d] of all.entries()) stacks.set(d.value, [...(stacks.get(d.value) ?? []), i]);
  const tallest = Math.max(...[...stacks.values()].map((s) => s.length));
  const top = 34;
  const floor = top + tallest * (2 * r + 1.4);
  const step = hi - lo > 40 ? 10 : 5;
  let o = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) o += line(x(v), top, x(v), floor + 6, v === 0 ? "var(--ink)" : "var(--line)", v === 0 ? 1.5 : 1) + label(x(v), floor + 26, `${number(v, 1, lang, true)}°`, "middle", false, axis);
  for (const [v, stack] of stacks) {
    const colour = v < 0 ? "var(--cold)" : v > 0 ? "var(--heat)" : "var(--neutral-mark)";
    stack.forEach((i, k) => {
      const name = `${at(figures, `differences.${i}.name`)}: ${write(figures, `differences.${i}.value`, "change", lang)}`;
      o += `<circle cx="${x(v).toFixed(1)}" cy="${(floor - r - k * (2 * r + 1.4)).toFixed(1)}" r="${r.toFixed(1)}" fill="${colour}"><title>${escape(name)}</title></circle>`;
    });
  }
  const middle = figures.middle.middle;
  const m = x(middle);
  const words = lang === "en" ? "middle station" : "mittlere Station";
  const anchor = m < W * 0.3 ? "start" : m > W * 0.7 ? "end" : "middle";
  o += `<path d="M${m.toFixed(1)} ${top - 4} l-5 -8 h10 z" fill="var(--ink)"/>` + label(m, 14, `${words} ${write(figures, "middle.middle", "change", lang)}`, anchor, true, ' data-f="middle.middle" data-u="change"');
  return svg(W, floor + 34, about, o);
}

/** Rain: a row for each Bundesland, a dot for each station's share of its typical total. Dots that would touch move apart. */
export function shares(figures, states, lang, about) {
  const all = figures.shares;
  const most = Math.max(200, Math.ceil(Math.max(...all.map((s) => s.percent)) / 50) * 50);
  const left = 178;
  const right = 16;
  const x = (p) => left + (p / most) * (W - left - right);
  const r = 4;
  const row = 40;
  let y = 8;
  let o = "";
  const rows = Object.entries(states);
  const bottom = y + rows.length * row;
  for (let p = 0; p <= most; p += 50) o += line(x(p), y, x(p), bottom, p === 100 ? "var(--ink)" : "var(--line)", p === 100 ? 1.5 : 1) + label(x(p), bottom + 18, lang === "en" ? `${p}%` : `${p}\u00a0%`, "middle", p === 100, axis);
  for (const [code, name] of rows) {
    const mid = y + row / 2;
    o += label(0, mid + 4, name, "start", true) + line(0, y + row, W, y + row);
    const set = [];
    for (const [i, s] of all.entries()) {
      if (s.state !== code) continue;
      const cx = x(s.percent);
      const lanes = [0, 1, -1, 2, -2, 3, -3];
      const lane = lanes.find((l) => !set.some((d) => d.lane === l && Math.abs(d.cx - cx) < 2 * r)) ?? 0;
      set.push({ cx, lane });
      const words = `${s.name}: ${write(figures, `shares.${i}.percent`, "percent", lang)} (${s.atLeast ? (lang === "en" ? "at least " : "mindestens ") : ""}${write(figures, `shares.${i}.total`, "mm", lang)})`;
      o += `<circle cx="${cx.toFixed(1)}" cy="${(mid + lane * 5.6).toFixed(1)}" r="${r}" fill="${s.percent < 100 ? "var(--dry)" : s.percent > 100 ? "var(--rain)" : "var(--neutral-mark)"}" fill-opacity=".85"><title>${escape(words)}</title></circle>`;
    }
    y += row;
  }
  return svg(W, bottom + 26, about, o);
}

/** The year: a bar for each month, the difference of its middle station from normal. */
export function monthBars(figures, lang, about) {
  const values = figures.months.map((m) => m.middle);
  const lo = Math.min(0, Math.floor(Math.min(...values) / 10 - 0.6) * 10);
  const hi = Math.max(0, Math.ceil(Math.max(...values) / 10 + 0.6) * 10);
  const [left, top, bottom, H] = [54, 10, 34, 260];
  const y = (v) => top + ((hi - v) / (hi - lo)) * (H - top - bottom);
  const wide = (W - left) / values.length;
  const step = hi - lo > 80 ? 20 : 10;
  let o = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) o += line(left, y(v), W, y(v), v === 0 ? "var(--ink)" : "var(--line)") + label(left - 8, y(v) + 4, `${number(v / 10, 0, lang, true)}°`, "end", false, axis);
  values.forEach((v, i) => {
    const x = left + i * wide + wide * 0.16;
    const w = wide * 0.68;
    const words = write(figures, `months.${i}.middle`, "change", lang);
    o += `<rect x="${x.toFixed(1)}" y="${Math.min(y(0), y(v)).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1, Math.abs(y(v) - y(0))).toFixed(1)}" rx="2" fill="${v < 0 ? "var(--cold)" : "var(--heat)"}"><title>${escape(`${monthName(i + 1, lang)}: ${words}`)}</title></rect>`;
    o += label(x + w / 2, v < 0 ? y(v) + 17 : y(v) - 6, write(figures, `months.${i}.middle`, "tenths", lang), "middle", true, ` data-f="months.${i}.middle" data-u="tenths"`);
    o += label(x + w / 2, H - 6, monthName(i + 1, lang).slice(0, 3), "middle");
  });
  return svg(W, H, about, o);
}
