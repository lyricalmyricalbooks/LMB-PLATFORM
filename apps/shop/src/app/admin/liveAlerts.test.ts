import { describe, it, expect } from "vitest";
import { buildLiveOperationalAlerts } from "./liveAlerts";

describe("liveAlerts", () => {
  it("prioritizes urgent overdue orders and sold-out stock above info moderation alerts", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const alerts = buildLiveOperationalAlerts({
      nowMs: now,
      orders: [
        { id: "o1", paymentStatus: "paid", status: "pending", createdAt: "2026-12-01T12:00:00Z" },
        { id: "o2", paymentStatus: "paid", status: "shipped", createdAt: "2026-12-01T12:00:00Z" },
      ],
      lowStockBooks: [{ id: "b1", stock: 2 }],
      pendingReviews: [{ id: "r1" }],
      unreadMessages: [{ id: "m1" }],
    });

    expect(alerts.map((a) => a.id)).toEqual([
      "overdue-orders",
      "inventory-low",
      "unread-messages",
      "pending-reviews",
    ]);
    expect(alerts[0].severity).toBe("urgent");
    expect(alerts[alerts.length - 1].severity).toBe("info");
  });
});
