// The helper and what happens to an order after it comes in (step 3 of "the Helper does everything", 23 December 2026):
// money that came another way, holding, handing over, tracking, emails, returns. Each is a card the owner says yes to,
// carried out by the order page's own functions in their browser (admin/helper/finishOrders.ts), which check again.
// It never sees who ordered or what they wrote.
"use strict";
const { refuse, text, given, listed, yes, several } = require("./common");
const { findOrder, itemsOf, numberOf, CARRIERS, SENT, opens: { "order.send": sending } } = require("./orders");

const WHICH = "order (its number, or \"latest\")";
const paid = (order, number) => { if (order.paymentStatus !== "paid") refuse(`Order ${number} isn't paid.`); if (order.status === "cancelled") refuse(`Order ${number} was cancelled.`); };
const sent = (order) => SENT.includes(order.fulfillmentStatus) || order.status === "completed";
const method = (order) => (["pickup", "local_delivery"].includes(order.fulfillmentSelection?.method) ? order.fulfillmentSelection.method : "shipping");

/** One order's card: `make(order, number, request, ctx)` refuses or answers { title, run, args?, rows?, button? }. */
const onOrder = (make) => async (ctx, request) => {
  const { id, order } = await findOrder(ctx, request.order), number = numberOf(id, order);
  const plan = await make(order, number, request, ctx, id);
  return {
    tab: `orders/${id}`, title: plan.title, button: "Open the order", prefill: {},
    finish: { run: plan.run, args: { orderId: id, ...(plan.args || {}) } },
    rows: [["Order", number], ...(plan.items === false ? [] : [["Items", listed(itemsOf(order))]]), ...(plan.rows || [])],
  };
};

const markPaid = onOrder((order, number) => {
  if (["paid", "refunded", "refund_pending"].includes(order.paymentStatus)) refuse(`Order ${number} is already ${order.paymentStatus === "paid" ? "paid" : "refunded"}.`);
  if (order.status === "cancelled") refuse(`Order ${number} was cancelled.`);
  return { title: `Mark order ${number} paid`, run: "markPaid", rows: [["Came to", `$${order.total}`]] };
});

const cancel = onOrder((order, number) => {
  if (order.status === "cancelled") refuse(`Order ${number} was already cancelled.`);
  if (order.paymentStatus === "paid") refuse(`Order ${number} is paid. To cancel it, ask me to refund it.`);
  return { title: `Cancel order ${number}`, run: "cancelOrder" };
});

const hold = onOrder((order, number, request) => {
  paid(order, number);
  if (sent(order)) refuse(`Order ${number} was already sent.`);
  const reason = text(request.reason, 500) || "Asked to wait";
  return { title: `Put order ${number} on hold`, run: "holdOrder", args: { reason }, rows: [["Why", reason]] };
});

const release = onOrder(async (order, number, request, ctx, id) => {
  paid(order, number);
  if (!(await ctx.read(`order-operations/${id}`)).data.hold) refuse(`Order ${number} isn't on hold.`);
  return { title: `Take order ${number} off hold`, run: "releaseOrder" };
});

async function archive(ctx, request) {
  const back = given(request.back) && yes(request.back), rows = [];
  for (const wanted of several(request.orders || request.order).slice(0, 20)) {
    const { id, order } = await findOrder(ctx, wanted), number = numberOf(id, order);
    if (!!order.archivedAt === !back) refuse(`Order ${number} is ${back ? "not put away" : "already put away"}.`);
    rows.push({ id, number });
  }
  if (!rows.length) refuse("Say which order: its number is at the top of its page.");
  const [only] = rows, one = rows.length === 1;
  return {
    tab: one ? `orders/${only.id}` : "orders", title: `${back ? "Bring back" : "Put away"} ${one ? `order ${only.number}` : `${rows.length} orders`}`, button: one ? "Open the order" : "Open Orders", prefill: {},
    finish: { run: "archiveOrders", args: { ids: rows.map((r) => r.id), away: !back } },
    rows: [[one ? "Order" : "Orders", listed(rows.map((r) => r.number), 20)]],
  };
}

