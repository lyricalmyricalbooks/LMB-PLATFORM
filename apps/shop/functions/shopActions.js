// The shop helper's safe actions (shop helper plan, step 2): the only changes a helper may ask for, each shown old
// beside new before anything happens, checked again when it happens, kept in `helperChanges/{id}` and undoable.
// Nothing here refunds, charges, pays, deletes, emails, publishes or touches a setting: those are simply not on the list.
//
//   propose({ action, ... })  reads the shop and writes down exactly what would change. Changes nothing.
//   apply(id)                 makes those changes, leaving out any line whose value moved since it was shown.
//   undo(id)                  puts the old values back, leaving out any line changed since. A made draft is archived and
//                             a made code is switched off, never deleted.
//   dismiss(id), list()
//
// Actions:
//   product.update  { items: [{ productId, variantId?, set: { title, description, metaTitle, metaDescription, price, stock } }] }   stock "+3" or "-2" changes the count by that much
//   product.draft   { title, description?, price, stock? }
//   sale.start      { productIds, percentOff, startsAt?, endsAt? }
//   sale.end        { productIds }
//   discount.create { code, type: "percentage"|"fixed", value, startDate?, expiryDate?, usageLimit? }
//
// `helperChanges` has no rule in firestore.rules: only the server reads or writes it.
"use strict";
const { shopDate } = require("./shared/preorder");
const { discountRecord } = require("./shared/discountRecord");
const { check } = require("./shared/edge");
const { readRules } = require("./shopRules");
const { kindsOf } = require("./shopApprovals");

const COLLECTION = "helperChanges";
const DAYS_TO_ANSWER = 7;
const MAX_PRODUCTS = 100;
const LIST_LIMIT = 30;

const WORDS = { title: ["Name", 200], description: ["Description", 10000], metaTitle: ["Search title", 120], metaDescription: ["Search description", 320] };
const LABELS = { retailPrice: "Price", price: "Price", stockLevel: "Stock", isOnSale: "On sale", salePrice: "Sale price", saleStartsAt: "Sale starts", saleEndsAt: "Sale ends" };

/** Something the owner can read; anything else thrown is a fault and stays a fault. */
class Refused extends Error {}
const refuse = (message) => { throw new Refused(message); };

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const cents = (value) => Math.round(value * 100) / 100;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const variantsOf = (book) => (Array.isArray(book.variants) ? book.variants.filter(Boolean) : []);

function money(value) {
  const n = Number(value);
  if (value === "" || value === null || !Number.isFinite(n) || n < 0 || n > 1000000) refuse("Give a price of 0 or more.");
  return cents(n);
}
function count(value) {
  const n = Number(value);
  if (value === "" || value === null || !Number.isInteger(n) || n < 0 || n > 1000000) refuse("Give the stock as a whole number, 0 or more.");
  return n;
}
function day(value) {
  const raw = text(value, 10);
  if (!raw) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)) || new Date(raw).toISOString().slice(0, 10) !== raw) refuse("Give dates as year-month-day.");
  return raw;
}
function period(from, to, now) {
  const start = day(from), end = day(to);
  if (end && end < shopDate(now)) refuse("That end date has passed.");
  if (start && end && end < start) refuse("The end date must be on or after the start date.");
  return { start, end };
}

/** A field of the product itself, or of one of its sizes, colours or editions. Absent reads as null. */
function valueAt(book, variantId, field) {
  if (!variantId) return book[field] ?? null;
  const variant = variantsOf(book).find((v) => v.id === variantId);
  if (!variant) return undefined;
  if (field === "stockLevel") return variant.stockLevel ?? variant.stock ?? null;
  return variant[field] ?? null;
}

