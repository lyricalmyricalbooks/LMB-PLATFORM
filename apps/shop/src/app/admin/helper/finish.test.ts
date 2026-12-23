// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, ask } = vi.hoisted(() => ({ api: {} as Record<string, any>, ask: vi.fn() }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../shopHelper", () => ({ shopActionsApi: { call: (...a: unknown[]) => ask(...a) } }));
vi.mock("../ordersCache", () => ({ invalidateOrders: vi.fn(), getOrdersCached: vi.fn() }));
vi.mock("./data", () => ({ helperData: { who: () => "owner" } }));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FINISHERS, type FinishCheck } from "./finish";
import { ask as askHelper, beforeThis, finishIt, finishLater, finishUndo, resetChat, useChat, type HelperMessage } from "./chat";

const address = { street: "1 Pine Street", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" };
const paid = (over = {}) => ({ id: "o1", paymentStatus: "paid", status: "processing", paymentMethod: "Stripe", total: 24, expectedAmountMinor: 2400, expectedCurrency: "CAD", customer: { name: "Ada", address }, items: [{ id: "a", title: "Candle", quantity: 1 }], operations: {}, ...over });
const calls: [string, ...unknown[]][] = [];
const record = (name: string, answer: unknown = {}) => { api[name] = vi.fn(async (...a: unknown[]) => { calls.push([name, ...a]); return answer; }); };
beforeEach(() => {
  resetChat(); calls.length = 0; ask.mockReset(); ask.mockResolvedValue({});
  for (const name of ["fulfillmentAction", "updateBook", "deleteBook", "updatePage", "updatePost", "deletePage", "deletePost"]) record(name);
  record("refundOrder", { status: "succeeded", provider: "stripe" });
  record("newsletterAdmin", { audience: 412 });
  api.getOrderById = async () => paid();
});
const yes = (c: FinishCheck) => (c as { yes: string }).yes;

describe("what a card can finish", () => {
  it("names the exact sum of a refund, and refuses more than is left", async () => {
    expect(yes(await FINISHERS.refund.check({ orderId: "o1", amount: null }))).toBe("Refund $24.00");
    const part = await FINISHERS.refund.check({ orderId: "o1", amount: 5 });
    expect(part).toMatchObject({ yes: "Refund $5.00" });
    expect((part as any).rows).toContainEqual(["The order", "Stays paid"]);
    api.getOrderById = async () => paid({ refundedAmountMinor: 2000 });
    expect(yes(await FINISHERS.refund.check({ orderId: "o1", amount: null }))).toBe("Refund $4.00");
    expect((await FINISHERS.refund.check({ orderId: "o1", amount: 5 })).stop).toContain("$4.00");
    api.getOrderById = async () => paid({ paymentStatus: "refunded" });
    expect((await FINISHERS.refund.check({ orderId: "o1", amount: null })).stop).toBeTruthy();
    api.getOrderById = async () => paid({ giftCardAmount: 10 });
    expect((await FINISHERS.refund.check({ orderId: "o1", amount: null })).stop).toContain("order's page");
  });
  it("refunds as the order's own window does: a part keeps the order, all of it doesn't restock", async () => {
    await FINISHERS.refund.run({ orderId: "o1", amount: 5, reason: "Customer request" });
    await FINISHERS.refund.run({ orderId: "o1", amount: 24, reason: "Customer request" });
    expect(calls).toEqual([
      ["refundOrder", "o1", { reason: "Customer request", restock: false, amountMinor: 500, restockLines: [] }],
      ["refundOrder", "o1", { reason: "Customer request", restock: false }],
    ]);
  });
  it("sends a parcel: shows the address, then checks, packs and marks it sent", async () => {
    const args = { orderId: "o1", carrier: "Canada Post", tracking: "7123456789012345" };
    const check: any = await FINISHERS.send.check(args);
    expect(check.rows[0][1]).toBe("Ada, 1 Pine Street, Toronto, ON, M6G 3H1, CA");
    await FINISHERS.send.run(args);
    expect(calls.map(([, , action]) => action)).toEqual(["review", "pack", "dispatch"]);
    expect(calls[2][3]).toMatchObject({ trackingCarrier: "Canada Post", trackingNumber: "7123456789012345" });
    expect((await FINISHERS.send.check({ ...args, tracking: "" })).stop).toContain("tracking number");
    api.getOrderById = async () => paid({ operations: { hold: "Waiting for a call" } });
    expect((await FINISHERS.send.check(args)).stop).toContain("Waiting for a call");
    api.getOrderById = async () => paid({ customerRequest: { type: "cancel", status: "open" } });
    expect((await FINISHERS.send.check(args)).stop).toContain("asked to cancel");
  });
  it("publishes a product that is ready, and puts it back as it was", async () => {
    api.getBook = async () => ({ id: "p", title: "Vase", status: "draft", productType: "general", photos: [{ url: "https://x.example/a.jpg" }], retailPrice: 20, description: "A vase", weight: "300 g" });
    expect(yes(await FINISHERS.publishProduct.check({ id: "p" }))).toBe("Publish it");
    await FINISHERS.publishProduct.run({ id: "p" });
    await FINISHERS.publishProduct.undo!({ id: "p", was: "archived" });
    expect(calls.map(([, , b]: any) => b.status)).toEqual(["published", "archived"]);
    api.getBook = async () => ({ id: "p", title: "Vase", status: "draft", photos: [] });
    expect((await FINISHERS.publishProduct.check({ id: "p" })).stop).toContain("photo");
  });
  it("says how many people a newsletter goes to, and never sends to nobody", async () => {
    expect(yes(await FINISHERS.sendNewsletter.check({}))).toBe("Send to 412 people");
    record("newsletterAdmin", { audience: 0 });
    expect((await FINISHERS.sendNewsletter.check({})).stop).toContain("no one");
  });
});

describe("the yes on the card", () => {
  const card = (over = {}) => ({ open: { title: "Refund on order 1010", tab: "orders/o1", rows: [["Order", "1010"]], finish: { run: "refund", args: { orderId: "o1", amount: null, reason: "Customer request" }, id: "f1", request: { action: "order.refund", order: "1010" }, ...over } } });
  const last = () => { let chat!: ReturnType<typeof useChat>; renderToStaticMarkup(createElement(() => { chat = useChat(); return null; })); return chat.messages.at(-1) as HelperMessage; };
  const shown = async () => { ask.mockResolvedValueOnce(card()); await askHelper("refund 1010"); return { id: last().id, check: await FINISHERS.refund.check(card().open.finish.args) as Extract<FinishCheck, { yes: string }> }; };

  it("writes the yes down, does it once, and says how it went", async () => {
    const { id, check } = await shown();
    await Promise.all([finishIt(id, -1, check), finishIt(id, -1, check)]);
    expect(calls).toHaveLength(1);
    expect(ask.mock.calls.slice(1).map(([b]) => [b.op, b.status])).toEqual([["finishStart", undefined], ["finishEnd", "done"]]);
    expect(last().open?.finish).toMatchObject({ status: "done", said: "$24.00 is on its way back to the customer." });
    await finishIt(id, -1, check);
    expect(calls).toHaveLength(1);
    expect(beforeThis([last()])[0].got).toMatch(/^Done, the owner said yes: Refund on order 1010/);
  });
  it("does nothing when the order changed, or the shop won't take the yes", async () => {
    const one = await shown();
    api.getOrderById = async () => paid({ refundedAmountMinor: 500 });
    await finishIt(one.id, -1, one.check);
    expect(last().open?.finish).toMatchObject({ status: "failed" });
    api.getOrderById = async () => paid();
    const two = await shown();
    ask.mockRejectedValueOnce(new Error("Only the owner can say yes to this (refunds)."));
    await finishIt(two.id, -1, two.check);
    expect(last().open?.finish?.said).toContain("Nothing was done. Only the owner");
    expect(calls).toHaveLength(0);
  });
  it("never offers the same press again after a failure", async () => {
    const { id, check } = await shown();
    api.refundOrder = vi.fn(async () => { throw new Error("The connection dropped."); });
    await finishIt(id, -1, check); await finishIt(id, -1, check);
    expect(api.refundOrder).toHaveBeenCalledTimes(1);
    expect(last().open?.finish).toMatchObject({ status: "failed" });
    expect(ask).toHaveBeenLastCalledWith({ op: "finishEnd", id: "f1", status: "failed" });
  });
  it("a card cut off halfway says it may have gone through", async () => {
    const { id, check } = await shown();
    api.refundOrder = () => new Promise(() => {});
    void finishIt(id, -1, check);
    await vi.waitFor(() => expect(last().open?.finish?.busy).toBe("run"));
    resetChat(false);
    expect((await (async () => { ask.mockResolvedValue({ items: [] }); const { readNotices } = await import("./chat"); readNotices(); return last(); })()).open?.finish).toMatchObject({ status: "unsure", busy: undefined });
  });
  it("turns down without a trace, and undoes only what can be undone", async () => {
    const { id } = await shown();
    await finishUndo(id, -1);
    finishLater(id, -1);
    expect(last().open?.finish?.status).toBe("dismissed");
    expect(calls).toHaveLength(0);
  });
});
