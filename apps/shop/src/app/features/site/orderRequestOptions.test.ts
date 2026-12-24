import { describe, expect, it } from "vitest";
import { cancellationUpdate, requestTimeline, accountRequestLine, requestOptions } from "./orderRequestRules";

const now = Date.parse("2026-11-10T12:00:00Z");
const delivered = { paymentStatus: "paid", status: "delivered", fulfillmentStatus: "delivered", deliveredAt: "2026-11-01T12:00:00Z", items: [{ id: "tee", quantity: 1 }] };

describe("the order page's requests", () => {
  it("offers cancel before shipping, and never a return while returns are off", () => {
    expect(requestOptions({ paymentStatus: "paid", status: "paid" }, null, now)).toEqual({ cancel: true, return: false });
    expect(requestOptions(delivered, null, now)).toEqual({ cancel: false, return: false });
    expect(requestOptions(delivered, { enabled: false, windowDays: 30 }, now)).toEqual({ cancel: false, return: false });
  });
  it("offers a return after delivery while the press's window is open", () => {
    expect(requestOptions(delivered, { enabled: true, windowDays: 30 }, now)).toEqual({ cancel: false, return: true });
    expect(requestOptions(delivered, { enabled: true, windowDays: 5 }, now)).toEqual({ cancel: false, return: false });
    expect(requestOptions({ ...delivered, paymentStatus: "refunded" }, { enabled: true, windowDays: 30 }, now)).toEqual({ cancel: false, return: false });
  });
});

describe("the account's request line", () => {
  const on = { enabled: true, windowDays: 30 };
  it("offers a return from the account only while the shop takes returns", () => {
    expect(accountRequestLine(delivered, null, now)).toBeNull();
    const line = accountRequestLine(delivered, on, now);
    expect(line).toMatchObject({ kind: "ask", cancel: false, return: true });
    expect(line && line.kind === "ask" && line.deadline).toBeTruthy();
    expect(accountRequestLine({ paymentStatus: "paid", status: "paid" }, null, now)).toEqual({ kind: "ask", cancel: true, return: false, deadline: null });
  });
  it("shows a request already sent, and how a return is going", () => {
    expect(accountRequestLine({ ...delivered, customerRequest: { status: "open", type: "return" } }, on, now)).toEqual({ kind: "open", key: "trackReqOpenReturn" });
    expect(accountRequestLine({ ...delivered, returnProgress: { state: "received" } }, on, now)).toEqual({ kind: "progress", key: "trackReturn_received" });
  });
});

it("distinguishes exchanges from refunds on account and tracking records", () => {
  const returnProgress = { state: "completed" };
  for (const order of [{ returnProgress, exchanges: [{ lines: [] }] }, { returnProgress: { ...returnProgress, exchanged: true } }]) {
    expect(accountRequestLine(order)).toEqual({ kind: "progress", key: "trackReturn_exchanged" });
  }
  expect(accountRequestLine({ returnProgress })?.kind).toBe("progress");
  expect(accountRequestLine({ returnProgress })).toMatchObject({ key: "trackReturn_completed" });
});

it("distinguishes a review from actual cancellation and keeps later returns available", () => {
  const customerRequest = { type: "cancel", status: "handled", createdAt: "2026-03-01", handledAt: "2026-03-02" };
  const order = { customerRequest, status: "paid" };
  expect(cancellationUpdate(order)).toBe("trackReqReviewed");
  expect(accountRequestLine(order)?.kind).toBe("ask");
  expect(accountRequestLine({ ...order, status: "cancelled" })).toEqual({ kind: "progress", key: "trackReqCancelled" });
  expect(requestTimeline(order).map(e => e.key)).toEqual(["trackReqSubmitted", "trackReqHandled"]);
  expect(cancellationUpdate({ ...order, returnProgress: { state: "received" } })).toBeNull();
});

it("orders return milestones and skips missing or malformed dates", () => {
  expect(requestTimeline({ returnProgress: { state: "inspected", approvedAt: "bad", receivedAt: "2026-02-01", updatedAt: "2026-02-03" } }).map(e => e.key))
    .toEqual(["trackReturnHistory_received", "trackReturnHistory_inspected"]);
});

it("hides cancellation after the first parcel but not after buying a label", () => {
  const order = { paymentStatus: "paid", trackingNumber: "printed" };
  expect(requestOptions(order).cancel).toBe(true);
  expect(accountRequestLine({ ...order, partShipments: [{ lines: [{ line: 0, quantity: 1 }] }] })).toBeNull();
});

it("offers no cancelling once the shop switched it off (Settings › Customer accounts)", () => {
  const paid = { paymentStatus: "paid", status: "paid" };
  expect(requestOptions(paid, null, undefined, { askCancel: false })).toEqual({ cancel: false, return: false });
  expect(accountRequestLine(paid, null, undefined, { askCancel: false })).toBeNull();
  expect(requestOptions(paid, null, undefined, {}).cancel).toBe(true);
});
