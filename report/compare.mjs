/**
 * What has changed since a report was published: `node report/compare.mjs 2026-12` holds the draft's new figures against the published
 * ones, side by side. Changes nothing. Winners first, because a page names them; then the other figures the page shows.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { changedFigures } from "../scripts/lib/corrections.mjs";

const json = (...path) => JSON.parse(readFileSync(join(...path), "utf8"));

export function comparison(before, after) {
  const changed = changedFigures(before, after);
  if (!changed.length) return ["No figure has changed."];
  const lead = changed.filter(([p]) => /^(middle|stations|long|months|nation)\.|^(hot|tropical)|\.first\./.test(p) && !/\.id$/.test(p));
  const lines = [`${changed.length} figure(s) differ, ${lead.length} of them in a headline or a first place.`, ""];
  if (lead.length) lines.push("| Figure | Published | Now |", "|---|---|---|", ...lead.map(([p, a, b]) => `| ${p} | ${a ?? "–"} | ${b ?? "–"} |`));
  return lines;
}

if (process.argv[1]?.endsWith("report/compare.mjs")) {
  const key = process.argv[2] ?? "";
  console.log(comparison(json("src/reports", key, "figures.json"), json("drafts", key, "figures.json")).join("\n"));
}
