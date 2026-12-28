// Who may say yes to the helper (safety pieces, 22 December 2026). The owner picks, for each kind of change, whether the
// whole team may approve it or only the owner. Everyone may still ask, turn down and undo. Kept in
// `helperApprovals/main` (server only); shopActions and shopJobs ask `check` inside the same transaction as the yes.
//
//   createShopApprovals({ db }) -> { list(), set(who), guard(role) }
//   guard(role) -> { check(kinds) refuses, needsOwner(kinds) }
"use strict";
const shopDo = require("./shopDo");

const KINDS = {
  price: "Prices", sale: "Sales", code: "Discount codes", stock: "Stock counts, sales by hand and supplier orders", stockroom: "Stockists, invoices and quotes", money: "Costs, bills and tax records", words: "Names, descriptions and search words", draft: "New drafts, copies and sizes",
  group: "Collections, tags and what goes together", order: "Notes on orders, changes to a paid order and repeat deliveries", customer: "Customer groups, tags and notes", booking: "Bookings, services, opening hours and your team's days", ways: "Events, rentals, donations and memberships",
  site: "Your website's draft", setting: "Shop details, policies and marketing switches",
  delivery: "Delivery prices, pick-up and sales tax rates", emails: "The emails your shop sends", doors: "Opening, closing and pausing your shop",
  handle: "Holding orders, handing them over and returns", review: "Reviews and answers to them",
  gift: "Gift cards and store credit", refund: "Refunds and orders marked paid", send: "Sending orders, emails and newsletters", publish: "Putting things on your website", remove: "Deleting things",
};
const WHO = ["team", "owner"];
const FIELD_KIND = { price: "price", retailPrice: "price", stockLevel: "stock" };
const LIMIT_SPECS = {
  maxSalePercent: { min: 1, max: 100, whole: false, error: "Give the highest sale percent as a number from 1 to 100." },
  maxPriceDropPercent: { min: 1, max: 100, whole: false, error: "Give the highest price drop percent as a number from 1 to 100." },
  maxBatchProducts: { min: 1, max: 1000, whole: true, error: "Give the most products in one change as a whole number from 1 to 1000." },
};
const round2 = (n) => Math.round(n * 100) / 100;

function cleanLimits(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = { maxSalePercent: null, maxPriceDropPercent: null, maxBatchProducts: null };
  for (const [k, spec] of Object.entries(LIMIT_SPECS)) {
    const v = src[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= spec.min && v <= spec.max && (!spec.whole || Number.isInteger(v))) {
      out[k] = spec.whole ? v : round2(v);
    }
  }
  return out;
}

/** The kinds of change in a record or a job's step: `{ action, lines }` or `{ action, changes }`. */
function kindsOf({ action, lines, changes }) {
  if (action === "sale.start" || action === "sale.end") return ["sale"];
  if (action === "discount.create") return ["code"];
  if (action === "product.draft") return ["draft"];
  if (action === "rule.add") return ["setting"];
  if (Object.hasOwn(shopDo.actions, action || "")) return [shopDo.actions[action].kind];
  if (Object.hasOwn(shopDo.opens, action || "")) return [shopDo.opens[action].kind].filter(Boolean);
  return [...new Set((lines || changes || []).map((line) => FIELD_KIND[line.field] || "words"))];
}

function collectProductIds(lines, target = new Set()) {
  let hadId = false;
  for (const line of lines) {
    if (line?.productId) { target.add(String(line.productId)); hadId = true; }
    else if (typeof line?.path === "string" && /^books\/([^/]+)/.test(line.path)) { target.add(line.path.split("/")[1]); hadId = true; }
  }
  return hadId;
}

