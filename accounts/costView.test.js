import { test } from "node:test";
import assert from "node:assert/strict";
import { alertAmount, costSummary } from "./costView.js";

test("decimal alerts accept Canadian delimiters and enforce billing's limits", () => {
  for (const [value, cents] of [["0", 0], ["25.05", 2505], ["1,5", 150], ["10000", 1000000]]) assert.equal(alertAmount(value), cents);
  for (const value of ["", "1e2", "-1", "5.001", "10000.01", "1,002.00"]) assert.equal(alertAmount(value), null);
});

test("an unmeasured month never looks like a zero-dollar invoice", () => {
  const costs = { currency: "USD", monthWords: "March 2026", measured: false, estimate: { beforeTax: { text: "US$6.75" } } };
  assert.equal(costSummary(costs).amount, "Pending");
  assert.equal(costSummary({ ...costs, measured: true }).amount, "US$6.75");
  assert.equal(costSummary({ ...costs, estimate: { freeTrial: true } }).amount, "Trial");
});
