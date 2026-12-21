import { test } from "node:test";
import assert from "node:assert/strict";
import { alertAmount, costSummary, readInvoicePages, invoiceReview, invoiceExport, usageExport, monthLabel } from "./costView.js";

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

test("history export distinguishes forecasts, missing measurements and actual zero usage", () => {
  const costs = { currency: "CAD", measured: true, trend: [
    { month: "2026-10", cents: null }, { month: "2026-11", cents: 0 }, { month: "2026-12", cents: 301, now: true },
  ] };
  const data = usageExport(costs, true);
  assert.equal(monthLabel("2026-12", true), "décembre 2026");
  assert.doesNotMatch(data, /2026-10/);
  assert.match(data, /Utilisation passée",0.00/);
  assert.match(data, /Utilisation prévue",3.01/);
  assert.doesNotMatch(usageExport({ ...costs, measured: false }, true), /2026-12/);
});

test("invoice export preserves signed cents and currencies and omits customer and payment links", () => {
  const csv = invoiceExport([
    { number: "=2+2", status: "paid", currency: "CAD", totalCents: -500, taxCents: 0, pageUrl: "private" },
    { number: "102", status: "open", currency: "USD", totalCents: 581, paper: { to: { email: "private" } } },
  ], true);
  assert.match(csv, /'=2\+2/);
  assert.match(csv, /"CAD",-5.00,0.00,"",""/);
  assert.match(csv, /"À payer","USD",5.81/);
  assert.doesNotMatch(csv, /private/);
});

test("open balances stay separate and missing amounts are never inferred from totals", () => {
  const row = { status: "open", currency: "CAD", remainingCents: 150, totalCents: 500 };
  const rows = [row, row, { ...row, currency: "USD" }, { ...row, remainingCents: null },
    ...["draft", "paid", "void", "uncollectible"].map(status => ({ ...row, status }))];
  const result = invoiceReview(rows);
  assert.deepEqual([...result.balances], [["CAD", 300], ["USD", 150]]);
  assert.equal(result.unknown, 1);
  assert.equal(invoiceReview(rows, { status: "paid" }).balances.size, 0);
});

test("review and CSV use the same Toronto month, number and status", () => {
  const row = { date: "2026-07-01T02:00:00Z", number: "AB-1", status: "open", totalCents: 100 };
  const { matches } = invoiceReview([row, { ...row, date: "2026-07-01T05:00:00Z" },
    { ...row, number: "AB-2" }, { ...row, status: "paid" }, { ...row, date: null }],
    { month: "2026-06", search: " ab-1 ", status: "open" });
  assert.deepEqual(matches, [row]);
  assert.match(invoiceExport(matches, true), /AB-1/);
});

test("refresh replaces stale balances across loaded pages without duplicating records", async () => {
  const page = cursor => cursor
    ? { invoices: [{ id: "a", status: "paid" }, { id: "b" }], more: true, after: "next" }
    : { invoices: [{ id: "a", status: "open" }], more: true, after: "second" };
  const result = await readInvoicePages(page, () => true, 2);
  assert.equal(result.invoices.size, 2);
  assert.equal(result.invoices.get("a").status, "paid");
  assert.equal(result.after, "next");
  assert.equal(result.pages, 2);
});

test("failed or superseded invoice requests leave the previous export intact", async () => {
  const original = new Map([["a", { id: "a", status: "open" }]]);
  const page = () => ({ invoices: [{ id: "a", status: "paid" }], more: true, after: "repeat" });
  await assert.rejects(readInvoicePages(page, () => true, 2, original), /cursor/);
  let active = true;
  assert.equal(await readInvoicePages(() => { active = false; return page(); }, () => active, 1, original), null);
  assert.equal(original.get("a").status, "open");
});
