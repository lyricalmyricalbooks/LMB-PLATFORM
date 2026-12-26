// "Ask for something" (shop helper plan, step 3): the owner's own words become one of the safe actions in
// shopActions.js, or a short answer. The AI only ever fills in this form; it changes nothing. The shop's own products
// codes, and what is booked when (shopBookings.js), are all it is shown: nothing a customer wrote (orders, reviews,
// messages, booking notes) and nothing about who they are ever reaches it.
//
//   buildAsk(words, shop)  -> the request for the helper (shopHelper.ask)
//   readAnswer(data, now, words) -> { say } or { request } for shopActions.propose
//   shopForAsk(db, words)  -> the shop as the AI sees it
//   decide({ ask, words, shop, plan, look })  asks; looks up what the AI asks for (shopLookups.js) and asks again; asks
//                             the backup model once more when the answer can't be trusted
"use strict";
const { shopDate } = require("./shared/preorder");
const { readRules } = require("./shopRules");
const { createShopGoals, MEASURES } = require("./shopGoals");
const { bookingsForAsk, BOOKING_RULES } = require("./shopBookings");
const { hasFor, FEATURE_NAMES } = require("./shopDo/has");
const { EXTRA_FEATURES } = require("./shared/extraFeatures");
const shopDo = require("./shopDo");
const { reader } = require("./shopDo/common");
const { NEW_DETAILS } = require("./shopDo/productMoves");
const { LOOK_RULES, KINDS: LOOKS, GROUPS } = require("./shopLookups");

const MAX_WORDS = 600;
const MAX_BEFORE = 4;
// Looking things up: at most this many at a time and this many times, and none once the owner has waited this long.
const MAX_LOOKS = 3;
const MAX_ROUNDS = 2;
// Pages a job can leave for the owner to finish.
const MAX_FINISH = 5;
const LOOK_TIME_MS = 20_000;
// The server gives up on a request after a minute, and one answer can take half of it.
const SECOND_TIME_MS = 28_000;
const MAX_PRODUCTS = 300;
const MAX_ORDERS = 500;
const MAX_CATALOGUE_CHARS = 120_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const lower = (value) => String(value ?? "").toLowerCase();

const RULES = `You turn a shop owner's request into ONE change, or one job of several changes, as JSON. The shop software shows the owner exactly what would change and only does it if they say yes.

Fill every field. A field that doesn't belong to this kind is "" (or an empty list, or false). Numbers are plain digits with no currency or percent sign. Dates are exactly YYYY-MM-DD; a day said without a year is the next one to come.

Kinds:
- "update": change a product's name, description, search title, search description, price or stock count. One entry in changes for each field of each product (or size, colour or edition): productId, variantId ("" for the product itself), field, and value, the new value. For stock, a plain number is the new total ("only 5 left" is 5, sold out is 0), and a number with a sign is how many to add or take away ("3 more arrived" is +3, "2 broke" is -2): never add it up yourself.
- "draft": add a new product, hidden until the owner publishes it. name and price are needed; stock and description may be "". Anything else said about it goes in args, one entry each: ${NEW_DETAILS.join(", ")} (author is also for an artist, maker or brand). "200 printed" or "made 40" is stock.
- "sale_start": put products on sale. productIds and percentOff are needed (half price is 50). startDate and endDate only when the owner says when.
- "sale_end": end the sale on productIds.
- "code": make a discount code: code, codeType ("percentage" or "fixed"), amount, and uses, startDate, endDate only when the owner says so.
- "do": anything in the list under What else you can do. Put its name in action and its details in args, one entry for each: name, and value. Ids and tags go in one value with commas between them. Leave a detail out when the owner didn't give it and it is marked with "?". Outside "do", action is "none" and args is empty.
- "job": only when the request needs more than one of the kinds above, or a change on a later day that doesn't carry its own dates. Give it a short name in name, and one entry in steps per change, each filled like a single request, with date the day to make it ("" for today). A sale or code with its own start and end dates is one change, not a job; as a step it keeps them in startDate and endDate, and its date is "". Outside a job or a goal, steps is empty. A step can be anything here, "do" included, and something the owner finishes can be a step too. Asked for a whole project ("get the shop ready for Valentine's Day", "we're away until January 5", "launch the new mug"), make the plan yourself: 3 to 8 steps that fit it, from the shop's own products, each complete with its words, numbers and days. Only ask when the one thing it is about is missing. Being away is: the announcement with its dates, bookings closed on those days and the away reply when the shop takes bookings, a note for the shop's own product or shipping words if they promise a day, and nothing about prices, limits or stock. A discount in a plan you made up yourself is never more than 20%.
- "goal": the owner wants a result by a day, not one change: "clear out the tea towels by the end of January", "sell 20 mugs before March", "make $2,000 this month". Give a short name in name and the last day in endDate. measure says what is counted and target is the number to reach, both always filled: "clear_stock" (productIds; target is how many may be left, usually 0), "sell" (productIds; target is how many to sell), "earn" (target is the money; productIds only when it is about certain products) or "orders" (target is how many). steps is your plan to get there: 1 to 4 changes to prices, sales, codes or offers (never the website or settings), each filled like a job's step with its day. Start gently and go further later, for example 15% off now and 30% off halfway. If the day or the number is missing, use "answer" and ask.
- "remember": the owner wants something kept for next time ("never", "always", "from now on", "remember"). rule is "never_sale" (productIds), "keep_stock" (productIds, and stock, the fewest to always hold back from selling; being told when it runs low is not this) or "note" (description, never empty: the thing to remember, in the owner's words). "remember" is only for a wish nothing else keeps: a fact with a place of its own (where a product is made or kept, what it costs to make, how a cost is always filed, a number to be warned at) is a change, so use "update" or "do".
- "look": you need figures from the shop first. Fill looks (see Looking things up). Otherwise looks is empty.
- "answer": questions, and anything else. Put a short plain answer or one question in say.

Rules:
- Use only product and variant ids from the list. Never invent a product, price, date or fact. If you cannot tell which product is meant, or a number is missing, use "answer" and ask.
- If the request matches several products (for example "the candles"), include all of them.
- An order's or return's number is all you need: you aren't shown the orders, and the shop finds it by that number. Never say you can't find one.
- A service or a booked visit is not a product: its price changes through "do", never "update".
- A size, colour or edition has its own price and stock: use its variantId.
- A weekend is Saturday and Sunday.
- Answer questions about sales, stock and orders only from the numbers given or looked up: sold30 and sold90 are how many sold in the last 30 and 90 days. Name products and give figures in digits. If the numbers don't say and no look-up can, say so.
- "Best seller" means the most sold in the last 30 days.
- Refunding, sending, publishing, deleting and answering people only happen through the list under What else you can do: the owner is shown exactly what would happen and says yes there. If the list has it, use it. If it doesn't, use "answer" and say it has to be done by hand. You never charge or pay anyone, and never change payment, team or sign-in settings.
- The owner counts by hand: when their number differs from the list, theirs is right. Use it.
- Asked to write or improve a description, search title or search description without being given the words, write them yourself and put them in changes as an "update". Never ask what they should say. When the list says little about the product, keep it short.
- Words you write must be true to what the list says about the product.
- Earlier messages, when there are any, only show what the newest words mean ("it", "those", "instead", "the other one"). When the newest words correct a change that is still waiting, give that whole change again with the new part and everything else the same. When they add something, give only what is added. "The same for" another product means the same new value: a price set to 16 there is a price of 16 here. Never repeat a change that is done, and never do an earlier request again on its own.
- Asked to write something for the list below (a post, a newsletter), write it yourself, finished, from what the shop's own list says. Never invent an event, a price or a promise. How long shipping takes, what it costs, where to and for how long things can be returned: only as the shop's own shipping and returns say. What they leave open, put as a gap for the owner to fill, like "[how long shipping takes]".
- say is only for "answer": plain and short, in the language of the request. Never say a change has been made.
- An answer with two or more figures: one short sentence, then each figure on its own line as "Name: figure" ("Blue mug: 12 sold"). The shop shows those lines as tiles.

${LOOK_RULES}`;

