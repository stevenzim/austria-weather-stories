/** What a report reads from the data source, by its own description of itself. If one is gone, the run stops and says which. */
export const NEEDS = {
  "/v1/period-anomalies": {
    asks: ["period", "year", "parameter", "baseline"],
    data: ["period_status", "stations"],
    "data.stations": ["series_id", "display_name", "state_code", "elevation_m", "status", "value", "anomaly", "n", "n_expected", "n_provisional_days", "qc_status"],
  },
  "/v1/series/{series_id}": { asks: [], data: ["series_id", "parameters", "baselines"], "data.baselines": ["parameter_id", "period_id", "eligible"], "data.parameters": ["parameter_id", "first_date"] },
  "/v1/series/{series_id}/observations": { asks: ["parameter", "from", "to"], data: ["series_id", "points"], "data.points": ["date", "value", "tier", "admitted"] },
  "/v1/series/{series_id}/aggregate": {
    asks: ["parameter", "period", "baseline"],
    data: ["series_id", "years"],
    "data.years": ["year", "value", "tier", "rank", "rank_out_of", "rank_low", "anomaly", "baseline_n", "n_provisional_days", "caveats", "qc_status"],
  },
};

/** The field names of a schema, through references, lists and alternatives. */
function fields(doc, schema, path) {
  let at = [schema];
  const open = (s) => {
    if (s.$ref) return open(doc.components.schemas[s.$ref.split("/").at(-1)] ?? {});
    const parts = s.anyOf ?? s.oneOf ?? s.allOf;
    if (parts) return parts.flatMap(open);
    return s.type === "array" ? open(s.items ?? {}) : [s];
  };
  at = at.flatMap(open);
  for (const step of path) at = at.flatMap((s) => (s.properties?.[step] ? open(s.properties[step]) : []));
  return new Set(at.flatMap((s) => Object.keys(s.properties ?? {})));
}

export function whatIsGone(doc, needs = NEEDS) {
  const gone = [];
  for (const [route, need] of Object.entries(needs)) {
    const get = doc.paths?.[route]?.get;
    if (!get) {
      gone.push(`the question ${route}`);
      continue;
    }
    const asks = new Set((get.parameters ?? []).map((p) => p.name));
    for (const a of need.asks) if (!asks.has(a)) gone.push(`${route}: it can no longer be asked by "${a}"`);
    const schema = get.responses?.["200"]?.content?.["application/json"]?.schema ?? {};
    for (const [where, names] of Object.entries(need)) {
      if (where === "asks") continue;
      const have = fields(doc, schema, where.split("."));
      for (const n of names) if (!have.has(n)) gone.push(`${route}: the answer no longer holds "${n}" (in ${where})`);
    }
  }
  return gone;
}
