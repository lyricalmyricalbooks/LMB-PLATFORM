import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
const { world, saved } = vi.hoisted(() => ({ world: { orders: [] as any[], books: [] as any[] }, saved: vi.fn() }));
vi.mock("@stockroom/download.js", () => ({ downloadCsv: saved }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => world.orders, invalidateOrders: () => {} }));
vi.mock("../api", () => ({ adminApi: { getAllBooks: async () => world.books, getSettings: async () => ({}), getFirstWeek: async () => ({}), getDiscounts: async () => [{ code: "TEN", type: "percentage", value: 10, usageCount: 3, isActive: true }, { title: "automatic" }], getGiftCards: async () => [], listCustomerNotes: async () => [], getMarketingConsent: async () => ({ subscribed: new Set(["ada@example.com"]), optedOutHashes: null }) } }));
vi.mock("./data", () => ({ helperData: { reorder: async () => [] } }));
vi.mock("../stockroom/stockroomData", async (real) => ({ ...(await real<object>()), stockroomApi: { load: async () => ({ books: [], states: {}, taxCenter: { businessExpenses: [{ id: 1, desc: "Tape", cat: "Other", currency: "CAD", amount: 8, origAmount: 8, fxRate: 1, baseAmount: 8, date: "2026-12-01" }] } }) } }));
vi.mock("../stockroom/moneyRecords", async () => ({ loadMoneyRecords: async () => (await import("../stockroom/stockroomData")).stockroomApi.load() }));
import { downloadFile, FILES } from "./downloads";

const server = createRequire(import.meta.url)("../../../../functions/shopDo/downloads.js") as { FILES: Record<string, string[]>; opens: Record<string, any> };
const get = async (what: string, period = "") => { const args = server.opens["file.download"].plan({ now: Date.now() }, { what, period }).finish.args; return { saw: (await downloadFile.check(args)) as any, run: () => downloadFile.run(args, "x") }; };
const order = (id: string, createdAt: string, over = {}) => ({ id, orderId: id, createdAt, paymentStatus: "paid", total: 40, subtotal: 40, items: [{ bookId: "m", title: "Mug", quantity: 1, price: 40 }], customer: { name: "Ada", email: "ada@example.com" }, ...over });
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-12-22T15:00:00Z"), toFake: ["Date"] }); saved.mockClear(); world.books = [{ id: "m", title: "Mug", retailPrice: 40, trackInventory: true, stockLevel: 3, status: "published" }]; world.orders = [order("LM-1", "2026-11-03T15:00:00Z"), order("LM-2", "2026-12-03T15:00:00Z"), order("LM-3", "2026-11-04T15:00:00Z", { isTest: true })]; });

describe("any list or report as a file", () => {
  it("has a file for every name the server offers, and says what is in it first", async () => {
    expect([...Object.keys(FILES), "tax_pack"].sort()).toEqual(Object.keys(server.FILES).sort());
    for (const what of Object.keys(server.FILES)) { const { saw } = await get(what); expect([what, !!(saw.yes || saw.stop)]).toEqual([what, true]); expect(JSON.stringify(saw)).not.toMatch(/undefined|NaN/); }
    expect(saved).not.toHaveBeenCalled();
  });
  it("gives one month of orders, without test ones", async () => {
    const { saw, run } = await get("orders", "2026-11");
    expect(saw.rows[0]).toEqual(["In it", "1 order"]);
    await run();
    expect(saved.mock.calls[0][1]).toBe("orders-2026-11.csv"); expect(saved.mock.calls[0][0]).toContain("LM-1"); expect(saved.mock.calls[0][0]).not.toMatch(/LM-2|LM-3/);
  });
  it("says so instead of saving an empty file", async () => {
    expect((await get("orders", "2025")).saw.stop).toBe("There are no orders to put in it.");
    expect((await get("gift_cards")).saw.stop).toBeTruthy();
  });
  it("lists codes and customers, with who takes the newsletter", async () => {
    await (await get("codes")).run(); expect(saved.mock.calls[0][0]).toContain('"TEN"'); expect(saved.mock.calls[0][0].split("\n")).toHaveLength(2);
    await (await get("customers")).run(); expect(saved.mock.calls[1][0]).toMatch(/ada@example\.com.*"Yes"/);
  });
});
