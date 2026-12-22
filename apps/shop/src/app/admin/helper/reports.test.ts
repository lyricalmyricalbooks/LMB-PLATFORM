import { describe, expect, it } from "vitest";
import { lastWeek, ordersReport, priceListCsv, restockReport, salePlan, weekReport } from "./reports";

const NOW = new Date("2026-12-22T15:00:00Z"); // a Tuesday
const ago = (days: number) => new Date(NOW.getTime() - days * 86400000).toISOString();
const book = (id: string, over = {}) => ({ id, title: id, status: "published", retailPrice: 20, trackInventory: true, stockLevel: 10, createdAt: ago(300), ...over }) as any;
const order = (id: string, days: number, over = {}) => ({ id, orderId: id, createdAt: ago(days), paidAt: ago(days), paymentStatus: "paid", fulfillmentStatus: "unfulfilled", total: 20, items: [{ id: "mug", title: "mug", quantity: 1, price: 20 }], customer: { name: "Ada Lovelace", email: "ada@example.com", address: { street: "12 Queen St", city: "Toronto", state: "ON", zip: "M5V 2A1", country: "CA" } }, ...over }) as any;
const row = (title: string, over = {}) => ({ title, onHand: 1, weeksLeft: 0.5, sold30: 7, suggested: 24, ...over }) as any;

describe("the helper's ready-made reports", () => {
  it("lists what to reorder, ready to copy", () => {
    const r = restockReport([row("Vase"), row("Candle", { onHand: 0, weeksLeft: 0, suggested: 19 }), row("Mug", { suggested: 0 })], { reorderTab: "reorder" });
    expect(r.copy).toBe("24 x Vase\n19 x Candle");
    expect(r.groups[0].rows[0].detail).toBe("1 left, under a week at this pace. Sold 7 in 30 days.");
    expect(r.groups[0].rows[1].detail).toMatch(/^Sold out\. /);
    expect(restockReport([]).copy).toBeUndefined();
  });

  it("puts each order in one place only, with a next step and no customer details", () => {
    const r = ordersReport([order("1", 1), order("2", 4), order("3", 5, { customer: { name: "Ada", address: { street: "1 A St", city: "Toronto", state: "ON", zip: "M5V", country: "CA" } } }), order("4", 3, { fulfillmentStatus: "delivered", status: "completed" })], NOW.getTime());
    const open = r.groups.flatMap((g) => g.rows.map((x) => x.open));
    expect(open).toHaveLength(new Set(open).size);
    expect(r.groups[0]).toMatchObject({ heading: "Sort out first", rows: [{ open: "orders/3" }] });
    expect(open).not.toContain("orders/4");
    expect(JSON.stringify(r)).not.toMatch(/Ada|Queen|@/);
    expect(ordersReport([], NOW.getTime()).title).toBe("No orders need you");
  });

  it("reads Monday to Sunday, also when today is Monday or Sunday", () => {
    expect(lastWeek(NOW)).toEqual({ startKey: "2026-12-14", endKey: "2026-12-20", prevStartKey: "2026-12-07", prevEndKey: "2026-12-13" });
    expect(lastWeek(new Date("2026-12-21T15:00:00Z")).startKey).toBe("2026-12-14");
    expect(lastWeek(new Date("2026-12-20T15:00:00Z")).startKey).toBe("2026-12-07");
  });

  it("counts only last week's real sales", () => {
    const r = weekReport({ orders: [order("1", 1), order("2", 4), order("3", 5, { isTest: true }), order("4", 10)], books: [book("mug"), book("print")], reorder: [], now: NOW });
    expect(r.groups[0].rows[0].title).toBe("1 order");
    expect(r.groups.find((g) => g.heading === "What stalled")!.rows.map((x) => x.title)).toEqual(["print"]);
    expect(weekReport({ orders: [], books: [], reorder: [], now: NOW }).groups[0].rows[0].title).toBe("No sales last week");
  });

  it("plans a sale only on what stalled, from Friday over two weekends", () => {
    const plan = salePlan([order("1", 3)], [book("mug"), book("print"), book("new", { createdAt: ago(20) }), book("onsale", { isOnSale: true }), book("free", { retailPrice: 0 })], NOW)!;
    expect(plan.request).toEqual({ action: "sale.start", productIds: ["print"], percentOff: 30, startsAt: "2026-12-25", endsAt: "2027-01-03" });
    expect(plan.why).toContain("Nothing starts until you say yes");
    expect(salePlan([order("1", 3)], [book("mug")], NOW)).toBeNull();
  });

  it("writes a price list as a file a spreadsheet can't run", () => {
    expect(priceListCsv([{ name: '=HYPERLINK("x")', sku: "", price: "4.50", description: 'A "good", one' }])).toBe('"Title","Item code","Price","Description"\n"\'=HYPERLINK(""x"")","","4.50","A ""good"", one"');
  });
});

describe("a price list in the import window", () => {
  it("reads as new products with their item codes", async () => {
    const { planImport } = await import("../catalogImport");
    const plan: any = planImport(priceListCsv([{ name: "Taper", sku: "BT-2", price: "4.50", description: "Wax." }, { name: "Snuffer", sku: "", price: "", description: "" }]), [], []);
    expect(plan.rows.map((r: any) => r.action)).toEqual(["create", "create"]);
    expect(JSON.stringify(plan.rows[0])).toContain("BT-2");
  });
});