/** Numeric impact of a change record, preview, finish plan, or activity item. */
function metricsOf(record) {
  const lines = Array.isArray(record?.lines) ? record.lines : Array.isArray(record?.changes) ? record.changes : [];
  const action = String(record?.action || "");
  let salePercent = 0;
  if (typeof record?.percentOff === "number" && Number.isFinite(record.percentOff) && record.percentOff > 0) {
    salePercent = round2(record.percentOff);
  } else if (typeof record?.request?.percentOff === "number" && Number.isFinite(record.request.percentOff) && record.request.percentOff > 0) {
    salePercent = round2(record.request.percentOff);
  } else if ((record?.make?.type === "discount" || record?.make?.type === "offer") && record?.make?.data?.type === "percentage") {
    const val = Number(record.make.data.value);
    if (Number.isFinite(val) && val > 0) salePercent = round2(val);
  } else if (action === "sale.start" || lines.some((l) => l?.field === "salePrice")) {
    const baseByVariant = new Map();
    for (const l of lines) {
      for (const g of l?.guards || []) {
        if ((g.field === "retailPrice" || g.field === "price") && typeof g.value === "number" && g.value > 0) {
          baseByVariant.set(`${l.productId || ""}:${g.variantId || ""}`, g.value);
        }
      }
    }
    for (const l of lines) {
      if (l?.field !== "salePrice" || typeof l.to !== "number" || l.to < 0) continue;
      const base = baseByVariant.get(`${l.productId || ""}:${l.variantId || ""}`);
      if (base && l.to < base) {
        const off = round2(((base - l.to) / base) * 100);
        if (off > salePercent) salePercent = off;
      }
    }
    if (!salePercent) {
      const m = /\b(\d+(?:\.\d+)?)%\s*off\b/i.exec(String(record?.summary || ""));
      if (m) salePercent = round2(Number(m[1]));
    }
  }

  let priceDropPercent = 0;
  for (const l of lines) {
    if (l?.field !== "retailPrice" && l?.field !== "price") continue;
    if (typeof l.from === "number" && l.from > 0 && typeof l.to === "number" && l.to < l.from) {
      const drop = round2(((l.from - l.to) / l.from) * 100);
      if (drop > priceDropPercent) priceDropPercent = drop;
    }
  }

  const ids = new Set();
  collectProductIds(lines, ids);
  let batchProducts = ids.size;
  if (batchProducts === 0) {
    if (record?.make?.type === "product" || record?.make?.type === "copy") batchProducts = 1;
    else if (Array.isArray(record?.finish?.args?.products)) batchProducts = record.finish.args.products.length;
  }
  return { salePercent, priceDropPercent, batchProducts };
}

/** Combined numeric impact across all steps of a job (unions product IDs, takes max percents). */
function metricsOfJob(job) {
  const steps = Array.isArray(job?.steps) ? job.steps : [];
  const productIds = new Set();
  let salePercent = 0;
  let priceDropPercent = 0;
  let makeProducts = 0;
  for (const step of steps) {
    const rec = {
      action: step?.request?.action || "",
      summary: step?.summary || "",
      percentOff: step?.shown?.percentOff ?? step?.request?.percentOff,
      lines: step?.shown?.changes || step?.changes || [],
      make: step?.shown?.make || step?.make || null,
    };
    const m = metricsOf(rec);
    if (m.salePercent > salePercent) salePercent = m.salePercent;
    if (m.priceDropPercent > priceDropPercent) priceDropPercent = m.priceDropPercent;
    const hadId = collectProductIds(rec.lines, productIds);
    if (!hadId && (rec.make?.type === "product" || rec.make?.type === "copy")) makeProducts += 1;
  }
  return { salePercent, priceDropPercent, batchProducts: productIds.size + makeProducts };
}

function limitReason(limits, metrics) {
  if (!metrics) return "";
  if (limits.maxSalePercent !== null && metrics.salePercent > limits.maxSalePercent) {
    return `Only the owner can say yes to a sale over ${limits.maxSalePercent}% off (this one is ${metrics.salePercent}% off). It's waiting for them under Activity in the Helper.`;
  }
  if (limits.maxPriceDropPercent !== null && metrics.priceDropPercent > limits.maxPriceDropPercent) {
    return `Only the owner can say yes to a price drop over ${limits.maxPriceDropPercent}% (this one drops a price by ${metrics.priceDropPercent}%). It's waiting for them under Activity in the Helper.`;
  }
  if (limits.maxBatchProducts !== null && metrics.batchProducts > limits.maxBatchProducts) {
    const noun = limits.maxBatchProducts === 1 ? "product" : "products";
    return `Only the owner can say yes to changing more than ${limits.maxBatchProducts} ${noun} at once (this one changes ${metrics.batchProducts}). It's waiting for them under Activity in the Helper.`;
  }
  return "";
}

