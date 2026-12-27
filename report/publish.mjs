/**
 * Moves a checked draft into the site: `node report/publish.mjs 2026-12`. Puts nothing online: that is the pull request's merge.
 * The figures and the words go to src/reports/2026-12/, the front page's list gets its entry. A report that is already there can only
 * be replaced with a dated correction that readers see.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { needsCorrection } from "../scripts/lib/corrections.mjs";
import { period } from "./lib/period.mjs";
import { address } from "./lib/reports.mjs";
import { plain } from "./page/say.mjs";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));

/** The report's entry on the front page. */
export function entry(figures, text) {
  const one = (lang) => ({ path: address(figures.period, lang, text.slug), label: text.label[lang], title: plain(text.title, figures, lang), text: plain(text.description, figures, lang) });
  return { ends: figures.to, en: one("en"), de: one("de") };
}

export function publish(key, { drafts = "drafts", published = "src/reports", list = "src/_data/posts.json" } = {}) {
  const from = join(drafts, key);
  const to = join(published, key);
  const figures = json(join(from, "figures.json"));
  const text = json(join(from, "text.json"));
  if (figures.period !== period(key).key) throw new Error(`the draft in ${from} is about ${figures.period}`);
  if (existsSync(join(to, "figures.json"))) {
    const why = needsCorrection({ figures: json(join(to, "figures.json")), text: json(join(to, "text.json")) }, { figures, text });
    if (why) throw new Error(why);
  }
  mkdirSync(to, { recursive: true });
  writeFileSync(join(to, "figures.json"), `${JSON.stringify(figures)}\n`);
  writeFileSync(join(to, "text.json"), `${JSON.stringify(text, null, 2)}\n`);
  const posts = json(list);
  const e = entry(figures, text);
  const at = posts.findIndex((p) => p.en.path === e.en.path);
  if (at >= 0) posts[at] = e;
  else posts.unshift(e);
  writeFileSync(list, `${JSON.stringify(posts, null, 2)}\n`);
  return e;
}

if (process.argv[1]?.endsWith("report/publish.mjs")) {
  try {
    const e = publish(process.argv[2] ?? "");
    console.log(`Ready for the pull request: ${e.en.path} and ${e.de.path}. Nothing is online yet.`);
  } catch (error) {
    console.error(`\nSTOPPED. ${error.message}\n`);
    process.exit(1);
  }
}
