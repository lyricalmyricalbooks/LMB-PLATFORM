import { test } from "node:test";
import assert from "node:assert/strict";
import { withRetries, retryable } from "./stripeRetry.js";

test("withRetries honors Stripe-Should-Retry=false, Retry-After, and bounded jitter", async () => {
  assert.equal(retryable({ statusCode: 429, shouldRetry: false }), false);

  const waits = [];
  let calls = 0;
  const wrapped = withRetries(
    async () => {
      calls += 1;
      if (calls < 2) throw { statusCode: 429, retryAfterMs: 2000 };
      return { ok: true };
    },
    { waits: [300, 1200], sleep: async (ms) => { waits.push(ms); }, random: () => 0.5 },
  );
  const res = await wrapped("test", "GET", "/v1/customers", {});
  assert.deepEqual(res, { ok: true });
  assert.deepEqual(waits, [2000]);
});
