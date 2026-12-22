// "Ask for something" (shop helper plan, step 3): the owner's own words become one of the safe actions in
// shopActions.js, or a short answer. The AI only ever fills in this form; it changes nothing. The shop's own products
// and codes are all it is shown: nothing a customer wrote (orders, reviews, messages) ever reaches it.
//
//   buildAsk(words, shop)  -> the request for the helper (shopHelper.ask)
//   readAnswer(data)       -> { say } or { request } for shopActions.propose
//   shopForAsk(db, words)  -> the shop as the AI sees it
"use strict";
const { shopDate } = require("./shared/preorder");

const MAX_WORDS = 600;
const MAX_PRODUCTS = 300;
const MAX_CATALOGUE_CHARS = 120_000;

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const lower = (value) => String(value ?? "").toLowerCase();

const RULES = `You turn a shop owner's request into ONE change to their shop, as JSON. The shop software shows the owner the exact change and only makes it if they say yes.

Kinds:
- "update": change a product's name, description, search title, search description, price or stock count. One entry in items per product (or per size, colour or edition). Include only the fields that change. Stock is the new total, so for "3 more arrived" add 3 to the current stock.
- "draft": add a new product, hidden until the owner publishes it. It needs a name and a price.
- "sale_start": put products on sale by a percentage, optionally between two dates.
- "sale_end": end the sale on products.
- "code": make a discount code, a percentage or an amount off the whole order, optionally with dates and a limit on uses.
- "answer": anything else. Put a short plain answer or one question in "say".

Rules:
- Use only product and variant ids from the list. Never invent a product, price, date or fact. If you cannot tell which product is meant, or a number is missing, use "answer" and ask.
- If the request matches several products (for example "the candles"), include all of them.
- You cannot refund, charge, pay, mark paid, delete, publish, email anyone or change settings. For those, use "answer" and say it has to be done by hand.
- One kind of change per request. If they ask for two different kinds, do the first and say in "say" to ask for the other after.
- Words you write must be true to what the list says about the product.
- "say" is plain and short, in the language of the request.`;

const STRING = { type: "STRING" }, NUMBER = { type: "NUMBER" };
const object = (properties, required) => ({ type: "OBJECT", properties, ...(required ? { required } : {}) });
const SCHEMA = object({
  kind: { type: "STRING", enum: ["update", "draft", "sale_start", "sale_end", "code", "answer"] },
  say: STRING,
  items: { type: "ARRAY", items: object({ productId: STRING, variantId: STRING, title: STRING, description: STRING, metaTitle: STRING, metaDescription: STRING, price: NUMBER, stock: NUMBER }, ["productId"]) },
  productIds: { type: "ARRAY", items: STRING },
  percentOff: NUMBER, startsAt: STRING, endsAt: STRING,
  draft: object({ title: STRING, description: STRING, price: NUMBER, stock: NUMBER }),
  code: object({ code: STRING, type: { type: "STRING", enum: ["percentage", "fixed"] }, value: NUMBER, startDate: STRING, expiryDate: STRING, usageLimit: NUMBER }),
}, ["kind"]);

/** Descriptions are long, so only the products the owner seems to mean carry theirs. */
function meant(product, words) {
  const said = lower(words);
  return lower(product.title).split(/[^\p{L}\p{N}]+/u).some((part) => part.length > 3 && said.includes(part));
}

async function shopForAsk(db, words) {
  const [books, codes] = await Promise.all([db.collection("books").limit(MAX_PRODUCTS).get(), db.collection("discounts").limit(100).get()]);
  const products = [];
  let chars = 0;
  for (const doc of books.docs) {
    const book = doc.data();
    if (book.status === "archived") continue;
    const tracked = book.trackInventory === true;
    const product = {
      id: doc.id, title: text(book.title, 200), price: book.retailPrice ?? null, status: book.status || "draft",
      ...(tracked ? { stock: book.stockLevel ?? 0 } : {}),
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
  return { products, codes: codes.docs.map((d) => text(d.data().code, 40)).filter(Boolean) };
}

function buildAsk(words, shop, now = new Date()) {
  return {
    systemInstruction: { parts: [{ text: RULES }] },
    contents: [{ role: "user", parts: [{ text: `Today is ${shopDate(now)}.\n\nProducts:\n${JSON.stringify(shop.products)}\n\nDiscount codes already in use: ${shop.codes.join(", ") || "none"}\n\nThe owner asks:\n${text(words, MAX_WORDS)}` }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: "application/json", responseSchema: SCHEMA },
  };
}

const UNCLEAR = "I couldn't turn that into a change. Try naming the product and what should change.";
const given = (value) => value !== undefined && value !== null && value !== "";
const only = (source, keys) => Object.fromEntries(keys.filter((k) => given(source?.[k])).map((k) => [k, source[k]]));

/** The model's answer as an action shopActions can check. Anything it got wrong is refused there, never guessed here. */
function readAnswer(data) {
  let out = null;
  try {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    out = JSON.parse(parts.map((p) => p.text || "").join("").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch { /* said below */ }
  if (!out || typeof out !== "object") return { say: UNCLEAR };
  const say = text(out.say, 600);
  const items = Array.isArray(out.items) ? out.items : [];
  const productIds = Array.isArray(out.productIds) ? out.productIds : [];
  const request = {
    update: () => items.length && {
      action: "product.update",
      items: items.map((item) => ({ productId: item?.productId, variantId: item?.variantId || "", set: only(item, ["title", "description", "metaTitle", "metaDescription", "price", "stock"]) })),
    },
    draft: () => out.draft && { action: "product.draft", ...only(out.draft, ["title", "description", "price", "stock"]) },
    sale_start: () => productIds.length && { action: "sale.start", productIds, percentOff: out.percentOff, ...only(out, ["startsAt", "endsAt"]) },
    sale_end: () => productIds.length && { action: "sale.end", productIds },
    code: () => out.code && { action: "discount.create", ...only(out.code, ["code", "type", "value", "startDate", "expiryDate", "usageLimit"]) },
  };
  const made = Object.hasOwn(request, out.kind) ? request[out.kind]() : null;
  return made ? { request: made, say } : { say: say || UNCLEAR };
}

module.exports = { buildAsk, readAnswer, shopForAsk, MAX_WORDS };
