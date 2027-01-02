/** One page a look and language: the same report on 2025, from the same figures. */
import { readFileSync } from "node:fs";
import { blend } from "../../report/looks/blend.mjs";
import { data as dataPage } from "../../report/looks/data.mjs";
import { timetable } from "../../report/looks/timetable.mjs";
import { weather } from "../../report/looks/weather.mjs";
import { yearPage } from "../../report/page/year.mjs";
import { plain } from "../../report/page/say.mjs";
import LOOKS from "../_data/looks.js";

const json = (name) => JSON.parse(readFileSync(new URL(`../../report/looks/sample/${name}.json`, import.meta.url), "utf8"));
const figures = json("figures");
const text = json("text");
const DRAW = { timetable, weather, blend, data: dataPage, now: (...a) => `<article class="story">${yearPage(...a)}</article>` };

export const data = {
  layout: "look.njk",
  sample: true,
  samples: LOOKS.flatMap((look) => ["en", "de"].map((lang) => ({ look, lang }))),
  pagination: { data: "samples", size: 1, alias: "one", addAllPagesToCollections: true },
  permalink: ({ one }) => `${one.lang === "de" ? "/de" : ""}/looks/${one.look.id}/`,
  eleventyComputed: {
    key: ({ one }) => `look-${one.look.id}`,
    lang: ({ one }) => one.lang,
    look: ({ one }) => one.look.id,
    title: ({ one }) => `${one.look.name[one.lang]}: ${plain(text.title, figures, one.lang)}`,
    description: ({ one }) => plain(text.description, figures, one.lang),
  },
};

export const render = ({ one }) => DRAW[one.look.id](figures, text, one.lang);
