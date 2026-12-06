// Zero-dependency BigQuery REST adapter for Cloud Billing export cost queries (services/costs/costs.js).
const BQ_QUERY_URL = (projectId) => `https://bigquery.googleapis.com/bigquery/v2/projects/${encodeURIComponent(projectId)}/queries`;

/**
 * Returns a `fetchRows({ startIso, endIso })` function compatible with `createCostReader({ fetchRows })`.
 */
export function createBigQueryCostFetcher({ projectId, table, fetch = globalThis.fetch, token }) {
  if (!projectId) throw new Error("BigQuery cost fetcher needs projectId");
  if (!/^[a-zA-Z0-9_.-]+$/.test(table ?? "")) throw new Error("BILLING_EXPORT_TABLE must be <project>.<dataset>.<table>");
  if (typeof fetch !== "function" || typeof token !== "function") throw new Error("BigQuery cost fetcher needs fetch and token");

  return async function fetchRows({ startIso, endIso }) {
    const query = [
      "SELECT project.id AS projectId, SUM(cost) + SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) c), 0)) AS cost, currency",
      `FROM \`${table}\``,
      "WHERE usage_start_time >= @start AND usage_start_time < @end",
      "GROUP BY projectId, currency",
    ].join(" ");

    const res = await fetch(BQ_QUERY_URL(projectId), {
      method: "POST",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        useLegacySql: false,
        query,
        queryParameters: [
          { name: "start", parameterType: { type: "TIMESTAMP" }, parameterValue: { value: startIso } },
          { name: "end", parameterType: { type: "TIMESTAMP" }, parameterValue: { value: endIso } },
        ],
      }),
    });
    if (!res.ok) throw new Error(`BigQuery answered ${res.status}`);
    const body = await res.json();
    const fields = (body?.schema?.fields ?? []).map((f) => f.name);
    return (body?.rows ?? []).map((row) => {
      const out = {};
      (row.f ?? []).forEach((cell, i) => { out[fields[i]] = cell?.v ?? null; });
      return { projectId: out.projectId, cost: Number(out.cost ?? 0), currency: out.currency || "USD" };
    });
  };
}
