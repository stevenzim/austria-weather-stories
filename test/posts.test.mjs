import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { newestFirst } from "../scripts/lib/posts.mjs";

const order = (...posts) => newestFirst(posts.map(([name, ends]) => ({ ends, en: { title: name } }))).map((p) => p.en.title);

test("a winter report stands above the report on the year before", () => {
  assert.deepEqual(
    order(["year 2025", "2025-12-31"], ["winter 2025/26", "2026-02-28"], ["summer 2026", "2026-08-31"], ["year 2024", "2024-12-31"]),
    ["summer 2026", "winter 2025/26", "year 2025", "year 2024"],
  );
});

test("reports ending on the same day keep their order", () => {
  assert.deepEqual(order(["year", "2026-12-31"], ["December", "2026-12-31"]), ["year", "December"]);
});

test("a report without a real last day stops the build", () => {
  for (const ends of [undefined, "", "2026", "2026-02-30"]) assert.throws(() => order(["x", ends]), /needs "ends"/);
});

test("the posts of this site stand in the right order", () => {
  const posts = newestFirst(JSON.parse(readFileSync("src/_data/posts.json", "utf8")));
  assert.deepEqual(posts.map((p) => p.ends), posts.map((p) => p.ends).sort().reverse());
});
