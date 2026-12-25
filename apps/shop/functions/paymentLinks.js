// Payment links (code plan 21.1): an order the owner makes for a customer — a phone or email order, a custom quote, a
// bulk price — at prices the owner sets, which the customer pays from a link. Like a store's "draft order" with an
// invoice link, but with no second checkout:
//
//   orders/{orderId}         an ordinary unpaid order (status pending_payment), made here with the Admin SDK. The link is
//                            the order page's own link (/track?orderId=…&key=<trackingKey>); its "Pay now" opens the
//                            shop's normal card page for this order.
//   paymentLinks/{orderId}   the agreed prices: { status, keyHash, lines: [{ id, variantId, quantity, price }],
//                            shipping (amount, or null for nothing to ship), note, expiresAt, createdAt, createdBy }.
//                            Admin-only in the rules; written only here.
//
// Every payment path prices through priceOrder (index.js), which asks paymentLinkFor() for the record. The agreed prices
// are used only while the record is open and not expired, belongs to this exact order (the hash of its access key, so a
// record left behind by a deleted order can't price another order made at the same id), and the order's lines are the
// ones agreed. No discount applies on top; tax is worked out as for any order. A paid order can't be paid again for the
// same reasons any order can't, and cancelling the order (Orders › order › Cancel) closes its link.
const { shopHas } = require("./featureGate");
const crypto = require("crypto");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { isPhysicalItem } = require("./shared/localFulfillment");
const { accountChoices } = require("./shared/orderChanges");
const { emailLanguage } = require("./emailFrench");

const MAX_LINES = 50;
const DEFAULT_DAYS = 30;
const MAX_DAYS = 90;
const MAX_PRICE = 100000;
const MAX_SHIPPING = 10000;
// A customer adding to their own order (handleCustomerAddOn): a short, small order, and only a few unpaid at a time.
const CUSTOMER_ADD_DAYS = 3;
const CUSTOMER_MAX_LINES = 10;
const CUSTOMER_MAX_COPIES = 20;
const CUSTOMER_MAX_OPEN = 3;

const keyHash = key => crypto.createHash("sha256").update(String(key || "")).digest("hex");
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const cents = value => Math.round(Number(value) * 100) / 100;
const sameLine = (a, b) => a.id === b.id && (a.variantId || null) === (b.variantId || null);
const validId = id => typeof id === "string" && !!id && id.length <= 160 && !id.includes("/");

class LinkInputError extends Error {}

const SENT = ["shipped", "out_for_delivery", "delivered", "collected"];
/**
 * Why items can't be added to this order (code plan 24.6), or null. Only a real, paid, active order that hasn't left: the
 * same rule as the admin's addItemsProblem (admin/paymentLinks.ts).
 */
function addOnParentProblem(order) {
  if (!order) return "The order these items are added to can't be found.";
  if (order.isTest) return "Test orders can't take more items.";
  if (!["paid", "partially_refunded"].includes(order.paymentStatus) || ["cancelled", "refunded", "completed"].includes(order.status)) return "Only an active paid order can take more items.";
  if (SENT.includes(order.fulfillmentStatus)) return "This order has already left. Make a new order to pay instead.";
  return null;
}

/**
 * The day a link closes, as the customer reads it ("November 5, 2026"), in the shop's time zone. Every place that names
 * the day (the order's history, the payment link email, the reminder) uses this same day.
 */
const closingDay = (iso, language = "en") => new Intl.DateTimeFormat(language === "fr" ? "fr-CA" : "en-CA", { timeZone: shopTimeZone(), year: "numeric", month: "long", day: "numeric" }).format(new Date(iso));

/**
 * Checks what the admin sent and returns the cleaned link: { customer, lines, shipping, note, days }. Throws
 * LinkInputError with a plain sentence for the owner. Prices are optional per line (blank = the shop's price today).
 */
