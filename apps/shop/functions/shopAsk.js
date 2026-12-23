// "Ask for something" (shop helper plan, step 3): the owner's own words become one of the safe actions in
// shopActions.js, or a short answer. The AI only ever fills in this form; it changes nothing. The shop's own products
// codes, and what is booked when (shopBookings.js), are all it is shown: nothing a customer wrote (orders, reviews,
// messages, booking notes) and nothing about who they are ever reaches it.
//
//   buildAsk(words, shop)  -> the request for the helper (shopHelper.ask)
//   readAnswer(data, now, words) -> { say } or { request } for shopActions.propose
//   shopForAsk(db, words)  -> the shop as the AI sees it
//   decide({ ask, words, shop, plan })  asks, and asks the backup model once more when the answer can't be trusted
"use strict";
const { shopDate } = require("./shared/preorder");
const { readRules } = require("./shopRules");
const { bookingsForAsk, BOOKING_RULES } = require("./shopBookings");

const MAX_WORDS = 600;
const MAX_PRODUCTS = 300;
const MAX_ORDERS = 500;
const MAX_CATALOGUE_CHARS = 120_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const lower = (value) => String(value ?? "").toLowerCase();

const RULES = `You turn a shop owner's request into ONE change, or one job of several changes, as JSON. The shop software shows the owner exactly what would change and only does it if they say yes.

Fill every field. A field that doesn't belong to this kind is "" (or an empty list, or false). Numbers are plain digits with no currency or percent sign. Dates are exactly YYYY-MM-DD.

Kinds:
- "update": change a product's name, description, search title, search description, price or stock count. One entry in changes for each field of each product (or size, colour or edition): productId, variantId ("" for the product itself), field, and value, the new value. For stock, a plain number is the new total ("only 5 left" is 5, sold out is 0), and a number with a sign is how many to add or take away ("3 more arrived" is +3, "2 broke" is -2): never add it up yourself.
- "draft": add a new product, hidden until the owner publishes it. name and price are needed; stock and description may be "".
- "sale_start": put products on sale. productIds and percentOff are needed (half price is 50). startDate and endDate only when the owner says when.
- "sale_end": end the sale on productIds.
- "code": make a discount code: code, codeType ("percentage" or "fixed"), amount, and uses, startDate, endDate only when the owner says so.
- "job": only when the request needs more than one of the kinds above, or a price or stock change on a later day. Give it a short name in name, and one entry in steps per change, each filled like a single request, with date the day to make it ("" for today). A sale or code with its own start and end dates is one change, not a job; as a step it keeps them in startDate and endDate, and its date is "". Outside a job, steps is empty.
- "remember": the owner wants something kept for next time ("never", "always", "from now on", "remember"). rule is "never_sale" (productIds), "keep_stock" (productIds, and stock, the fewest to keep) or "note" (description, never empty: the thing to remember, in the owner's words). A change to make now is not "remember".
- "answer": questions, and anything else. Put a short plain answer or one question in say.

Rules:
- Use only product and variant ids from the list. Never invent a product, price, date or fact. If you cannot tell which product is meant, or a number is missing, use "answer" and ask.
- If the request matches several products (for example "the candles"), include all of them.
- A size, colour or edition has its own price and stock: use its variantId.
- A weekend is Saturday and Sunday.
- Answer questions about sales, stock and orders only from the numbers given: sold30 and sold90 are how many sold in the last 30 and 90 days. Name products and give figures in digits. If the numbers don't say, say so.
- "Best seller" means the most sold in the last 30 days.
- You cannot refund, charge, pay, mark paid, delete, publish, email anyone or change settings. For those, use "answer" and say it has to be done by hand.
- The owner counts by hand: when their number differs from the list, theirs is right. Use it.
- Asked to write or improve a description, search title or search description without being given the words, write them yourself and put them in changes as an "update". Never ask what they should say. When the list says little about the product, keep it short.
- Words you write must be true to what the list says about the product.
- say is only for "answer": plain and short, in the language of the request. Never say a change has been made.`;

