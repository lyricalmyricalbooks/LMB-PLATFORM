// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {}, firestore: {} }));
import { adminApi } from "../api";
import { ChangeNote } from "./ChangeNote";
import { ChangeOrder } from "./ChangeOrder";
import { changeApi, ChangeRefused } from "./changeApi";
import { askOf, canChangeOrder, changeSentence, choicesFor, emptyDraft, openPlace } from "./changeView";
const { changeProblem } = createRequire(import.meta.url)("../../../../functions/orderEdits.js");

const order = (more: any = {}): any => ({
  id: "o1", orderId: "1164", total: 38, status: "paid", paymentStatus: "paid", fulfillmentStatus: "unfulfilled", stripePaymentIntentId: "pi_1", createdAt: "2026-12-20T12:00:00Z", customer: { name: "Dana Example", email: "dana@example.com" },
  items: [{ id: "jam", title: "Jam", quantity: 2, price: 11 }, { id: "tea", title: "Tea", quantity: 1, price: 16 }], ...more,
});
const books = [{ id: "coffee", title: "Coffee", status: "published", retailPrice: 18, trackInventory: true, stockLevel: 3 }, { id: "candle", title: "Candle", status: "published", retailPrice: 20, trackInventory: true, stockLevel: 0 }, { id: "draft", title: "Draft coffee", status: "draft", retailPrice: 9 }];

describe("what the page works out", () => {
  it("offers a change on exactly the orders the server takes one on", () => {
    const cases: any[] = [{}, { source: "import" }, { shipsWith: "x" }, { isTest: true }, { isTest: true, sandboxPayment: true }, { paymentStatus: "unpaid", status: "pending_payment" }, { status: "cancelled" }, { status: "refunded", paymentStatus: "refunded" },
      { invoice: { number: "1", paidAt: null } }, { invoice: { number: "1", paidAt: "2026-12-21" } }, { refundRequest: { at: 1 } }, { customerRequest: { status: "open" } }, { customerRequest: { status: "closed" } }, { disputeStatus: "needs_response" }, { disputeStatus: "won" },
      { labelUrl: "https://label.example" }, { trackingNumber: "T1" }, { partShipments: [{}] }, { fulfillmentStatus: "shipped" }, { fulfillmentStatus: "delivered" }, { fulfillmentStatus: "ready_for_pickup" }, { fulfillmentStatus: "packed" }];
    for (const c of cases) expect([c, canChangeOrder(order(c))]).toEqual([c, changeProblem(order(c)) === null]);
    expect(canChangeOrder(order({ changes: [{ state: "working" }] }))).toBe(false);
  });
  it("asks for nothing until something differs from the order", () => {
    expect(askOf(order(), emptyDraft(), 0)).toBeNull();
    expect(askOf(order(), { ...emptyDraft(), counts: { 0: 2 } }, 0)).toBeNull();
    expect(askOf(order(), { ...emptyDraft(), counts: { 0: 1, 1: 1 } }, 300)).toEqual({ lines: [{ index: 0, quantity: 1 }], added: [], takeOffMinor: 300 });
  });
  it("puts the next product in the place of the one taken off", () => {
    expect(openPlace(order(), emptyDraft())).toBeNull();
    expect(openPlace(order(), { ...emptyDraft(), counts: { 1: 0 } })).toBe(1);
  });
  it("finds products on sale by part of a name and marks sold out ones", () => {
    expect(choicesFor(books, "cof").map((c) => [c.title, c.price, c.soldOut])).toEqual([["Coffee", 18, false]]);
    expect(choicesFor(books, "can")[0].soldOut).toBe(true);
  });
  it("says a change in words", () => {
    const o = order({ partialRestockedItems: [{ index: 1, quantity: 1 }] });
    expect(changeSentence(o, { off: [{ index: 1, quantity: 1 }], on: [] }, [{ id: "coffee", title: "Coffee", quantity: 1 }, { id: "jam", title: "Jam", quantity: 1 }])).toBe("Coffee instead of Tea and 1 more Jam.");
    expect(changeSentence(order(), { off: [{ index: 0, quantity: 1 }], on: [] })).toBe("1 fewer Jam.");
    expect(changeSentence(order(), { off: [], on: [], takeOffMinor: 300 })).toBe("Some money off.");
  });
});

