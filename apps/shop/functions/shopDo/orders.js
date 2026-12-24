// The helper and orders (overnight round, step 10, 23 December 2026). It finds an order and says where it stands
// (shopLookups "orders"), keeps a private note on it, and opens it filled in for what only a person may finish: giving
// money back and telling the customer it was sent. It never sees who ordered.
"use strict";
const { refuse, text, given, listed, money, idFrom, lineAt } = require("./common");

const SENT = ["shipped", "out_for_delivery", "delivered", "collected"];
const CARRIERS = ["Canada Post", "Chit Chats", "UPS", "FedEx", "USPS", "DHL", "Purolator"];
const REASONS = ["Customer request", "Damaged in transit", "Out of stock", "Wrong item sent", "Duplicate order"];
const numberOf = (id, order) => text(order.orderId || id, 60);
const itemsOf = (order) => (Array.isArray(order.items) ? order.items : []).map((i) => `${Number(i.quantity) || 1} × ${text(i.title, 120)}${i.variantName ? `, ${text(i.variantName, 60)}` : ""}`);

/** One order by the number the owner reads on it, or by its id. */
async function findOrder(ctx, wanted) {
  const said = text(wanted, 80).replace(/^#/, "");
  if (!said) refuse("Say which order: its number is at the top of its page.");
  // "my last order": the newest one. The card shows its number, so the owner sees which before saying yes.
  if (/^(the |my )?(latest|last|newest|most recent)( order| one)?$/i.test(said)) {
    const [newest] = (await ctx.get(ctx.db.collection("orders").orderBy("createdAt", "desc").limit(20))).docs.filter((d) => d.data().isTest !== true);
    return newest ? { id: newest.id, order: newest.data() } : refuse("There are no orders yet.");
  }
  for (const number of [...new Set([said, said.toUpperCase()])]) {
    const found = (await ctx.get(ctx.db.collection("orders").where("orderId", "==", number).limit(2))).docs;
    if (found.length === 1) return { id: found[0].id, order: found[0].data() };
  }
  const direct = /^[A-Za-z0-9_-]{1,128}$/.test(said) ? await ctx.get(ctx.db.collection("orders").doc(said)) : null;
  if (direct?.exists) return { id: direct.id || said, order: direct.data() };
  // "1042" for LM-1042: only when one recent order ends that way.
  if (/\d{3,}$/.test(said)) {
    const recent = (await ctx.get(ctx.db.collection("orders").orderBy("createdAt", "desc").limit(500))).docs.filter((d) => String(d.data().orderId || "").toUpperCase().endsWith(said.toUpperCase()));
    if (recent.length === 1) return { id: recent[0].id, order: recent[0].data() };
    if (recent.length > 1) refuse(`More than one order ends in ${said}. Give the whole number.`);
  }
  return refuse(`There's no order ${said}.`);
}

async function note(ctx, request) {
  const { id, order } = await findOrder(ctx, request.order);
  const words = text(request.note, 2000);
  if (!words) refuse("Say what the note should be.");
  const path = `order-operations/${id}`, entry = `helper-${idFrom("note", id, words)}`;
  const { data } = await ctx.read(path);
  const number = numberOf(id, order);
  if ((Array.isArray(data.activity) ? data.activity : []).some((a) => a?.id === entry)) refuse(`Order ${number} has that note already.`);
  return { number, lines: [lineAt(path, data, ["activity", `#${entry}`], { id: entry, type: "note", message: words, createdAt: ctx.now.toISOString() }, { on: `Order ${number}`, label: "Private note", show: { from: "Not there", to: words } })] };
}

async function refundOpen(ctx, request) {
  const { id, order } = await findOrder(ctx, request.order);
  const number = numberOf(id, order);
  if (order.source === "import") refuse(`Order ${number} was brought over from your old shop, so it can't be refunded here.`);
  if (order.marketplace?.place) refuse(`Order ${number} was paid on ${order.paymentMethod}, so refund it there. It shows here a few minutes later.`);
  if (order.paymentStatus === "refunded") refuse(`Order ${number} was already refunded.`);
  if (order.paymentStatus !== "paid") refuse(`Order ${number} isn't paid, so there's nothing to give back.`);
  const amount = given(request.amount) ? money(request.amount, "Give the amount as a number.") : null;
  if (amount !== null && !(amount > 0)) refuse("Give an amount above 0, or leave it out to refund everything.");
  if (amount !== null && Number(order.total) > 0 && !given(order.checkoutCurrency) && amount > Number(order.total)) refuse(`Order ${number} came to $${order.total}, so $${amount} is too much.`);
  const said = text(request.reason, 300);
  const reason = REASONS.find((r) => r.toLowerCase() === said.toLowerCase()) || (said ? "Other" : "Customer request");
  return {
    tab: `orders/${id}`, title: `Refund on order ${number}`, button: "Open the refund", hint: "Nothing is given back until you press Refund there.",
    prefill: { [`order-${id}`]: { refund: { amount: amount === null ? "" : String(amount), reason, other: reason === "Other" ? said : "" } } },
    finish: { run: "refund", args: { orderId: id, amount, reason: reason === "Other" ? `Other: ${said}` : reason } },
    rows: [["Order", number], ["Items", listed(itemsOf(order))], ["Give back", amount === null ? "Everything" : `$${amount}`], ["Reason", said || reason]],
  };
}

async function sendOpen(ctx, request) {
  const { id, order } = await findOrder(ctx, request.order);
  const number = numberOf(id, order);
  if (order.paymentStatus !== "paid") refuse(`Order ${number} isn't paid, so it shouldn't be sent yet.`);
  if (order.status === "cancelled") refuse(`Order ${number} was cancelled.`);
  if (SENT.includes(order.fulfillmentStatus)) refuse(`Order ${number} was already sent.`);
  const tracking = text(request.tracking, 100), said = text(request.carrier, 80);
  const carrier = CARRIERS.find((c) => c.toLowerCase() === said.toLowerCase()) || said;
  return {
    tab: `orders/${id}`, title: `Send order ${number}`, button: "Open the order", hint: "The customer is told when you mark it sent there.",
    prefill: { [`order-${id}`]: { send: { tracking, carrier } } },
    finish: { run: "send", args: { orderId: id, tracking, carrier } },
    rows: [["Order", number], ["Pack", listed(itemsOf(order), 12)], ...(carrier ? [["Carrier", carrier]] : []), ...(tracking ? [["Tracking number", tracking]] : [])],
  };
}

/** What is in it is worked out here; who ordered is read and shown in the owner's browser (helper/showPeople.ts). */
async function show(ctx, request) {
  const { id, order } = await findOrder(ctx, request.order);
  return { tab: `orders/${id}`, title: `Order ${numberOf(id, order)}`, button: "Open the order", prefill: {}, finish: { run: "showOrder", args: { orderId: id } }, rows: [["Items", listed(itemsOf(order), 12)]] };
}

module.exports = {
  actions: {
    "order.note": { kind: "order", ai: "order (its number, or \"latest\"), note: keep a private note on an order; the customer never sees it", plan: note, summary: (p) => `Add a private note to order ${p.number}` },
  },
  opens: {
    "order.show": { kind: "handle", ai: "order (its number, or \"latest\"): show the owner one whole order, with who it is for and where it goes (\"show me my latest order\", \"who ordered 1042?\")", plan: show },
    "order.refund": { kind: "refund", ai: "order (its number, or \"latest\"), amount? (leave out for all of it), reason?: open an order's refund filled in; the owner presses Refund", plan: refundOpen },
    "order.send": { kind: "send", ai: "order (its number, or \"latest\"), carrier?, tracking?: an order went out or is going out: open it ready to pack and mark as sent; the owner finishes it", plan: sendOpen },
  },
  findOrder, numberOf, itemsOf, CARRIERS, SENT,
};
