/** Checks the built site in _site/. Run after `pnpm build`; the publishing workflow runs it too. */
import { readdirSync, readFileSync } from "node:fs";
import site from "../src/_data/site.js";
import { reports } from "../report/lib/reports.mjs";
import { loadBlocked } from "./lib/blocked.mjs";
import { article, checkReport, sameFigures } from "./lib/report-rules.mjs";
import { checkSite } from "./lib/site-rules.mjs";

try {
  const out = process.argv.includes("--drafts") ? "_draft" : "_site";
  const saved = reports({ drafts: out === "_draft" });
  const paths = readdirSync(out, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => `${e.parentPath}/${e.name}`.slice(out.length + 1));
  const files = Object.fromEntries(paths.map((p) => [p, readFileSync(`${out}/${p}`, p.endsWith(".woff2") ? "latin1" : "utf8")]));
  const wrong = checkSite(files, { origin: site.origin, base: site.base, blocked: loadBlocked() });
  const shown = {};
  for (const [p, html] of Object.entries(files)) {
    const page = p.endsWith(".html") ? article(html) : null;
    if (!page) continue;
    if (out === "_site" && html.includes('class="draft"')) wrong.push(`${p}: a draft`);
    const lang = /<html lang="(\w+)"/.exec(html)[1];
    const r = saved.find((x) => x.key === page.key && x.lang === lang);
    if (!r) {
      wrong.push(`${p}: no saved figures for "${page.key}"`);
      continue;
    }
    const seen = checkReport(page.body, r.figures, lang);
    wrong.push(...seen.wrong.map((w) => `${p}: ${w}`));
    if (shown[page.key]) for (const f of sameFigures(shown[page.key], seen.shown)) wrong.push(`${p}: only one language shows ${f}`);
    shown[page.key] = seen.shown;
  }
  for (const key of new Set(saved.map((r) => r.key))) if (!shown[key]) wrong.push(`the report ${key} has saved figures, but no page`);
  if (wrong.length) throw new Error(wrong.join("\n"));
  console.log(`Site check: ${paths.length} files, ${paths.filter((p) => p.endsWith(".html")).length} pages, all good.`);
} catch (e) {
  console.error(`\nSITE CHECK FAILED.\n${e.message}\n`);
  process.exit(1);
}