/** The product patch for these lines. `clear` is what takes a field away again (it had no value before). */
function patchFor(book, lines, side, clear) {
  const patch = {};
  let variants = null;
  for (const line of lines) {
    const value = line[side];
    if (!line.variantId) {
      patch[line.field] = value === null ? clear() : value;
      continue;
    }
    variants = variants || variantsOf(book).map((v) => ({ ...v }));
    const variant = variants.find((v) => v.id === line.variantId);
    if (value === null) { delete variant[line.field]; if (line.field === "stockLevel") delete variant.stock; }
    else { variant[line.field] = value; if (line.field === "stockLevel") variant.stock = value; }
  }
  if (variants) patch.variants = variants;
  return patch;
}

function lineFor(book, productId, variantId, field, to, extra = {}) {
  const from = valueAt(book, variantId, field);
  if (from === undefined) refuse("That size, colour or edition isn't on the product any more.");
  const variant = variantId ? variantsOf(book).find((v) => v.id === variantId) : null;
  const name = text(book.title, 200);
  return {
    productId, variantId: variantId || "", field, from, to,
    label: LABELS[field] || (WORDS[field] || [field])[0],
    product: variant ? `${name}, ${text(variant.name ?? variant.title, 80)}` : name,
    ...extra,
  };
}

/** The stock the stockroom link looks after is changed there: the link would undo a change made here. */
const linked = (links, productId, variantId) => typeof links?.[productId]?.[variantId || "_"] === "string";

/** The product as it is, or as it will be once `assume`d lines (a job's earlier steps) are made. */
async function readProduct({ get, db, assume }, productId) {
  if (!isId(productId)) refuse("Give the product.");
  const snap = await get(db.collection("books").doc(productId));
  if (!snap.exists) refuse("There's no such product.");
  const book = snap.data();
  const lines = assume.filter((line) => line.productId === productId);
  return lines.length ? { ...book, ...patchFor(book, lines, "to", () => null) } : book;
}

async function planUpdate(ctx, request) {
  const { links } = ctx;
  const items = Array.isArray(request.items) ? request.items : [];
  if (!items.length || items.length > MAX_PRODUCTS) refuse(`Choose between 1 and ${MAX_PRODUCTS} products.`);
  const lines = [];
  const seen = new Set();
  for (const item of items) {
    const productId = text(item?.productId, 128);
    const variantId = text(item?.variantId, 128);
    const set = item?.set || {};
    const book = await readProduct(ctx, productId);
    const push = (field, to) => {
      const key = `${productId}|${variantId}|${field}`;
      if (seen.has(key)) refuse("The same change is listed twice.");
      seen.add(key);
      const line = lineFor(book, productId, variantId, field, to);
      if (!same(line.from, line.to)) lines.push(line);
    };
    for (const [field, [label, max]] of Object.entries(WORDS)) {
      if (set[field] === undefined) continue;
      if (variantId) refuse("The words belong to the product, not to one size or colour.");
      const words = text(set[field], max);
      if (field === "title" && !words) refuse(`${label} can't be empty.`);
      push(field, words);
    }
    if (set.price !== undefined) {
      const price = money(set.price);
      if (!variantId && book.isOnSale && Number(book.salePrice) > 0 && Number(book.salePrice) >= price) {
        refuse(`${text(book.title, 200)} is on sale for ${book.salePrice}. End the sale first, or give a higher price.`);
      }
      push(variantId ? "price" : "retailPrice", price);
    }
    if (set.stock !== undefined) {
      if (!variantId && variantsOf(book).length) refuse("This product has sizes, colours or editions: say which one.");
      if (book.trackInventory !== true) refuse(`The shop doesn't count stock for ${text(book.title, 200)}.`);
      if (linked(links, productId, variantId)) refuse(`${text(book.title, 200)}'s stock comes from the stockroom. Change it there.`);
      // "+10" and "-2" are counted from what is there now, so the AI never does the sum.
      const more = /^[+-]\d{1,7}$/.test(String(set.stock).trim());
      push("stockLevel", more ? count((Number(lineFor(book, productId, variantId, "stockLevel", 0).from) || 0) + Number(set.stock)) : count(set.stock));
    }
  }
  return { lines };
}