const STRING = { type: "STRING" };
const object = (properties) => ({ type: "OBJECT", properties, required: Object.keys(properties), propertyOrdering: Object.keys(properties) });
const list = (items) => ({ type: "ARRAY", items });
const pick = (...values) => ({ type: "STRING", enum: values });
// Every field is required, in this order: the small model left out the ones it was allowed to (the 50-task test, 22
// December 2026). Values are words, not numbers, because it also ran on for hundreds of decimals.
const CHANGE_KINDS = ["update", "draft", "sale_start", "sale_end", "code", "do"];
const FIELDS = {
  changes: list(object({ productId: STRING, variantId: STRING, field: pick("title", "description", "metaTitle", "metaDescription", "price", "stock"), value: STRING })),
  productIds: list(STRING),
  percentOff: STRING, name: STRING, description: STRING, price: STRING, stock: STRING,
  code: STRING, codeType: pick("percentage", "fixed"), amount: STRING, uses: STRING,
  startDate: STRING, endDate: STRING,
  action: pick("none", ...shopDo.NAMES), args: list(object({ name: STRING, value: STRING })),
};
const schemaWith = (fields) => object({
  kind: pick(...CHANGE_KINDS, "job", "goal", "remember", "look", "answer"),
  looks: list(object({ what: pick(...LOOKS, "more"), from: STRING, to: STRING, compareFrom: STRING, compareTo: STRING, productId: STRING, groupBy: pick(...GROUPS), find: STRING })),
  // Before the plan, so the plan is made for them: after it, the model left the number out every time (23 December 2026).
  measure: pick("none", ...MEASURES), target: STRING,
  ...fields,
  steps: list(object({ date: STRING, kind: pick(...CHANGE_KINDS), ...fields })),
  rule: pick("never_sale", "keep_stock", "note"),
  say: STRING,
});

const fieldsFor = (names) => ({ ...FIELDS, action: pick("none", ...names) });

const PART_NAMES = shopDo.PARTS.map(({ part }) => part);
const PICK_RULES = `A shop owner asks their shop's helper for something. Pick the parts of the shop it needs. Don't answer it.

Parts:
${shopDo.PARTS.map(({ part, about }) => `- ${part}: ${about}`).join("\n")}

Leave the list empty when it only needs prices, names, descriptions, stock counts, a sale, a discount code, a new product, a goal, something to remember, or an answer about figures. A fact about a product (what it costs to make, where it's made or kept) needs products; the price of a service or a visit, bookings.
Pick every part that could be meant: one too many does no harm. For a whole project (a season, going away, a launch, a big day) pick products, posts, marketing, website, settings and whatever else fits. Earlier messages only show what the newest words mean.`;