function cleanLinkInput(body) {
  const source = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const contact = source.customer && typeof source.customer === "object" ? source.customer : {};
  const name = text(contact.name, 200);
  const email = text(contact.email, 320).toLowerCase();
  if (!name) throw new LinkInputError("Add the customer's name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new LinkInputError("Check the customer's email address.");
  const address = Object.fromEntries(["street", "unit", "city", "state", "zip", "country"].map(key => [key, text(contact.address?.[key], 200)]));
  // Tax follows the customer's country and province, so both are needed even when nothing is shipped.
  if (!address.country || !address.state) throw new LinkInputError("Add the customer's country and province or state (tax depends on them).");

  const shippingGiven = source.shipping !== null && source.shipping !== undefined && source.shipping !== "";
  const shipping = shippingGiven ? cents(source.shipping) : null;
  if (shippingGiven && !(Number.isFinite(shipping) && shipping >= 0 && shipping <= MAX_SHIPPING)) throw new LinkInputError("Enter a shipping amount between 0 and 10,000, or choose nothing to ship.");
  if (shippingGiven && (!address.street || !address.city || !address.zip)) throw new LinkInputError("Add the street, city and postal code to ship this order.");

  const rawLines = Array.isArray(source.lines) ? source.lines : [];
  if (!rawLines.length || rawLines.length > MAX_LINES) throw new LinkInputError(`Add between 1 and ${MAX_LINES} products.`);
  const lines = [];
  for (const raw of rawLines) {
    if (!raw || !validId(raw.id)) throw new LinkInputError("One of the products can't be found. Remove it and add it again.");
    const variantId = raw.variantId == null || raw.variantId === "" ? null : raw.variantId;
    if (variantId !== null && !validId(variantId)) throw new LinkInputError("One of the products can't be found. Remove it and add it again.");
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new LinkInputError("Each quantity must be a whole number from 1 to 99.");
    const priceGiven = raw.price !== null && raw.price !== undefined && raw.price !== "";
    const price = priceGiven ? cents(raw.price) : null;
    if (priceGiven && !(Number.isFinite(price) && price >= 0 && price <= MAX_PRICE)) throw new LinkInputError("Each price must be between 0 and 100,000.");
    const line = { id: raw.id, variantId, quantity, price };
    if (lines.some(other => sameLine(other, line))) throw new LinkInputError("A product is listed twice. Put its copies on one line.");
    lines.push(line);
  }
  const days = source.days === undefined || source.days === null || source.days === "" ? DEFAULT_DAYS : Number(source.days);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new LinkInputError(`The link can stay open for 1 to ${MAX_DAYS} days.`);
  // Items added to a paid order (code plan 24.6): the new order names the order it ships with.
  const shipsWith = source.shipsWith == null || source.shipsWith === "" ? null : source.shipsWith;
  if (shipsWith !== null && !validId(shipsWith)) throw new LinkInputError("The order these items are added to can't be found.");
  return { customer: { name, email, phone: text(contact.phone, 80), address }, lines, shipping, note: text(source.note, 500), days, shipsWith };
}

/** Whether a catalog product (in the chosen edition) is a physical item, as priceOrder marks its line (index.js). */
function catalogPhysical(book, variantId) {
  const variant = variantId ? (book.variants || []).find(v => v && v.id === variantId) || null : null;
  const isDigital = variant ? variant.digital === true || variant.isDigital === true : book.digital === true || book.isDigital === true;
  return isPhysicalItem({ digital: isDigital, format: variant?.format || variant?.name || book.format || "" });
}

/** Why a link's agreed prices can't be used to pay now ("expired" | "closed"), or null. */
function linkProblem(link, now = Date.now()) {
  if (!link || link.status !== "open") return "closed";
  if (!(Date.parse(link.expiresAt) > now)) return "expired";
  return null;
}

/**
 * The payment link that prices this order, or null when the order has none. A record whose key doesn't match the
 * order's is not this order's (an order made at a deleted order's id) and is ignored, so the order is priced normally.
 */
async function paymentLinkFor(db, orderId, order) {
  if (!validId(orderId) || !order || typeof order.trackingKey !== "string") return null;
  const snap = await db.collection("paymentLinks").doc(orderId).get();
  const link = snap.exists ? snap.data() : null;
  if (!link || link.keyHash !== keyHash(order.trackingKey)) return null;
  return link;
}

/**
 * Puts the agreed prices on the priced lines. The lines must be exactly the agreed ones (same products, editions and
 * quantities); a line with no agreed price keeps the shop's price. Returns false when the lines were changed.
 */
function applyLinkPrices(items, link) {
  const agreed = (link.lines || []).map(line => ({ ...line, used: false }));
  if (items.length !== agreed.length) return false;
  for (const item of items) {
    const line = agreed.find(other => !other.used && sameLine(other, item) && Number(other.quantity) === Number(item.quantity));
    if (!line) return false;
    line.used = true;
    if (line.price !== null && line.price !== undefined) {
      item.price = cents(line.price);
      // The add-on breakdown no longer adds up to an agreed price; the price is the whole line.
      delete item.basePrice;
      delete item.addOns;
    }
  }
  return true;
}

/**
 * True when the order that added items ship with is gone: deleted, cancelled or fully refunded. Its added items' link
 * then takes no payment (priceOrder), so a customer can't pay for extras to an order the shop has cancelled.
 */
function addOnParentClosed(order) {
  return !order || order.status === "cancelled" || ["refunded", "refund_pending"].includes(order.paymentStatus)
    || ["cancelled", "refunded"].includes(order.fulfillmentStatus);
}

/** Plain words for the customer when a link can't be paid. */
const LINK_MESSAGES = {
  expired: "This payment link has expired. Please ask the shop for a new one.",
  closed: "This payment link is no longer open. Please ask the shop for a new one.",
  changed: "This order was changed after its payment link was made. Please ask the shop for a new link.",
  parentClosed: "The order these items were added to was cancelled, so this link no longer takes payment. Please contact the shop.",
};

/**
 * The admin action that makes a payment link (createStripeCheckoutSession `action: "paymentLink"`). index.js passes in
 * its guards and pricing; `priceOrder` takes the draft record so the order is priced exactly as it will be paid.
 */
function paymentLinkActions({ db, requireAdmin, priceOrder, PricingError, publicErrorMessage, now = () => new Date(),
  hitLimit = null, LIMITS = {}, canViewOrder = null, orderRequestKey = null, orderRequestIdentity = null, linkEmailDeps = null }) {
  /**
   * Makes the order and its link record from a cleaned link. Answers the request itself and returns nothing; `parent` is
   * the order the items are added to (already checked), `actor` names who made it in the order's history.
   */
  async function createLinkOrder(res, input, options) {
    try {
      return res.status(200).json(await makeLinkOrder(input, options));
    } catch (err) {
      if (err instanceof PricingError) return res.status(400).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
      throw err;
    }
  }

  /**
   * The same, for a caller with its own answer to give (orderEdits.js, changing a paid order). `id`: a fixed order id, so
   * asking twice makes one order. `giftCards`: codes that pay part of it. `free`: the total may be nothing, or less than a card takes. `dry`: only the priced
   * result, nothing saved. `extra`: more
   * fields for the order; `message`: its first history line. Throws PricingError when the products can't be sold.
   */
  async function makeLinkOrder(input, { actor, createdBy, parent = null, byCustomer = false, id = "", giftCards = [], free = false, dry = false, extra = {}, message = "" }) {
    if (id && !dry) {
      const made = await db.collection("orders").doc(id).get();
      if (made.exists) return { orderId: id, trackingKey: made.data().trackingKey, total: made.data().total, expiresAt: made.data().paymentLink?.expiresAt || "" };
    }
    const at = now();
    const createdAt = at.toISOString();
    const orderId = id || crypto.randomBytes(12).toString("hex").toUpperCase();
    const trackingKey = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(at.getTime() + input.days * 86400000).toISOString();
    const order = {
      customer: { ...input.customer, billingAddress: input.customer.address },
      items: input.lines.map(line => ({ id: line.id, variantId: line.variantId, quantity: line.quantity })),
      trackingKey,
      ...(giftCards.length ? { giftCards: giftCards.map(code => ({ code })) } : {}),
    };
    const draft = { status: "open", keyHash: keyHash(trackingKey), lines: input.lines, shipping: input.shipping, note: input.note, expiresAt };
    const priced = await priceOrder(order, { orderId, paymentLink: draft });
    if (dry) return priced;
    // A card can't take less than about 50 cents; a free order is better recorded by hand.
    if (!(priced.total >= 0.5) && !free) throw new PricingError("The total is under $0.50, which a card can't take. Raise a price or record the order another way.");
    // The prices are frozen now: a line left blank keeps today's shop price even if the catalog changes later.
    const link = {
      ...draft,
      lines: input.lines.map(line => ({ ...line, price: cents(priced.items.find(item => sameLine(item, line)).price) })),
      createdAt,
      createdBy,
    };
    await db.collection("paymentLinks").doc(orderId).set(link);
    await db.collection("orders").doc(orderId).create({
      ...order,
      items: priced.items.map(({ shippingProfileId, ...item }) => item),
      subtotal: priced.subtotal, discount: 0, appliedDiscount: null, shipping: priced.shipping,
      ...(priced.shippingMethod ? { shippingMethod: priced.shippingMethod } : {}),
      fulfillment: priced.fulfillment, tax: priced.tax, taxLines: priced.taxLines, total: priced.total,
      giftCardAmount: priced.giftCardAmount || 0, giftCardRedemptions: priced.giftCardRedemptions || [],
      // "Stripe" is what every card order carries (a Square shop's too): refunds, the admin and stock follow it.
      // Every link order keeps source "payment_link": the unpaid sweep, the reminder and stock holds follow it.
      orderId, status: "pending_payment", paymentStatus: "unpaid", paymentMethod: "Stripe", source: "payment_link",
      paymentLink: { expiresAt, ...(input.note ? { note: input.note } : {}) },
      referralSource: "payment_link",
      ...(byCustomer ? { addedByCustomer: true } : {}),
      ...(parent ? { shipsWith: input.shipsWith } : {}),
      ...extra,
      createdAt, updatedAt: createdAt,
      activity: [{ type: "event", message: message || `${byCustomer ? `The customer added items, to pay by ${closingDay(expiresAt)}` : `Payment link made by ${actor}, open until ${closingDay(expiresAt)}`}.${parent ? ` Adds to order ${parent.orderId || input.shipsWith}; pack them together.` : ""}`, createdAt }],
    });
    return { orderId, trackingKey, total: priced.total, expiresAt };
  }

  async function handlePaymentLink(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    if (req.body?.op === "send") {
      // Gap list item 12: the shop emails the link itself (the Payment link email), like a draft order's invoice.
      if (!linkEmailDeps || !validId(req.body.orderId)) return res.status(400).json({ error: "Unknown payment link action." });
      try {
        const deps = await linkEmailDeps();
        const out = await sendLinkEmail({ db, orderId: req.body.orderId, now: now().getTime(), ...deps });
        return res.status(out.status).json(out.status === 200 ? { sentAt: out.sentAt, to: out.to, queued: !!out.queued } : { error: out.error });
      } catch (err) {
        console.error("Payment link email failed:", err);
        return res.status(500).json({ error: publicErrorMessage(err, "We couldn't send the email. Please try again.") });
      }
    }
    if (req.body?.op !== "create") return res.status(400).json({ error: "Unknown payment link action." });
    let input;
    try {
      input = cleanLinkInput(req.body.link);
    } catch (err) {
      if (err instanceof LinkInputError) return res.status(400).json({ error: err.message });
      throw err;
    }
    // Payment links is switched off: no new ones, though items can still be added to an order and links already sent paid.
    if (!input.shipsWith && !(await shopHas(db, "paylinks"))) return res.status(409).json({ error: "Payment links are off for your shop right now. Links you already sent can still be paid." });
    try {
      let parent = null;
      if (input.shipsWith) {
        const snap = await db.collection("orders").doc(input.shipsWith).get();
        parent = snap.exists ? snap.data() : null;
        const problem = addOnParentProblem(parent);
        if (problem) return res.status(400).json({ error: problem });
      }
      return await createLinkOrder(res, input, { actor: adminUser.email || "the owner", createdBy: adminUser.email || "admin", parent });
    } catch (err) {
      console.error("Payment link failed:", err);
      return res.status(500).json({ error: publicErrorMessage(err, "We couldn't make this payment link. Please try again.") });
    }
  }

  /**
   * The customer adds items to their own paid order from its tracking page (code plan 24.6, `action: "addToOrder"`). Like
   * the owner's Add items: a new order at the shop's prices, shipping free (same parcel), linked by `shipsWith`, paid from
   * its own page within CUSTOMER_ADD_DAYS. Only the order's own customer (its key or signed-in email), only while the
   * order is paid, active and not sent, products the shop sells now (no gift cards), and a few unpaid ones at a time.
   */
  async function handleCustomerAddOn(req, res) {
    const { orderId, lines } = req.body || {};
    if (!validId(orderId) || orderId.length > 64) return res.status(400).json({ error: "not_found" });
    if (hitLimit && !(await hitLimit(db, "checkout", req, LIMITS.checkout))) return res.status(429).json({ error: "too_many" });
    try {
      const snap = await db.collection("orders").doc(orderId).get();
      const parent = snap.exists ? snap.data() : null;
      if (!parent) return res.status(404).json({ error: "not_found" });
      const identity = orderRequestIdentity ? await orderRequestIdentity(req) : null;
      if (!canViewOrder || !canViewOrder(parent, { key: orderRequestKey ? orderRequestKey(req) : "", identity })) return res.status(403).json({ error: "email_mismatch" });
      // Switched off in Settings › Customer accounts. The owner's own payment links are separate and carry on.
      const allowed = accountChoices((await db.collection("settings").doc("website").get()).data()?.accountChoices).addItems;
      if (!allowed || parent.shipsWith || addOnParentProblem(parent)) return res.status(409).json({ error: "closed" });
      const rows = Array.isArray(lines) ? lines.filter(Boolean) : [];
      if (!rows.length || rows.length > CUSTOMER_MAX_LINES) return res.status(400).json({ error: "lines" });
      let addsPhysical = false;
      for (const row of rows) {
        const quantity = Number(row.quantity);
        if (!validId(row.id) || !Number.isInteger(quantity) || quantity < 1 || quantity > CUSTOMER_MAX_COPIES) return res.status(400).json({ error: "lines" });
        const book = (await db.collection("books").doc(row.id).get()).data();
        if (!book || book.productType === "giftCard" || book.giftCard === true) return res.status(400).json({ error: "lines" });
        if (catalogPhysical(book, row.variantId)) addsPhysical = true;
      }
      const open = await db.collection("orders").where("shipsWith", "==", orderId).limit(20).get();
      if (open.docs.filter(d => d.data().paymentStatus === "unpaid" && d.data().status === "pending_payment").length >= CUSTOMER_MAX_OPEN) {
        return res.status(409).json({ error: "too_many_open" });
      }
      const method = parent.fulfillment?.method || parent.fulfillmentSelection?.method;
      // "Same parcel" needs a parcel: an order of only e-books (or other digital items) ships nothing, so a printed item
      // added to it can't ride along for free, and added e-books need no street address.
      const parentShipsParcel = (parent.items || []).some(isPhysicalItem);
      if (addsPhysical && !parentShipsParcel) return res.status(409).json({ error: "This order has nothing to ship, so printed items can't be added to it. Please place a new order for them." });
      const ships = parentShipsParcel && !["pickup", "local_delivery"].includes(method);
      const c = parent.customer || {};
      let input;
      try {
        input = cleanLinkInput({
          customer: { name: c.name, email: c.email, phone: c.phone, address: c.address || {} },
          lines: rows.map(row => ({ id: row.id, variantId: row.variantId || null, quantity: Number(row.quantity), price: null })),
          shipping: ships ? 0 : null, days: CUSTOMER_ADD_DAYS, shipsWith: orderId,
          note: "",
        });
      } catch (err) {
        // The order's own name, email or address can't make a link (an old order missing its province, say).
        if (err instanceof LinkInputError) return res.status(409).json({ error: "details" });
        throw err;
      }
      return await createLinkOrder(res, input, { actor: "the customer", createdBy: "customer", parent, byCustomer: true });
    } catch (err) {
      console.error("Customer add-on failed:", err);
      return res.status(500).json({ error: publicErrorMessage(err, "We couldn't add these items. Please try again.") });
    }
  }
  return { handlePaymentLink, handleCustomerAddOn, makeLinkOrder };
}

// A reminder (code plan 21.5): one email to the customer when an unpaid link has two days or less left, from the
// 15-minute unpaidPaymentSweep. Settings › Notifications › Payment link reminder writes it and can switch it off. A link
// made less than a day ago is never reminded, so a short link doesn't get a reminder straight after its own email.
const REMIND_BEFORE_MS = 2 * 86400000;
const REMIND_MIN_AGE_MS = 86400000;
// A card page opened in the last hour may be being paid right now.
const REMIND_QUIET_MS = 60 * 60 * 1000;

/** Is this order's link due its reminder? (Pure; the link record is checked again before sending.) */
function reminderDue(order, now = Date.now()) {
  if (!order || order.source !== "payment_link" || order.paymentStatus !== "unpaid" || order.status !== "pending_payment") return false;
  if (!cleanEmail(order.customer?.email)) return false;
  // A payment Stripe has but the shop hasn't recorded yet (the sweep flagged it, the owner was alerted) is paid.
  if (order.reconciliationPending || order.paymentAlertSentAt) return false;
  if (now - Date.parse(order.updatedAt || "") < REMIND_QUIET_MS) return false;
  const left = Date.parse(order.paymentLink?.expiresAt || "") - now;
  const age = now - Date.parse(order.createdAt || "");
  return left > 0 && left <= REMIND_BEFORE_MS && age >= REMIND_MIN_AGE_MS;
}

const cleanEmail = value => {
  const email = String(value || "").trim();
  return /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(email) ? email : "";
};

/**
 * Sends the reminders due among `orders` (the sweep's unpaid payment-link orders). Each one is sent once: the link record
 * is stamped `reminderSentAt` (never the order, so the order triggers don't wake), and sendOrderEmailOnce's claim stops a
 * second copy if two sweeps overlap. Returns how many went.
 */
async function sendLinkReminders({ db, orders, settings, compileEmailTemplate, orderTrackUrl, sendOrderEmailOnce, formatTotal, secret, now = Date.now() }) {
  if (settings?.payment_link_reminder?.enabled === false) return { sent: 0 };
  let sent = 0;
  for (const order of orders || []) {
    if (!reminderDue(order, now)) continue;
    const orderId = order.id;
    try {
      const ref = db.collection("paymentLinks").doc(orderId);
      const snap = await ref.get();
      const link = snap.exists ? snap.data() : null;
      // Only this order's own open link, and only once.
      if (!link || link.keyHash !== keyHash(order.trackingKey) || linkProblem(link, now) || link.reminderSentAt) continue;
      const compiled = compileEmailTemplate("payment_link_reminder", settings, {
        customer_name: order.customer?.name || "there",
        order_id: order.orderId || orderId,
        // What the customer is charged, in the currency of their card page (as every order email shows it).
        total_price: formatTotal(order),
        expires_on: closingDay(link.expiresAt, emailLanguage(order)),
        button_url: await orderTrackUrl(orderId, order),
      }, undefined, { language: emailLanguage(order) });
      await sendOrderEmailOnce(orderId, "payment_link_reminder", { to: cleanEmail(order.customer.email), subject: compiled.subject, html: compiled.html, secret });
      await ref.set({ reminderSentAt: new Date(now).toISOString() }, { merge: true });
      sent += 1;
    } catch (err) {
      // A queued email (every sender refused) is retried by the email queue; its claim stops a second copy.
      // One no retry can fix (a bad address) is stamped too, or every 15-minute sweep would try and log it again.
      if (err?.queued || err?.permanent) await db.collection("paymentLinks").doc(orderId).set({ reminderSentAt: new Date(now).toISOString() }, { merge: true }).catch(() => {});
      if (!err?.queued) console.warn(`Payment link reminder for ${orderId} failed:`, err.message);
    }
  }
  return { sent };
}

// The owner's Send by email on an order to pay (gap list item 12, 13 November 2026). Settings › Email sender ›
// Payment link writes the words. Allowed again after RESEND_GAP_MS so a double click never sends two.
const RESEND_GAP_MS = 2 * 60 * 1000;

/** Emails an open link's order to its customer and stamps the link record (never the order, so its triggers stay quiet). */
async function sendLinkEmail({ db, orderId, settings, compileEmailTemplate, orderTrackUrl, sendEmail, formatTotal, secret, now = Date.now() }) {
  const orderSnap = await db.collection("orders").doc(orderId).get();
  const order = orderSnap.exists ? orderSnap.data() : null;
  if (!order || order.source !== "payment_link") return { status: 404, error: "This order wasn't made with a payment link." };
  if (order.paymentStatus !== "unpaid" || order.status !== "pending_payment") return { status: 409, error: "This order is paid or closed, so there's nothing to send." };
  const ref = db.collection("paymentLinks").doc(orderId);
  const linkSnap = await ref.get();
  const link = linkSnap.exists ? linkSnap.data() : null;
  if (!link || link.keyHash !== keyHash(order.trackingKey) || linkProblem(link, now)) return { status: 409, error: "This link is closed or expired. Make a new order to pay." };
  const to = cleanEmail(order.customer?.email);
  if (!to) return { status: 400, error: "This customer's email address can't be used. Copy the link instead." };
  if (link.sentAt && now - Date.parse(link.sentAt) < RESEND_GAP_MS) return { status: 429, error: "Sent a moment ago. Wait a couple of minutes before sending it again." };
  const language = emailLanguage(order);
  const compiled = compileEmailTemplate("payment_link", settings, {
    customer_name: order.customer?.name || "there",
    order_id: order.orderId || orderId,
    total_price: formatTotal(order),
    expires_on: closingDay(link.expiresAt, language),
    note: link.note || order.paymentLink?.note || "",
    button_url: await orderTrackUrl(orderId, order),
  }, undefined, { language });
  let queued = false;
  try {
    await sendEmail({ queue: "paymentLink", to, subject: compiled.subject, html: compiled.html, secret, about: { orderId } });
  } catch (err) {
    // Every sender refused for now: the email queue sends it shortly.
    if (!err?.queued) throw err;
    queued = true;
  }
  const sentAt = new Date(now).toISOString();
  await ref.set({ sentAt, sentTo: to, sentCount: (Number(link.sentCount) || 0) + 1 }, { merge: true });
  return { status: 200, sentAt, to, queued };
}

module.exports = { sendLinkEmail, RESEND_GAP_MS, addOnParentProblem, addOnParentClosed, reminderDue, sendLinkReminders, closingDay, REMIND_BEFORE_MS, cleanLinkInput, linkProblem, paymentLinkFor, applyLinkPrices, paymentLinkActions, keyHash, LinkInputError, LINK_MESSAGES, DEFAULT_DAYS, MAX_DAYS };
