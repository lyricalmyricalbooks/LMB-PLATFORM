// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {}, firestore: {} }));
vi.mock("../ordersStore", () => ({ loadOrderBooks: async () => [] }));
import { cleanTradeRules } from "../../../shared/tradeRules";
import { TradeAccounts } from "./TradeAccounts";
import { tradeApi } from "./tradeApi";
import { formOf, minimumWords, readRules, shownTrade, standing, tradeBars, tradeRows, type TradeShop } from "./tradeView";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const money = (m: number) => `$${m / 100}`;
const shop = (id: string, more: Partial<TradeShop> = {}): TradeShop => ({ id, name: id.split("@")[0], status: "approved", createdAt: "2026-06-01T12:00:00Z", ...more });
let made = 0;
const order = (stockistId: string, total: number, more: Record<string, unknown> = {}) => ({ id: `o${made += 1}`, stockistId, total, subtotal: total, createdAt: "2026-12-10T12:00:00Z", paymentStatus: "paid", status: "paid", ...more });

describe("what the page works out", () => {
  const shops = [shop("a@x.example"), shop("b@x.example", { terms: 30 }), shop("c@x.example", { status: "asked" })];
  const orders = [
    order("a@x.example", 100), order("a@x.example", 50, { status: "cancelled" }),
    order("b@x.example", 300, { invoice: { number: "1", days: 30, dueAt: "2026-12-18T12:00:00Z", paidAt: null } }),
    order("b@x.example", 80, { createdAt: "2026-11-02T12:00:00Z" }), order("gone@x.example", 999),
  ];
  const rows = tradeRows(shops, orders, NOW);
  it("adds up each shop, leaves out called-off orders, and puts the one that buys most first", () => {
    expect(rows.map((r) => [r.name, r.orders, r.minor, r.owedMinor, r.lateDays])).toEqual([["b", 2, 38000, 30000, 6], ["a", 1, 10000, 0, 0], ["c", 0, 0, 0, 0]]);
    expect(standing(rows[0], money)).toEqual({ text: "Invoice 6 days late", warn: true });
    expect(standing(rows[1], money).text).toMatch(/^1 order, last on December/);
  });
  it("keeps shops that asked out of the main list, and finds by name or email", () => {
    expect(shownTrade(rows, "shops", "").map((r) => r.name)).toEqual(["b", "a"]);
    expect(shownTrade(rows, "asked", "").map((r) => r.name)).toEqual(["c"]);
    expect(shownTrade(rows, "owes", "").map((r) => r.name)).toEqual(["b"]);
    expect(shownTrade(rows, "shops", "A@X").map((r) => r.name)).toEqual(["a"]);
  });
  it("counts only shops on the list in the bars", () => {
    expect(tradeBars(rows, orders, money, new Date(NOW)).map((b) => b.value)).toEqual([0, 0, 0, 0, 8000, 40000]);
  });
  it("says the smallest order in words", () => {
    const words = (minFirst: number, minNext: number) => minimumWords(cleanTradeRules({ minFirst, minNext }), money);
    expect(words(0, 0).big).toBe("None");
    expect(words(250, 100)).toEqual({ big: "$250", note: "The first time. Then $100." });
    expect(words(250, 0).note).toBe("The first time. Then any amount.");
    expect(words(0, 100).note).toBe("From the second order on.");
  });
  it("points at a step that saves nothing instead of dropping it, and keeps good rules as typed", () => {
    const form = formOf(cleanTradeRules({ percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }], minFirst: 250, asks: true }));
    expect(readRules(form)).toEqual({ problems: {}, rules: { percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }], minFirst: 250, minNext: 0, asks: true } });
    expect(readRules({ ...form, steps: [{ minQty: "1", percentOff: "40" }, form.steps[1]] }).problems).toEqual({ qty0: "More than 1", off0: "More than 40" });
    expect(readRules({ ...form, percentOff: "ninety" }).problems.percentOff).toBeTruthy();
  });
});

describe("the page", () => {
  let root: Root;
  let el: HTMLElement;
  const button = (name: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === name)!;
  const click = async (name: string) => { await act(async () => { button(name).click(); }); };
  beforeEach(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; el = document.body.appendChild(document.createElement("div")); root = createRoot(el); });
  afterEach(async () => { await act(async () => root.unmount()); el.remove(); vi.restoreAllMocks(); });
  const open = async (shops: TradeShop[]) => {
    vi.spyOn(tradeApi, "load").mockResolvedValue({ shops, orders: [], rules: cleanTradeRules({ percentOff: 40 }), more: false });
    await act(async () => { root.render(<TradeAccounts onOpenCustomer={() => {}} />); });
  };
  it("opens on the shops that asked when nobody is in yet, and a yes approves them, then emails them", async () => {
    const saved = vi.spyOn(tradeApi, "saveShop").mockResolvedValue();
    const welcome = vi.spyOn(tradeApi, "welcome").mockResolvedValue({ sent: true });
    await open([shop("c@x.example", { status: "asked", note: "A small shop by the water" })]);
    await click("Answer");
    expect(document.body.textContent).toContain("A small shop by the water");
    await click("Say yes");
    expect(saved).toHaveBeenCalledWith("c@x.example", { name: "c", terms: 0, status: "approved" });
    expect(welcome).toHaveBeenCalledWith("c@x.example");
  });
  it("won't add a shop without a name and an email", async () => {
    const saved = vi.spyOn(tradeApi, "saveShop").mockResolvedValue();
    await open([]);
    await click("Add a shop");
    await click("Add this shop");
    expect(document.body.textContent).toContain("Give the shop a name");
    expect(document.body.textContent).toContain("Type their full email address");
    expect(saved).not.toHaveBeenCalled();
  });
});