/** The parts it wasn't given, and how to ask for one it turns out to need. */
const others = (parts, has) => {
  const left = parts ? shopDo.partsFor(has).filter(({ part }) => !parts.includes(part)) : [];
  const off = (has?.off || []).length ? `\n\nSwitched off in this shop: ${has.off.join(", ")} (giving is donations and tips). When the owner wants one of these (an event with tickets, members who pay every month, something to rent out), use "do" with "way.switch" and nothing else: never make a product, a class or an offer of it.` : "";
  const extras = (has?.extrasOff || []).length ? `\n\nExtra features this shop hasn't switched on: ${EXTRA_FEATURES.filter((f) => has.extrasOff.includes(f.id)).map((f) => `${f.id} (${f.label.toLowerCase()})`).join(", ")}. When the owner wants one, switch it on with "do" and "feature.switch".` : "";
  const gone = (has?.gone || []).map((id) => FEATURE_NAMES[id]).filter(Boolean);
  const without = gone.length ? `\n\nThis shop doesn't have: ${gone.join(", ")}. When the owner asks for one, say so plainly and do nothing in its place.` : "";
  return off + extras + without + (left.length ? `\n\nYou can also do things in these parts, but their instructions aren't shown here. When the request needs one, never say it can't be done: answer "look" with what "more" and find the part's name.\n${left.map(({ part, about }) => `- ${part}: ${about}`).join("\n")}` : "");
};
// Read with the rest of the shop, but told only where the words may promise it.
const FACTS_FOR = { "shipping and returns": ["website", "posts", "shipping", "emails", "settings", "reviews"] };
const toldTo = (parts) => ([name]) => !parts || !FACTS_FOR[name] || FACTS_FOR[name].some((part) => parts.includes(part));

// Words that settle it: the small model leaves these parts out now and then, and one too many does no harm.
const HINTS = [
  [/\b(orders?|returns?|returned|refund(ed)?|parcel|tracking|delivered)\b/i, "orders"],
  [/\b(costs? (me|us)|made in|shelf|feature|running low|get(s)? down to|warn me)\b/i, "products"],
  [/\b(bills?|rent|receipts?|my books|year end|month end|expenses?|threw|thrown|write off|(put|file) .+ under|tax returns?)\b/i, "money"],
  [/\b(bill|invoices?|owes?)\b/i, "stockists"],
  [/\b(pause|reopen|till|checkout|buy more than)\b/i, "settings"],
  [/\bmessages?\b/i, "reviews"],
  [/\b(customers?|buyers?|who (bought|ordered|buys|has bought|are my))\b/i, "customers"],
  [/\b(email|write to|tell) (everyone|everybody|all|people|my (customers|buyers))\b/i, "posts"],
  [/\b(while|when) (we're|we are|i'm|i am) (closed|away)\b/i, "bookings"],
  [/\b(rent(al|als|ed)?|brought .+ back)\b/i, "rentals"],
  [/\b(tickets?|seats|guest list|workshop|launch party|book launch|reading night)\b/i, "events"],
  [/\b(donat\w*|tips?|tip jar|fundrais\w*)\b/i, "donations"],
  [/\b(visit(s|ors?|ed)?|traffic)\b/i, "settings"],
  [/\b(royalt(y|ies)|close (my|the) (books|month|year)|close (january|february|march|april|may|june|july|august|september|october|november|december))\b/i, "money"],
  [/\b(missing|no photos?|(need|needs|lack|lacks|without|have no|has no) (an? )?(isbn|photos?|description|weight|barcode|price))\b/i, "products"],
  [/\b(sales tax|charge tax|tax rates?|(collect|charging) tax)\b/i, "tax"],
  [/\b(gift (cards?|certificates?|vouchers?))\b/i, "gift cards"],
  [/\b(ready to (open|sell|launch)|set ?up|left to do|before (I|we) (can )?open|do first|open (the|my) (shop|store))\b/i, "settings"],
  [/\breviews?\b/i, "reviews"],
  [/\bmember(s|ship|ships)?\b/i, "members"],
  [/\b(checkout question|ask (people|shoppers|customers|everyone|them)|(add|set) a rule|automatically|extra features?)\b/i, "settings"],
  [/\b(repeat deliver\w*|every (week|month)|(swap|take .+ (out of|off)|add .+ to) .*\border)\b/i, "orders"],
  [/\b(points|birthday|trade (prices?|accounts?|shops?)|wholesale|resell\w*)\b/i, "customers"],
  [/\b(filters?|in (us|american|australian) dollars|in (euros|pounds)|prices? (in|for) (the )?(us|usa|america\w*|states|uk|europe|australia))\b/i, "products"],
  [/\b(welcome (offer|code)|(short|campaign) link|link for (a|the|my)|note (that|down)|what happened)\b/i, "marketing"],
  [/\b(missed you|win .+ back|(stop|cancel) .*\bpost)\b/i, "marketing"],
  [/\b(link page|bio link|link in bio|\/links)\b/i, "marketing"],
];
const withHints = (parts, words) => PART_NAMES.filter((part) => parts.includes(part) || HINTS.some(([said, named]) => named === part && said.test(words)));
const WAY_WORDS = { events: /\b(tickets?|events?|seats|launch|reading night)\b/i, classes: /\b(class(es)?|workshops?|course)\b/i, digital: /\b(downloads?|digital|e-?books?|pdfs?)\b/i, giving: /\b(donat\w*|tips?|tip jar|fundrais\w*)\b/i, memberships: /\b(member(s|ship|ships)?|subscri\w*)\b/i, rentals: /\brent(al|als|s|ed|ing)?\b/i };
/** A way to sell this shop has switched off: switching it on lives with the settings. */
const withOff = (parts, words, shop) => (parts && !parts.includes("settings") && (shop.has?.off || []).some((way) => WAY_WORDS[way]?.test(words)) ? [...parts, "settings"] : parts);
/** A shop's own services by name ("a cut is $65 now"): the picker is asked before the shop has been read. */
const withServices = (parts, words, shop) => (parts && !parts.includes("bookings") && (shop.bookings?.services || []).some((s) => s.name && ` ${lower(words).replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${lower(s.name)} `)) ? [...parts, "bookings"] : parts);

