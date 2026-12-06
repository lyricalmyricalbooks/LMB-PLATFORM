import { describe, it, expect } from "vitest";
import { buildAdminAlerts, alertSignature, settingsAlerts, inventoryLinkAlerts, backupAlert, alertRoute, billHeadsUpAlert, storageCostAlert } from "./adminAlerts";
import { hashForRoute } from "./adminRoute";

const now = Date.parse("2026-10-06T21:00:00Z");
const ago = (min: number) => new Date(now - min * 60000).toISOString();
const ids = (a: any[]) => a.map((x) => x.id);

describe("buildAdminAlerts", () => {
  it("tells the owner when a paid buyer used up their downloads, until the limits are reset", () => {
    const done = { paymentStatus: "paid", status: "completed", createdAt: ago(60) };
    const orders = [
      { id: "U", ...done, downloadLimitReached: { "zine__base": ago(5) } },
      { id: "R", ...done, downloadLimitReached: {} },
      { id: "N", paymentStatus: "unpaid", createdAt: ago(60), downloadLimitReached: { "zine__base": ago(5) } },
    ];
    const a = buildAdminAlerts(orders, null, now);
    expect(ids(a)).toEqual(["downloads-used-up"]);
    expect(a[0]).toMatchObject({ tone: "warning", orderIds: ["U"], action: "order" });
  });

  it("flags an unpaid order with a Stripe payment after 10 minutes", () => {
    const orders = [
      { id: "A", paymentStatus: "unpaid", stripePaymentIntentId: "pi_1", createdAt: ago(30) },
      { id: "B", paymentStatus: "unpaid", stripePaymentIntentId: "pi_2", createdAt: ago(2) },   // too new
      { id: "C", paymentStatus: "unpaid", createdAt: ago(30) },                               // never started paying
      { id: "D", paymentStatus: "unpaid", stripePaymentIntentId: "pi_4", createdAt: ago(30), isTest: true },
    ];
    const a = buildAdminAlerts(orders, null, now);
    expect(ids(a)).toEqual(["unpaid-stripe"]);
    expect(a[0]).toMatchObject({ tone: "danger", orderIds: ["A"], action: "order" });
  });

  it("puts amount mismatches and disputes first and leaves mismatched orders out of 'unpaid'", () => {
    const orders = [
      { id: "M", paymentStatus: "unpaid", stripePaymentIntentId: "pi_1", createdAt: ago(30), paymentMismatch: { ok: false } },
      { id: "X", paymentStatus: "paid", disputeStatus: "needs_response", status: "completed", createdAt: ago(9000) },
    ];
    expect(ids(buildAdminAlerts(orders, null, now))).toEqual(["mismatch", "dispute"]);
  });

  it("warns about inventory conflicts, late shipping, oversold and old manual payments", () => {
    const orders = [
      { id: "L", paymentStatus: "paid", fulfillmentStatus: "paid", createdAt: ago(5 * 1440) },
      { id: "S", paymentStatus: "paid", fulfillmentStatus: "shipped", createdAt: ago(5 * 1440) },
      { id: "O", paymentStatus: "paid", oversold: true, createdAt: ago(60) },
      { id: "I", paymentStatus: "unpaid", inventoryConflict: { provider: "Stripe" }, createdAt: ago(60) },
      { id: "G", paymentStatus: "unpaid", giftCardConflict: { reason: "balance", at: ago(60) }, createdAt: ago(60) },
      { id: "P", paymentStatus: "pending", status: "pending_payment", createdAt: ago(3 * 1440) },
    ];
    const a = buildAdminAlerts(orders, null, now);
    expect(ids(a)).toEqual(["inventory-conflict", "gift-card-conflict", "oversold", "ship-late", "manual-pending"]);
    expect(a.find((x) => x.id === "gift-card-conflict")!.orderIds).toEqual(["G"]);
    expect(a.find((x) => x.id === "ship-late")!.orderIds).toEqual(["L"]);
  });

  it("alerts when the latest webhook was rejected, not once one succeeds after", () => {
    expect(ids(buildAdminAlerts([], { lastFailureAt: ago(60), lastReceivedAt: ago(120) }, now))).toEqual(["webhook"]);
    expect(buildAdminAlerts([], { lastFailureAt: ago(120), lastReceivedAt: ago(60) }, now)).toEqual([]);
  });

  it("signature changes when a new order joins an alert", () => {
    const one = buildAdminAlerts([{ id: "A", paymentStatus: "unpaid", stripePaymentIntentId: "pi_1", createdAt: ago(30) }], null, now)[0];
    const two = buildAdminAlerts([{ id: "A", paymentStatus: "unpaid", stripePaymentIntentId: "pi_1", createdAt: ago(30) }, { id: "B", paymentStatus: "unpaid", stripePaymentIntentId: "pi_2", createdAt: ago(30) }], null, now)[0];
    expect(alertSignature(one)).not.toBe(alertSignature(two));
    expect(two.action).toBe("orders");
  });

  it("warns about a partial refund on an order not yet shipped", () => {
    const a = buildAdminAlerts([{ id: "R", paymentStatus: "paid", partiallyRefunded: true, createdAt: ago(60) }], null, now);
    expect(ids(a)).toEqual(["partial-refund"]);
  });
});

