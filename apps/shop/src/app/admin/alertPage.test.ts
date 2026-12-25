import { describe, expect, it } from "vitest";
import type { AdminAlert } from "./adminAlerts";
import { aboutAlert, areaStates, backWords } from "./alertPage";

const a = (id: string, action: AdminAlert["action"] = "orders", orderIds: string[] = []): AdminAlert => ({ id, tone: "warning", title: id, detail: "", orderIds, action });
const orders = [{ id: "o1", orderId: "1001", total: 40, customer: { name: "Ada" }, items: [{ id: "mug", title: "Mug", quantity: 1 }] }, { id: "o2", customer: { email: "b@example.com" }, items: [] }];
const state = (list: ReturnType<typeof areaStates>) => Object.fromEntries(list.map((x) => [x.id, x.state]));

describe("the Alerts page", () => {
  it("names the orders, emails and products an alert is about", () => {
    expect(aboutAlert(a("ship-late", "orders", ["o2", "gone", "o1"]), { orders }).map((r) => [r.title, r.note, r.orderId])).toEqual([["b@example.com", "o2", "o2"], ["Ada", "1001, Mug", "o1"]]);
    expect(aboutAlert(a("low-stock", "stock"), { low: [{ key: "k", bookId: "mug", title: "Mug", edition: "Green", stock: 0, state: "out" }] })[0]).toMatchObject({ title: "Mug, Green", note: "Sold out", bookId: "mug" });
    expect(aboutAlert(a("email-failed", "notifications"), { emails: [{ id: "e", to: "a@example.com", subject: "On its way", status: "failed", at: new Date().toISOString() }, { id: "f", to: "c@example.com", status: "sent", at: new Date().toISOString() }] })
      .map((r) => [r.title, r.note])).toEqual([["a@example.com", "On its way, didn't go through"]]);
    expect(aboutAlert(a("test-mode", "payments"), {})).toEqual([]);
  });
  it("never says an area is fine when it couldn't be read", () => {
    const s = state(areaStates([a("dispute", "order")], [a("low-stock", "stock")], ["your orders", "the email log"]));
    expect(s).toEqual({ payments: "look", orders: "unread", stock: "hidden", emails: "unread", backups: "good", website: "good" });
    expect(state(areaStates([a("shop-errors", "general")], [])).website).toBe("look");
    expect(areaStates([], [], [], true).some((x) => x.id === "stock")).toBe(false);
  });
  it("says the day a hidden alert comes back", () => {
    const now = new Date(2026, 11, 24, 12).getTime();
    expect(backWords(now + 864e5, now)).toBe("Back tomorrow");
    expect(backWords(now + 3 * 864e5, now)).toMatch(/^Back on \w+$/);
    expect(backWords(now + 7 * 864e5, now)).toMatch(/31/);
  });
});
