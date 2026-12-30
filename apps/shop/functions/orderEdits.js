// Changing a paid order (Orders › an order › Change order): fewer copies, something swapped, something added, a little
// money off, and what the customer owes or gets back for it. Action `changeOrder`, ops "preview", "save", "finish" and
// "callOff" (what was being added is dropped and its money goes back).
//
// The paid order itself is never rewritten: its lines, total and tax are what the customer paid that day, and the books,
// the stockroom and the tax reports read them. A change is made of the steps the shop already has:
//
//   what comes off     a partial refund of the order (copies back on the shelf). When something else goes on, that money
//                      is a store credit (a gift card nobody is emailed) that pays its part of the added order.
//   what goes on       a second order that ships with the first (`shipsWith`, paymentLinks.js), priced by priceOrder.
//   what is left       the customer pays it from the added order's link, or it goes back to them.
//
// orders/{id}.changes keeps what was asked, so the page can show it and a save that stopped halfway can be finished:
//   { id, at, actor, state: "working" | "done", off: [{ index, quantity }], on: [{ id, variantId, quantity, price }],
//     takeOffMinor, offMinor, onMinor, netMinor, settle, refundTo, addedOrderId?, creditId? }   (shop currency, cents)
// Every step has a fixed id made from the change's, so finishing twice never pays, refunds or restocks twice.
const crypto = require("crypto");
const { isPhysicalItem } = require("./shared/localFulfillment");
const { chargedOf, refundedSoFar, refundableOf } = require("./partialRefund");
const { addOnParentProblem, cleanLinkInput, LinkInputError } = require("./paymentLinks");
const { newGiftCardCode, giftCardId, last4 } = require("./giftCards");

const SETTLE = ["link", "paid", "forgive"];
const REFUND_TO = ["original", "credit", "self"];
const DISPUTE_CLOSED = ["won", "lost", "warning_closed", "closed", "charge_refunded", "prevented"];
const LINK_DAYS = 14;
// A card can't take less than this; a smaller difference is let go.
const SMALLEST_CARD_MINOR = 50;

class ChangeError extends Error { constructor(message, status = 400, code = "") { super(message); this.status = status; this.code = code; } }
const cents = value => Math.round((Number(value) || 0) * 100);
const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
const sameProduct = (a, b) => a.id === b.id && (a.variantId || null) === (b.variantId || null);

/** Why this order can't be changed now, in the owner's words, or null. */
function changeProblem(order) {
  if (!order) return "This order can't be found.";
  if (order.source === "import") return "This order came from your old shop as history, so it can't be changed here.";
  if (order.shipsWith) return "This order was added to another one. Change the first order instead.";
  if (order.invoice && !order.invoice.paidAt) return "This order is on an invoice that isn't paid yet. Settle the invoice first.";
  // A practice payment on a test shop is a paid order there; a made-up test order is not.
  const problem = addOnParentProblem(order.isTest && order.sandboxPayment ? { ...order, isTest: false } : order);
  if (problem) return /test/i.test(problem) ? "Test orders can't be changed." : /left/.test(problem) ? "This order has already left. Make a new order, or refund part of it." : "Only a paid order that is still open can be changed.";
  if (order.refundRequest) return "A refund is being made on this order. Try again when it's done.";
  if (order.customerRequest?.status === "open") return "Answer the customer's request on this order first.";
  if (order.disputeStatus && !DISPUTE_CLOSED.includes(String(order.disputeStatus))) return "The customer's bank is looking at this payment, so the order can't be changed.";
  if (order.fulfillmentStatus && ["ready_for_pickup", "ready_for_delivery"].includes(order.fulfillmentStatus)) return "This order is ready and waiting. Put it back to packing before changing it.";
  if (order.labelUrl || order.trackingNumber || (Array.isArray(order.partShipments) && order.partShipments.length)) return "This order has a label or has partly left. Make a new order, or refund part of it.";
  return null;
}

/** Copies still on each line, after what earlier changes and refunds took off. */
function copiesLeft(order) {
  const gone = new Map();
  for (const row of Array.isArray(order.partialRestockedItems) ? order.partialRestockedItems : []) {
    if (row && Number.isInteger(row.index)) gone.set(row.index, (gone.get(row.index) || 0) + (Number(row.quantity) || 0));
  }
  return (order.items || []).map((item, index) => Math.max(0, Math.floor(Number(item?.quantity) || 0) - (gone.get(index) || 0)));
}