// What the owner says, and what the order becomes.
const HANDED = { ready: "Ready", collected: "Collected", out_for_delivery: "Out for delivery", delivered: "Delivered" };
const handed = onOrder((order, number, request) => {
  paid(order, number);
  const to = text(request.to, 30).toLowerCase().replace(/[\s-]+/g, "_"), how = method(order), now = order.fulfillmentStatus || "";
  if (!Object.hasOwn(HANDED, to)) refuse("Say if it's ready, collected, out for delivery or delivered.");
  if (how === "shipping" && ["ready", "collected"].includes(to)) refuse(`Order ${number} goes by post, so it's sent, not collected.`);
  if (how === "shipping" && !["shipped", "out_for_delivery"].includes(now)) refuse(`Order ${number} hasn't been sent yet.`);
  if (how === "pickup" && ["out_for_delivery", "delivered"].includes(to)) refuse(`Order ${number} is for pick-up, so it's collected, not delivered.`);
  if (how === "local_delivery" && to === "collected") refuse(`Order ${number} is delivered, not collected.`);
  const target = to === "ready" ? (how === "pickup" ? "ready_for_pickup" : "ready_for_delivery") : to;
  if (now === target) refuse(`Order ${number} is already ${HANDED[to].toLowerCase()}.`);
  if (["collected", "delivered"].includes(now)) refuse(`Order ${number} is already ${now}.`);
  return { title: `Order ${number}: ${HANDED[to].toLowerCase()}`, run: "handOver", args: { to: target } };
});

const newTracking = onOrder((order, number, request) => {
  paid(order, number);
  if (order.fulfillmentStatus !== "shipped" && order.fulfillmentStatus !== "out_for_delivery") refuse(`Order ${number} isn't on its way, so there's no tracking to change.`);
  const said = text(request.carrier, 80), trackingNumber = text(request.tracking, 100);
  if (!trackingNumber) refuse("What is the right tracking number?");
  const carrier = CARRIERS.find((c) => c.toLowerCase() === said.toLowerCase()) || said || text(order.trackingCarrier, 80);
  if (!carrier) refuse("Which carrier is it with?");
  return { title: `Correct the tracking on order ${number}`, run: "changeTracking", args: { carrier, tracking: trackingNumber }, items: false, rows: [["Now", [order.trackingCarrier, order.trackingNumber].filter(Boolean).join(", ") || "None"], ["After", `${carrier}, ${trackingNumber}`]] };
});

/** Tracking for a parcel not marked as sent yet: marking it sent is what puts it on, and that needs a yes to sending. */
async function tracking(ctx, request) {
  const { order } = await findOrder(ctx, request.order);
  if (sent(order) || order.paymentStatus !== "paid") return newTracking(ctx, request);
  const plan = await sending.plan(ctx, request);
  return { ...plan, finish: { ...plan.finish, also: [sending.kind] } };
}

const resend = onOrder((order, number, request) => {
  paid(order, number);
  const which = /ship|track|sent|way/i.test(text(request.which, 40)) ? "shipping" : "confirmation";
  if (which === "shipping" && !order.trackingNumber) refuse(`Order ${number} has no tracking yet, so there's no shipping email to send again.`);
  return { title: `Send the ${which === "shipping" ? "shipping email" : "order confirmation"} for ${number} again`, run: "resendEmail", args: { which } };
});

const restock = onOrder((order, number) => {
  if (!["refunded", "refund_pending"].includes(order.paymentStatus)) refuse(`Order ${number} wasn't refunded. Ask me to refund it first.`);
  if (order.inventoryRestockedAt) refuse(`The items on order ${number} are already back in stock.`);
  return { title: `Put the items on order ${number} back in stock`, run: "restockOrder" };
});

const early = onOrder((order, number) => { paid(order, number); if (sent(order)) refuse(`Order ${number} was already sent.`); return { title: `Order ${number} can go now, before its release day`, run: "releaseEarly" }; });
const fine = onOrder((order, number) => {
  if (order.review?.status !== "needs_review") refuse(`Order ${number} has no payment to look at.`);
  return { title: `The payment on order ${number} looks fine`, run: "clearReview", rows: [["Came to", `$${order.total}`]] };
});