function createShopApprovals({ db, refuse = (message) => { const { Refused } = require("./shopActions"); throw new Refused(message); } }) {
  const doc = () => db.collection("helperApprovals").doc("main");
  const readDoc = async () => { const snap = await doc().get(); return snap.exists ? snap.data() || {} : {}; };
  const read = async () => (await readDoc()).who || {};

  async function list() {
    const saved = await read();
    return Object.entries(KINDS).map(([id, title]) => ({ id, title, who: saved[id] === "owner" ? "owner" : "team" }));
  }

  async function limits() {
    return cleanLimits((await readDoc()).limits);
  }

  function parseLimitsPatch(inputLimits) {
    if (!inputLimits || typeof inputLimits !== "object") return {};
    const patch = {};
    for (const [k, spec] of Object.entries(LIMIT_SPECS)) {
      if (!Object.hasOwn(inputLimits, k) || inputLimits[k] === undefined) continue;
      const raw = inputLimits[k];
      if (raw === null || raw === "") { patch[k] = null; continue; }
      if (typeof raw === "boolean") refuse(spec.error);
      const n = Number(raw);
      if (!Number.isFinite(n) || n < spec.min || n > spec.max || (spec.whole && !Number.isInteger(n))) refuse(spec.error);
      patch[k] = spec.whole ? n : round2(n);
    }
    return patch;
  }

  async function set(who) {
    const picked = Object.fromEntries(Object.entries(who || {}).filter(([id, value]) => Object.hasOwn(KINDS, id) && WHO.includes(value)));
    if (Object.keys(picked).length) await doc().set({ who: picked }, { merge: true });
    return list();
  }

  async function setLimits(inputLimits) {
    const patch = parseLimitsPatch(inputLimits);
    if (Object.keys(patch).length) await doc().set({ limits: patch }, { merge: true });
    return limits();
  }

  async function update({ who, kind, level, limits: inputLimits } = {}) {
    const mergedWho = { ...(who && typeof who === "object" ? who : {}) };
    if (kind && Object.hasOwn(KINDS, kind) && WHO.includes(level)) mergedWho[kind] = level;
    const pickedWho = Object.fromEntries(Object.entries(mergedWho).filter(([id, value]) => Object.hasOwn(KINDS, id) && WHO.includes(value)));
    const limitsPatch = parseLimitsPatch(inputLimits);
    const write = {
      ...(Object.keys(pickedWho).length ? { who: pickedWho } : {}),
      ...(Object.keys(limitsPatch).length ? { limits: limitsPatch } : {}),
    };
    if (Object.keys(write).length) await doc().set(write, { merge: true });
    const [approvals, savedLimits] = await Promise.all([list(), limits()]);
    return { approvals, limits: savedLimits };
  }

  async function guard(role) {
    const initial = role === "owner" ? { who: {}, limits: cleanLimits() } : await readDoc();
    const evaluate = (docData, kinds, metrics) => {
      const who = docData?.who || {};
      const lim = cleanLimits(docData?.limits);
      const [kind] = (kinds || []).filter((k) => who[k] === "owner");
      if (kind) return `Only the owner can say yes to this (${KINDS[kind].toLowerCase()}). It's waiting for them under Activity in the Helper.`;
      return limitReason(lim, metrics);
    };
    return {
      needsOwner: (kinds, metrics) => (role === "owner" ? false : Boolean(evaluate(initial, kinds, metrics))),
      check(kinds, metrics, tx) {
        if (role === "owner") return;
        if (tx && typeof tx.get === "function") {
          return tx.get(doc()).then((snap) => {
            const msg = evaluate(snap.exists ? snap.data() : {}, kinds, metrics);
            if (msg) refuse(msg);
          });
        }
        const msg = evaluate(initial, kinds, metrics);
        if (msg) refuse(msg);
      },
    };
  }

  return { list, set, limits, setLimits, update, guard };
}

module.exports = { createShopApprovals, kindsOf, metricsOf, metricsOfJob };
