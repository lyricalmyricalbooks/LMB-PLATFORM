import { expect, test } from "vitest";
import { reviewPayments, reviewCsv } from "./PaymentReview";

test("each order appears once with every reason, including archived orders", () => {
  const order = { id: "alpha", archivedAt: "2026-01-01", duplicatePayments: ["extra"], disputeStatus: "needs_response",
    paymentMismatch: {}, giftCardConflict: {}, reconciliationPending: {}, paymentStatus: "unpaid" };
  expect(reviewPayments([order], false)).toEqual([{ order, flags: ["duplicate", "mismatch", "dispute", "gift", "confirmation"] }]);
});

test("settled signals drop out and refunds stay separate from missing confirmations", () => {
  const resolved = { id: "old", paymentStatus: "paid", disputeStatus: "won", reconciliationPending: {},
    duplicatePayments: [{ refundedAt: "yesterday" }], paymentMismatch: { resolvedAt: "today" }, giftCardConflict: { resolvedAt: "today" } };
  const refund = { id: "refund", paymentStatus: "refund_pending", reconciliationPending: {} };
  expect(reviewPayments([resolved, refund], false)).toEqual([{ order: refund, flags: ["refund"] }]);
});

test("search cannot expose hidden test orders", () => {
  const order = { id: "sample", orderId: "TEST-456", isTest: true, paymentStatus: "refund_pending" };
  expect(reviewPayments([order], false, "TEST-456")).toHaveLength(0);
  expect(reviewPayments([order], true, "TEST-456")).toHaveLength(1);
  expect(reviewPayments([order], true, "unknown")).toHaveLength(0);
});

test("review export keeps original currencies and omits test, practice and customer details", () => {
  const order = { id: "live", orderId: " =123", customer: { email: "hidden@example.com" },
    paymentMismatch: { expected: { minor: 1050, currency: "cad" }, paid: { minor: 900, currency: "usd" } } };
  const orders = [order, { ...order, orderId: "test-row", isTest: true }, { ...order, orderId: "practice-row", practiceOrder: true }];
  expect(reviewPayments(orders, false)).toHaveLength(1);
  const rows = reviewPayments(orders, true);
  const csv = reviewCsv(rows, false);
  expect(csv).toContain("' =123");
  expect(csv).toMatch(/Expected CAD\s*10.50.*Received USD\s*9.00/);
  expect(csv).not.toMatch(/test-row|practice-row|hidden/);
  expect(reviewCsv(rows, true)).toMatch(/Prévu.*10,50.*CAD.*Reçu.*9,00.*USD/);
});

test("missing amounts are blank and resolved duplicates are excluded", () => {
  const rows = reviewPayments([{ id: "one", total: 777, paymentMismatch: { paid: { currency: "CAD", minor: null } },
    duplicatePayments: [{ amountMinor: 999, currency: "USD", refundedAt: "today" }, { amountMinor: 125, currency: "CAD" }] }], false);
  const csv = reviewCsv(rows, false);
  expect(csv).toContain("1.25");
  expect(csv).not.toMatch(/Received|777|9.99/);
});
