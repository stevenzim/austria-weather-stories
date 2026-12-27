import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { comparison } from "../report/compare.mjs";
import { publish } from "../report/publish.mjs";

const both = (en, de) => ({ en, de });
const figures = (value, fetched = "2027-01-02") => ({ fetched, period: "2026-12", to: "2026-12-31", middle: { middle: value, of: 139 } });
const text = (extra = {}) => ({ label: both("December 2026 · Austria", "Dezember 2026 · Österreich"), title: both("Mild", "Mild"), description: both("The middle station: {middle.middle|change}.", "Die mittlere Station: {middle.middle|change}."), ...extra });

function place() {
  const root = mkdtempSync(join(tmpdir(), "publish-"));
  const folders = { drafts: join(root, "drafts"), published: join(root, "reports"), list: join(root, "posts.json") };
  mkdirSync(join(folders.drafts, "2026-12"), { recursive: true });
  writeFileSync(folders.list, JSON.stringify([{ ends: "2026-08-31", en: { path: "/old/" }, de: {} }]));
  const draft = (f, t) => {
    writeFileSync(join(folders.drafts, "2026-12", "figures.json"), JSON.stringify(f));
    writeFileSync(join(folders.drafts, "2026-12", "text.json"), JSON.stringify(t));
  };
  return { folders, draft, list: () => JSON.parse(readFileSync(folders.list, "utf8")) };
}

test("a draft moves into the site, with its entry on the front page in both languages", () => {
  const { folders, draft, list } = place();
  draft(figures(12), text());
  publish("2026-12", folders);
  const [e] = list();
  assert.deepEqual([e.ends, e.en.path, e.de.path], ["2026-12-31", "/monthly/2026-12/", "/de/monat/2026-12/"]);
  assert.deepEqual([e.en.text, e.de.text], ["The middle station: +1.2\u00a0°C.", "Die mittlere Station: +1,2\u00a0°C."]);
  assert.equal(list().length, 2);
});

test("a published figure changes only with a dated correction in both languages", () => {
  const { folders, draft, list } = place();
  draft(figures(12), text());
  publish("2026-12", folders);
  draft(figures(12, "2027-02-01"), text()); // fetched again, nothing changed
  publish("2026-12", folders);
  draft(figures(13), text());
  assert.throws(() => publish("2026-12", folders), /middle\.middle, 12 to 13/);
  draft(figures(13), text({ corrections: [{ date: "2027-02-03", en: "The middle station is +1.3." }] }));
  assert.throws(() => publish("2026-12", folders), /in both languages/);
  draft(figures(13), text({ corrections: [{ date: "2027-02-03", en: "x", de: "y" }] }));
  publish("2026-12", folders);
  assert.equal(list().length, 2);
  draft(figures(14), text({ corrections: [{ date: "2027-02-03", en: "x", de: "y" }] })); // the old correction does not cover a new change
  assert.throws(() => publish("2026-12", folders), /13 to 14/);
});

test("the comparison names what changed", () => {
  assert.deepEqual(comparison(figures(12), figures(12, "later")), ["No figure has changed."]);
  assert.match(comparison(figures(12), figures(13)).join("\n"), /\| middle\.middle \| 12 \| 13 \|/);
});
