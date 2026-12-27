/** One page a report and language, drawn from its saved figures (report/page/). */
import { monthPage } from "../../report/page/month.mjs";
import { yearPage } from "../../report/page/year.mjs";

export const data = {
  layout: "story.njk",
  pagination: { data: "reports", size: 1, alias: "report", addAllPagesToCollections: true },
  permalink: (d) => d.report.path,
  eleventyComputed: {
    key: (d) => d.report.key,
    lang: (d) => d.report.lang,
    title: (d) => d.report.title,
    description: (d) => d.report.description,
    draft: (d) => d.report.draft,
  },
};

export function render({ report }) {
  return (report.key.length === 4 ? yearPage : monthPage)(report.figures, report.text, report.lang);
}
