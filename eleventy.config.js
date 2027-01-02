import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { EleventyHtmlBasePlugin } from "@11ty/eleventy";
import { publishCard } from "./scripts/lib/card.mjs";
import { newestFirst } from "./scripts/lib/posts.mjs";

const FONTS = "node_modules/@fontsource";

/** Font files, copied from their packages into the site, so no page asks another server for them. */
const fontFiles = {
  "young-serif": ["young-serif-latin-400-normal"],
  "source-sans-3": [
    "source-sans-3-latin-400-normal",
    "source-sans-3-latin-400-italic",
    "source-sans-3-latin-600-normal",
    "source-sans-3-latin-700-normal",
  ],
  "ibm-plex-mono": ["ibm-plex-mono-latin-400-normal", "ibm-plex-mono-latin-500-normal"],
  // for the sample looks under /looks/; what the chosen look does not use goes again
  "archivo-narrow": ["archivo-narrow-latin-400-normal", "archivo-narrow-latin-700-normal"],
  figtree: ["figtree-latin-400-normal", "figtree-latin-600-normal", "figtree-latin-800-normal"],
  lato: ["lato-latin-400-normal", "lato-latin-700-normal"],
  "playfair-display": ["playfair-display-latin-600-normal"],
};

export default function (config) {
  config.addPlugin(EleventyHtmlBasePlugin);

  config.addPassthroughCopy({ "src/assets/*.css": "assets", "src/assets/*.svg": "assets", "src/assets/looks/*": "assets/looks" });
  for (const [pkg, files] of Object.entries(fontFiles)) {
    for (const f of files) {
      config.addPassthroughCopy({ [`${FONTS}/${pkg}/files/${f}.woff2`]: `assets/fonts/${f}.woff2` });
    }
    config.addPassthroughCopy({ [`${FONTS}/${pkg}/LICENSE`]: `assets/fonts/${pkg}-LICENSE.txt` });
  }

  // The Christmas card is published from its own file until it is converted (see scripts/lib/card.mjs).
  config.addWatchTarget("./vienna-2026/index.html");
  config.ignores.add("vienna-2026/**");
  config.on("eleventy.after", ({ directories }) => {
    const out = `${directories.output}vienna-2026/`;
    mkdirSync(out, { recursive: true });
    writeFileSync(`${out}index.html`, publishCard(readFileSync("vienna-2026/index.html", "utf8")));
  });

  // Every page names its key; the same key in the other language is its translation.
  config.addFilter("inLang", (pages, key, lang) => {
    const hit = pages.filter((p) => p.data.key === key && p.data.lang === lang);
    if (hit.length !== 1) throw new Error(`"${key}" has ${hit.length} pages in "${lang}", expected 1`);
    return hit[0].url;
  });

  config.addFilter("newestFirst", newestFirst);

  return {
    pathPrefix: "/austria-weather-stories/",
    dir: { input: "src", output: "_site" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
