// Goals (overnight round, step 5, 23 December 2026): an aim and a day ("clear out the winter stock by the end of
// January"). A goal is a job (shopJobs.js) that also carries what to count; its steps are the plan the owner says yes
// to. This file checks a goal, counts how far it has got, and says so once a week. Only sums over the shop's own stock
// and orders: no AI is asked.
//
//   createShopGoals({ db, now }) -> { check(goal), active(), notices(), forAsk() }
"use strict";
const { shopDate } = require("./shared/preorder");
const { sum, addDays } = require("./shopLookups");
const { saleActive } = require("./shared/promotions");

const MEASURES = ["clear_stock", "sell", "earn", "orders"];
const MAX_DAYS = 366;
const MAX_PRODUCTS = 50;
const MAX_READ = 3000;
/** Behind when less than this part of what should be done by now is done. */
const PACE = 0.85;
/** How long a finished goal is still talked about. */
const AFTER_DAYS = 14;

const refuse = (message) => { const { Refused } = require("./shopActions"); throw new Refused(message); };
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const money = (value) => `$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const daysFrom = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
const dayWords = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", timeZone: "UTC" });
const stockOf = (b) => (Array.isArray(b.variants) && b.variants.length ? b.variants.reduce((n, v) => n + (Number(v?.stockLevel ?? v?.stock) || 0), 0) : Number(b.stockLevel) || 0);

/** "None left", "20 sold", "$2,000 in sales", "15 orders". */
function aim({ measure, target }) {
  if (measure === "clear_stock") return target ? `No more than ${target} left` : "None left";
  return measure === "sell" ? `${target} sold` : measure === "earn" ? `${money(target)} in sales` : `${target} order${target === 1 ? "" : "s"}`;
}
/** Where a goal stands: `value` is the count today, `start` what it was at the yes. */
function standing(goal, value, today) {
  const { measure, target, start = 0 } = goal;
  const whole = measure === "clear_stock" ? start - target : target;
  const done = measure === "clear_stock" ? start - value : value;
  const daysLeft = daysFrom(today, goal.by);
  const length = Math.max(1, daysFrom(goal.from, goal.by));
  const reached = done >= whole;
  const now = measure === "clear_stock" ? `${value} left of ${start}` : measure === "sell" ? `${value} sold of ${target}` : measure === "earn" ? `${money(value)} of ${money(target)}` : `${value} order${value === 1 ? "" : "s"} of ${target}`;
  return { now, daysLeft, reached, over: daysLeft < 0, behind: !reached && done < whole * (Math.min(length, daysFrom(goal.from, today)) / length) * PACE };
}

function createShopGoals({ db, now = () => new Date() }) {
  const books = async (ids) => {
    const snaps = await Promise.all(ids.map((id) => db.collection("books").doc(id).get()));
    return new Map(snaps.filter((s) => s.exists).map((s) => [s.id, s.data()]));
  };

  /** The goal as it is kept, or refused in plain words. */
  async function check(asked = {}) {
    const measure = MEASURES.includes(asked.measure) ? asked.measure : refuse("Say what to aim for: stock to clear, how many to sell, money or orders.");
    const today = shopDate(now());
    const by = String(asked.by || "").slice(0, 10);
    if (!isDay(by) || by <= today) refuse("A goal needs a day to reach it by, from tomorrow on.");
    if (daysFrom(today, by) > MAX_DAYS) refuse("A goal can be up to a year away.");
    const ids = [...new Set(Array.isArray(asked.productIds) ? asked.productIds : [])].map(String);
    if (ids.length > MAX_PRODUCTS || ids.some((id) => !isId(id))) refuse(`A goal can be about up to ${MAX_PRODUCTS} products.`);
    if (measure === "orders" && ids.length) refuse("A goal about orders is for the whole shop. For one product, aim for how many to sell.");
    if (measure === "clear_stock" && !ids.length) refuse("Say which products to clear out.");
    const found = await books(ids);
    if (found.size !== ids.length) refuse("There's no such product.");
    const target = String(asked.target ?? "").trim() === "" && measure === "clear_stock" ? 0 : Number(asked.target);
    if (!Number.isFinite(target) || target < 0 || target > 10_000_000 || (measure !== "earn" && !Number.isInteger(target))) refuse("Say how many to aim for.");
    const goal = { measure, productIds: ids, target, by, from: today, active: false };
    if (measure !== "clear_stock") return target > 0 ? goal : refuse("Say how many to aim for.");
    const uncounted = [...found.values()].find((b) => b.trackInventory !== true);
    if (uncounted) refuse(`The shop doesn't count stock for ${String(uncounted.title || "that product").slice(0, 120)}, so I couldn't tell when it's gone.`);
    const start = [...found.values()].reduce((n, b) => n + stockOf(b), 0);
    if (start <= target) refuse(start ? `There are only ${start} left already.` : "There's none left already.");
    return { ...goal, start };
  }

  /** Every goal the owner said yes to, with where it stands today. One that ended a while ago is put away. */
  async function active() {
    const today = shopDate(now());
    const snap = await db.collection("helperJobs").where("goal.active", "==", true).limit(20).get();
    const rows = [];
    for (const doc of snap.docs) {
      const job = doc.data();
      if (daysFrom(job.goal.by, today) > AFTER_DAYS) await db.collection("helperJobs").doc(doc.id).update({ "goal.active": false });
      else rows.push({ id: doc.id, title: job.title, goal: job.goal });
    }
    if (!rows.length) return [];
    const counted = rows.filter((r) => r.goal.measure !== "clear_stock");
    const [byId, orders] = await Promise.all([
      books([...new Set(rows.flatMap((r) => r.goal.productIds))]),
      counted.length ? db.collection("orders").where("createdAt", ">=", addDays(counted.map((r) => r.goal.from).sort()[0], -1)).orderBy("createdAt", "desc").limit(MAX_READ).get() : { docs: [] },
    ]);
    const sales = orders.docs.map((d) => d.data()).map((o) => ({ ...o, day: shopDate(new Date(o.createdAt)) }));
    return rows.map((row) => {
      const { measure, productIds, from, by } = row.goal;
      const mine = sum(sales.filter((o) => o.day >= from && o.day <= by), productIds);
      const value = measure === "clear_stock" ? productIds.reduce((n, id) => n + (byId.has(id) ? stockOf(byId.get(id)) : 0), 0)
        : measure === "sell" ? mine.itemsSold : measure === "orders" ? mine.orders : mine.money ?? mine.moneyBeforeDiscounts;
      return { ...row, books: byId, current: value, ...standing(row.goal, value, today) };
    });
  }

  /** The next step when a goal about products falls behind: a sale, or a bigger one than now. Null when there's none to offer. */
  function nextSale({ goal, books: byId }) {
    const at = now(), today = shopDate(at);
    const mine = goal.productIds.map((id) => [id, byId.get(id)]).filter(([, b]) => b && b.status === "published" && b.productType !== "giftCard" && Number(b.retailPrice) > 0 && (b.trackInventory !== true || stockOf(b) > 0));
    if (!mine.length || !["clear_stock", "sell"].includes(goal.measure) || goal.by <= today) return null;
    const off = Math.max(0, ...mine.map(([, b]) => (saleActive(b, at) ? Math.round((1 - Number(b.salePrice) / Number(b.retailPrice)) * 100) : 0)));
    const percentOff = off ? Math.min(50, Math.ceil((off + 10) / 5) * 5) : 20;
    return percentOff > off ? { action: "sale.start", productIds: mine.map(([id]) => id), percentOff, endsAt: goal.by } : null;
  }

  /** Once a week, and once at the end. */
  async function notices() {
    const today = shopDate(now());
    return (await active()).flatMap((g) => {
      const week = Math.floor(daysFrom(g.goal.from, today) / 7);
      if (g.reached) return [{ id: `goal-${g.id}-end`, title: `Goal reached: ${g.title}`, why: `${g.now}.`, done: true }];
      if (g.over) return [{ id: `goal-${g.id}-end`, title: `Goal ended: ${g.title}`, why: `It got to ${g.now} by ${dayWords(g.goal.by)}.`, done: true }];
      if (week < 1) return [];
      const left = g.daysLeft === 0 ? "Today is the last day." : `${g.daysLeft} day${g.daysLeft === 1 ? "" : "s"} to go.`;
      const item = { id: `goal-${g.id}-w${week}`, title: g.title, why: `${g.now}, ${g.behind ? "behind where it should be" : "on track"}. ${left}` };
      if (!g.behind) return [{ ...item, done: true }];
      const sale = nextSale(g);
      return [sale ? { ...item, prepare: sale, prepareLabel: `See a ${sale.percentOff}% sale` } : { ...item, asks: `What should I do next to reach my goal “${g.title}”?`, prepareLabel: "Plan the next step" }];
    });
  }

  /** For the AI: the title, the aim and where it stands. */
  const forAsk = async () => (await active()).map((g) => ({ goal: g.title, aim: aim(g.goal), by: g.goal.by, soFar: g.now, daysLeft: g.daysLeft, ...(g.reached ? { reached: true } : g.behind ? { behind: true } : {}) }));

  return { check, active, notices, forAsk };
}

module.exports = { createShopGoals, aim, MEASURES };
