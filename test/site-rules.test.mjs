import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRaw } from "../scripts/lib/blocked.mjs";
import { CREDIT, LICENCE, checkSite } from "../scripts/lib/site-rules.mjs";

const origin = "https://example.org";
const base = "/s/";
const foot = `<p>${CREDIT}, <a href="${LICENCE}">CC</a> Values processed by this site.</p>`;

const page = (lang, self, extra = "", end = foot) => `<!doctype html><html lang="${lang}"><head><title>T</title>
<meta name="description" content="d"><link rel="canonical" href="${origin}${base}${self}">
<link rel="alternate" hreflang="en" href="${origin}${base}"><link rel="alternate" hreflang="de" href="${origin}${base}de/">
</head><body><h1>x</h1>${extra}<a href="${base}imprint/">i</a>${end}</body></html>`;

/** A small good site, with some files changed (or removed, with undefined). */
const check = (over = {}) => {
  const files = { "index.html": page("en", ""), "de/index.html": page("de", "de/"), "404.html": '<html lang="en"><title>x</title>', "imprint/": "", ...over };
  for (const k of Object.keys(files)) if (files[k] === undefined) delete files[k];
  return checkSite(files, { origin, base, blocked: ["secret.host"] });
};
const withText = (extra, end) => ({ "index.html": page("en", "", extra, end) });

test("a good site passes", () => assert.deepEqual(check(), []));

for (const [name, over, says] of [
  ["blocked text, in capitals too", withText("SECRET.host"), /blocked text/],
  ["blocked text inside a script", withText("<script>go('secret.host')</script>"), /blocked text/],
  ["blocked text in a style", { "a.css": "/* secret.host */" }, /blocked text/],
  ["a broken link", withText('<a href="/s/nope/">x</a>'), /broken link/],
  ["a link that leaves out the site's folder", withText('<a href="/imprint/">x</a>'), /broken link/],
  ["a link to a missing place on the page", withText('<a href="#nope">x</a>'), /not on the page/],
  ["a script from another server", withText('<script src="https://cdn.test/a.js"></script>'), /another server/],
  ["a font from another server", { "a.css": "@font-face{src:url(https://fonts.test/a)}" }, /another server/],
  ["a changed credit line", withText("", foot.replace("Datenquelle", "Data source")), /credit line/],
  ["a page without the licence link", withText("", foot.replace(LICENCE, "https://example.org/s/")), /licence/],
  ["a page without its German version", { "de/index.html": undefined }, /"de" version is missing/],
  ["a raw answer", { "x.json": sampleRaw() }, /raw answer/],
]) {
  test(`stops ${name}`, () => assert.match(check(over).join("\n"), says));
}