describe("orders held for review", () => {
  const held = (id: string, extra: object = {}) => ({ id, orderId: id, paymentStatus: "paid", status: "open", createdAt: ago(60), review: { status: "needs_review" }, ...extra });
  it("counts paid orders flagged as risky until the owner clears them", () => {
    const a = buildAdminAlerts([held("A"), held("B"), held("C", { operations: { reviewCleared: true } })], null, now);
    expect(a.find((x) => x.id === "review-held")).toMatchObject({ tone: "warning", title: "2 orders are held for review", orderIds: ["A", "B"], action: "orders" });
  });
  it("says it in the singular and ignores shipped, cancelled and test orders", () => {
    const a = buildAdminAlerts([held("A"), held("S", { fulfillmentStatus: "shipped" }), held("X", { status: "cancelled" }), held("T", { isTest: true })], null, now);
    expect(a.find((x) => x.id === "review-held")).toMatchObject({ title: "1 order is held for review", orderIds: ["A"], action: "order" });
  });
  it("shows nothing when no order is held", () => {
    expect(ids(buildAdminAlerts([{ id: "A", paymentStatus: "paid", status: "open", createdAt: ago(60) }], null, now))).not.toContain("review-held");
  });
});

describe("operational alerts", () => {
  it("ages fulfillment from payment, with legacy creation fallback", () => {
    const rows = buildAdminAlerts([
      { id: "recent", paymentStatus: "paid", createdAt: ago(8 * 1440), paidAt: ago(60) },
      { id: "late", paymentStatus: "paid", createdAt: ago(8 * 1440), paidAt: ago(4 * 1440) },
    ], null, now);
    expect(rows.find(a => a.id === "ship-late")?.orderIds).toEqual(["late"]);
  });
  it("keeps uncertain label purchases visible and links failures to notifications", () => {
    const rows = buildAdminAlerts([{ id: "label", operations: { labelPurchasePending: true } }], null, now, [{ id: "email", status: "failed", at: ago(10) }]);
    expect(rows.find(a => a.id === "label-purchase-uncertain")?.orderIds).toEqual(["label"]);
    expect(rows.find(a => a.id === "email-failed")?.action).toBe("notifications");
  });
  it("warns about emails waiting to retry, and stops once the queue delivered one", () => {
    const waiting = buildAdminAlerts([], null, now, [{ id: "q", status: "queued", outboxId: "o1", at: ago(10) }]);
    expect(waiting.find(a => a.id === "email-queued")?.action).toBe("notifications");
    const delivered = buildAdminAlerts([], null, now, [{ id: "s", status: "sent", outboxId: "o1", at: ago(1) }, { id: "f", status: "failed", outboxId: "o1", at: ago(5) }, { id: "q", status: "queued", outboxId: "o1", at: ago(10) }]);
    expect(delivered.find(a => a.id === "email-queued")).toBeUndefined();
    expect(delivered.find(a => a.id === "email-failed")).toBeUndefined();
  });
  it("does not alarm when Gmail missed but the backup sender delivered", () => {
    const rows = buildAdminAlerts([], null, now, [{ id: "g", status: "fallback", at: ago(10) }, { id: "r", status: "sent", at: ago(10) }]);
    expect(rows.find(a => a.id === "email-failed")).toBeUndefined();
  });
});

it("surfaces provider reconciliation without claiming it marks an order paid", () => {
  const rows = buildAdminAlerts([{ id: "P", paymentStatus: "unpaid", reconciliationPending: { provider: "stripe" }, createdAt: ago(1) }], null, now);
  expect(rows.find(a => a.id === "payment-reconciliation")?.orderIds).toEqual(["P"]);
  expect(rows.find(a => a.id === "payment-reconciliation")?.detail).toMatch(/needs to be confirmed/);
});

describe("gift cards not issued", () => {
  const now = Date.parse("2026-10-09T12:00:00Z");
  const paid = (minsAgo: number, extra: any = {}) => ({ id: "o1", paymentStatus: "paid", paidAt: new Date(now - minsAgo * 60000).toISOString(), items: [{ id: "gc", giftCard: true }], ...extra });
  it("warns when a paid gift card order has no card after 10 minutes", () => {
    expect(buildAdminAlerts([paid(11)], null, now).map(a => a.id)).toContain("gift-cards-not-issued");
  });
  it("stays quiet while issuing may still be running, once issued, and for test orders", () => {
    for (const order of [paid(5), paid(30, { giftCardsIssuedAt: "t" }), paid(30, { isTest: true })]) {
      expect(buildAdminAlerts([order], null, now).map(a => a.id)).not.toContain("gift-cards-not-issued");
    }
  });
});

describe("settings alerts", () => {
  it("warns site-wide while test mode is on", () => {
    expect(settingsAlerts({ payments: { testMode: true } })).toEqual([expect.objectContaining({ id: "test-mode", action: "payments" })]);
    expect(settingsAlerts({ payments: { testMode: false } })).toEqual([]);
    expect(settingsAlerts(null)).toEqual([]);
  });
});

