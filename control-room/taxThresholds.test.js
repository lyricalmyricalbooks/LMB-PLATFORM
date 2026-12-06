import test from "node:test";
import assert from "node:assert/strict";
import { evaluateTaxThresholds } from "./taxThresholds.js";

test("evaluateTaxThresholds flags amber at 70% and register at 100%", () => {
  const rows = evaluateTaxThresholds({ QC: 22000, BC: 10500 }, 15000);
  assert.equal(rows[0].status, "ok");
  assert.equal(rows[1].status, "amber");
  assert.equal(rows[2].status, "register");
});