async function planSale(ctx, request, starting) {
  const { now } = ctx;
  const ids = [...new Set((Array.isArray(request.productIds) ? request.productIds : []).map((id) => text(id, 128)))];
  if (!ids.length || ids.length > MAX_PRODUCTS) refuse(`Choose between 1 and ${MAX_PRODUCTS} products.`);
  const off = Number(request.percentOff);
  if (starting && !(Number.isInteger(off) && off >= 1 && off <= 90)) refuse("Give the sale as 1 to 90 percent off.");
  const { start, end } = starting ? period(request.startsAt, request.endsAt, now) : { start: "", end: "" };
  const reduced = (price) => cents(Number(price) * (1 - off / 100));
  const lines = [];
  const never = starting ? new Set((await readRules(ctx.get, ctx.db)).filter((r) => r.kind === "never_sale").map((r) => r.productId)) : new Set();
  const leftOut = [];
  for (const productId of ids) {
    const book = await readProduct(ctx, productId);
    if (never.has(productId)) { leftOut.push(text(book.title, 200)); continue; }
    if (!starting) {
      if (book.isOnSale) lines.push(lineFor(book, productId, "", "isOnSale", false));
      continue;
    }
    if (book.productType === "giftCard") refuse("Gift cards can't go on sale.");
    const priced = variantsOf(book).filter((v) => Number(v.price) > 0);
    if (!(Number(book.retailPrice) > 0) && !priced.length) refuse(`${text(book.title, 200)} has no price yet.`);
    // The prices the sale was worked out from: if one moves before the yes, the whole product is left out.
    const guards = [{ variantId: "", field: "retailPrice", value: book.retailPrice ?? null }, ...priced.map((v) => ({ variantId: v.id, field: "price", value: v.price }))];
    const own = [
      lineFor(book, productId, "", "isOnSale", true),
      ...(Number(book.retailPrice) > 0 ? [lineFor(book, productId, "", "salePrice", reduced(book.retailPrice))] : []),
      lineFor(book, productId, "", "saleStartsAt", start),
      lineFor(book, productId, "", "saleEndsAt", end),
      ...priced.map((v) => lineFor(book, productId, v.id, "salePrice", reduced(v.price))),
    ].filter((line) => !same(line.from, line.to) && !(line.from === null && line.to === ""));
    if (own.length) lines.push(...own.map((line, i) => (i === 0 ? { ...line, guards } : line)));
  }
  if (!lines.length && leftOut.length) refuse(`You asked me never to put ${leftOut.join(" or ")} on sale.`);
  return { lines, leftOut };
}

async function planDraft(_ctx, request) {
  const title = text(request.title, 200);
  if (!title) refuse("Give the product's name.");
  return {
    lines: [],
    make: {
      type: "product",
      data: {
        title, description: text(request.description, 10000), retailPrice: money(request.price),
        stockLevel: request.stock === undefined ? 0 : count(request.stock), status: "draft",
      },
    },
  };
}

const codeTaken = async ({ db, get }, code) => !(await get(db.collection("discounts").where("code", "==", code))).empty;

async function planDiscount(ctx, request) {
  const code = text(request.code, 40).toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) refuse("Use 3 to 32 letters, numbers, hyphens or underscores for the code.");
  const type = request.type === "fixed" ? "fixed" : request.type === "percentage" ? "percentage" : refuse("A code takes a percentage or an amount off.");
  const value = money(request.value);
  if (!(value > 0) || (type === "percentage" && value > 100)) refuse("Give a discount above 0, and no more than 100 percent.");
  const limit = request.usageLimit === undefined || request.usageLimit === null ? null : Number(request.usageLimit);
  if (limit !== null && !(Number.isInteger(limit) && limit >= 1)) refuse("Use a whole-number limit of at least 1.");
  const { start, end } = period(request.startDate, request.expiryDate, ctx.now);
  if (await codeTaken(ctx, code)) refuse(`The code ${code} is already in use.`);
  return { lines: [], make: { type: "discount", data: { code, type, value, startDate: start || null, expiryDate: end || null, usageLimit: limit } } };
}

