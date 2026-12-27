/**
 * Stations compared with each other (methodology, section 15). A place is decided by the value as the page prints it:
 * equal prints share it, and all are named. At least three stations, or there is no ranking.
 */
import { divide, middleTwice } from "./exact.mjs";
import { meanOf } from "./stations.mjs";

export const LINE = 1000; // metres; the words on the page are "below 1,000 m" and "1,000 m and up"
export const isHigh = (station) => station.elevation >= LINE;
export const LEAST = 3;

/**
 * rows: [{ id, value, n, expected, ... }] with value in the unit printed. direction: 1 highest first, -1 lowest first.
 * Returns the number ranked, the winners, and the first places for the review sheet.
 */
export function rank(rows, direction) {
  const sorted = [...rows].sort((a, b) => direction * (b.value - a.value) || (a.id < b.id ? -1 : 1));
  const placed = sorted.map((r) => ({ ...r, place: 1 + sorted.filter((o) => direction * (o.value - r.value) > 0).length }));
  return { of: rows.length, ranked: rows.length >= LEAST, first: placed.filter((r) => r.place === 1), top: placed.filter((r) => r.place <= 3), all: placed };
}

/**
 * Warmest (direction 1) or coldest (-1) by a mean, or the difference from normal. A station with days missing stands in the contest for
 * first place with its worst case: each missing day at the station's own least helpful daily mean of the period. The first place goes to
 * the best worst case, and among equal ones to the best print; stations equal in both share it. A station that prints the same as the
 * winner or better, and does not share the place, has lost by this test: it has no place, is not counted, and is named on the review
 * sheet. With fewer than three stations there is no ranking, so no test.
 * `days(id)` gives a station's daily means.
 */
export function rankMeans(rows, direction, months, days, moved = (row, filled) => filled.tenths) {
  if (rows.length < LEAST) return { ...rank(rows, direction), lost: [] };
  const tested = rows.map((r) => {
    if (r.n >= r.expected) return { ...r, worst: r.value };
    const byDay = days(r.id);
    if (byDay.size !== r.n) throw new Error(`${r.name}: its mean rests on ${r.n} days, but ${byDay.size} daily means are here`);
    const fill = direction > 0 ? Math.min(...byDay.values()) : Math.max(...byDay.values());
    return { ...r, worst: moved(r, meanOf(byDay, months, fill), byDay, months) };
  });
  const better = (a, b) => direction * (b.worst - a.worst) || direction * (b.value - a.value);
  const winner = [...tested].sort(better)[0];
  const shares = (r) => r.value === winner.value && r.worst === winner.worst;
  const lost = tested.filter((r) => direction * (r.value - winner.value) >= 0 && !shares(r));
  // too few left for a ranking: every station is named with its value instead, and nobody has lost
  if (rows.length - lost.length < LEAST) return { ...rank(rows, direction), ranked: false, lost: [] };
  return { ...rank(tested.filter((r) => !lost.includes(r)), direction), lost };
}

/** For a difference from normal: the served difference, moved by as much as filling the gaps moves the mean. In tenths. */
export function movedDifference(row, filled, byDay, months) {
  const own = meanOf(byDay, months);
  return divide(row.value * own.days + filled.total - own.total, own.days);
}

/**
 * Wettest, in millimetres or against the typical total: a station with too few days joins, "at least", when it has already printed
 * more than every station with enough. Of several such stations only the highest.
 */
export function rankWettest(rows) {
  const enough = rows.filter((r) => r.enough);
  if (!enough.length) return rank([], 1);
  const most = Math.max(...enough.map((r) => r.value));
  const wetter = rows.filter((r) => !r.enough && r.value > most);
  const highest = Math.max(...wetter.map((r) => r.value));
  const result = rank([...enough, ...wetter.filter((r) => r.value === highest)], 1);
  for (const r of result.all) r.atLeast = r.n < r.expected;
  return result;
}

/** Driest: only stations with every day. */
export const rankDriest = (rows) => rank(rows.filter((r) => r.complete), -1);

/**
 * "Above normal" is said only of a print above the normal, "below" only of one below it. `nobody` only where no station at all prints a
 * value on that side, one that lost the test of days missing included, and never where there is no station.
 */
export function onSide(result, direction, normal = 0) {
  const on = (r) => direction * (r.value - normal) > 0;
  const top = result.top.filter(on);
  if (!result.all.length || on(result.first[0])) return { ...result, top };
  return { ...result, first: [], top, ...(![...result.all, ...(result.lost ?? [])].some(on) && { nobody: true }) };
}

/** "The warmest year at n of N stations": rows of { place, of, tied, provisional }, one a station, each ranked in its own record. */
export function longRecords(rows, least) {
  const long = rows.filter((r) => r.of >= least);
  const first = long.filter((r) => r.place === 1);
  return { of: long.length, first: first.length, shared: first.filter((r) => r.tied).length, provisional: first.filter((r) => r.provisional).length, ten: long.filter((r) => r.place <= 10).length, tenProvisional: long.filter((r) => r.place <= 10 && r.provisional).length };
}

/** The middle station of differences from normal, and how many print above, at and below zero. In tenths. */
export function middleStation(rows) {
  const v = rows.map((r) => r.value);
  return { of: v.length, middle: divide(middleTwice(v), 2), below: v.filter((x) => x < 0).length, at: v.filter((x) => x === 0).length, above: v.filter((x) => x > 0).length };
}
