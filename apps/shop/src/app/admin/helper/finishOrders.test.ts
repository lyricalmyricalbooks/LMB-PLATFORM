import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, reviews, messages } = vi.hoisted(() => ({ api: {} as Record<string, any>, reviews: {} as Record<string, any>, messages: {} as Record<string, any> }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: reviews }));
vi.mock("../messagesApi", () => ({ messagesData: messages }));
vi.mock("../ordersCache", () => ({ invalidateOrders: vi.fn(), getOrdersCached: async () => [{ paymentStatus: "paid", createdAt: "2026-03-02", customer: { email: "ada@example.com" }, items: [{ id: "mug" }] }] }));

import { canUndo, FINISHERS } from "./finish";
import { inspectionFor, stepsTo } from "./finishOrders";
import { returnRevision } from "../../../shared/returnReview";

const address = { street: "1 Pine Street", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" };
const make = (over = {}): any => ({ id: "o1", paymentStatus: "paid", status: "processing", paymentMethod: "Stripe", total: 24, expectedAmountMinor: 2400, expectedCurrency: "CAD", customer: { name: "Ada", email: "ada@example.com", address }, items: [{ id: "mug", title: "Mug", quantity: 2, price: 12 }], operations: {}, ...over });
let order: any;
const calls: unknown[][] = [];
beforeEach(() => {
  calls.length = 0; order = make();
  api.getOrderById = async () => structuredClone(order);
  for (const name of ["markOrderPaid", "cancelUnpaidOrder", "restockRefundedOrder", "manageReturn", "decideReviewPhotos"]) api[name] = async (...a: unknown[]) => { calls.push([name, ...a]); return {}; };
  api.archiveOrders = async (ids: string[], away: boolean) => { calls.push(["archiveOrders", ids, away]); return { changed: ids.length, failed: [] }; };
  api.refundOrder = async (...a: unknown[]) => { calls.push(["refundOrder", ...a]); return { status: "succeeded" }; };
  api.fulfillmentAction = async (_id: string, action: string, payload: any) => {
    calls.push([action, payload]);
    if (action === "pack") { order.operations.packed = payload.packingKey; order.fulfillmentStatus = "processing"; }
    if (action === "local_transition") order.fulfillmentStatus = stepsTo(order, "collected")?.[0] || stepsTo(order, "delivered")?.[0];
  };
  for (const name of ["setStatus", "remove", "setReply", "setFeatured"]) reviews[name] = async (...a: unknown[]) => { calls.push([name, ...a]); };
  reviews.contactsFor = async () => ({ r1: "ada@example.com" });
  messages.setStatus = async (...a: unknown[]) => { calls.push(["message", ...a]); };
});
const id = { orderId: "o1" };
const yes = async (run: string, args: any) => ((await FINISHERS[run].check(args)) as any).yes;
const stop = async (run: string, args: any) => (await FINISHERS[run].check(args)).stop;

describe("orders after they come in", () => {
  it("marks paid only what was paid by hand, naming the sum", async () => {
    expect(await stop("markPaid", id)).toContain("paid by hand");
    order = make({ paymentStatus: "unpaid", paymentMethod: "E-transfer" });
    expect(await yes("markPaid", id)).toBe("I have the $24.00");
    order = make({ paymentStatus: "unpaid", paymentMethod: "Stripe" });
    expect(await stop("markPaid", id)).toBeTruthy();
  });
  it("cancels only what nobody paid", async () => {
    expect(await stop("cancelOrder", id)).toContain("refund");
    order = make({ paymentStatus: "unpaid" });
    expect(await yes("cancelOrder", id)).toBe("Cancel this order");
  });
  it("walks a pick-up through every step in between", async () => {
    order = make({ fulfillmentSelection: { method: "pickup" } });
    expect(await yes("handOver", { ...id, to: "collected" })).toBe("They have it");
    await FINISHERS.handOver.run({ ...id, to: "collected" });
    expect(calls.map(([name]) => name)).toEqual(["pack", "local_transition", "local_transition"]);
    expect(calls.slice(1).map(([, p]: any) => p.expectedStatus)).toEqual(["processing", "ready_for_pickup"]);
    expect(await stop("handOver", { ...id, to: "ready_for_pickup" })).toContain("can't go back");
    order = make({ fulfillmentSelection: { method: "pickup" }, operations: { hold: "Waiting" } });
    expect(await stop("handOver", { ...id, to: "collected" })).toContain("on hold");
  });
  it("won't change the number of a label bought here", async () => {
    order = make({ fulfillmentStatus: "shipped", labelUrl: "https://example.com/label" });
    expect(await stop("changeTracking", { ...id, carrier: "UPS", tracking: "1Z" })).toContain("label");
  });
  it("puts orders away and back", async () => {
    await FINISHERS.archiveOrders.run({ ids: ["a", "b"], away: true });
    await FINISHERS.archiveOrders.undo!({ ids: ["a", "b"], away: true });
    expect(calls).toEqual([["archiveOrders", ["a", "b"], true], ["archiveOrders", ["a", "b"], false]]);
  });
});

describe("returns", () => {
  const back = (state: string, returnCase = {}) => make({ fulfillmentStatus: "delivered", customerRequest: { type: "return", status: "open", message: "Too small", items: [{ index: 0, quantity: 1 }] }, returnProgress: { state }, operations: { returnCase: { state, ...returnCase } } });
  it("answers with the page's own revision, and shows the customer's words only here", async () => {
    order = back("requested");
    expect((await FINISHERS.answerReturn.check({ ...id, to: "approved" }) as any).rows).toContainEqual(["They wrote", "Too small"]);
    await FINISHERS.answerReturn.run({ ...id, to: "approved", words: "Send it back" });
    expect(calls[0]).toEqual(["manageReturn", "o1", "approved", { instructions: "Send it back", returnRevision: returnRevision(order, order.operations.returnCase) }]);
    expect(await stop("refundReturn", id)).toContain("moved on");
  });
  it("counts what they said they'd send, and refunds that much", async () => {
    order = back("received");
    expect(inspectionFor(order, "resellable")).toEqual([{ index: 0, id: "mug", variantId: null, ordered: 2, quantity: 1, condition: "resellable", restockQuantity: 1 }]);
    order = back("inspected", { inspection: inspectionFor(order, "damaged") });
    expect(await yes("refundReturn", id)).toBe("Refund $12.00");
    await FINISHERS.refundReturn.run(id);
    expect(calls[0]).toMatchObject(["refundOrder", "o1", { amountMinor: 1200, restock: true, reason: "Customer return (partial)" }]);
  });
});

describe("reviews and messages", () => {
  const review = { id: "r1", bookId: "mug", authorName: "Ada", rating: 5, body: "Lovely", status: "pending", createdAt: "2026-04-01" };
  const args = { to: "approved", reviews: [{ id: "r1", was: "pending" }] };
  beforeEach(() => { reviews.byIds = async () => [review]; });
  it("shows the words first, marks a real buyer, and can put it back", async () => {
    expect((await FINISHERS.decideReviews.check(args) as any).rows[0]).toEqual(["Ada, 5 ★", "Lovely"]);
    await FINISHERS.decideReviews.run(args);
    expect(calls[0]).toEqual(["setStatus", "r1", "approved", expect.objectContaining({ verified: true })]);
    await FINISHERS.decideReviews.undo!(args);
    expect(calls[1]).toEqual(["setStatus", "r1", "pending", {}]);
    reviews.byIds = async () => [{ ...review, status: "rejected" }];
    expect(await stop("decideReviews", args)).toContain("in the meantime");
  });
  it("offers no Undo for a delete", () => {
    expect(canUndo({ run: "decideReviews", args: { ...args, to: "delete" } })).toBe(false);
    expect(canUndo({ run: "decideReviews", args })).toBe(true);
    expect(canUndo({ run: "refund", args: {} })).toBe(false);
  });
  it("puts each message back as it was", async () => {
    await FINISHERS.archiveMessages.undo!({ messages: [{ id: "m1", was: "replied" }] });
    expect(calls).toEqual([["message", "m1", "replied"]]);
  });
});
