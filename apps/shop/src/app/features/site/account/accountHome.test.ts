// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/customerAsk", () => ({ customerAsk: vi.fn() }));
const { accountSuggestions, reviewAsk } = await import("./accountHome");
const { dueLine } = await import("./accountRules");

const books = ["pot", "mug", "bowl", "vase", "tray"].map((id) => ({ id, title: id, status: "published", price: 20, categories: ["table"] }));
const order = (extra: any, ...ids: string[]) => ({ paymentStatus: "paid", status: "completed", fulfillmentStatus: "delivered", items: ids.map((id) => ({ id })), ...extra });

describe("what the account asks and suggests", () => {
  it("asks about the newest thing that arrived and has no review yet", () => {
    const orders = [order({ fulfillmentStatus: "shipped" }, "bowl"), order({}, "pot", "mug"), order({}, "vase")];
    expect(reviewAsk(orders, books, [])?.id).toBe("pot");
    expect(reviewAsk(orders, books, ["pot", "mug"])?.id).toBe("vase");
    expect(reviewAsk(orders, books, ["pot", "mug", "vase"])).toBeNull();
  });
  it("never asks about a cancelled order or something the shop stopped selling", () => {
    expect(reviewAsk([order({ status: "cancelled" }, "pot"), order({}, "gone")], books, [])).toBeNull();
    expect(reviewAsk([order({}, "pot")], [{ ...books[0], status: "draft" }], [])).toBeNull();
  });
  it("suggests from the last order, never what they have or saved", () => {
    expect(accountSuggestions([order({}, "pot")], books, ["mug"]).map((b) => b.id)).toEqual(["bowl", "vase", "tray"]);
    expect(accountSuggestions([], books, [])).toEqual([]);
  });
  it("says when an invoice is late", () => {
    const copy = (key: string) => key;
    const now = new Date("2026-12-24T12:00:00Z");
    expect(dueLine("2026-12-20T12:00:00Z", copy, now)).toBe("accountTradeLate");
    expect(dueLine("2027-01-20T12:00:00Z", copy, now)).toBe("accountTradeDue");
  });
});
