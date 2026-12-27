/**
 * A published figure changes only with a dated correction that readers see: text.json's "corrections", newest last, each
 * { "date": "2027-02-03", "en": "...", "de": "..." }. What counts as changed is what a page can show, not when it was fetched.
 */
const shown = ({ fetched, setAside, withheld, ...rest }) => rest;

/** Every figure that differs, as [path, before, after]. */
export function differences(before, after, path = "") {
  if (Object.is(before, after)) return [];
  const both = [before, after].every((v) => v !== null && typeof v === "object");
  if (!both) return [[path, before, after]];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((k) => differences(before[k], after[k], path ? `${path}.${k}` : k));
}

export const changedFigures = (before, after) => differences(shown(before), shown(after));

/** Why the new version may not replace the published one, or null. */
export function needsCorrection(before, after) {
  const changed = changedFigures(before.figures, after.figures);
  if (!changed.length) return null;
  const old = before.text.corrections ?? [];
  const now = after.text.corrections ?? [];
  const last = now.at(-1);
  if (now.length > old.length && /^\d{4}-\d\d-\d\d$/.test(last.date) && last.en && last.de) return null;
  return `${changed.length} published figure(s) would change (first: ${changed[0][0]}, ${changed[0][1]} to ${changed[0][2]}). Add a dated correction in both languages to text.json.`;
}