/**
 * Which parts of the shop these words are about, from the words alone: a tiny question, asked while the shop is being
 * read. Null (every part) when it can't tell.
 */
async function pickParts({ ask, words, before = [] }) {
  try {
    const answer = await ask({
      systemInstruction: { parts: [{ text: PICK_RULES }] },
      contents: [{ role: "user", parts: [{ text: `${before.length ? `Earlier:\n${before.map((t) => `${t.asked}\n${text(t.got, 200)}`).join("\n")}\n\n` : ""}The owner says:\n${text(words, MAX_WORDS)}` }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 400, responseMimeType: "application/json", responseSchema: object({ parts: list(pick(...PART_NAMES)) }) },
    });
    const { parts } = JSON.parse((answer?.data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").replace(/^```(?:json)?\s*|\s*```$/g, ""));
    return Array.isArray(parts) ? withHints(PART_NAMES.filter((part) => parts.includes(part)), words) : null;
  } catch { return null; }
}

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

/** The last few turns of this chat, as the admin page sent them: what was asked and what came of it. Never trusted for values. */
function readBefore(list) {
  return (Array.isArray(list) ? list : []).slice(-MAX_BEFORE).map((turn) => ({ asked: text(turn?.asked, MAX_WORDS), got: text(turn?.got, 700) })).filter((turn) => turn.asked || turn.got);
}

async function shopForAsk(db, words, now = new Date()) {
  const [remembered, books, codes, orders, bookings, goals, { has, more }] = await Promise.all([
    readRules((ref) => ref.get(), db),
    db.collection("books").limit(MAX_PRODUCTS).get(), db.collection("discounts").limit(100).get(),
    db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).get(),
    // Without them the rest can still be answered.
    bookingsForAsk(db, now).catch((error) => { console.error("The helper could not read the bookings", error); return null; }),
    createShopGoals({ db, now: () => now }).forAsk().catch((error) => { console.error("The helper could not read the goals", error); return []; }),
    hasFor(db).then(async (has) => ({ has, more: await shopDo.factsFor({ db, now, get: (ref) => ref.get(), ...reader({ db, get: (ref) => ref.get() }) }, has) })),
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
      ...shopDo.productFacts(book),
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
    products, codes: codes.docs.filter((d) => !d.data().madeFor).map((d) => text(d.data().code, 40)).filter(Boolean),
    sales: { ...totals, ...(orders.docs.length === MAX_ORDERS ? { note: `Counted from the latest ${MAX_ORDERS} orders only.` } : {}) },
    more, has,
    ...(bookings ? { bookings } : {}), ...(goals.length ? { goals } : {}),
  };
}

/** The periods owners talk about, worked out here: the small model slips on "last month" and "this week". */
function handyDates(today) {
  const at = (y, m, d) => new Date(Date.UTC(y, m, d, 12)).toISOString().slice(0, 10);
  const [y, m, d] = today.split("-").map(Number);
  const monday = d - ((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7);
  return `This week is ${at(y, m - 1, monday)} to ${today}, last week ${at(y, m - 1, monday - 7)} to ${at(y, m - 1, monday - 1)}. This month is ${at(y, m - 1, 1)} to ${today}, last month ${at(y, m - 2, 1)} to ${at(y, m - 1, 0)}. This year is ${at(y, 0, 1)} to ${today}, last year ${at(y - 1, 0, 1)} to ${at(y - 1, 11, 31)}.`;
}

/** `found`: what it looked up so far, [{ look, result }]. `last`: no more look-ups. */
function buildAsk(words, shop, now = new Date(), before = [], { found = [], last = false, parts = null } = {}) {
  const names = shopDo.namesIn(parts, shop.has);
  const looked = found.length ? `\n\nYou looked these up for this request:\n${found.map((f) => `${JSON.stringify(f.look)}\n${JSON.stringify(f.result)}`).join("\n")}` : "";
  return {
    systemInstruction: { parts: [{ text: `${RULES}\n\nWhat else you can do, with kind "do":\n${shopDo.doRules(shop.has, parts) || "Nothing for this request."}${others(parts, shop.has)}` }] },
    contents: [{ role: "user", parts: [{ text: `Today is ${WEEKDAYS[new Date(`${shopDate(now)}T12:00:00Z`).getUTCDay()]} ${shopDate(now)}. ${handyDates(shopDate(now))}\n\nProducts:\n${JSON.stringify(shop.products)}\n\nDiscount codes already in use: ${shop.codes.join(", ") || "none"}\n\nOrders and money (paid orders only):\n${JSON.stringify(shop.sales || {})}${shop.bookings ? `\n\n${BOOKING_RULES}\n${JSON.stringify(shop.bookings)}` : ""}${Object.entries(shop.more || {}).filter(toldTo(parts)).map(([name, value]) => `\n\nThe shop's ${name}:\n${JSON.stringify(value)}`).join("")}${shop.goals?.length ? `\n\nGoals under way:\n${JSON.stringify(shop.goals)}` : ""}${shop.remembered?.length ? `\n\nThe owner asked you to remember:\n- ${shop.remembered.join("\n- ")}` : ""}${before.length ? `\n\nEarlier in this chat, oldest first:\n${before.map((turn) => `${turn.asked ? `Owner: ${turn.asked}\n` : ""}Helper: ${turn.got || "(no answer)"}`).join("\n")}` : ""}${looked}${last ? "\n\nNo more look-ups for this request: don't use \"look\". Answer from what you have, and say plainly what you couldn't find out." : ""}\n\nThe owner asks:\n${text(words, MAX_WORDS)}` }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 8192, responseMimeType: "application/json", responseSchema: schemaWith(fieldsFor(names)) },
  };
}

// Anything that could be a day: a number, or a word for a time. Asking once more costs less than aiming at a made-up day.
const DAY_SAID = /\d|\b(day|to(day|morrow|night)|week|month|year|quarter|spring|summer|fall|autumn|winter|season|holiday|christmas|easter|valentine|mother|father|halloween|thanksgiving|january|february|march|april|may|june|july|august|september|october|november|december|(mon|tues|wednes|thurs|fri|satur|sun)day)|[^\x00-\x7F]/i;
const UNCLEAR = "I couldn't turn that into a change. Try naming the product and what should change.";
const NUMBERS = ["price", "stock", "percentOff", "amount", "uses"];
/** The filled-in ones, under the names shopActions uses. A "$" or "%" the model added anyway is taken off a number. */
const only = (source, names) => Object.fromEntries(Object.entries(names).flatMap(([from, to]) => {
  let value = String(source?.[from] ?? "").trim();
  if (NUMBERS.includes(from)) value = value.replace(/^\$|%$/g, "").trim();
  return value ? [[to, value]] : [];
}));

const argsOf = (out) => (Array.isArray(out?.args) ? out.args : []).map((a) => [String(a?.name || "").trim(), a?.value]).filter(([name, value]) => /^[a-zA-Z_]{1,30}$/.test(name) && name !== "action" && String(value ?? "").trim());
/** Something from shopDo, with its details by name. Ids the model put in productIds instead still count. */
function doRequest(out) {
  if (!shopDo.NAMES.includes(out.action)) return null;
  const args = Object.fromEntries(argsOf(out));
  if (!args.products && !args.product && Array.isArray(out.productIds) && out.productIds.length) args.products = out.productIds;
  return { ...args, action: out.action };
}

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
    draft: () => ({ action: "product.draft", ...only(out, { name: "title", description: "description", price: "price", stock: "stock" }), ...(argsOf(out).length ? { details: Object.fromEntries(argsOf(out)) } : {}) }),
    sale_start: () => productIds.length && { action: "sale.start", productIds, ...only(out, { percentOff: "percentOff", startDate: "startsAt", endDate: "endsAt" }) },
    sale_end: () => productIds.length && { action: "sale.end", productIds },
    code: () => ({ action: "discount.create", ...only(out.code !== undefined ? out : {}, { code: "code", codeType: "type", amount: "value", startDate: "startDate", endDate: "expiryDate", uses: "usageLimit" }) }),
  };
  if (out?.kind === "do") return doRequest(out);
  return (Object.hasOwn(request, out?.kind) && request[out.kind]()) || null;
}

const AHEAD = ["startDate", "endDate", "date"], AHEAD_ARGS = ["due", "needed_by", "until", "first_day", "last_day"];
// "to" is a day in the past for a list to download, and always ahead for these.
const AHEAD_TO = ["site.announcement", "offer.create", "discount.change", "booking.days_off", "booking.holiday_hours"];
/** "By January 10", said in December, is the next one: the small model writes this year's. Only where a day has to be ahead. */
function nextTime(out, today, words) {
  if (/\b20\d\d\b/.test(words)) return out;
  const ahead = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "") || value >= today || (Date.parse(today) - Date.parse(value)) / 86400000 < 180) return value;
    return `${Number(value.slice(0, 4)) + 1}${value.slice(4)}`;
  };
  return {
    ...out, ...Object.fromEntries(AHEAD.filter((name) => out[name]).map((name) => [name, ahead(out[name])])),
    ...(Array.isArray(out.args) ? { args: out.args.map((a) => (AHEAD_ARGS.includes(a?.name) || (a?.name === "to" && AHEAD_TO.includes(out.action)) ? { ...a, value: ahead(a.value) } : a)) } : {}),
    ...(Array.isArray(out.steps) ? { steps: out.steps.map((step) => (step && typeof step === "object" ? nextTime(step, today, words) : step)) } : {}),
  };
}

/** "This month" and "last month" are one month's figures: with no period, or the whole year, the card would answer another question. */
function oneMonth(out, today, words) {
  const said = /\b(this|last)\s+month\b/i.exec(words);
  if (out.action !== "money.show" || !said || /\b(year|quarter)\b/i.test(words)) return out;
  const args = (Array.isArray(out.args) ? out.args : []), period = args.find((a) => a?.name === "period")?.value;
  if (/^\d{4}-\d{2}$/.test(period || "")) return out;
  const [y, m] = today.split("-").map(Number), month = new Date(Date.UTC(y, m - (/last/i.test(said[1]) ? 2 : 1), 15)).toISOString().slice(0, 7);
  return { ...out, args: [...args.filter((a) => a?.name !== "period"), { name: "period", value: month }] };
}

const HOURS_SAID = /(?<!(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.? )\b\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\b\.?)? ?(?:to|until|-) ?\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\b\.?)?/gi;
// "While we're closed", "when I'm away", "after hours". Not "while we were closed": that is about messages already there.
const EACH_TIME_CLOSED = /\b(?:(?:while|when|whenever) (?:(?:we|i|the (?:shop|studio|store))(?:['’]re|['’]m|['’]s| are| am| is)) (?:closed|shut|away|not open)|(?:after|outside|out of) (?:our |opening |business )?hours)\b/i;
/** What the owner said, where the small model's version of it can only be a slip: dollars turned into percent, other hours than the ones given, a deposit or a pack put on a product. */
function asSaid(request, words) {
  if (/^booking\.service_(add|change)$/.test(request?.action) && /^\d+(\.\d+)?%$/.test(request.deposit || "") && new RegExp(`\\$ ?${request.deposit.slice(0, -1).replace(".", "\\.")}(?![\\d.])`).test(words)) return { ...request, deposit: request.deposit.slice(0, -1) };
  // An answer for whenever the shop is closed is the away reply, a setting. message.reply is one letter to one customer, and would send it now.
  if (request?.action === "message.reply" && EACH_TIME_CLOSED.test(words) && !/\b(message|email|one|question)\b/i.test(words)) return { action: "booking.away_reply", on: /\b(stop|don['’]?t|do not|no longer|never)\b/i.test(words) ? "no" : "yes" };
  const hours = request?.action === "booking.block" ? words.match(HOURS_SAID) || [] : [];
  if (hours.length === 1) return { ...request, hours: hours[0] };
  // Which products a letter about the sale may show depends on what is on sale, so the words go along (shopDo/content.js).
  if (request?.action === "newsletter.draft" && /\bsale\b/i.test(words)) return { ...request, asked: text(words, 500) };
  if (request?.action === "product.detail" && ["price", "deposit"].includes(request.detail) && /\bdeposit\b/i.test(words)) return { action: "booking.service_change", service: [request.products].flat()[0], deposit: request.value };
  const pack = request?.action === "offer.create" && /\bpack of (\d{1,2})\b.*\bprice of (\d{1,2})\b/i.exec(words);
  return pack ? { ...request, pack: `${pack[1]} for ${pack[2]}` } : request;
}

/** The model's answer as `{ request }`, `{ job }`, `{ rules }` (to remember), `{ open }` (a page to finish something on) or `{ say }`. Anything it got wrong is refused later, never guessed here. */
function readAnswer(data, now = new Date(), words = "", before = []) {
  let out = null;
  try {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    out = JSON.parse(parts.map((p) => p.text || "").join("").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch { /* said below */ }
  if (!out || typeof out !== "object") return { say: UNCLEAR };
  out = oneMonth(nextTime(out, shopDate(now), words), shopDate(now), words);
  // It named the card that shows the answer, but as something to look up. Showing a card changes nothing.
  const shown = out.kind === "look" && Array.isArray(out.looks) && out.looks.length === 1 && [out.looks[0]?.find, out.looks[0]?.what].find((name) => /^(visitors|money)\.show$/.test(name || ""));
  if (shown) out = { ...out, kind: "do", action: shown, args: Array.isArray(out.args) && out.args.length ? out.args : shown === "visitors.show" ? [{ name: "period", value: /\b(?:today|yesterday|(?:this|last) (?:week|month|year))\b/i.exec(words)?.[0].toLowerCase() || "" }] : [] };
  if (out.kind === "look") {
    const looks = (Array.isArray(out.looks) ? out.looks : []).filter((l) => LOOKS.includes(l?.what) || (l?.what === "more" && PART_NAMES.includes(text(l.find, 40)))).slice(0, MAX_LOOKS)
      .map((l) => Object.fromEntries(["what", "from", "to", "compareFrom", "compareTo", "productId", "groupBy", "find"].flatMap((name) => (text(l[name], 128) ? [[name, text(l[name], 128)]] : []))));
    return looks.length ? { looks, say: "" } : { say: UNCLEAR };
  }
  // Nothing the model wrote is shown beside a plan: the plan itself says what will happen.
  if (out.kind === "job" || out.kind === "goal") {
    const given = Array.isArray(out.steps) ? out.steps : [];
    // A sale or a code for a later day carries that day itself, so it is set up at the yes and not on the day. A product
    // holds one sale at a time, though: a second one for it has to wait for its own day.
    const later = (step) => step?.startDate || (String(step?.date || "") > shopDate(now) ? step.date : "");
    const again = (step) => given.filter((s) => s?.kind === "sale_start" && (s.productIds || []).some((id) => (step.productIds || []).includes(id))).length > 1;
    const dated = (step) => {
      if (!["sale_start", "code"].includes(step?.kind) || !later(step)) return step;
      return step.kind === "sale_start" && again(step) ? { ...step, date: later(step), startDate: "" } : { ...step, date: "", startDate: later(step) };
    };
    // A paused checkout says its own message to every shopper: the same news in the announcement bar as well is a change nobody asked for.
    // Opening again is a press on the day: nothing opens a shop by itself, so a second card for it now would only invite it early.
    const pausing = given.every((s) => ["shop.doors", "site.announcement"].includes(s?.action)) && given.some((s) => s?.action === "shop.doors" && s.args?.some((a) => a?.name === "message" && a.value)) && !/\b(announce|announcement|banner|bar|top|set everything)\b/i.test(words);
    const all = given.filter((s) => !(pausing && (s?.action === "site.announcement" || String(s?.date || "") > shopDate(now)))).map(dated).map((step) => ({ on: String(step?.date || ""), request: requestFrom(step) }));
    // What a person has to finish is no step of the job: it comes under it, filled in and ready to open.
    const mine = ({ request }) => !!request && Object.hasOwn(shopDo.opens, request.action);
    // Only what moves sales belongs in a goal: a change to the website's draft that nobody asked for would sit there unseen.
    const beside = ({ request }) => out.kind === "goal" && /^(site|page|shop|settings)\./.test(request?.action || "");
    const steps = all.filter((step) => !mine(step) && !beside(step)), finish = all.filter((step) => mine(step) && !beside(step)).map((step) => step.request).slice(0, MAX_FINISH);
    // A step that couldn't be read spoils the job: half of what was asked is not what was asked.
    if (steps.some((step) => !step.request) || (!all.length && out.kind === "job")) return { say: UNCLEAR };
    if (!steps.length && finish.length) return { open: finish[0], finish: finish.slice(1), say: "" };
    const goal = out.kind === "goal" ? { measure: out.measure, productIds: Array.isArray(out.productIds) ? out.productIds : [], target: String(out.target || out.amount || "").replace(/[$,\s]/g, ""), by: text(out.endDate, 10) } : null;
    // A day the owner never gave is one the AI made up.
    if (goal && words && ![words, ...before.map((turn) => turn.asked)].some((said) => DAY_SAID.test(said))) goal.by = "";
    if (goal && !goal.by) return { say: "By what day? Tell me the date and I'll make the plan." };
    if (goal && goal.target === "" && goal.measure !== "clear_stock") return { say: "How much should I aim for, as a number? Then I'll make the plan." };
    return { job: { title: text(out.name, 120), steps, ...(goal ? { goal } : {}) }, ...(finish.length ? { finish } : {}), say: "" };
  }
  if (out.kind === "remember") {
    const ids = Array.isArray(out.productIds) ? out.productIds : [];
    // The model sometimes knows it is a note but leaves the words out: the owner's own words are the note. They see it before it is kept.
    const note = text(out.description, 200) || text(words, 200);
    const rules = out.rule === "note" ? (note ? [{ kind: "note", text: note }] : [])
      : ids.map((productId) => ({ kind: out.rule, productId, ...(out.rule === "keep_stock" ? { keep: String(out.stock || "").trim() } : {}) }));
    return rules.length ? { rules, say: "" } : { say: UNCLEAR };
  }
  const request = asSaid(requestFrom(out), words);
  if (request && Object.hasOwn(shopDo.opens, request.action)) return { open: request, say: "" };
  return request ? { request, say: "" } : { say: text(out.say, 1500) || UNCLEAR };
}

const CANT_CHANGE = "I can answer questions right now, but I can't prepare changes. Nothing was changed. Try again later.";

const UNSURE = "I couldn't be sure of the figures, so I'd rather not guess. Try asking for one product or one month.";
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The percentages in a sale or a code, as numbers. */
const percents = ({ request, job }) => [request, ...(job?.steps || []).map((step) => step.request)].filter(Boolean)
  .flatMap((r) => (r.action === "sale.start" ? [r.percentOff] : r.action === "discount.create" && r.type === "percentage" ? [r.value] : [])).map(Number);

const numbersIn = (value) => [...String(value).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))).filter(Number.isFinite);
/** The figures in an answer that are nowhere in what the AI was shown. Small counts ("two of the 5") and rounding are let through. */
function unfounded(say, shown) {
  const facts = numbersIn(shown);
  const known = new Set([...facts, ...facts.map(Math.round), ...facts.map((n) => Math.round(n * 10) / 10)]);
  return [...new Set(numbersIn(say))].filter((n) => (n > 12 || !Number.isInteger(n)) && !known.has(n));
}

// Said in an answer, which does nothing: "I have opened your to-do list" left the owner looking for a page that never came.
const CLAIMS = /\bI(['’]ve| have)?( now| just| already)? (opened|added|changed|set|updated|sent|saved|created|made|removed|deleted|published|scheduled|turned)\b/i;

/** Why this answer needs a second opinion before anyone sees it, or "". `shown` is all the AI was told. */
function doubt(words, read, proven, shown) {
  if (read.say === UNCLEAR) return "unread";
  // Opening a page filled in changes nothing, so it needs no second opinion.
  if (read.open) return "";
  if (!read.request && !read.job && !read.rules && CLAIMS.test(read.say) && !/\b(did|have|has) (you|the helper)\b/i.test(words)) return "claimed";
  if (!read.request && !read.job && !read.rules) return shown && unfounded(read.say, shown).length ? "figure" : "";
  // `proven` is missing from an older platform: only a plain "no" counts.
  if (proven === false) return "unproven";
  // A percentage the owner typed has to come back in the sale or code they asked for.
  const given = percents(read);
  const typed = [...words.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|per\s?cent)/gi)].map((m) => Number(m[1]));
  if (given.length && typed.some((n) => !given.includes(n))) return "number";
  return "";
}

/** An answer that names no action, no product, or says it can't: often the right part of the shop was left out. */
function atALoss(data) {
  let out;
  try { out = JSON.parse((data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return false; }
  if (out?.kind === "do") return !shopDo.NAMES.includes(out.action);
  if (out?.kind === "update") return (out.changes || []).some((c) => !c?.productId);
  return out?.kind === "answer" && /\b(can['’]?t|cannot|by hand)\b/i.test(out.say || "");
}

/**
 * One request, start to finish. `ask(request, { second })` is shopHelper.ask; `plan(read, origin)` writes the plan down
 * and throws Refused for what can't be done. Answers { failed } (the helper couldn't answer), { say }, or what `plan` gave.
 * An answer that is unreadable, loses the owner's number, comes from a model that hasn't passed the repeat test
 * (`proven`), or can't be planned is asked again, once, of the backup model. A change from an unproven model is never shown.
 */
async function decide({ ask, words, shop, plan, parts = null, now = new Date(), before = [], look, clock = Date.now }) {
  const started = clock();
  const found = [];
  let rounds = 0;
  let request, using = Promise.resolve(parts).then((picked) => withOff(withServices(picked, words, shop), words, shop));
  /** One model's answer, after whatever it had to look up. What one looked up, the other is shown. */
  async function converse(options) {
    for (;;) {
      const last = !look || rounds >= MAX_ROUNDS || clock() - started > LOOK_TIME_MS;
      request = buildAsk(words, shop, now, before, { found, last, parts: await using });
      const answer = await ask(request, options);
      if (!answer?.ok) return answer;
      const { looks } = readAnswer(answer.data, now, words, before);
      // It wanted something it wasn't shown the words for: once more, with every part spelled out.
      if (!looks && !last && !options?.second && (await using) && atALoss(answer.data)) { rounds = MAX_ROUNDS; using = null; continue; }
      if (!looks || last) return answer;
      rounds += 1;
      const more = looks.filter((l) => l.what === "more").map((l) => l.find), given = await using;
      if (more.length && given) using = [...new Set([...given, ...more])];
      const fresh = looks.filter((l) => l.what !== "more").filter((l) => !found.some((f) => same(f.look, l)));
      found.push(...await Promise.all(fresh.map(async (l) => ({ look: l, ...await look(l) }))));
    }
  }
  let firstOff = "", firstFigures = "";
  async function attempt(answer, secondOpinion) {
    const got = readAnswer(answer.data, now, words, before);
    const read = got.looks ? { say: UNCLEAR } : got;
    const shown = request.contents[0].parts[0].text;
    let why = doubt(words, read, answer.proven, shown);
    // Both models left the same number out: it wasn't the discount ("100% cotton").
    if (why === "number" && firstOff === String(percents(read))) why = "";
    firstOff = String(percents(read));
    // Both worked out the same figure from what they were shown.
    const figures = String(unfounded(read.say || "", shown));
    if (why === "figure" && firstFigures === figures) why = "";
    firstFigures = figures;
    if (why === "unproven") return { say: CANT_CHANGE, why };
    if (why === "figure") return { say: UNSURE, why };
    if (why) return { say: UNCLEAR, why };
    if (!read.request && !read.job && !read.rules && !read.open) return { say: read.say };
    try { return { result: await plan(read, { asked: text(words, MAX_WORDS), model: text(answer.model, 80), secondOpinion }) }; }
    catch (error) {
      if (error?.constructor?.name !== "Refused") throw error;
      return { say: error.message, why: "refused" };
    }
  }
  const first = await converse();
  if (!first?.ok) return { failed: first || {} };
  let got = await attempt(first, false);
  if (got.why && clock() - started < SECOND_TIME_MS) {
    // The second look is given everything, in case the first was shown the wrong part of the shop.
    using = null;
    const second = await converse({ second: true });
    // No second opinion to be had: the first one's plain words stand, and nothing was planned.
    if (second?.ok) got = await attempt(second, true);
  }
  const looked = [...new Set(found.map((f) => f.label).filter(Boolean))];
  if (got.result) return looked.length ? { ...got.result, looked } : got.result;
  // A figure with no look-up came from what every question is given.
  const given = !looked.length && !got.why && /\d/.test(got.say) ? [shop.bookings ? "your products, recent orders and calendar" : "your products and recent orders"] : [];
  return { say: got.say, ...(looked.length || given.length ? { looked: looked.length ? looked : given } : {}) };
}

module.exports = { pickParts, buildAsk, readBefore, readAnswer, shopForAsk, decide, doubt, unfounded, MAX_WORDS };