/** A return the customer asked for, and where it stands. */
const RETURN = { requested: "Waiting for your answer", approved: "Waiting for the parcel", received: "The parcel is here", inspected: "Checked, not refunded yet" };
const onReturn = (steps, refusal, make) => onOrder((order, number, request, ctx, id) => {
  if (order.customerRequest?.type !== "return" || order.customerRequest.status !== "open") refuse(`Nobody has a return open on order ${number}.`);
  const state = order.returnProgress?.state || "requested";
  if (!steps.includes(state)) refuse(`The return on order ${number}: ${(RETURN[state] || "finished").replace(/^./, (c) => c.toLowerCase())}. ${refusal}`);
  const plan = make(order, number, request, ctx, id);
  return { ...plan, rows: [["Now", RETURN[state]], ...(plan.rows || [])] };
});
const APPROVED = "Please send the items back in the condition they arrived in, with your order number in the parcel. We'll refund you once we've checked them.";
const DECLINED = "We're sorry, we can't take this one back. Write to us if you have a question.";

const answerReturn = onReturn(["requested"], "It was already answered.", (order, number, request) => {
  const agreed = yes(request.agree, "Should I say yes or no to the return?"), words = text(request.words, 3000) || (agreed ? APPROVED : DECLINED);
  return { title: `${agreed ? "Accept" : "Turn down"} the return on order ${number}`, run: "answerReturn", args: { to: agreed ? "approved" : "rejected", words }, rows: [["The customer reads", words]] };
});
const receivedReturn = onReturn(["approved"], "Only an accepted return can arrive.", (order, number) => ({ title: `The return on order ${number} is here`, run: "receiveReturn" }));
const CONDITION = { good: "resellable", damaged: "damaged" };
const checkedReturn = onReturn(["received"], "Say when the parcel is here first.", (order, number, request) => {
  const said = text(request.condition, 20).toLowerCase();
  if (!Object.hasOwn(CONDITION, said)) refuse("Did everything come back good or damaged? If it's a mix, check it on the order's page.");
  return { title: `Everything came back ${said} on order ${number}`, run: "checkReturn", args: { condition: CONDITION[said] }, rows: [["Stock", said === "good" ? "Goes back on sale when you refund it" : "Stays out"]] };
});
const refundReturn = onReturn(["inspected"], "Check what came back first.", (order, number) => ({ title: `Refund the return on order ${number}`, run: "refundReturn" }));
const closeReturn = onReturn(["requested", "approved", "received", "inspected"], "", (order, number) => ({ title: `Close the return on order ${number} without a refund`, run: "closeReturn" }));

const orders = (ai, plan) => ({ kind: "handle", ai, plan });
module.exports = {
  actions: {},
  opens: {
    "order.paid": { kind: "refund", ai: `${WHICH}: mark an order paid that was paid by hand (cash, e-transfer, bank)`, plan: markPaid },
    "order.cancel": orders(`${WHICH}: cancel an order nobody paid. A paid one is refunded instead`, cancel),
    "order.hold": orders(`${WHICH}, reason?: keep an order from being sent for now`, hold),
    "order.release": orders(`${WHICH}: take an order off hold`, release),
    "order.archive": orders("orders (their numbers), back? (\"yes\" brings them back): put finished orders away, out of the list", archive),
    "order.handed": orders(`${WHICH}, to (ready, collected, out_for_delivery or delivered): move a pick-up, a local delivery or a parcel already sent along. A bare number with ready, collected or delivered (\"1042 was delivered\") is this`, handed),
    "order.tracking": orders(`${WHICH}, tracking, carrier?: correct the tracking of a parcel already sent. When it only just went out, use order.send`, tracking),
    "order.email_again": { kind: "send", ai: `${WHICH}, which (confirmation or shipping): send the customer that email again`, plan: resend },
    "order.restock": orders(`${WHICH}: put the items of a refunded order back in stock (\"put what was on order 1042 back\")`, restock),
    "order.release_early": orders(`${WHICH}: a pre-order whose stock is here, to pack before its release day`, early),
    "order.payment_fine": orders(`${WHICH}: the owner checked a payment flagged as risky and it is fine`, fine),
    "return.answer": orders(`${WHICH}, agree ("yes" or "no"), words? (what the customer is told): answer a request to return something`, answerReturn),
    "return.arrived": orders(`${WHICH}: the returned parcel is here`, receivedReturn),
    "return.checked": orders(`${WHICH}, condition (good or damaged, for all of it): what came back`, checkedReturn),
    "return.refund": { kind: "refund", ai: `${WHICH}: give the money back for a return that was checked`, plan: refundReturn },
    "return.close": orders(`${WHICH}: end a return with no refund`, closeReturn),
  },
};
