/** Every question a report asks, by name. The name is the file the answer is kept in. */
const NORMAL = "1991-2020";
export const LONG = 50; // years a record needs for "the warmest on record at n of N stations"
export const DAILY = ["rr", "fx", "tmax", "tmin"]; // rain first: its day ends last, at 7 am of the day after

export const description = { name: "description", path: "/openapi.json" };
export const map = (p, parameter) => ({ name: `map/${parameter}`, path: `/v1/period-anomalies?period=${p.code}&year=${p.year}&parameter=${parameter}&baseline=${NORMAL}` });
export const station = (id) => ({ name: `station/${id}`, path: `/v1/series/${id}` });
/** Always from 1 January, so that the report on the year asks nothing twice. */
export const days = (p, parameter, id) => ({ name: `${parameter}/${id}`, path: `/v1/series/${id}/observations?parameter=${parameter}&from=${p.year}-01-01&to=${p.last}` });
export const years = (p, parameter, id) => ({ name: `years/${parameter}/${id}`, path: `/v1/series/${id}/aggregate?parameter=${parameter}&period=${p.code}&baseline=${NORMAL}` });

/** The year only: each month's map, for the twelve bars. */
export const monthMaps = (p) => p.months.map((_, i) => ({ ...map({ code: String(i + 1).padStart(2, "0"), year: p.year }, "tmean"), name: `months/${i + 1}` }));
/**
 * The year only: a station's rank among its own years. Asked of every station whose temperatures go back far enough for fifty years, with
 * its 1991–2020 normal or, without one, its whole record: the rank is the same. A station with neither is refused by the source.
 */
export function longRecord(p, id, s) {
  const first = s.parameters.find((m) => m.parameter_id === "tmean")?.first_date;
  if (!first || Number(first.slice(0, 4)) > p.year - (LONG - 1)) return null;
  const base = [NORMAL, "por"].find((b) => s.baselines.some((x) => x.parameter_id === "tmean" && x.period_id === b && x.eligible));
  return base ? { name: `long/${id}`, path: `/v1/series/${id}/aggregate?parameter=tmean&period=${p.code}&baseline=${base}` } : null;
}

export const hasNormal = (s, parameter) => s.baselines.some((b) => b.parameter_id === parameter && b.period_id === NORMAL && b.eligible);
export const measures = (s, parameter) => s.parameters.some((m) => m.parameter_id === parameter);
