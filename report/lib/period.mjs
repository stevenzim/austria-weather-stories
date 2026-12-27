/** The days of a period, and whether a station has enough of them (methodology, section 4.2). */
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

/** "2026-11" is a month, "2026" a year. Returns its months, each with its days. */
export function period(key) {
  const m = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(key);
  if (!m) throw new Error(`"${key}" is neither a month (2026-11) nor a year (2026)`);
  const year = Number(m[1]);
  const numbers = m[2] ? [Number(m[2])] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const months = numbers.map((n) => {
    const days = [];
    for (let t = Date.UTC(year, n - 1, 1); t < Date.UTC(year, n, 1); t += DAY) days.push(iso(t));
    return days;
  });
  const days = months.flat();
  return { key, year, code: m[2] ?? "ANN", kind: m[2] ? "month" : "year", months, days, first: days[0], last: days.at(-1) };
}

export function longestGap(byDay, days) {
  let run = 0;
  let longest = 0;
  for (const d of days) {
    run = byDay.has(d) ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

const passes = (byDay, months, share, gap) =>
  months.every((days) => days.filter((d) => byDay.has(d)).length * 100 >= share * days.length && longestGap(byDay, days) <= gap);

/** Every month: 80 % of its days, never more than four missing in a row. */
export const enoughForMean = (byDay, months) => passes(byDay, months, 80, 4);
/** Every month: 95 % of its days, never more than two missing in a row. */
export const enoughForSum = (byDay, months) => passes(byDay, months, 95, 2);
