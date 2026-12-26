// The shop helper's safe actions (shop helper plan, step 2): the only changes a helper may ask for, each shown old
// beside new before anything happens, checked again when it happens, kept in `helperChanges/{id}` and undoable.
// Nothing here refunds, charges, pays, deletes, emails, publishes or touches payments, tax, team or sign-in: those are
// simply not on the list. For those the helper opens the right page filled in, and a person presses the button.
//
//   propose({ action, ... })  reads the shop and writes down exactly what would change. Changes nothing.
//   apply(id)                 makes those changes, leaving out any line whose value moved since it was shown. With
//                             `picks` ([{ key, to? }], actions that allow it): only those lines, in the owner's own words.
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
//   and everything in shopDo/ (collections, tags, sizes, copies, drafts…), one file per part of the shop.
//
// `helperChanges` has no rule in firestore.rules: only the server reads or writes it.
"use strict";
const { createShopRules, readRules, keyOf, MAX_RULES } = require("./shopRules");
const { kindsOf, metricsOf } = require("./shopApprovals");
const { hasFor, missing } = require("./shopDo/has");
const shopDo = require("./shopDo");
const { newDetails } = require("./shopDo/productMoves");
const { sell: sellGiftCard } = require("./shopDo/giftCards");
const { startingKind } = require("./shared/shopSells");
const { AI_WORDS_FIELDS, withAiWords } = require("./shared/aiWords");
const { discountDocument } = require("./shopDo/marketing");
const { Refused, refuse, MAX_PRODUCTS, text, isId, cents, same, variantsOf, money, count, period, idFrom, valueAt, patchFor, lineFor, lineAt, patchAt, opened, getAt, bothNames, reader } = require("./shopDo/common");

const COLLECTION = "helperChanges";
const DAYS_TO_ANSWER = 7;
const LIST_LIMIT = 30;

const WORDS = { title: ["Name", 200], description: ["Description", 10000], metaTitle: ["Search title", 120], metaDescription: ["Search description", 320] };
/**
 * The product's words in this change that an AI wrote, so Google's listing can say so (shared/aiWords.js). Words the owner
 * typed themselves ("call it Moss mug") are theirs, and a plan no AI had a hand in marks nothing.
 */
