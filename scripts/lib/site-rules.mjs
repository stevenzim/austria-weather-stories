/** The rules every built page must meet. Takes the finished site as { path: text } and returns what is wrong. */
import { posix } from "node:path";
import { findBlocked, looksRaw } from "./blocked.mjs";

export const CREDIT = "Datenquelle: GeoSphere Austria - https://data.hub.geosphere.at";
export const LICENCE = "https://creativecommons.org/licenses/by/4.0/legalcode";

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"))?.[1];
const plain = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

export function checkSite(files, { origin, base, blocked, card = "vienna-2026/index.html" }) {
  const wrong = [];
  const names = new Set(Object.keys(files));
  const has = (p) => names.has(p) || names.has(posix.join(p, "index.html"));
  const urlOf = (file) => origin + base + file.replace(/(^|\/)index\.html$/, "$1");
  const pages = {};

  for (const [file, text] of Object.entries(files)) {
    const say = (m) => wrong.push(`${file}: ${m}`);
    const hits = findBlocked(`${file}\n${text}`, blocked);
    if (hits.length) say(`blocked text (entry ${hits.join(", ")} of the private list)`);
    if (looksRaw(text)) say("a raw answer from the data source");
    if (/\.(css|html|svg)$/.test(file) && /@import|url\(\s*["']?(https?:)?\/\//i.test(text)) say("a style that loads something from another server");
    if (!file.endsWith(".html")) continue;

    const body = text.replace(/<script\b[\s\S]*?<\/script>/gi, (s) => s.slice(0, s.indexOf(">") + 1));
    const tags = body.match(/<[a-z][^>]*>/gi) ?? [];
    const ids = new Set(tags.map((t) => attr(t, "id")).filter(Boolean));

    for (const tag of tags) {
      const kind = tag.match(/^<([a-z0-9]+)/i)[1].toLowerCase();
      const target = attr(tag, "href") ?? attr(tag, "src");
      if (target === undefined) continue;
      const loads = kind !== "a" && !["canonical", "alternate"].includes(attr(tag, "rel") ?? "");
      if (/^(https?:)?\/\//i.test(target) && !target.startsWith(origin + base)) {
        if (loads) say(`loads something from ${new URL(target, origin).host}, another server`);
        continue;
      }
      if (/^(mailto|data):/i.test(target)) continue;
      if (target.startsWith("#")) {
        if (target.length > 1 && !ids.has(target.slice(1))) say(`link to ${target}, which is not on the page`);
        continue;
      }
      const path = decodeURI(new URL(target, urlOf(file)).pathname);
      if (!path.startsWith(base) || !has(path.slice(base.length) || "index.html")) say(`broken link to ${target}`);
    }

    const lang = attr(body.match(/<html[^>]*>/i)?.[0] ?? "", "lang");
    if (!lang) say("no language set");
    if (!/<title>[^<]+<\/title>/.test(body)) say("no title");
    if (file === "404.html") continue;
    if (!tags.some((t) => /(^|\/)(imprint|impressum)\/$/.test(attr(t, "href") ?? ""))) say("no link to the imprint");
    if (file === card) continue; // written before these rules; converted in a later step

    if (!plain(body).includes(CREDIT)) say("GeoSphere's credit line is missing or changed");
    if (!tags.some((t) => attr(t, "href") === LICENCE)) say("no link to the CC BY 4.0 licence");
    if (!/processed by|weiterverarbeitet/i.test(plain(body))) say("does not say that the values were processed");
    if (!tags.some((t) => attr(t, "name") === "description" && attr(t, "content"))) say("no description");
    if ((body.match(/<h1[\s>]/gi) ?? []).length !== 1) say("must have exactly one main heading");
    if (attr(tags.find((t) => attr(t, "rel") === "canonical") ?? "", "href") !== urlOf(file)) say("wrong or missing main address (canonical)");
    const versions = tags.filter((t) => attr(t, "rel") === "alternate" && attr(t, "hreflang"));
    pages[urlOf(file)] = { file, lang, to: Object.fromEntries(versions.map((t) => [attr(t, "hreflang"), attr(t, "href")])) };
  }

  for (const [url, { file, lang, to }] of Object.entries(pages)) {
    if (to[lang] !== url) wrong.push(`${file}: does not name itself among its languages`);
    for (const l of ["en", "de"]) {
      const other = pages[to[l]];
      if (!other) wrong.push(`${file}: its "${l}" version is missing`);
      else if (other.lang !== l || other.to[lang] !== url) wrong.push(`${file}: its "${l}" version does not link back`);
    }
  }
  return wrong;
}
