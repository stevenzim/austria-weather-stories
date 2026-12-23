import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LEGAL_LINE, OWN_FONTS, publishCard } from "../scripts/lib/card.mjs";

const card = readFileSync("vienna-2026/index.html", "utf8");

test("the card is published unchanged but for its fonts and one footer line", () => {
  const now = publishCard(card);
  const oldFonts = card.match(/<link rel="preconnect"[\s\S]*?display=swap">\n/)[0];
  assert.equal(now.replace(LEGAL_LINE, "").replace(OWN_FONTS, () => oldFonts), card);
  assert.ok(!now.includes("googleapis") && !now.includes("gstatic"));
});

test("a card that no longer looks as expected stops the build", () => {
  assert.throws(() => publishCard(card.replace("  </footer>", "</footer>")), /footer/);
  assert.throws(() => publishCard(publishCard(card)), /Google Fonts/);
});
