/**
 * Figures in words. A text never holds a typed number: it names the figure, {path|unit}, and this file writes it in the
 * page's language. Each one stays marked in the page (data-f, data-u), so that the check can hold the page against the saved figures.
 */
const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};
export const monthName = (n, lang) => MONTHS[lang][n - 1];

/** A whole number of 10^-decimals, written with the language's own marks and a real minus sign. */
export function number(v, decimals, lang, signed = false) {
  const digits = String(Math.abs(v)).padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals).replace(/\B(?=(\d{3})+$)/g, lang === "en" ? "," : ".");
  const rest = decimals ? (lang === "en" ? "." : ",") + digits.slice(-decimals) : "";
  return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + whole + rest;
}

const day = (iso, lang) => `${Number(iso.slice(8))}${lang === "de" ? "." : ""} ${monthName(Number(iso.slice(5, 7)), lang)}`;
const list = (items, lang) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "und"} ${items.at(-1)}`);
const S = "\u00a0"; // keeps a number and its unit on one line

export const UNITS = {
  temp: (v, l) => `${number(v, 1, l)}${S}°C`,
  change: (v, l) => `${number(v, 1, l, true)}${S}°C`,
  tenths: (v, l) => number(v, 1, l, true), // on a bar, where the axis has the unit
  size: (v, l) => `${number(Math.abs(v), 1, l)}${S}°C`, // beside a word such as "below"
  mm: (v, l) => `${number(v, 1, l)}${S}mm`,
  kmh: (v, l) => `${number(v, 0, l)}${S}km/h`,
  percent: (v, l) => (l === "en" ? `${number(v, 0, l)}%` : `${number(v, 0, l)}${S}%`),
  count: (v, l) => number(v, 0, l),
  metres: (v, l) => `${number(Math.round(v), 0, l)}${S}m`,
  dates: (v, l) => list(v.map((d) => day(d, l)), l),
  text: (v) => v,
};

export function at(figures, path) {
  const v = path.split(".").reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), figures);
  if (v === undefined || v === null) throw new Error(`the figures hold no "${path}"`);
  return v;
}

export const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function write(figures, path, unit, lang) {
  if (!UNITS[unit]) throw new Error(`"${unit}" is not a unit`);
  return UNITS[unit](at(figures, path), lang);
}

/** Digits a text may hold: years, the two periods, the 1,000 m line, and words of a definition. */
export const TYPED = /1991–2020|1961–1990|1[,.]000[\u00a0 -]?m\b|\b(?:19|20)\d\d\b|\b(?:20|30)\u00a0?\s?°C or more\b|\b(?:ab|unter) (?:20|30)\u00a0?\s?°C|\b7\u00a0?\s?(?:am|Uhr)\b|CC BY 4\.0/g;
export const typedNumbers = (text) => text.replace(TYPED, "").match(/\d[\d.,]*/g) ?? [];

const PLACE = /\{([^{}|]+)\|([a-z]+)\}/g;
export const used = (text) => [...text.matchAll(PLACE)].map((m) => `${m[1]}|${m[2]}`);

/** One sentence in the page's language. Both languages must name the same figures and hold no typed number. */
export function sentence(both, figures, lang) {
  for (const l of ["en", "de"]) {
    if (!both[l]) throw new Error(`a sentence is missing in "${l}": ${JSON.stringify(both)}`);
    const bare = both[l].replace(PLACE, "").replace(/<[^>]+>/g, "");
    if (/[{}]/.test(bare)) throw new Error(`cannot read a figure's name in: ${both[l]}`);
    const typed = typedNumbers(bare);
    if (typed.length) throw new Error(`a typed number (${typed.join(", ")}) in: ${both[l]}`);
  }
  if ([...used(both.en)].sort().join() !== [...used(both.de)].sort().join()) throw new Error(`the two languages use different figures: ${both.en}`);
  return both[lang].replace(PLACE, (_, path, unit) => mark(figures, path, unit, lang));
}

/** Dated corrections, shown at the end of a report. They may quote an old number, so the number check leaves them out. */
export const corrections = (text, lang) =>
  (text.corrections ?? []).map((c) => `<p class="correction"><strong>${lang === "en" ? "Corrected on" : "Korrigiert am"} ${day(c.date, lang)} ${c.date.slice(0, 4)}.</strong> ${escape(c[lang])}</p>`).join("\n");

/** The same without the marks, for titles, descriptions and picture texts. */
export const plain = (both, figures, lang) => sentence(both, figures, lang).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

export function mark(figures, path, unit, lang) {
  const c = ["text", "dates", "metres", "count"].includes(unit) ? "" : ' class="num"';
  return `<span${c} data-f="${escape(path)}" data-u="${unit}">${escape(write(figures, path, unit, lang))}</span>`;
}