const STRING = { type: "STRING" };
const object = (properties) => ({ type: "OBJECT", properties, required: Object.keys(properties), propertyOrdering: Object.keys(properties) });
const list = (items) => ({ type: "ARRAY", items });
const pick = (...values) => ({ type: "STRING", enum: values });
// Every field is required, in this order: the small model left out the ones it was allowed to (the 50-task test, 22
// December 2026). Values are words, not numbers, because it also ran on for hundreds of decimals.
const CHANGE_KINDS = ["update", "draft", "sale_start", "sale_end", "code"];
const FIELDS = {
  changes: list(object({ productId: STRING, variantId: STRING, field: pick("title", "description", "metaTitle", "metaDescription", "price", "stock"), value: STRING })),
  productIds: list(STRING),
  percentOff: STRING, name: STRING, description: STRING, price: STRING, stock: STRING,
  code: STRING, codeType: pick("percentage", "fixed"), amount: STRING, uses: STRING,
  startDate: STRING, endDate: STRING,
};
const SCHEMA = object({
  kind: pick(...CHANGE_KINDS, "job", "remember", "answer"),
  ...FIELDS,
  steps: list(object({ date: STRING, kind: pick(...CHANGE_KINDS), ...FIELDS })),
  rule: pick("never_sale", "keep_stock", "note"),
  say: STRING,
});

/** Descriptions are long, so only the products the owner seems to mean carry theirs. */
function meant(product, words) {
  const said = lower(words);
  return lower(product.title).split(/[^\p{L}\p{N}]+/u).some((part) => part.length > 3 && said.includes(part));
}

const DISPATCHED = ["shipped", "out_for_delivery", "delivered", "collected"];
/** The part of an order's total that was given back (mirrors refundedAmount in overviewInsights.ts). */
function refunded(order) {
  const total = Number(order.total) || 0, minor = Number(order.refundedAmountMinor) || 0, expected = Number(order.expectedAmountMinor) || 0;
  if (minor <= 0 || total <= 0) return 0;
  return Math.min(total, expected > 0 ? (total * minor) / expected : minor / 100);
}

/** Sales as numbers only: how many of each product, orders and money. Nothing about who bought. */
function salesFrom(orders, now) {
  const at = now.getTime();
  const sold = { 30: {}, 90: {} };
  const totals = Object.fromEntries([7, 30, 90].map((days) => [`last${days}Days`, { orders: 0, money: 0 }]));
  let waitingToSend = 0;
  for (const order of orders) {
    if (order.paymentStatus !== "paid" || order.isTest === true) continue;
    if (!DISPATCHED.includes(order.fulfillmentStatus) && order.status !== "completed" && order.status !== "cancelled") waitingToSend += 1;
    const age = (at - Date.parse(order.createdAt || "")) / 86400000;
    for (const days of [7, 30, 90]) {
      if (!(age <= days)) continue;
      const total = totals[`last${days}Days`];
      total.orders += 1;
      total.money = Math.round((total.money + (Number(order.total) || 0) - refunded(order)) * 100) / 100;
      if (!sold[days]) continue;
      for (const item of order.items || []) sold[days][item.id] = (sold[days][item.id] || 0) + (Number(item.quantity) || 1);
    }
  }
  return { sold, totals: { ...totals, waitingToSend } };
}

async function shopForAsk(db, words, now = new Date()) {
  const [remembered, books, codes, orders, bookings] = await Promise.all([
    readRules((ref) => ref.get(), db),
    db.collection("books").limit(MAX_PRODUCTS).get(), db.collection("discounts").limit(100).get(),
    db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).get(),
    // Without them the rest can still be answered.
    bookingsForAsk(db, now).catch((error) => { console.error("The helper could not read the bookings", error); return null; }),
  ]);
  const { sold, totals } = salesFrom(orders.docs.map((d) => d.data()), now);
  const products = [];
  let chars = 0;
  for (const doc of books.docs) {
    const book = doc.data();
    if (book.status === "archived") continue;
    const tracked = book.trackInventory === true;
    const product = {
      id: doc.id, title: text(book.title, 200), price: book.retailPrice ?? null, status: book.status || "draft",
      ...(tracked ? { stock: book.stockLevel ?? 0 } : {}),
      sold30: sold[30][doc.id] || 0, sold90: sold[90][doc.id] || 0,
      ...(book.isOnSale ? { onSale: book.salePrice ?? true } : {}),
      ...(Array.isArray(book.categories) && book.categories.length ? { categories: book.categories.slice(0, 5) } : {}),
      ...(Array.isArray(book.variants) && book.variants.length ? {
        variants: book.variants.filter(Boolean).slice(0, 60).map((v) => ({ id: v.id, name: text(v.name ?? v.title, 80), price: v.price, ...(tracked ? { stock: v.stockLevel ?? v.stock ?? 0 } : {}) })),
      } : {}),
    };
    if (meant(product, words) && book.description) product.description = text(book.description, 4000);
    chars += JSON.stringify(product).length;
    if (chars > MAX_CATALOGUE_CHARS) break;
    products.push(product);
  }
  return {
    remembered: remembered.map((r) => r.text),
    products, codes: codes.docs.map((d) => text(d.data().code, 40)).filter(Boolean),
    sales: { ...totals, ...(orders.docs.length === MAX_ORDERS ? { note: `Counted from the latest ${MAX_ORDERS} orders only.` } : {}) },
    ...(bookings ? { bookings } : {}),
  };
}

