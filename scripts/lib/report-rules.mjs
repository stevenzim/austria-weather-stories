/**
 * The numbers of a report's page, held against its saved figures. Every number on the page names the figure it shows (data-f, data-u);
 * here each is written again from the saved figure and compared. Any other digit must be one a text may hold (a year, 1,000 m).
 */
import { typedNumbers, write } from "../../report/page/say.mjs";

const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&");
const MARKED = /<(span|text)\b[^>]*\bdata-f="([^"]+)" data-u="([a-z]+)"[^>]*>([^<]*)<\/\1>/g;
const AXIS = /<(text|span)\b[^>]*\bdata-axis=""[^>]*>[^<]*<\/\1>/g;

/** The article of a report's page, or null where the page is not a report. */
export function article(html) {
  const m = /<article class="story" data-report="([^"]+)">([\s\S]*?)<\/article>/.exec(html);
  return m && { key: m[1], body: m[2] };
}

export function checkReport(body, figures, lang) {
  const wrong = [];
  const shown = [];
  for (const [, , path, unit, text] of body.matchAll(MARKED)) {
    shown.push(`${unescape(path)}|${unit}`);
    let saved;
    try {
      saved = write(figures, unescape(path), unit, lang);
    } catch (e) {
      wrong.push(e.message);
      continue;
    }
    // the picture of the middle station has a word before its number
    if (unescape(text) !== saved && !unescape(text).endsWith(` ${saved}`)) wrong.push(`shows "${unescape(text)}" where the saved figure is "${saved}" (${path})`);
  }
  if (!shown.length) wrong.push("shows no saved figure at all");
  const rest = body.replace(MARKED, " ").replace(AXIS, " ").replace(/<p class="correction">[\s\S]*?<\/p>/g, " ").replace(/<title>[^<]*<\/title>/g, " ").replace(/<[^>]+>/g, " ");
  for (const n of typedNumbers(unescape(rest))) wrong.push(`the number ${n} is on the page, but in no saved figure`);
  return { wrong, shown: shown.sort() };
}

/** Both languages of a report must show the same figures. */
export function sameFigures(a, b) {
  const count = (list) => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
  const [x, y] = [count(a), count(b)];
  return [...new Set([...a, ...b])].filter((k) => x.get(k) !== y.get(k));
}