describe("on screen", () => {
  let root: Root, box: HTMLElement;
  const text = () => box.textContent || "";
  const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim() === name)!;
  const press = (name: string) => act(async () => { button(name).click(); });
  const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(400); });
  const show = (el: any) => act(async () => { root.render(el); });
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    box = document.body.appendChild(document.createElement("div")); root = createRoot(box);
    vi.spyOn(adminApi, "getAllBooks").mockResolvedValue(books as any);
  });
  afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.restoreAllMocks(); vi.useRealTimers(); });
  const total = (netMinor: number) => ({ offMinor: 0, takeOffMinor: 0, onMinor: 0, netMinor, paidMinor: 3800, newTotalMinor: 3800 + netMinor, currency: "CAD" });

  it("shows what is owed and saves with a link, once, for that amount", async () => {
    vi.spyOn(changeApi, "preview").mockResolvedValue(total(1100));
    const save = vi.spyOn(changeApi, "save").mockResolvedValue({ changeId: "c", addedOrderId: "a", netMinor: 1100 });
    const saved = vi.fn();
    await show(<ChangeOrder order={order()} books={{}} onClose={() => {}} onSaved={saved} />);
    expect(text()).toContain("Nothing changed yet");
    await press("One more Jam"); await settle();
    expect(text()).toContain("Dana still owes");
    await press("Save and send the link");
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][1]).toMatchObject({ lines: [{ index: 0, quantity: 3 }], netMinor: 1100, settle: "link" });
    expect(save.mock.calls[0][1]).not.toHaveProperty("refundTo");
    expect(saved).toHaveBeenCalled();
  });
  it("after a lost connection tries the same change again under the same id", async () => {
    vi.spyOn(changeApi, "preview").mockResolvedValue(total(-1100));
    const save = vi.spyOn(changeApi, "save").mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ changeId: "c", addedOrderId: null, netMinor: -1100 });
    await show(<ChangeOrder order={order()} books={{}} onClose={() => {}} onSaved={() => {}} />);
    await press("One fewer Jam"); await settle();
    const go = [...box.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Save and refund"))!;
    await act(async () => { go.click(); });
    expect(text()).toContain("it won't be saved twice");
    expect(text()).not.toContain("Failed to fetch");
    await act(async () => { go.click(); });
    expect(save.mock.calls[1][1].changeId).toBe(save.mock.calls[0][1].changeId);
    expect(save.mock.calls[1][1]).toMatchObject({ refundTo: "original", netMinor: -1100 });
  });
  it("shows the server's reason when a change can't be made, with nothing to press", async () => {
    vi.spyOn(changeApi, "preview").mockRejectedValue(new ChangeRefused("Only 3 left."));
    await show(<ChangeOrder order={order()} books={{}} onClose={() => {}} onSaved={() => {}} />);
    await press("One more Jam"); await settle();
    expect(text()).toContain("Only 3 left.");
    expect([...box.querySelectorAll("button")].some((b) => b.textContent?.startsWith("Save"))).toBe(false);
  });
  it("leaves a note while the difference is owed, and none once it is paid", async () => {
    const o = order({ changes: [{ id: "c1", at: new Date().toISOString(), state: "done", off: [], on: [{ id: "jam", quantity: 1 }], offMinor: 0, takeOffMinor: 0, netMinor: 1100, settle: "link", addedOrderId: "a" }] });
    const added = { id: "a", source: "payment_link", paymentStatus: "unpaid", status: "pending_payment", items: [{ id: "jam", title: "Jam", quantity: 1 }], paymentLink: { expiresAt: new Date(Date.now() + 864e5).toISOString() } };
    const read = vi.spyOn(adminApi, "getOrderById").mockResolvedValue(added as any);
    await show(<ChangeNote order={o} books={{}} onChanged={() => {}} />);
    expect(text()).toContain("Dana has the link. You can pack now or wait.");
    read.mockResolvedValue({ ...added, paymentStatus: "paid", status: "paid" } as any);
    await show(<ChangeNote order={{ ...o, updatedAt: "later" }} books={{}} onChanged={() => {}} />);
    expect(text()).toBe("");
  });
  it("finishes a change that stopped halfway", async () => {
    const finish = vi.spyOn(changeApi, "finish").mockResolvedValue({ changeId: "c1", addedOrderId: null, netMinor: 0 });
    const changed = vi.fn();
    await show(<ChangeNote order={order({ changes: [{ id: "c1", state: "working", off: [], on: [], netMinor: -500 }] })} books={{}} onChanged={changed} />);
    await press("Finish it");
    expect(finish).toHaveBeenCalledWith("o1"); expect(changed).toHaveBeenCalled();
  });
});
