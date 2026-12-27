/** Raw answers to one row a station: every figure a ranking needs, exact, with its days. No comparison between stations here. */
import { divide, hundredths, middleTwice, sum, tenths } from "./exact.mjs";
import { enoughForMean, enoughForSum } from "./period.mjs";

/** Daily values by date, in hundredths. A raw value is not used, and neither is a reading set aside by hand. */
export function daily(answer, days, setAside = []) {
  const wanted = new Set(days);
  const skip = new Set(setAside.map((s) => s.date));
  const byDay = new Map();
  let provisional = 0;
  for (const p of answer?.points ?? []) {
    if (p.value === null || p.tier === "raw" || !wanted.has(p.date) || skip.has(p.date)) continue;
    byDay.set(p.date, hundredths(p.value));
    if (p.tier === "provisional" && !p.admitted) provisional += 1;
  }
  return { byDay, provisional };
}

/** The highest (or lowest) value of any day, with every day that had it. */
export function extreme({ byDay }, pick) {
  if (!byDay.size) return null;
  const value = pick(...byDay.values());
  return { value, dates: [...byDay].filter(([, v]) => v === value).map(([d]) => d), n: byDay.size };
}

/** Days at or above a threshold (30 °C for a hot day, 20 °C at the lowest for a tropical night), with the days a count needs (section 4.2). */
export function daysFrom({ byDay }, threshold, months) {
  if (!byDay.size) return null;
  const expected = months.flat().length;
  return { value: [...byDay.values()].filter((v) => v >= threshold).length, n: byDay.size, expected, enough: enoughForMean(byDay, months) };
}

/** Rain: each month's total to a tenth, then the months added (section 2.4). In tenths of a millimetre. */
export function rainTotal({ byDay, provisional }, months) {
  if (!byDay.size) return null;
  const value = sum(months.map((days) => tenths(sum(days.map((d) => byDay.get(d) ?? 0)))));
  const expected = months.flat().length;
  return { value, n: byDay.size, expected, provisional, enough: enoughForSum(byDay, months), complete: byDay.size === expected };
}

/**
 * The mean of daily means as the API builds it (section 3.13): each month to a tenth, then the months weighted by their days.
 * `fill` stands in for every missing day. Returns the exact numerator and denominator in tenths, to be rounded once.
 */
export function meanOf(byDay, months, fill = null) {
  let total = 0;
  let days = 0;
  for (const month of months) {
    const v = month.map((d) => byDay.get(d) ?? fill).filter((x) => x !== null);
    if (!v.length) throw new Error("a month without any day");
    total += divide(sum(v), 10 * v.length) * month.length;
    days += month.length;
  }
  return { total, days, tenths: divide(total, days) };
}

const FLOOR = 50; // 5 mm, in tenths (ADR-0164)

/**
 * Rain as a share of the station's typical total: the median of the 1991–2020 totals (section 3.1).
 * `answer` is the station's ranked list. Null where the station has no normal, `withheld` where the normal is too small.
 */
export function rainShare(answer, year, own, setAside = false) {
  if (!answer) return null;
  const members = answer.years.filter((r) => r.caveats.includes("plotted_year_inside_baseline"));
  const row = answer.years.find((r) => r.year === year);
  if (!own || !members.length) return null;
  const stated = (row ?? members[0]).baseline_n;
  if (members.length !== stated) throw new Error(`${answer.series_id}: ${members.length} baseline years, ${stated} stated`);
  // A listed year may hold days that are not quality-checked; the normal's own member then differs and is not served.
  if (members.some((r) => r.n_provisional_days > 0)) return { withheld: "a year of its normal is not fully checked" };
  const value = own.value * 10;
  if (row && !setAside && hundredths(row.value) !== value) throw new Error(`${answer.series_id}: our rain total ${own.value / 10} is not the listed ${row.value}`);
  const totals = members.map((r) => hundredths(r.value));
  const middle = middleTwice(totals); // doubled hundredths
  if (middle < 2 * 10 * FLOOR || sum(totals) < 10 * FLOOR * totals.length) return { withheld: "its typical total is under 5 mm" };
  return { percent: divide(value * 200, middle), typical: divide(middle, 20), members: totals.length, n: own.n, expected: own.expected, enough: own.enough, complete: own.complete };
}

/**
 * The strongest gust against the average strongest gust of the same period: km/h, from the served difference in m/s. With a gust set
 * aside, the difference moves by as much as the strongest gust does.
 */
export function gustDifference(answer, year, gust, expected, setAside = false) {
  const row = answer?.years.find((r) => r.year === year);
  if (!row || row.anomaly === null || !gust) return null;
  const moved = gust.value - hundredths(row.value);
  if (moved && !setAside) throw new Error(`${answer.series_id}: our gust ${gust.value / 100} is not the listed ${row.value}`);
  return { kmh: divide((hundredths(row.anomaly) + moved) * 36, 1000), n: gust.n, expected, complete: gust.n === expected };
}
