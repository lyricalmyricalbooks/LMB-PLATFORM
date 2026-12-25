import { describe, expect, it } from "vitest";
import { averageWithout, discountNudges, discountResults, discountWeeks, keepGoing, usedBy } from "./discountResults";

const order = (id: string, day: string, email: string, total: number, applied?: any, more: any = {}) => ({ id, createdAt: `${day}T16:00:00Z`, paymentStatus: "paid", customer: { email }, total, currency: "CAD", ...(applied ? { appliedDiscount: applied, discount: 5 } : {}), ...more });
const money = (n: number) => `$${n}`;

describe("discount results", () => {
  const d1 = { id: "d1", code: "HELLO", method: "code" }, d2 = { id: "d2", method: "automatic", title: "Two for one" };
  const orders = [
    order("a", "2026-12-01", "ann@example.com", 40, { id: "d1", code: "HELLO" }),
    order("b", "2026-12-05", "ann@example.com", 60, { id: "d1", code: "HELLO" }),
    order("c", "2026-12-06", "bo@example.com", 30, { id: "d2", automatic: true }),
    order("d", "2026-12-07", "cy@example.com", 99, { id: "d1" }, { paymentStatus: "unpaid" }),
    order("e", "2026-12-07", "cy@example.com", 99, { id: "d1" }, { isTest: true }),
    order("f", "2026-11-02", "di@example.com", 20, { code: "hello" }),
  ];
  it("sums the paid, real orders each one was used on", () => {
    const r = discountResults([d1, d2], orders);
    expect(r.get("d1")).toMatchObject({ revenue: 120, given: 15, average: 40, newPeople: 2 });
    expect(r.get("d1")!.orders.map((o) => o.id)).toEqual(["b", "a", "f"]);
    expect(r.get("d2")).toMatchObject({ revenue: 30, newPeople: 1 });
  });
  it("tells a new code from a deleted one with the same name", () => expect(usedBy({ appliedDiscount: { id: "old", code: "HELLO" } }, d1)).toBe(false));
  it("compares with orders without a discount only when there are enough", () => {
    expect(averageWithout(orders)).toBeNull();
    expect(averageWithout(Array.from({ length: 5 }, (_, i) => order(`x${i}`, "2026-12-01", "z@example.com", 10 * (i + 1))))).toBe(30);
  });
  it("counts twelve weeks, this one last", () => {
    const w = discountWeeks(orders, money, "2026-12-07");
    expect(w.bars).toHaveLength(12);
    expect(w).toMatchObject({ revenue: 150, orders: 4, given: 20 });
    expect(w.bars[11].value).toBe(130);
  });
});

describe("discounts worth a look", () => {
  const now = "2026-12-10";
  const live = (id: string, more: any) => ({ id, code: id, isActive: true, createdAt: "2026-10-01T12:00:00Z", usageCount: 3, ...more });
  it("puts the soonest to end first and leaves single-use and paused codes alone", () => {
    expect(discountNudges([
      live("unused", { usageCount: 0 }), live("nearly", { usageCount: 9, usageLimit: 10 }), live("soon", { expiryDate: "2026-12-12" }), live("fine", {}),
      live("single", { usageCount: 0, usageLimit: 1 }), live("paused", { isActive: false, expiryDate: "2026-12-12" }), live("today", { expiryDate: now }),
    ], now)).toEqual([
      { id: "today", why: "ending", note: "Last day today" }, { id: "soon", why: "ending", note: "Ends in 2 days" },
      { id: "nearly", why: "nearly", note: "1 use left" }, { id: "unused", why: "unused", note: "Live for a month, not used yet" },
    ]);
  });
  it("offers one press that keeps it going", () => {
    expect(keepGoing(live("a", { expiryDate: "2026-12-12" }), now)).toMatchObject({ label: "Keep it a week longer", patch: { expiryDate: "2026-12-19" } });
    expect(keepGoing(live("a", { expiryDate: "2026-11-01" }), now)!.patch).toEqual({ expiryDate: "2026-12-24", isActive: true });
    expect(keepGoing(live("a", { usageCount: 40, usageLimit: 40 }), now)!.patch).toEqual({ usageLimit: 60 });
    expect(keepGoing(live("a", { usageCount: 1, usageLimit: 1 }), now)).toBeNull();
    expect(keepGoing(live("a", {}), now)).toBeNull();
  });
});