describe("stockroom label alerts", () => {
  it("say nothing until the link runs", () => {
    expect(inventoryLinkAlerts({ shipmentIssues: [{ orderId: "A-1" }] })).toEqual([]);
    expect(inventoryLinkAlerts(null)).toEqual([]);
  });
  it("only flag labels the website refused, whatever else the link's state holds", () => {
    const alerts = inventoryLinkAlerts({
      startDay: "2026-10-01", connection: { ok: false }, lastRunAt: "2026-10-11T13:00:00Z",
      pendingImport: { count: 3, oldestSince: "2026-10-09T12:00:00Z" }, lastPush: { failed: 2 },
      newMatches: { items: [{ key: "b2|", bookId: "b2", variantId: null, title: "Altrove", edition: "", inventoryBookId: "altrove" }] },
      app: { todo: { at: new Date().toISOString(), items: [{ id: "x", title: "Waiting", hash: "#todo" }] } },
      shipmentIssues: [{ orderId: "A-1", reason: "Finish the open return before shipping the order.", at: "2026-10-11T14:00:00Z" }],
    });
    expect(alerts.map((a) => a.id)).toEqual(["inventory-label-A-1"]);
    expect(alerts[0]).toMatchObject({ action: "order", orderIds: ["A-1"], title: "A label bought in the stockroom wasn't used for order A-1" });
  });
});

describe("alertRoute", () => {
  const hash = (a: any) => { const r = alertRoute(a); return r ? hashForRoute(r) : null; };
  it("opens the sub tab that holds the fix", () => {
    const emails = buildAdminAlerts([], null, now, [
      { id: "e1", status: "failed", at: ago(60) },
      { id: "e2", status: "queued", outboxId: "q1", at: ago(30) },
    ]);
    // Both kinds at once are one job, so one alert.
    expect(emails.filter((a) => a.id.startsWith("email"))).toHaveLength(1);
    const both = emails.find((a) => a.id === "email-problems")!;
    expect(both.title).toBe("2 emails need a look");
    expect(both.detail).toBe("1 didn't reach a customer and 1 is waiting to go again. Check Emails.");
    expect(both.orderIds).toEqual(["e1", "q1"]);
    expect(hash(both)).toBe("#settings/notifications/deliveries");
    expect(hash({ action: "webhook" })).toBe("#settings/payments/methods");
    // Test mode is switched off on the first Payments tab.
    expect(hash(settingsAlerts({ payments: { testMode: true } })[0])).toBe("#settings/payments");
    expect(hash(backupAlert({ lastAttemptAt: "2026-10-06T07:17:00Z", ok: false, error: "x" } as any, now))).toBe("#settings/data");
  });
  it("leaves order, orders and retry buttons to their own handlers", () => {
    expect(alertRoute({ action: "order" })).toBeNull();
    expect(alertRoute({ action: "orders" })).toBeNull();
    expect(alertRoute({ action: "retry" })).toBeNull();
  });
});

describe("the bill heads-up", () => {
  const NOV = Date.parse("2026-11-20T12:00:00Z");
  const headsUp = { month: "2026-11", projected: "$31.00", limit: "$25.00" };
  it("says this month's bill may pass the owner's amount and opens Billing", () => {
    const a = billHeadsUpAlert({ headsUp }, NOV)!;
    expect([a.tone, a.title, a.action, a.key]).toEqual(["warning", "This month's bill may pass $25.00", "billing", "2026-11|$25.00"]);
    expect(a.detail).toContain("about $31.00 before tax");
    expect(alertRoute(a)).toEqual({ tab: "settings", settingsTab: "plan" });
    expect(hashForRoute(alertRoute(a)!)).toBe("#settings/plan");
  });
  it("is gone once the month is over, or with no heads-up", () => {
    expect(billHeadsUpAlert({ headsUp }, Date.parse("2026-12-01T00:00:00Z"))).toBeNull();
    expect(billHeadsUpAlert({ headsUp: null }, NOV)).toBeNull();
    expect(billHeadsUpAlert(null, NOV)).toBeNull();
  });
});

describe("the files note (Digital D3b)", () => {
  const NOV = Date.parse("2026-11-20T12:00:00Z");
  const storageNote = { month: "2026-11", amount: "$5.75", size: "160.2 GB" };
  it("says what the files cost this month and opens Billing", () => {
    const a = storageCostAlert({ storageNote }, NOV)!;
    expect([a.tone, a.title, a.action]).toEqual(["info", "Your files cost $5.75 to keep this month", "billing"]);
    expect(a.detail).toContain("160.2 GB");
    expect(alertRoute(a)).toEqual({ tab: "settings", settingsTab: "plan" });
  });
  it("is gone once the month is over, or with no note", () => {
    expect(storageCostAlert({ storageNote }, Date.parse("2026-12-01T00:00:00Z"))).toBeNull();
    expect(storageCostAlert({ storageNote: null }, NOV)).toBeNull();
    expect(storageCostAlert(null, NOV)).toBeNull();
  });
});
