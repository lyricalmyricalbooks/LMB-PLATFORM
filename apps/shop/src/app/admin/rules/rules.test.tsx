// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {}, firestore: {} }));
const seen = vi.hoisted(() => ({ orders: [] as any[], books: [] as any[] }));
vi.mock("../ordersStore", () => ({ refreshOrdersCache: async () => seen.orders, loadOrderBooks: async () => seen.books, ACTION_QUEUES: ["Needs attention", "Ready to pack", "Ready to ship"] }));
import { cleanOwnerRules, NO_RULES } from "../../../shared/ownerRules";
import { RuleReminder } from "./RuleReminder";
import { RulesSettings } from "./RulesSettings";
import { rulesApi } from "./rulesApi";
import { caughtBy, caughtTitle, nth, tileNote } from "./rulesView";

const NOW = Date.parse("2026-12-24T15:00:00Z"), none = { month: "", counts: {} };
const order = (id: string, day: string, more: any = {}) => ({ id, orderId: id, paidAt: `${day}T15:00:00Z`, createdAt: `${day}T15:00:00Z`, paymentStatus: "paid", status: "paid", total: 50, items: [{ id: "b", title: "Mug", quantity: 1 }], customer: { name: "Ada", email: "ada@example.com", address: { street: "1 High St", city: "Halifax", state: "NS", zip: "B3H 1A1", country: "Canada" } }, ...more });

describe("what each tile says", () => {
  const orders = [order("1", "2026-11-02"), order("2", "2026-12-01"), order("3", "2026-12-20", { total: 400 }), order("t", "2026-12-21", { isTest: true, total: 900 }), order("4", "2026-12-23", { customer: { name: "Kit", email: "kit@example.com", address: { country: "France" } } })];
  const ids = (id: any) => caughtBy(id, NO_RULES, orders, [], NOW, "CA").orders.map((o) => o.id);
  it("finds this month's orders, counting the ones before it", () => {
    expect([ids("big"), ids("first"), ids("regular"), ids("abroad")]).toEqual([["3"], ["4"], ["3"], ["4"]]);
  });
  it("lists what has waited as long as the rule says, oldest first", () => {
    expect(caughtBy("late", cleanOwnerRules({ late: { days: 4 } }), orders, [], NOW, "CA").orders.map((o) => o.id)).toEqual(["1", "2", "3"]);
  });
  it("says what would have happened while off, and what did happen while on", () => {
    const caught = caughtBy("big", NO_RULES, orders, [], NOW, "CA");
    expect(tileNote("big", NO_RULES, none, caught, NOW)).toBe("Would have happened once this month");
    const on = cleanOwnerRules({ big: { on: true } });
    expect(tileNote("big", on, { month: "2026-12", counts: { big: 4 } }, caught, NOW)).toBe("4 times this month");
    expect(tileNote("big", on, { month: "2026-11", counts: { big: 4 } }, caught, NOW)).toBe("Not yet this month");
    expect(caughtTitle("first", caught)).toBe("This month it's 1 person");
  });
  it("counts in words", () => expect([2, 3, 11, 12, 21, 32].map(nth)).toEqual(["second", "third", "11th", "12th", "21st", "32nd"]));
});

describe("the page", () => {
  let box: HTMLDivElement, root: Root;
  const api = { ...rulesApi };
  const render = async (node: any) => { await act(async () => { root.render(node); }); await act(async () => {}); };
  const press = async (label: string) => { const b = [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") || x.textContent) === label)!; await act(async () => { b.click(); }); };
  beforeEach(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; box = document.createElement("div"); document.body.append(box); root = createRoot(box); });
  afterEach(async () => { await act(async () => root.unmount()); box.remove(); Object.assign(rulesApi, api); });

  it("starts with every rule off, and a switch saves only its own rule", async () => {
    const saved: any[] = [];
    Object.assign(rulesApi, { load: async () => ({ rules: cleanOwnerRules(null), runs: none }), save: async (r: any) => { saved.push(r); } });
    await render(<RulesSettings />);
    expect(box.querySelectorAll('[role="switch"][aria-checked="false"]')).toHaveLength(6);
    await press("Orders going abroad");
    expect(saved).toEqual([{ ...NO_RULES, abroad: { on: true } }]);
  });
  it("puts the switch back when saving fails", async () => {
    Object.assign(rulesApi, { load: async () => ({ rules: cleanOwnerRules(null), runs: none }), save: async () => { throw new Error("offline"); } });
    await render(<RulesSettings />);
    await press("Big orders");
    expect(box.querySelectorAll('[role="switch"][aria-checked="true"]')).toHaveLength(0);
  });
  it("won't save an empty box", async () => {
    Object.assign(rulesApi, { load: async () => ({ rules: cleanOwnerRules(null), runs: none }) });
    await render(<RulesSettings />);
    await press("Change: Big orders");
    const amount = document.querySelector<HTMLInputElement>('input[aria-label="Amount"]')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(amount, ""); amount.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(document.body.textContent).toContain("Enter an amount above zero.");
    expect([...document.querySelectorAll("button")].find((b) => b.textContent === "Turn on")!.disabled).toBe(true);
  });
  it("shows an order's reminder until it is ticked off", async () => {
    const done: any[] = [];
    Object.assign(rulesApi, { remind: async (...a: any[]) => { done.push(a); } });
    await render(<RuleReminder order={{ id: "o1", operations: { todo: { text: "Add a card" } } }} onChanged={() => done.push("again")} />);
    await press(" Done");
    expect(done).toEqual([["o1", true], "again"]);
    await render(<RuleReminder order={{ id: "o1", operations: { todo: { text: "Add a card", doneAt: "x" } } }} onChanged={() => {}} />);
    expect(box.textContent).toBe("");
  });
});