/** What was asked, checked against the order: copies coming off by line, and products going on. */
function readChange(order, body) {
  const items = Array.isArray(order.items) ? order.items : [];
  const left = copiesLeft(order);
  const rows = Array.isArray(body?.lines) ? body.lines : [];
  const adds = Array.isArray(body?.added) ? body.added : [];
  if (rows.length > 100 || adds.length > 50) throw new ChangeError("That's too many products for one change.");
  const off = [], on = [], seen = new Set();
  const put = line => {
    const same = on.find(other => sameProduct(other, line));
    if (same) same.quantity += line.quantity; else on.push(line);
  };
  for (const row of rows) {
    const index = Number(row?.index), quantity = Number(row?.quantity), item = items[index];
    if (!Number.isInteger(index) || !item || seen.has(index)) throw new ChangeError("This order changed while you were looking. Reload it and try again.", 409);
    seen.add(index);
    if (!whole(quantity, 99)) throw new ChangeError("Each quantity must be a whole number up to 99.");
    if (quantity === left[index]) continue;
    if (item.giftCard === true || !isPhysicalItem(item)) throw new ChangeError(`"${item.title || item.id}" was sent by email, so it can't be changed here. Refund it instead.`);
    if (quantity < left[index]) off.push({ index, quantity: left[index] - quantity });
    else if ((item.addOns || []).length || item.components?.length || item.promoGift) throw new ChangeError(`Use Add a product to add more of "${item.title || item.id}".`);
    else put({ id: item.id, variantId: item.variantId || null, quantity: quantity - left[index], price: Number(item.price) || 0 });
  }
  for (const row of adds) {
    if (!row || typeof row.id !== "string" || !row.id || !whole(Number(row.quantity), 99) || Number(row.quantity) < 1) throw new ChangeError("One of the added products can't be found. Remove it and add it again.");
    put({ id: row.id, variantId: row.variantId || null, quantity: Number(row.quantity), price: null });
  }
  if (on.some(line => line.quantity > 99)) throw new ChangeError("Each quantity must be a whole number up to 99.");
  const takeOffMinor = body?.takeOffMinor == null ? 0 : Number(body.takeOffMinor);
  if (!whole(takeOffMinor, 10000000)) throw new ChangeError("Enter the amount to take off.");
  if (!off.length && !on.length && !takeOffMinor) throw new ChangeError("Nothing has changed yet.", 400, "nothing");
  return { off, on, takeOffMinor };
}

/**
 * What the copies coming off were worth to this customer, in cents: their price, less their share of the order's
 * discount, plus the tax that was charged on them. `taxOf(items, discount, shipping)` works the order's tax out for fewer items; it
 * is used as a share of the tax the order really paid, so a rate changed since then changes nothing.
 */
async function worthOf(order, off, taxOf) {
  const items = order.items || [], left = copiesLeft(order);
  const priced = item => (item?.promoGift === true || item?.giftCard === true ? 0 : cents(item?.price));
  const value = counts => items.reduce((sum, item, i) => sum + priced(item) * counts[i], 0);
  const taken = items.map((_, i) => off.find(row => row.index === i)?.quantity || 0);
  const all = items.map(item => Math.max(0, Math.floor(Number(item?.quantity) || 0)));
  const goods = value(all), goodsOff = value(taken);
  if (!goodsOff) return 0;
  // A free gift's own price is the whole of its discount; the rest is shared across what was bought.
  const gifts = items.reduce((sum, item) => sum + (item?.promoGift === true ? cents(item.price) * (Number(item.quantity) || 1) : 0), 0);
  const discount = Math.max(0, cents(order.discount) - gifts);
  // Checkout saves what the discount took off each line (a code for some products lowers only theirs). An order from
  // before that shares the whole discount by value.
  const known = items.some(item => Number.isInteger(item?.discountCents));
  const lineOff = i => (items[i]?.promoGift === true || !all[i] ? 0 : (Number(items[i]?.discountCents) || 0) / all[i]);
  const discountOff = known ? taken.reduce((sum, count, i) => sum + lineOff(i) * count, 0) : discount * goodsOff / goods;
  const net = goodsOff - Math.round(discountOff);
  const taxPaid = cents(order.tax);
  if (!taxPaid) return net;
  const before = value(left), after = before - goodsOff;
  const share = part => (goods && !known ? discount * part / goods : 0) / 100;
  const list = counts => items.map((item, i) => ({ ...item, quantity: counts[i], ...(known ? { price: (cents(item.price) - lineOff(i)) / 100 } : {}) })).filter(item => item.quantity > 0 && item.promoGift !== true && item.giftCard !== true);
  let part = null;
  try {
    // Shipping isn't given back, so its tax isn't either: it counts only in the whole.
    const whole = await taxOf(list(all), share(goods), Number(order.shipping) || 0);
    if (whole > 0) part = (await taxOf(list(left), share(before), 0) - await taxOf(list(left.map((n, i) => n - taken[i])), share(after), 0)) / whole;
  } catch { /* worked out by value below */ }
  if (!(part >= 0 && part <= 1)) part = net / Math.max(1, goods - discount + cents(order.shipping));
  return net + Math.round(taxPaid * part);
}