/** A whole discounts/{id} record, the same fields the Discounts screen writes (shared/discountRecord.ts). */
function discountDocument(data, at) {
  const record = {
    ...data, isActive: true, usageCount: 0, minOrderAmount: null, minQuantity: null, maxDiscountAmount: null, onePerCustomer: false,
    forBookings: false, forTickets: false, appliesTo: "all", selectedCategories: [], selectedProducts: [], selectedTags: [],
    allowedEmailDomains: "", allowedCustomerEmails: "", description: "", buyQuantity: null, getQuantity: null, getDiscountValue: null,
    tiers: null, method: "code", title: "", giftBookId: null, giftVariantId: null, createdAt: at, updatedAt: at,
  };
  const checked = check(discountRecord, record);
  if (!checked.ok) throw new Error(`discount ${checked.error.path} has the wrong kind of value`);
  return record;
}

const ACTIONS = {
  "product.update": { plan: planUpdate, summary: (p) => `Change ${count_(p, "product")}` },
  "product.draft": { plan: planDraft, summary: (p) => `Add the draft product “${p.make.data.title}”` },
  "sale.start": { plan: (c, r) => planSale(c, r, true), together: true, summary: (p, r) => `Put ${count_(p, "product")} on sale, ${Number(r.percentOff)}% off${p.leftOut.length ? `, leaving out ${p.leftOut.join(" and ")}` : ""}` },
  "sale.end": { plan: (c, r) => planSale(c, r, false), together: true, summary: (p) => `End the sale on ${count_(p, "product")}` },
  "discount.create": { plan: planDiscount, summary: (p) => `Make the code ${p.make.data.code}` },
};
function count_(plan, noun) {
  const n = new Set(plan.lines.map((l) => l.productId)).size;
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** `{ db, deleted }`: the shop's database, and what takes a field away (FieldValue.delete()). */
function createShopActions({ db, deleted, now = () => new Date() }) {
  const records = () => db.collection(COLLECTION);
  const view = (id, record) => ({
    id, action: record.action, summary: record.summary, status: record.status, createdAt: record.createdAt, expiresAt: record.expiresAt,
    appliedAt: record.appliedAt || "", undoneAt: record.undoneAt || "",
    changes: record.lines.map(({ guards, productId, variantId, ...line }) => ({ ...line, productId, variantId })),
    make: record.make || null, skipped: record.skipped || [], kinds: kindsOf(record),
  });
  const stockLinks = async (get) => {
    const snap = await get(db.collection("systemStatus").doc("inventoryLink"));
    return (snap.exists ? snap.data()?.links : null) || {};
  };
  const note = (tx, record, message, at, by) =>
    tx.set(db.collection("audit-log").doc(), { type: record.make?.type === "discount" ? "campaigns" : "catalog", message, by, createdAt: at });

  async function planFor(request, at, assume = []) {
    const action = Object.hasOwn(ACTIONS, request.action) ? ACTIONS[request.action] : refuse("The helper can't make that change.");
    const get = (ref) => ref.get();
    const plan = await action.plan({ db, get, assume, now: at, links: await stockLinks(get) }, request);
    if (!plan.lines.length && !plan.make) refuse("Nothing would change.");
    return { plan, summary: action.summary(plan, request) };
  }

  /** What a request would do, written nowhere (a job's preview, shopJobs.js). `assume`: lines made before it. */
  async function preview(request = {}, assume = []) {
    const { plan, summary } = await planFor(request, now(), assume);
    return { summary, changes: plan.lines.map(({ guards, ...line }) => line), make: plan.make || null };
  }

  /** `origin`: what the owner typed and which model read it ({ asked, model, secondOpinion }), kept for the activity list. */
  async function propose(request = {}, by = "", { routine = "", origin = {} } = {}) {
    const at = now();
    const { plan, summary } = await planFor(request, at);
    const record = {
      action: request.action, summary, status: "proposed", by, ...origin, ...(routine ? { routine } : {}),
      lines: plan.lines, make: plan.make || null,
      createdAt: at.toISOString(), expiresAt: new Date(at.getTime() + DAYS_TO_ANSWER * 86400000).toISOString(),
    };
    const ref = records().doc();
    await ref.set(record);
    return view(ref.id, record);
  }

  async function readRecord(tx, id) {
    if (!isId(id)) refuse("That change isn't there.");
    const ref = records().doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) refuse("That change isn't there.");
    return { ref, record: snap.data() };
  }

  /**
   * Writes one side of the record's lines where the product still holds the other. A sale's lines for one product go
   * together or not at all; other lines are judged one by one. Reads everything before it writes anything.
   */
  async function writeLines(tx, record, { side, expect, only }) {
    const links = await stockLinks((ref) => tx.get(ref));
    const byProduct = new Map();
    record.lines.forEach((line, index) => {
      if (only && !only.includes(index)) return;
      if (!byProduct.has(line.productId)) byProduct.set(line.productId, []);
      byProduct.get(line.productId).push({ line, index });
    });
    const writes = [], done = [], skipped = [];
    for (const [productId, entries] of byProduct) {
      const ref = db.collection("books").doc(productId);
      const snap = await tx.get(ref);
      const skip = (entry, reason) => skipped.push({ product: entry.line.product, label: entry.line.label, reason });
      if (!snap.exists) { entries.forEach((e) => skip(e, "The product is gone.")); continue; }
      const book = snap.data();
      const movedPrice = side === "to" && entries.some((e) => (e.line.guards || []).some((g) => !same(valueAt(book, g.variantId, g.field), g.value)));
      const problem = ({ line }) => {
        const current = valueAt(book, line.variantId, line.field);
        if (current === undefined) return "That size, colour or edition is gone.";
        if (line.field === "stockLevel" && linked(links, productId, line.variantId)) return "Its stock now comes from the stockroom.";
        return same(current, line[expect]) ? "" : "It has changed since.";
      };
      const problems = entries.map((e) => (movedPrice ? "Its price has changed since." : problem(e)));
      const whole = ACTIONS[record.action].together && problems.find(Boolean);
      const good = entries.filter((e, i) => {
        const reason = whole || problems[i];
        if (reason) skip(e, reason);
        return !reason;
      });
      if (!good.length) continue;
      writes.push([ref, patchFor(book, good.map((e) => e.line), side, deleted)]);
      done.push(...good.map((e) => e.index));
    }
    return { writes, done, skipped };
  }

  /** `check(kinds)` refuses a yes this person may not give (shopApprovals.js). */
  async function apply(id, by = "", check = () => {}) {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (record.status === "done" || record.status === "partly") return view(id, record);
      if (record.status !== "proposed") refuse("That change was already answered.");
      check(kindsOf(record));
      const at = now().toISOString();
      if (at > record.expiresAt) refuse("That plan is more than a week old. Ask again.");
      let madeId = "";
      let result = { writes: [], done: [], skipped: [] };
      if (record.make?.type === "discount") {
        if (await codeTaken({ db, get: (q) => tx.get(q) }, record.make.data.code)) refuse(`The code ${record.make.data.code} is now in use.`);
        madeId = `helper-${id}`;
        tx.set(db.collection("discounts").doc(madeId), discountDocument(record.make.data, at));
      } else if (record.make?.type === "product") {
        madeId = `helper-${id}`;
        tx.set(db.collection("books").doc(madeId), { ...record.make.data, slug: `${slugOf(record.make.data.title)}-${id.slice(0, 5).toLowerCase()}`, categories: [], createdAt: at, updatedAt: at });
      } else {
        result = await writeLines(tx, record, { side: "to", expect: "from" });
        for (const [productRef, patch] of result.writes) tx.update(productRef, { ...patch, updatedAt: at });
      }
      const status = !record.make && !result.done.length ? "proposed" : result.skipped.length ? "partly" : "done";
      if (status === "proposed") refuse("Everything on this plan has changed since it was made. Ask again.");
      const update = { status, appliedAt: at, applied: result.done, madeId, skipped: result.skipped, appliedBy: by };
      tx.update(ref, update);
      note(tx, record, `Shop helper: ${record.summary}`, at, by);
      return view(id, { ...record, ...update });
    });
  }

  async function undo(id, by = "") {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (record.status === "undone") return view(id, record);
      if (record.status !== "done" && record.status !== "partly") refuse("There's nothing to undo.");
      const at = now().toISOString();
      let skipped = [];
      if (record.make) {
        const made = db.collection(record.make.type === "discount" ? "discounts" : "books").doc(record.madeId);
        const snap = await tx.get(made);
        if (snap.exists && record.make.type === "discount") tx.update(made, { isActive: false, updatedAt: at });
        else if (snap.exists && snap.data().status === "draft") tx.update(made, { status: "archived", updatedAt: at });
        else if (snap.exists) skipped = [{ product: record.make.data.title, label: "Draft", reason: "It has been published or archived since." }];
      } else {
        const result = await writeLines(tx, record, { side: "from", expect: "to", only: record.applied });
        for (const [productRef, patch] of result.writes) tx.update(productRef, { ...patch, updatedAt: at });
        skipped = result.skipped;
      }
      const update = { status: "undone", undoneAt: at, skipped, undoneBy: by };
      tx.update(ref, update);
      note(tx, record, `Shop helper, undone: ${record.summary}`, at, by);
      return view(id, { ...record, ...update });
    });
  }

  async function dismiss(id) {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (record.status !== "proposed") refuse("That change was already answered.");
      tx.update(ref, { status: "dismissed" });
      return view(id, { ...record, status: "dismissed" });
    });
  }

  /** Which of these waiting changes the new one takes over from: the same kind of change to at least the same things. */
  async function replace(ids, newId) {
    const things = (r) => (r.make ? [r.make.data.code || r.make.data.title] : r.lines.map((l) => (r.action.startsWith("sale.") ? l.productId : `${l.productId}|${l.variantId}|${l.field}`)));
    const wanted = [...new Set(Array.isArray(ids) ? ids : [])].filter((id) => typeof id === "string" && isId(id) && id !== newId).slice(-8);
    if (!wanted.length) return [];
    return db.runTransaction(async (tx) => {
      const newer = await readRecord(tx, newId);
      const now_ = new Set(things(newer.record));
      const old = [];
      for (const id of wanted) {
        const snap = await tx.get(records().doc(id));
        const record = snap.exists ? snap.data() : null;
        if (record?.status === "proposed" && record.action === newer.record.action && things(record).every((t) => now_.has(t))) old.push({ id, ref: records().doc(id) });
      }
      for (const { ref } of old) tx.update(ref, { status: "replaced", replacedBy: newId });
      return old.map(({ id }) => id);
    });
  }

  async function list() {
    const snap = await records().orderBy("createdAt", "desc").limit(LIST_LIMIT).get();
    const at = now().toISOString();
    return snap.docs
      .map((d) => view(d.id, d.data()))
      .filter((c) => c.status !== "dismissed" && c.status !== "replaced" && !(c.status === "proposed" && at > c.expiresAt));
  }

  return { propose, preview, apply, undo, dismiss, replace, list };
}

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 70) || "product";

module.exports = { createShopActions, Refused, ACTION_NAMES: Object.keys(ACTIONS) };