const squash = (words) => String(words ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const byAi = (record, words) => Boolean(squash(words)) && (record.action === "search.words" || Boolean(record.model && !squash(record.asked).includes(squash(words).replace(/[.!?]$/, ""))));
function markedPatch(record, book, patch) {
  const written = Object.fromEntries(AI_WORDS_FIELDS.filter((field) => typeof patch[field] === "string" && byAi(record, patch[field])).map((field) => [field, patch[field]]));
  return Object.keys(written).length ? { ...patch, aiWords: withAiWords(book.aiWords, written) } : patch;
}
/** The stock the stockroom link looks after is changed there: the link would undo a change made here. */
const linked = (links, productId, variantId) => typeof links?.[productId]?.[variantId || "_"] === "string";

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
    const book = await ctx.product(productId);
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
  let gifts = 0;
  for (const productId of ids) {
    const book = await ctx.product(productId);
    if (never.has(productId)) { leftOut.push(text(book.title, 200)); continue; }
    if (!starting) {
      if (book.isOnSale) lines.push(lineFor(book, productId, "", "isOnSale", false));
      continue;
    }
    // A gift card is money already: among other products it is left out, and the card lists what does go on sale.
    if (book.productType === "giftCard") { if (ids.length > 1) { gifts += 1; continue; } refuse("Gift cards can't go on sale."); }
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
  if (!lines.length && gifts) refuse("Gift cards can't go on sale.");
  return { lines, leftOut, ...(starting ? { percentOff: off } : {}) };
}

/** "Add a $50 gift card" is money a shopper buys, not a thing on a shelf. */
const GIFT = /^(.* )?gift ?(cards?|certificates?|vouchers?)$/i;
async function planDraft(ctx, request) {
  const { get, db } = ctx;
  const title = text(request.title, 200);
  if (!title) refuse("Give the product's name.");
  if (GIFT.test(title)) return sellGiftCard(ctx, { amounts: Number(request.price) ? String(request.price) : "", name: title.replace(/^\$?\d[\d.]*\s+/, ""), description: request.description });
  // A product with no kind is a printed book, so a shop that sells other things says what this is, as its own Add product does.
  const shop = await get(db.collection("settings").doc("website"));
  const kind = startingKind(shop.exists ? shop.data().sells : "");
  const more = newDetails(request.details);
  return {
    lines: [],
    make: {
      type: "product",
      data: {
        title, description: text(request.description, 10000), retailPrice: money(request.price),
        stockLevel: request.stock === undefined ? 0 : count(request.stock), status: "draft", kind, ...(kind === "book" ? {} : { format: "" }), ...more.data,
      },
      ...(more.rows.length ? { details: more.rows } : {}),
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

async function planRuleAdd(ctx, request) {
  const keep = request.minimum !== undefined && request.minimum !== null && request.minimum !== "" ? request.minimum : request.keep;
  const input = {
    kind: text(request.kind, 40),
    ...(request.productId !== undefined ? { productId: text(request.productId, 128) } : {}),
    ...(keep !== undefined ? { keep } : {}),
    ...(request.text !== undefined ? { text: request.text } : {}),
  };
  const [checked] = await createShopRules({ db: ctx.db, refuse }).check([input]);
  const { data } = await ctx.read("helperRules/main");
  const saved = Array.isArray(data.rules) ? data.rules.filter((r) => r && typeof r.kind === "string") : [];
  const key = keyOf(checked);
  const existing = saved.find((r) => keyOf(r) === key);
  if (existing) {
    if (same({ ...existing, id: undefined }, checked)) return { lines: [], rule: checked };
    return {
      lines: [lineAt("helperRules/main", data, ["rules", `#${existing.id}`], { id: existing.id, ...checked }, { on: "Helper memory", label: "Rule", show: { from: existing.text, to: checked.text } })],
      rule: checked,
    };
  }
  if (saved.length >= MAX_RULES) refuse(`I can remember ${MAX_RULES} things. Clear one first.`);
  const id = idFrom("rule", key);
  return {
    lines: [lineAt("helperRules/main", data, ["rules", `#${id}`], { id, ...checked }, { on: "Helper memory", label: "Rule", show: { from: "Not remembered", to: checked.text } })],
    rule: checked,
  };
}

const ACTIONS = {
  "product.update": { plan: planUpdate, summary: (p) => `Change ${count_(p, "product")}` },
  "product.draft": { plan: planDraft, summary: (p) => `Add the draft product “${p.make.data.title}”` },
  "sale.start": { plan: (c, r) => planSale(c, r, true), together: true, summary: (p, r) => `Put ${count_(p, "product")} on sale, ${Number(r.percentOff)}% off${p.leftOut.length ? `, leaving out ${p.leftOut.join(" and ")}` : ""}` },
  "sale.end": { plan: (c, r) => planSale(c, r, false), together: true, summary: (p) => `End the sale on ${count_(p, "product")}` },
  "discount.create": { plan: planDiscount, summary: (p) => `Make the code ${p.make.data.code}` },
  "rule.add": { log: "settings", plan: planRuleAdd, summary: (p) => `Remember: ${p.rule.text}` },
  ...shopDo.actions,
};
const MAKES = {
  discount: { collection: "discounts", log: "campaigns", document: (make, { at }) => ({ data: discountDocument(make.data, at) }), undo: () => ({ patch: { isActive: false } }) },
  product: {
    collection: "books", log: "catalog",
    document: (make, { at, slug }) => ({ data: { ...make.data, slug: slug(make.data.title), categories: [], createdAt: at, updatedAt: at } }),
    undo: (data) => (data.status === "draft" ? { patch: { status: "archived" } } : { left: "It has been published or archived since." }),
  },
  ...shopDo.makes,
};
const makeOf = (record) => MAKES[record.make.type];
const nameOfMade = (make) => text(make.data.title || make.data.name || make.data.code, 200);
/** What the page needs of something made: its name and what to show, not the whole record. */
const shownMake = (make) => (make ? (make.rows ? { type: make.type, data: { title: nameOfMade(make) }, rows: make.rows } : make) : null);
function count_(plan, noun) {
  const n = new Set(plan.lines.map((l) => l.productId)).size;
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** A product with sizes keeps the sum of their stock as its own, as the product page does. */
function withTotal(book, patch) {
  if (!Array.isArray(patch.variants) || typeof book.stockLevel !== "number") return patch;
  return { ...patch, stockLevel: patch.variants.reduce((n, v) => n + (Number(v?.stockLevel ?? v?.stock) || 0), 0) };
}

/** `{ db, deleted }`: the shop's database, and what takes a field away (FieldValue.delete()). */
const NOTHING = "Nothing would change. That's how it is already.";
function createShopActions({ db, deleted, now = () => new Date() }) {
  const records = () => db.collection(COLLECTION);
  const view = (id, record) => ({
    id, action: record.action, summary: record.summary, status: record.status, createdAt: record.createdAt, expiresAt: record.expiresAt,
    appliedAt: record.appliedAt || "", undoneAt: record.undoneAt || "",
    changes: record.lines.map(({ guards, ...line }) => line),
    make: shownMake(record.make), skipped: record.skipped || [], kinds: kindsOf(record),
  });
  const stockLinks = async (get) => {
    const snap = await get(db.collection("systemStatus").doc("inventoryLink"));
    return (snap.exists ? snap.data()?.links : null) || {};
  };
  const note = (tx, record, message, at, by) =>
    tx.set(db.collection("audit-log").doc(), { type: record.make ? makeOf(record).log : ACTIONS[record.action].log || "catalog", message, by, createdAt: at });

  async function planFor(request, at, assume = []) {
    const action = Object.hasOwn(ACTIONS, request.action || "") ? ACTIONS[request.action]
      : refuse(Object.hasOwn(shopDo.opens, request.action || "") ? "You finish that one yourself, so ask the shop's helper for it on its own." : "The helper can't make that change.");
    const gone = missing(await hasFor(db, assume), request.action, action.needs);
    if (gone) refuse(gone);
    const get = (ref) => ref.get();
    const plan = await action.plan({ db, get, assume, now: at, links: await stockLinks(get), ...reader({ db, get, assume }) }, bothNames(request));
    if (!plan.lines.length && !plan.make) refuse(NOTHING);
    return { plan, summary: action.summary(plan, request) };
  }

  /** What a request would do, written nowhere (a job's preview, shopJobs.js). `assume`: lines made before it. */
  async function preview(request = {}, assume = []) {
    const { plan, summary } = await planFor(request, now(), assume);
    return {
      summary,
      changes: plan.lines.map(({ guards, ...line }) => line),
      make: shownMake(plan.make),
      ...(plan.percentOff ? { percentOff: plan.percentOff } : {}),
    };
  }

  /** Something a person finishes: which page to open and what to fill in there (shopDo `opens`). Writes nothing. */
  async function open(request = {}) {
    const get = (ref) => ref.get();
    if (!Object.hasOwn(shopDo.opens, request.action)) refuse("The helper can't do that.");
    const { needs, plan: planOf } = shopDo.opens[request.action];
    const has = await hasFor(db), gone = missing(has, request.action, needs);
    if (gone) refuse(gone);
    const plan = await planOf({ db, get, now: now(), has, ...reader({ db, get }) }, bothNames(request));
    return plan.finish ? { ...plan, finish: { ...plan.finish, id: records().doc().id, request, kinds: [...new Set([...kindsOf(request), ...(plan.finish.also || [])])] } } : plan;
  }

  /**
   * The owner's yes to something their own page does (`finish`, shopDo/index.js), written down before it is done. It is
   * worked out again first: what they said yes to has to be what would happen now. One card is one yes, however often it
   * is pressed, in however many tabs.
   */
  async function finishStart({ id, request, args, asked } = {}, by = "", check = () => {}) {
    if (!isId(id)) refuse("That isn't there.");
    const plan = await open(request);
    if (!plan.finish) refuse("Finish that one on its own page.");
    if (JSON.stringify(plan.finish.args) !== JSON.stringify(args)) refuse("This has changed since I showed it to you. Ask me again.");
    const at = now().toISOString();
    return db.runTransaction(async (tx) => {
      const ref = records().doc(id);
      if ((await tx.get(ref)).exists) refuse("You already said yes to this one. Look under Activity to see how it went.");
      await check(plan.finish.kinds, metricsOf(plan), tx);
      tx.set(ref, {
        action: request.action, finish: true, summary: plan.title, status: "started", by, asked: text(asked, 600), lines: [],
        make: { type: "finish", data: { title: plan.title }, rows: plan.rows || [] }, createdAt: at, expiresAt: at, appliedAt: at, appliedBy: by,
      });
      return { id };
    });
  }

  /** How it went, as the owner's page saw it. */
  async function finishEnd({ id, status } = {}, by = "") {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      const next = { started: ["done", "failed"], done: ["undone"] }[record.status] || [];
      if (!record.finish || !next.includes(status)) refuse("That was already answered.");
      tx.update(ref, { status, ...(status === "undone" ? { undoneAt: now().toISOString(), undoneBy: by } : {}) });
      return { id };
    });
  }

  /** For the owner's own AI: what else `propose` takes, and the lists it refers to. */
  async function canDo() {
    const get = (ref) => ref.get();
    const has = await hasFor(db);
    return { actions: shopDo.canDo(has), lists: await shopDo.factsFor({ db, get, now: now(), ...reader({ db, get }) }, has) };
  }

  /** `origin`: what the owner typed and which model read it ({ asked, model, secondOpinion }), kept for the activity list. */
  async function propose(request = {}, by = "", { routine = "", origin = {} } = {}) {
    const at = now();
    const { plan, summary } = await planFor(request, at);
    const record = {
      action: request.action, summary, status: "proposed", by, ...origin, ...(routine ? { routine } : {}),
      ...(plan.percentOff ? { percentOff: plan.percentOff } : {}),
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

  const at_ = (path) => { const [collection, ...rest] = path.split("/"); return db.collection(collection).doc(rest.join("/")); };
  /** The website's settings carry no "changed at"; everything else does. */
  const save = (tx, { writes }, at) => {
    for (const [ref, patch, path, exists = true] of writes) {
      const whole = path?.startsWith("settings/") ? patch : { ...patch, updatedAt: at };
      if (exists) tx.update(ref, whole); else tx.set(ref, whole);
    }
  };

  /**
   * Writes one side of the record's lines where the product still holds the other. A sale's lines for one product go
   * together or not at all; other lines are judged one by one. Reads everything before it writes anything.
   */
  async function writeLines(tx, record, { side, expect, only }) {
    const links = await stockLinks((ref) => tx.get(ref));
    const byProduct = new Map(), byPath = new Map();
    const { together } = ACTIONS[record.action];
    record.lines.forEach((line, index) => {
      if (only && !only.includes(index)) return;
      if (line.path) { byPath.set(line.path, [...(byPath.get(line.path) || []), { line, index }]); return; }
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
      const whole = together && problems.find(Boolean);
      const good = entries.filter((e, i) => {
        const reason = whole || problems[i];
        if (reason) skip(e, reason);
        return !reason;
      });
      if (!good.length) continue;
      const patch = patchFor(book, good.map((e) => e.line), side, deleted);
      writes.push([ref, withTotal(book, side === "to" ? markedPatch(record, book, patch) : patch)]);
      done.push(...good.map((e) => e.index));
    }
    for (const [path, entries] of byPath) {
      const ref = at_(path);
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : {};
      const now_ = opened(path, data);
      // Something the change was about has to still be there: the entry itself, unless it is what's being added.
      const gone = (at) => at.some((key, i) => key.startsWith("#") && i < at.length - 1 && getAt(now_, at.slice(0, i + 1)) === null);
      const problems = entries.map(({ line }) => (gone(line.at) ? "It isn't there any more." : same(getAt(now_, line.at), line[expect]) ? "" : "It has changed since."));
      const whole = together && problems.find(Boolean);
      const good = entries.filter((e, i) => {
        const reason = whole || problems[i];
        if (reason) skipped.push({ product: e.line.product, label: e.line.label, reason });
        return !reason;
      });
      if (!good.length) continue;
      const patch = patchAt(path, data, good.map((e) => e.line), side, deleted);
      // An open Studio takes in a newer revision from "another tab" (admin/themeStore.ts) instead of saving over it.
      const moved = path === "themes/workspace" ? { rev: (Number(data.rev) || 0) + 1, tabId: "helper", action: "field" } : {};
      writes.push([ref, /^books\/[^/]+$/.test(path) ? withTotal(data, side === "to" ? markedPatch(record, data, patch) : patch) : { ...patch, ...moved }, path, snap.exists]);
      done.push(...good.map((e) => e.index));
    }
    return { writes, done, skipped };
  }

  /** Only the lines the owner ticked, each with their own words where they changed it. */
  function picked(record, picks) {
    if (picks === undefined) return record;
    const action = ACTIONS[record.action];
    if (!action.pick || !Array.isArray(picks)) refuse("Say yes to all of this one, or not now.");
    const wanted = new Map(picks.filter((p) => p && typeof p.key === "string").map((p) => [p.key, p.to]));
    const lines = record.lines.filter((line) => wanted.has(line.key)).map((line) => {
      const to = wanted.get(line.key);
      if (to === undefined) return line;
      const own = text(to, 10000).replace(/\s+/g, " ");
      if (!own) refuse(`${line.product}: write something, or untick it.`);
      if (own.length > line.max) refuse(`${line.product}: keep it under ${line.max} characters.`);
      return same(own, line.to) ? line : { ...line, to: own, edited: true };
    }).filter((line) => !same(line.from, line.to));
    if (!lines.length) refuse("Tick at least one.");
    return { ...record, lines, summary: action.summary({ lines }) };
  }

  /** `check(kinds, metrics, tx)` refuses a yes this person may not give (shopApprovals.js). */
  async function apply(id, by = "", check = () => {}, picks = undefined) {
    return db.runTransaction(async (tx) => {
      const { ref, record: shown } = await readRecord(tx, id);
      if (shown.status === "done" || shown.status === "partly") return view(id, shown);
      if (shown.status !== "proposed") refuse("That change was already answered.");
      const record = picked(shown, picks);
      await check(kindsOf(record), metricsOf(record), tx);
      const at = now().toISOString();
      if (at > record.expiresAt) refuse("That plan is more than a week old. Ask again.");
      let madeId = "", made = null;
      let result = { writes: [], done: [], skipped: [] };
      if (record.make) {
        if (record.make.type === "discount" && await codeTaken({ db, get: (q) => tx.get(q) }, record.make.data.code)) refuse(`The code ${record.make.data.code} is now in use.`);
        // A few things are kept under a name of their own (a campaign link's is its address), so it has to be free still.
        madeId = record.make.id || `helper-${id}`;
        if (record.make.id && (await tx.get(db.collection(makeOf(record).collection).doc(madeId))).exists) refuse("Something else took that name since. Ask me again.");
        const read = async (path) => { const snap = await tx.get(at_(path)); return snap.exists ? snap.data() : null; };
        const slug = (title) => `${slugOf(title)}-${id.slice(0, 5).toLowerCase()}`;
        const { data, also = [] } = await makeOf(record).document(record.make, { at, id: madeId, slug, read, by });
        tx.set(db.collection(makeOf(record).collection).doc(madeId), record.make.type === "product" ? markedPatch(record, {}, data) : data);
        for (const [path, extra] of also) tx.set(at_(`${makeOf(record).collection}/${madeId}/${path}`), extra);
        if (makeOf(record).undo === "remove") made = data;
      } else {
        result = await writeLines(tx, record, { side: "to", expect: "from" });
        save(tx, result, at);
      }
      const status = !record.make && !result.done.length ? "proposed" : result.skipped.length ? "partly" : "done";
      if (status === "proposed") refuse("Everything on this plan has changed since it was made. Ask again.");
      const update = { status, appliedAt: at, applied: result.done, madeId, skipped: result.skipped, appliedBy: by, ...(made ? { made } : {}), ...(record === shown ? {} : { lines: record.lines, summary: record.summary }) };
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
      if (record.finish) refuse("This one can't be undone from here.");
      const at = now().toISOString();
      let skipped = [];
      if (record.make) {
        const { collection, undo: back } = makeOf(record);
        const ref_ = db.collection(collection).doc(record.madeId);
        const snap = await tx.get(ref_);
        const left = (reason) => { skipped = [{ product: nameOfMade(record.make), label: "Draft", reason }]; };
        if (snap.exists && back === "remove") {
          if (same(snap.data(), record.made)) tx.delete(ref_); else left("You have worked on it since, so it was left.");
        } else if (snap.exists) {
          const { patch, left: why } = back(snap.data());
          if (patch) tx.update(ref_, { ...patch, updatedAt: at }); else left(why);
        }
      } else {
        const result = await writeLines(tx, record, { side: "from", expect: "to", only: record.applied });
        save(tx, result, at);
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
    const things = (r) => (r.make ? [nameOfMade(r.make)] : r.lines.map((l) => (r.action.startsWith("sale.") ? l.productId : `${l.path || l.productId}|${l.variantId}|${l.field}`)));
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

  return { propose, open, finishStart, finishEnd, canDo, preview, apply, undo, dismiss, replace, list };
}

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 70) || "product";

module.exports = { createShopActions, shownMake, Refused, NOTHING, ACTION_NAMES: Object.keys(ACTIONS) };