function orderEditActions({ db, requireAdmin, PricingError, publicErrorMessage, shopCurrency, makeLinkOrder, applyPartialRefund, refundPaidOrder,
  settle, taxOf, sendLink, emailGiftCard, testMode, now = () => new Date() }) {
  const load = async orderId => {
    const snap = await db.collection("orders").doc(orderId).get();
    return snap.exists ? snap.data() : null;
  };

  /** The added order's own request, as cleanLinkInput wants it. */
  function linkInput(orderId, order, lines) {
    const c = order.customer || {};
    const method = order.fulfillment?.method || order.fulfillmentSelection?.method;
    const ships = (order.items || []).some(isPhysicalItem) && !["pickup", "local_delivery"].includes(method);
    try {
      return cleanLinkInput({
        customer: { name: c.name, email: c.email, phone: c.phone, address: Object.keys(c.address || {}).length ? c.address : c.billingAddress || {} },
        lines, shipping: ships ? 0 : null, days: LINK_DAYS, shipsWith: orderId, note: "",
      });
    } catch (err) {
      if (err instanceof LinkInputError) throw new ChangeError(`${err.message} It's missing on this order, so nothing can be added to it.`, 409);
      throw err;
    }
  }
  const priceLines = async (orderId, order, lines) => {
    const priced = await makeLinkOrder(linkInput(orderId, order, lines), { dry: true });
    return { minor: cents(priced.total), items: priced.items };
  };

  /** Everything the change comes to, in cents of the shop's currency. */
  async function work(orderId, order, body) {
    const ask = readChange(order, body);
    const offMinor = await worthOf(order, ask.off, (items, discount, shipping) => taxOf(order, items, discount, shipping));
    const added = ask.on.length ? await priceLines(orderId, order, ask.on) : { minor: 0, items: [] };
    // Prices are kept as they were shown, whatever the catalogue does before the customer pays.
    const on = ask.on.map(line => ({ ...line, price: Number(added.items.find(item => sameProduct(item, line))?.price ?? line.price) }));
    const backMinor = offMinor + ask.takeOffMinor;
    const charged = chargedOf(order), totalMinor = cents(order.total);
    const foreign = charged.currency !== shopCurrency() && totalMinor > 0;
    const toCharged = minor => (foreign ? Math.round(minor * charged.minor / totalMinor) : minor);
    const room = refundableOf(order), asked = toCharged(backMinor);
    if (asked > room) throw new ChangeError(room ? "That takes off more than the customer paid. Lower the amount." : "This order was paid with a gift card or has already been refunded, so nothing can come off it here.", 409);
    if (backMinor && asked >= room && !on.length) throw new ChangeError("That takes everything off. Use Refund order instead.", 409);
    const already = foreign ? Math.round(refundedSoFar(order) * totalMinor / charged.minor) : refundedSoFar(order);
    let earlier = 0;
    for (const change of Array.isArray(order.changes) ? order.changes : []) if (change?.state === "done" && change.onMinor) earlier += change.onMinor;
    const paidMinor = totalMinor - already + earlier;
    return { ...ask, on, offMinor, onMinor: added.minor, netMinor: added.minor - backMinor, paidMinor, newTotalMinor: paidMinor + added.minor - backMinor, toCharged, charged };
  }

  /** Lower prices so the added order comes to no more than the credit: the owner lets the difference go. */
  async function forgiven(orderId, order, on, targetMinor) {
    let lines = on, priced = await priceLines(orderId, order, on), factor = 1;
    for (let turn = 0; turn < 6 && priced.minor > targetMinor; turn++) {
      factor = targetMinor <= 0 ? 0 : factor * targetMinor / priced.minor - (turn ? 0.0005 : 0);
      lines = on.map(line => ({ ...line, price: Math.max(0, Math.floor(line.price * factor * 100) / 100) }));
      priced = await priceLines(orderId, order, lines);
    }
    if (priced.minor > targetMinor) throw new ChangeError("We couldn't work that out. Choose another way to settle the difference.", 409);
    return { on: lines, onMinor: priced.minor };
  }

  /** Writes onto one saved change, and nothing else on the order. */
  const patchChange = (orderId, id, patch, drop = []) => db.runTransaction(async tx => {
    const ref = db.collection("orders").doc(orderId);
    const snap = await tx.get(ref);
    tx.update(ref, { updatedAt: now().toISOString(), changes: (snap.data().changes || []).map(row => {
      if (row.id !== id) return row;
      const next = { ...row, ...patch };
      for (const key of drop) delete next[key];
      return next;
    }) });
  });

  /**
   * Calls off what a change was adding, when it can't be finished or its link was never paid: the credit made from what
   * came off is taken back, and that money goes to the customer the way they paid. Copies that came off stay off.
   */
  async function callOff(orderId, change, adminUser) {
    const ref = db.collection("orders").doc(orderId), at = now().toISOString();
    const back = change.offMinor + change.takeOffMinor;
    const next = await db.runTransaction(async tx => {
      const order = (await tx.get(ref)).data();
      const addedRef = change.addedOrderId ? db.collection("orders").doc(change.addedOrderId) : null;
      const added = addedRef ? await tx.get(addedRef) : null;
      const linkRef = change.addedOrderId ? db.collection("paymentLinks").doc(change.addedOrderId) : null;
      const link = linkRef ? await tx.get(linkRef) : null;
      const cardRef = change.creditId ? db.collection("giftCards").doc(change.creditId) : null;
      const card = cardRef ? await tx.get(cardRef) : null;
      if (added?.exists && added.data().paymentStatus !== "unpaid") throw new ChangeError("What was added is already paid. Refund that order instead.", 409);
      if (added?.exists && added.data().status !== "cancelled") {
        const ends = Date.parse(added.data().paymentLink?.expiresAt || "");
        if (change.state === "done" && !(ends <= now().getTime())) throw new ChangeError("The customer can still pay for what was added. Cancel that order first.", 409);
      }
      if (order.paymentStatus !== "paid") throw new ChangeError("Only a paid order that is still open can be changed.", 409);
      const credited = (order.partialRefunds || []).find(row => row?.changeId === `${change.id}-credit`);
      if (card?.exists && card.data().balanceMinor !== card.data().initialMinor) throw new ChangeError("The credit was already used, so it can't be taken back.", 409);
      const row = { ...change, state: "working", on: [], onMinor: 0, netMinor: -back, settle: null, refundTo: back ? "original" : null, calledOff: true, ...(credited ? { restocked: true } : {}) };
      for (const key of ["charged", "toCharged", "addedOrderId", "creditId", "doneAt"]) delete row[key];
      if (added?.exists && added.data().status !== "cancelled") tx.update(addedRef, { status: "cancelled", updatedAt: at, activity: [...(added.data().activity || []), { type: "event", message: "Called off with the change that added it.", createdAt: at }] });
      if (link?.exists) tx.update(linkRef, { status: "closed" });
      if (card?.exists) tx.update(cardRef, { enabled: false, history: [...(card.data().history || []), { type: "disabled", minor: 0, orderId, reason: "Change called off", at }], updatedAt: at });
      tx.update(ref, {
        changes: (order.changes || []).map(item => (item.id === change.id ? row : item)), updatedAt: at,
        ...(credited ? { refundedAmountMinor: Math.max(0, refundedSoFar(order) - credited.amountMinor) || null, refundedOutsideMinor: Math.max(0, (Number(order.refundedOutsideMinor) || 0) - credited.amountMinor),
          refundedQuietMinor: Math.max(0, (Number(order.refundedQuietMinor) || 0) - credited.amountMinor), partialRefunds: order.partialRefunds.filter(item => item !== credited) } : {}),
        activity: [...(order.activity || []), { type: "event", message: "What was being added was called off.", createdAt: at, actor: adminUser.email || "admin" }],
      });
      return row;
    });
    return finish(orderId, revive(await load(orderId), next), adminUser);
  }

  /** Runs what is left of a saved change. Safe to run again. */
  async function finish(orderId, change, adminUser) {
    const actor = adminUser.email || adminUser.uid || "admin";
    const order = await load(orderId);
    const sandbox = order.sandboxPayment === true;
    const done = part => (order.partialRefunds || []).some(row => row?.changeId === `${change.id}${part}`);
    const name = order.orderId || orderId;
    const at = now().toISOString();
    const back = change.offMinor + change.takeOffMinor;
    const creditMinor = Math.min(back, change.onMinor);
    // A change that was called off already put its copies back.
    const restock = change.restocked ? [] : change.off.map(row => { const item = order.items[row.index]; return { index: row.index, id: item.id, variantId: item.variantId || null, quantity: row.quantity, ...(item.components?.length ? { components: item.components } : {}) }; });
    const cardFor = (minor, extra) => ({
      id: change.creditId,
      data: { code: change.creditCode, last4: last4(change.creditCode), initialMinor: minor, balanceMinor: minor, currency: shopCurrency(), enabled: true, ...(sandbox ? { isTest: true } : {}),
        recipientEmail: "", recipientName: String(order.customer?.name || "").slice(0, 100), senderName: "", message: "", note: `Order ${name} was changed`, purchaserEmail: String(order.customer?.email || "").toLowerCase(),
        source: "admin", issuedBy: actor, orderId, holds: {}, history: [{ type: "issued", minor, orderId, actor, at }], createdAt: at, updatedAt: at, ...(order.locale ? { locale: order.locale } : {}), ...extra },
    });

    // 1. What comes off pays for what goes on.
    if (creditMinor > 0 && !done("-credit")) {
      await applyPartialRefund(orderId, { provider: "credit", refundId: `change-${change.id}`, changeId: `${change.id}-credit`, amountMinor: change.toCharged(creditMinor), already: refundedSoFar(order),
        currency: change.charged.currency, restockLines: restock, reason: "Order changed", actor, outside: true, quiet: true, credit: cardFor(creditMinor) });
    }
    // 2. What goes on, and how it is paid.
    if (change.on.length) {
      const addedId = change.addedOrderId;
      await makeLinkOrder(linkInput(orderId, order, change.on), {
        id: addedId, actor, createdBy: actor, parent: order, free: true, giftCards: creditMinor > 0 ? [change.creditCode] : [],
        extra: { changeOf: change.id, ...(change.settle === "link" && change.netMinor > 0 ? {} : { paymentMethod: "Other" }) },
        message: `Added when order ${name} was changed by ${actor}. Pack them together.`,
      });
      if (!(change.settle === "link" && change.netMinor > 0)) {
        const message = change.netMinor <= 0 ? "Paid by what came off the first order." : change.settle === "paid" ? `${actor} said the customer paid the difference another way.` : `${actor} let the difference go.`;
        const paid = await settle(addedId, message, sandbox).catch(err => {
          throw new ChangeError(`${publicErrorMessage(err, "The added products couldn't be marked paid.")} Press Finish to try again, or give the money back instead.`, 409, "stuck");
        });
        if (!paid) throw new ChangeError("The added products couldn't be marked paid. Press Finish to try again, or give the money back instead.", 409, "stuck");
      }
    }
    // 3. What goes back.
    const goesBack = back - creditMinor;
    if (goesBack > 0 && change.netMinor < 0 && !done("-back")) {
      const amountMinor = change.toCharged(goesBack);
      // The copies went back on the shelf with the credit when there was one.
      const rows = creditMinor > 0 ? [] : restock;
      const before = await load(orderId);
      if (change.refundTo === "original") {
        // What had been refunded before this step, kept before the money moves so a second try can tell.
        let from = change.backFrom;
        if (from == null) { from = refundedSoFar(before); await patchChange(orderId, change.id, { backFrom: from }); }
        const lines = rows.map(({ index, quantity }) => ({ index, quantity }));
        // Nothing left on it at all: that is a refund of the whole order, which also closes it.
        const whole = !change.on.length && from + amountMinor >= change.charged.minor && copiesLeft(before).every((n, i) => n - (rows.find(row => row.index === i)?.quantity || 0) <= 0);
        const answer = before.paymentStatus !== "paid" ? { status: 200 }
          : whole ? await refundPaidOrder(adminUser, { orderId, reason: "Order changed", restock: true }, { changeFinishing: true })
            : await refundPaidOrder(adminUser, { orderId, amountMinor, reason: "Order changed", restock: false, restockLines: lines }, { changeId: `${change.id}-back`, changeFrom: from });
        if (answer.status !== 200) throw new ChangeError(answer.body?.error || "The refund didn't go through. Press Finish to try again.", answer.status);
      } else {
        const credit = change.refundTo === "credit" ? cardFor(goesBack, { code: change.backCode, last4: last4(change.backCode), recipientEmail: String(order.customer?.email || "").toLowerCase(), message: `Store credit for your order ${name}.` }) : null;
        if (credit) credit.id = giftCardId(change.backCode);
        await applyPartialRefund(orderId, { provider: credit ? "credit" : "manual", refundId: `change-${change.id}-back`, changeId: `${change.id}-back`, amountMinor, already: refundedSoFar(before),
          currency: change.charged.currency, restockLines: rows, reason: "Order changed", actor, outside: true, quiet: !!credit, credit });
        if (credit) await emailGiftCard(credit.id, credit.data).catch(err => console.warn(`Store credit email for ${orderId}:`, err.message));
      }
    }
    // 4. Tell the customer what they owe. A mail that fails can be sent again from the order.
    let emailed = null;
    if (change.settle === "link" && change.netMinor > 0) {
      emailed = await sendLink(change.addedOrderId).then(out => out.status === 200, () => false);
    }
    await patchChange(orderId, change.id, { state: "done", doneAt: at }, ["creditCode", "backCode", "backFrom"]);
    return { changeId: change.id, addedOrderId: change.on.length ? change.addedOrderId : null, netMinor: change.netMinor, emailed };
  }
  const revive = (order, row) => {
    const charged = chargedOf(order), totalMinor = cents(order.total);
    return { ...row, charged, toCharged: minor => (charged.currency !== shopCurrency() && totalMinor > 0 ? Math.round(minor * charged.minor / totalMinor) : minor) };
  };

  async function handleChangeOrder(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const { op, orderId } = req.body || {};
    if (typeof orderId !== "string" || !orderId || orderId.length > 160 || orderId.includes("/")) return res.status(400).json({ error: "This order can't be found." });
    try {
      const order = await load(orderId);
      const unfinished = (order?.changes || []).find(row => row?.state === "working");
      if (op === "finish") {
        if (!unfinished) throw new ChangeError("There is nothing left to finish on this order.", 409);
        return res.status(200).json(await finish(orderId, revive(order, unfinished), adminUser));
      }
      if (op === "callOff") {
        const row = (order?.changes || []).find(item => item?.id === req.body.changeId && (item.state === "working" ? item === unfinished : item.settle === "link" && item.addedOrderId));
        if (!row?.on?.length) throw new ChangeError("There is nothing to call off on this order.", 409);
        return res.status(200).json(await callOff(orderId, row, adminUser));
      }
      if (op !== "preview" && op !== "save") throw new ChangeError("Unknown request.");
      const asked = String(req.body.changeId || "");
      const known = asked && (order?.changes || []).find(row => row?.id === asked);
      if (op === "save" && known) return res.status(200).json(known.state === "done" ? { changeId: known.id, addedOrderId: known.addedOrderId || null, netMinor: known.netMinor } : await finish(orderId, revive(order, known), adminUser));
      const problem = changeProblem(order) || (unfinished ? "The last change to this order isn't finished. Finish it first." : null);
      if (problem) throw new ChangeError(problem, 409, "closed");
      if (order.sandboxPayment === true && !(await testMode())) throw new ChangeError("This order was a practice payment, so it can only be changed while the shop is practising.", 409);
      const plan = await work(orderId, order, req.body);
      const answer = { offMinor: plan.offMinor, takeOffMinor: plan.takeOffMinor, onMinor: plan.onMinor, netMinor: plan.netMinor, paidMinor: plan.paidMinor, newTotalMinor: plan.newTotalMinor, currency: shopCurrency() };
      if (op === "preview") return res.status(200).json(answer);

      const settleBy = String(req.body.settle || ""), refundTo = String(req.body.refundTo || "");
      if (!/^[a-z0-9-]{8,40}$/i.test(asked)) throw new ChangeError("Reload the page and try again.");
      if (plan.netMinor !== req.body.netMinor) return res.status(409).json({ ...answer, error: "The amount changed while you were looking. Check it and save again.", code: "amount_changed" });
      if (plan.netMinor > 0 && !SETTLE.includes(settleBy)) throw new ChangeError("Choose how the customer pays the difference.");
      if (plan.netMinor < 0 && !REFUND_TO.includes(refundTo)) throw new ChangeError("Choose how the money goes back.");
      if (plan.netMinor < 0 && refundTo === "credit" && -plan.netMinor < 100) throw new ChangeError("Store credit starts at 1.00. Choose another way to give this back.");
      let { on, onMinor, netMinor } = plan;
      if (netMinor > 0 && (settleBy === "forgive" || netMinor < SMALLEST_CARD_MINOR && settleBy === "link")) {
        ({ on, onMinor } = await forgiven(orderId, order, on, onMinor - netMinor));
        netMinor = 0;
      }
      const at = now().toISOString();
      const creditCode = newGiftCardCode();
      const credit = on.length && plan.offMinor + plan.takeOffMinor ? { creditCode, creditId: giftCardId(creditCode) } : {};
      const row = {
        id: asked, at, actor: adminUser.email || adminUser.uid || "admin", state: "working", off: plan.off, on, takeOffMinor: plan.takeOffMinor, offMinor: plan.offMinor, onMinor, netMinor,
        settle: plan.netMinor > 0 ? (netMinor === 0 ? "forgive" : settleBy) : null, refundTo: netMinor < 0 ? refundTo : null,
        ...(on.length ? { addedOrderId: crypto.createHash("sha256").update(`${orderId}|${asked}`).digest("hex").slice(0, 24).toUpperCase() } : {}),
        ...credit, backCode: newGiftCardCode(),
      };
      const ref = db.collection("orders").doc(orderId);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref), current = snap.exists ? snap.data() : null;
        // Someone else touched the order while this was being worked out.
        if (!current || changeProblem(current) || (current.changes || []).some(item => item?.state === "working") || current.updatedAt !== order.updatedAt) throw new ChangeError("This order changed while you were looking. Reload it and try again.", 409);
        tx.update(ref, { changes: [...(current.changes || []), row].slice(-50), updatedAt: at,
          activity: [...(current.activity || []), { type: "event", message: `Order changed: ${changeWords(current, row)}.`, createdAt: at, actor: row.actor }] });
      });
      return res.status(200).json(await finish(orderId, revive(order, row), adminUser));
    } catch (err) {
      if (err instanceof ChangeError || err instanceof PricingError) return res.status(err.status || 400).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
      console.error("Changing an order failed:", err);
      return res.status(500).json({ error: publicErrorMessage(err, "We couldn't change this order. Please try again.") });
    }
  }
  return { handleChangeOrder };
}

/** "1 fewer Strawberry jam, 2 products added, 3.00 taken off", for the order's history. */
function changeWords(order, row) {
  const words = row.off.map(line => `${line.quantity} fewer ${order.items[line.index]?.title || "item"}`);
  const added = row.on.reduce((sum, line) => sum + line.quantity, 0);
  if (added) words.push(`${added} ${added === 1 ? "item" : "items"} added`);
  if (row.takeOffMinor) words.push(`${(row.takeOffMinor / 100).toFixed(2)} taken off`);
  return words.join(", ");
}

module.exports = { orderEditActions, changeProblem, readChange, worthOf, copiesLeft, changeWords };
