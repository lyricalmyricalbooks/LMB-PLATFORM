import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_PAYMENT_STATES, samplePaymentsStatus } from "./samplePayments.js";

test("samplePaymentsStatus returns simulated onboarding states only for test shops with non-live state", () => {
  assert.equal(samplePaymentsStatus({ testShop: false, samplePaymentsState: "not_started" }), null);
  assert.equal(samplePaymentsStatus({ testShop: true, samplePaymentsState: "live" }), null);
  assert.equal(samplePaymentsStatus({ testShop: true }), null);

  for (const state of SAMPLE_PAYMENT_STATES.filter((s) => s !== "live")) {
    const res = samplePaymentsStatus({ testShop: true, samplePaymentsState: state });
    assert.ok(res);
    assert.equal(res.payoutsEnabled, false);
    assert.ok(res.needs.length >= 1);
  }
});