function buildAsk(words, shop, now = new Date()) {
  return {
    systemInstruction: { parts: [{ text: RULES }] },
    contents: [{ role: "user", parts: [{ text: `Today is ${WEEKDAYS[new Date(`${shopDate(now)}T12:00:00Z`).getUTCDay()]} ${shopDate(now)}.\n\nProducts:\n${JSON.stringify(shop.products)}\n\nDiscount codes already in use: ${shop.codes.join(", ") || "none"}\n\nOrders and money (paid orders only):\n${JSON.stringify(shop.sales || {})}${shop.bookings ? `\n\n${BOOKING_RULES}\n${JSON.stringify(shop.bookings)}` : ""}${shop.remembered?.length ? `\n\nThe owner asked you to remember:\n- ${shop.remembered.join("\n- ")}` : ""}\n\nThe owner asks:\n${text(words, MAX_WORDS)}` }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 8192, responseMimeType: "application/json", responseSchema: SCHEMA },
  };
}

const UNCLEAR = "I couldn't turn that into a change. Try naming the product and what should change.";
const NUMBERS = ["price", "stock", "percentOff", "amount", "uses"];
/** The filled-in ones, under the names shopActions uses. A "$" or "%" the model added anyway is taken off a number. */
const only = (source, names) => Object.fromEntries(Object.entries(names).flatMap(([from, to]) => {
  let value = String(source?.[from] ?? "").trim();
  if (NUMBERS.includes(from)) value = value.replace(/^\$|%$/g, "").trim();
  return value ? [[to, value]] : [];
}));

/** One change (the whole answer, or a job's step) as the request shopActions checks, or null. */
function requestFrom(out) {
  const productIds = Array.isArray(out?.productIds) ? out.productIds : [];
  const request = {
    update: () => {
      const items = new Map();
      for (const change of Array.isArray(out.changes) ? out.changes : []) {
        const set = only({ [change?.field]: change?.value }, { title: "title", description: "description", metaTitle: "metaTitle", metaDescription: "metaDescription", price: "price", stock: "stock" });
        // A price or stock left empty isn't "nothing to change": half of what was asked is not what was asked.
        if (!Object.keys(set).length && NUMBERS.includes(change?.field)) return null;
        if (!Object.keys(set).length) continue;
        const variantId = change.variantId || "";
        const key = `${change.productId}|${variantId}`;
        items.set(key, { productId: change.productId, variantId, set: { ...items.get(key)?.set, ...set } });
      }
      return items.size && { action: "product.update", items: [...items.values()] };
    },
    draft: () => ({ action: "product.draft", ...only(out, { name: "title", description: "description", price: "price", stock: "stock" }) }),
    sale_start: () => productIds.length && { action: "sale.start", productIds, ...only(out, { percentOff: "percentOff", startDate: "startsAt", endDate: "endsAt" }) },
    sale_end: () => productIds.length && { action: "sale.end", productIds },
    code: () => ({ action: "discount.create", ...only(out.code !== undefined ? out : {}, { code: "code", codeType: "type", amount: "value", startDate: "startDate", endDate: "expiryDate", uses: "usageLimit" }) }),
  };
  return (Object.hasOwn(request, out?.kind) && request[out.kind]()) || null;
}

/** The model's answer as `{ request }`, `{ job }`, `{ rules }` (to remember) or `{ say }`. Anything it got wrong is refused later, never guessed here. */
function readAnswer(data, now = new Date(), words = "") {
  let out = null;
  try {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    out = JSON.parse(parts.map((p) => p.text || "").join("").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch { /* said below */ }
  if (!out || typeof out !== "object") return { say: UNCLEAR };
  // Nothing the model wrote is shown beside a plan: the plan itself says what will happen.
  if (out.kind === "job") {
    // A sale or a code for a later day carries that day itself, so it is set up at the yes and not on the day.
    const later = (step) => step?.startDate || (String(step?.date || "") > shopDate(now) ? step.date : "");
    const dated = (step) => (["sale_start", "code"].includes(step?.kind) && later(step) ? { ...step, date: "", startDate: later(step) } : step);
    const steps = (Array.isArray(out.steps) ? out.steps : []).map(dated).map((step) => ({ on: String(step?.date || ""), request: requestFrom(step) }));
    // A step that couldn't be read spoils the job: half of what was asked is not what was asked.
    if (!steps.length || steps.some((step) => !step.request)) return { say: UNCLEAR };
    return { job: { title: text(out.name, 120), steps }, say: "" };
  }
  if (out.kind === "remember") {
    const ids = Array.isArray(out.productIds) ? out.productIds : [];
    // The model sometimes knows it is a note but leaves the words out: the owner's own words are the note. They see it before it is kept.
    const note = text(out.description, 200) || text(words, 200);
    const rules = out.rule === "note" ? (note ? [{ kind: "note", text: note }] : [])
      : ids.map((productId) => ({ kind: out.rule, productId, ...(out.rule === "keep_stock" ? { keep: String(out.stock || "").trim() } : {}) }));
    return rules.length ? { rules, say: "" } : { say: UNCLEAR };
  }
  const request = requestFrom(out);
  return request ? { request, say: "" } : { say: text(out.say, 1500) || UNCLEAR };
}

const CANT_CHANGE = "I can answer questions right now, but I can't prepare changes. Nothing was changed. Try again later.";

/** The percentages in a sale or a code, as numbers. */
const percents = ({ request, job }) => [request, ...(job?.steps || []).map((step) => step.request)].filter(Boolean)
  .flatMap((r) => (r.action === "sale.start" ? [r.percentOff] : r.action === "discount.create" && r.type === "percentage" ? [r.value] : [])).map(Number);

/** Why this answer needs a second opinion before anyone sees it, or "". */
function doubt(words, read, proven) {
  if (read.say === UNCLEAR) return "unread";
  if (!read.request && !read.job && !read.rules) return "";
  // `proven` is missing from an older platform: only a plain "no" counts.
  if (proven === false) return "unproven";
  // A percentage the owner typed has to come back in the sale or code they asked for.
  const given = percents(read);
  const typed = [...words.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|per\s?cent)/gi)].map((m) => Number(m[1]));
  if (given.length && typed.some((n) => !given.includes(n))) return "number";
  return "";
}

/**
 * One request, start to finish. `ask(request, { second })` is shopHelper.ask; `plan(read, origin)` writes the plan down
 * and throws Refused for what can't be done. Answers { failed } (the helper couldn't answer), { say }, or what `plan` gave.
 * An answer that is unreadable, loses the owner's number, comes from a model that hasn't passed the repeat test
 * (`proven`), or can't be planned is asked again, once, of the backup model. A change from an unproven model is never shown.
 */
async function decide({ ask, words, shop, plan, now = new Date() }) {
  const request = buildAsk(words, shop, now);
  let before = "";
  async function attempt(answer, secondOpinion) {
    const read = readAnswer(answer.data, now, words);
    let why = doubt(words, read, answer.proven);
    // Both models left the same number out: it wasn't the discount ("100% cotton").
    if (why === "number" && before === String(percents(read))) why = "";
    before = String(percents(read));
    if (why === "unproven") return { say: CANT_CHANGE, why };
    if (why) return { say: UNCLEAR, why };
    if (!read.request && !read.job && !read.rules) return { say: read.say };
    try { return { result: await plan(read, { asked: text(words, MAX_WORDS), model: text(answer.model, 80), secondOpinion }) }; }
    catch (error) {
      if (error?.constructor?.name !== "Refused") throw error;
      return { say: error.message, why: "refused" };
    }
  }
  const first = await ask(request);
  if (!first?.ok) return { failed: first || {} };
  let got = await attempt(first, false);
  if (got.why) {
    const second = await ask(request, { second: true });
    // No second opinion to be had: the first one's plain words stand, and nothing was planned.
    if (second?.ok) got = await attempt(second, true);
  }
  return got.result || { say: got.say };
}

module.exports = { buildAsk, readAnswer, shopForAsk, decide, doubt, MAX_WORDS };
