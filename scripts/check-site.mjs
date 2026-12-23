/** Checks the built site in _site/. Run after `pnpm build`; the publishing workflow runs it too. */
import { readdirSync, readFileSync } from "node:fs";
import site from "../src/_data/site.js";
import { loadBlocked } from "./lib/blocked.mjs";
import { checkSite } from "./lib/site-rules.mjs";

try {
  const paths = readdirSync("_site", { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => `${e.parentPath}/${e.name}`.replace(/^_site\//, ""));
  const files = Object.fromEntries(paths.map((p) => [p, readFileSync(`_site/${p}`, p.endsWith(".woff2") ? "latin1" : "utf8")]));
  const wrong = checkSite(files, { origin: site.origin, base: site.base, blocked: loadBlocked() });
  if (wrong.length) throw new Error(wrong.join("\n"));
  console.log(`Site check: ${paths.length} files, ${paths.filter((p) => p.endsWith(".html")).length} pages, all good.`);
} catch (e) {
  console.error(`\nSITE CHECK FAILED.\n${e.message}\n`);
  process.exit(1);
}
