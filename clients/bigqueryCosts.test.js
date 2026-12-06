import { test } from "node:test";
import assert from "node:assert/strict";
import { createBigQueryCostFetcher } from "./bigqueryCosts.js";

test("createBigQueryCostFetcher queries BigQuery REST API and maps rows", async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push({ url, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      json: async () => ({
        schema: { fields: [{ name: "projectId" }, { name: "cost" }, { name: "currency" }] },
        rows: [{ f: [{ v: "moth-press" }, { v: "1.42" }, { v: "CAD" }] }],
      }),
    };
  };
  const fetchRows = createBigQueryCostFetcher({ projectId: "demo-lmb-platform", table: "demo-lmb-platform.billing.gcp_billing_export", fetch, token: async () => "tok" });
  const rows = await fetchRows({ startIso: "2026-11-01T00:00:00Z", endIso: "2026-12-01T00:00:00Z" });
  assert.deepEqual(rows, [{ projectId: "moth-press", cost: 1.42, currency: "CAD" }]);
  assert.match(seen[0].url, /projects\/demo-lmb-platform\/queries/);
  assert.equal(seen[0].body.useLegacySql, false);
});
