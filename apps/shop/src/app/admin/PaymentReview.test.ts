import { expect, test } from "vitest";
import { reviewPayments } from "./PaymentReview";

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
