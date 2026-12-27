/** Every question a report asks, by name. The name is the file the answer is kept in. */
const NORMAL = "1991-2020";
export const DAILY = ["rr", "fx", "tmax", "tmin"]; // rain first: its day ends last, at 7 am of the day after

export const description = { name: "description", path: "/openapi.json" };
export const map = (p, parameter) => ({ name: `map/${parameter}`, path: `/v1/period-anomalies?period=${p.code}&year=${p.year}&parameter=${parameter}&baseline=${NORMAL}` });
export const station = (id) => ({ name: `station/${id}`, path: `/v1/series/${id}` });
/** Always from 1 January, so that the report on the year asks nothing twice. */
export const days = (p, parameter, id) => ({ name: `${parameter}/${id}`, path: `/v1/series/${id}/observations?parameter=${parameter}&from=${p.year}-01-01&to=${p.last}` });
export const years = (p, parameter, id) => ({ name: `years/${parameter}/${id}`, path: `/v1/series/${id}/aggregate?parameter=${parameter}&period=${p.code}&baseline=${NORMAL}` });

export const hasNormal = (s, parameter) => s.baselines.some((b) => b.parameter_id === parameter && b.period_id === NORMAL && b.eligible);
export const measures = (s, parameter) => s.parameters.some((m) => m.parameter_id === parameter);
