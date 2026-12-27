/**
 * Every report built from saved figures, once a language. Published ones are folders in src/reports/ with figures.json and text.json.
 * Drafts are the same folders in drafts/, which git ignores; they are built only by `pnpm draft`, never by the publishing workflow.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { plain } from "../page/say.mjs";

const json = (...path) => JSON.parse(readFileSync(join(...path), "utf8"));

export function reports({ drafts = process.env.DRAFTS === "1", published = "src/reports", private: hidden = "drafts" } = {}) {
  const found = new Map();
  for (const [folder, draft] of [[published, false], [hidden, true]]) {
    if ((draft && !drafts) || !existsSync(folder)) continue;
    for (const key of readdirSync(folder)) {
      if (existsSync(join(folder, key, "figures.json")) && existsSync(join(folder, key, "text.json"))) found.set(key, { key, draft, figures: json(folder, key, "figures.json"), text: json(folder, key, "text.json") });
    }
  }
  return [...found.values()].flatMap((r) =>
    ["en", "de"].map((lang) => ({ ...r, lang, title: plain(r.text.title, r.figures, lang), description: plain(r.text.description, r.figures, lang), label: r.text.label[lang], path: address(r.key, lang, r.text.slug) })),
  );
}

/** `slug` only where the plain address is taken, as by the older report on Vienna's 2025. */
export function address(key, lang, slug = key) {
  const month = key.includes("-");
  return lang === "en" ? `/${month ? "monthly" : "yearly"}/${slug}/` : `/de/${month ? "monat" : "jahr"}/${slug}/`;
}

