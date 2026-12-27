# How to make a report

Open Claude Code in this folder and type what you want.

| You type | What happens |
|---|---|
| run the latest month | The latest finished month: figures, both languages, a draft on this Mac, a sheet to check |
| run the year | The same for the year |
| correct December 2026 | Old and new figures side by side. You decide; a correction is dated on the page |
| publish it | The only thing that puts a report online |

## When

A month can be run from the 2nd of the next month. The last rain day ends on the 1st at 7 am and arrives during the morning. If the last day is not there yet, the run stops and
says so.

## Looking at a draft

```
pnpm draft
```

Then open http://localhost:8080/austria-weather-stories/monthly/2026-12/ and http://localhost:8080/austria-weather-stories/de/monat/2026-12/. A draft has a "Draft" bar at the top.
Stop it with Ctrl-C. To see it as on a phone: in the browser's developer tools, choose a width of 380 pixels.

The sheet to check is `drafts/2026-12/review.md`:

1. **Odd, or worth a second look:** a faulty reading, a winner with days missing.
2. **By hand:** hold the extremes against GeoSphere's own review. Some of its stations are not in our data.
3. **Claims:** every sentence with a first, a most or a record.
4. **German:** every sentence beside its English one.

## The same by hand, without Claude

```
node report/fetch.mjs 2026-12
node report/figures.mjs 2026-12
node report/review.mjs 2026-12
```

The first takes ten to twelve minutes. The words of the report are in `drafts/2026-12/text.json`; the second line writes only the figures.

## A faulty reading

Say which station, which day and why. It goes into `report/set-aside.json`, counts as a missing day, and is named on the sheet.

## What stays on this Mac

| What | Where |
|---|---|
| Drafts | `drafts/`; git ignores it, and a push with a draft in it is refused |
| The fetched answers | `~/.cache/austria-weather-stories/runs/` |
| The data source's address, and the list of text that must never be public | `~/.config/austria-weather-stories/`: `source.txt` (one line) and `blocked.txt`. Without them nothing is fetched and nothing is pushed |

## Google

Once, by hand: add the site in Google Search Console and give it the sitemap, `https://stevenzim.github.io/austria-weather-stories/sitemap.xml`.
