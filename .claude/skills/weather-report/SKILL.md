---
name: weather-report
description: Make, check, correct or publish a weather report on this site. Use when asked to run the latest month or the year, to correct a post, or when the owner says "publish it".
---

# Weather reports

HOW-TO.md is the owner's version of this page. The definitions of every figure are fixed; do not invent or change one here.

## Rules that never bend

- **Nothing goes online before the owner says "publish it"**, about this report, after seeing the draft. A yes to one report is not a yes to the next.
- The data source's address is private. It never appears in a file, a commit message, a branch name or a pull request's text. The push check reads commits only: read the
  pull request's text yourself.
- A text never holds a typed number. It names the figure, `{path|unit}`; the build refuses anything else. Paths are those of `figures.json`; units are in `report/page/say.mjs`.
- Every claim of a first, a most, a least or a record must follow from the figures. Look it up before writing it, and tick it on the review sheet.
- A faulty reading is never quietly dropped: the owner decides, and it goes into `report/set-aside.json` with its reason (station, parameter, date, reason). For a high or a low, add the
  day's `tmean` too.

## "Run the latest month" (or the year)

1. The period is the latest one that is **over**. December and the year run from 2 January: the last rain day ends on 1 January at 7 am.
2. `node report/fetch.mjs 2026-12`: about 1,500 questions, ten to twelve minutes. Run it in the background. It stops by itself if the last day has not arrived or the source has
   changed; then say so in plain words and stop. An interrupted run goes on where it was if started again the same day.
3. `node report/figures.mjs 2026-12`
4. Write `drafts/2026-12/text.json` in English and German: `label`, `title`, `description`, `headline`, `lede`, `temperature`, `rain`, `oddity`. Short, plain and fun;
   German as Austrians write it (Jänner, heuer, Böe). For `oddity` offer the owner three true ones to choose from.
5. `node report/review.mjs 2026-12`, then `DRAFTS=1 pnpm exec eleventy --quiet --output=_draft && node scripts/check-site.mjs --drafts`.
6. Look at the page yourself at 380 and 1280 pixels in both languages. Hold the extremes against GeoSphere's own review of the period and tell the owner about every difference.
7. Give the owner: `pnpm draft` and the two addresses, the review sheet, what is odd, and the German sentences.

## "Correct <post>"

1. Fetch and calculate again (steps 2 and 3), copy `src/reports/<key>/text.json` into the draft's folder, then `node report/compare.mjs <key>`. Show the old and new figures side by side.
2. The owner decides. If yes, add to `text.json`: `"corrections": [{ "date": "2027-02-03", "en": "…", "de": "…" }]`, one entry for each round, newest last. It says what was wrong and what is right.
3. Check whether a sentence is no longer true. Then a new draft and review sheet, as above.

## "Publish it"

1. A new branch from `origin/main`. `node report/publish.mjs <key>`, then `pnpm test && pnpm build && pnpm check`.
2. Commit, push the branch, open the pull request. Read its title and text for the private address before sending them.
3. Merge with `gh pr merge --rebase`. The merge is what publishes; wait for the workflow.
4. Open both live pages, compare three figures with `figures.json`, and report the two addresses.
