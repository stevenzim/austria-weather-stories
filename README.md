# Austria Weather Stories

Short, shareable weather reports for Austria, in English and German:
https://stevenzim.github.io/austria-weather-stories/

Every page is a plain, finished page. All figures are calculated beforehand and saved here, so building the site
fetches nothing.

| Folder | What it holds |
|---|---|
| `src/` | the pages; `src/assets/style.css` has every colour and font in one block at the top |
| `src/stories/` | the reports, one file a language, written out by a script with every figure already in them |
| `src/_data/posts.json` | the list on the front page; `ends` is the last day a report is about, and the newest stands first |
| `vienna-2026/` | the Christmas card of 2026, as written; `scripts/lib/card.mjs` says what the build changes |
| `scripts/`, `test/`, `.githooks/` | the checks before a push and before publishing, and their tests |

```
pnpm install
pnpm start      # preview at http://localhost:8080/austria-weather-stories/
pnpm test && pnpm build && pnpm check
```

Data source: GeoSphere Austria, https://data.hub.geosphere.at, CC BY 4.0. Values are processed; each page states the
date its data runs to.
