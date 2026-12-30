// Today (code plan 9.2): the control room opens on the numbers and on what needs the owner. Pure counting over the
// registry rows (each shop's `billing`, kept in step by services/billing) plus the queues, so it is tested without a
// server.
//
// Monthly income counts each paying shop at its plan's price (the row's `billing.amount` when billing keeps one, else
// today's price from the settings), plus the running
// cost last billed (`billing.lastRunningCost`, pay what you use). A trial, a paused
// or a closed plan counts nothing; a shop whose card is being retried still counts, and shows under failed payments.
import { shopHealth, shopProblems } from "./controlRoom.js";
import { switchWaiting } from "./providerSwitch.js";
import { mainAddress, ownAddress } from "../services/domains/names.js";
import { shopEnded } from "./closure.js";
import { reminderDue } from "./reminders.js";
import { ownerOf } from "./todo.js";
import { CONNECT_STEPS } from "../google/connect.js";

// The Google setup steps in plain words, for a failed one on Today (google/connect.js CONNECT_STEPS).
const GOOGLE_STEP_WORDS = { firebase: "the shop's Google project", analytics: "Analytics", domain: "the web address", searchConsole: "Search Console", merchantCenter: "Google Shopping", email: "Gmail sending", drive: "Drive", youtube: "YouTube", calendar: "Calendar", businessProfile: "Business Profile", ads: "Ads" };

const DAY = 86_400_000;
/** " today", " since yesterday", " for 4 days": how long something has been wrong, or "" without a date. */
function sinceWords(iso, now) {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "";
  const days = Math.floor((now.getTime() - t) / DAY);
  return days < 1 ? " today" : days === 1 ? " since yesterday" : ` for ${days} days`;
}
export const PAYING = new Set(["active", "past_due"]);
export const PAYMENT_PROBLEM = new Set(["past_due", "unpaid", "incomplete"]);

/**
 * What the control room needs for "Send reminder" on a failed plan payment: whether it fits, when the press was last
 * reminded about this problem (a reminder from an older problem doesn't count), and whether there is a billing email.
 */
export function paymentReminder(billing = {}) {
  const since = Date.parse(billing.troubleSince ?? "");
  const at = Date.parse(billing.remindedAt ?? "");
  return {
    // A paused plan already had its own email, and the failed-payment note says the shop is still open.
    canRemind: billing.access !== "paused",
    remindedAt: Number.isFinite(at) && !(at < since) ? billing.remindedAt : null,
    noBillingEmail: billing.noBillingEmail === true,
  };
}

/** The lines about one shop the owner can snooze from Today (a drifting press has its own snooze, driftWatch.js). */
export const SNOOZABLE = Object.freeze(["shop", "payment", "billed", "move", "newsletter", "domain", "switch", "parcels", "payouts", "google"]);
export const SNOOZE_DAYS = 7;
export const MAX_SNOOZE_DAYS = 30;
/** Whether the owner snoozed this kind of line for this shop (`todaySnoozes` on the registry row) and it hasn't ended. */
export const needSnoozed = (row, kind, nowMs) => Date.parse(row?.todaySnoozes?.[kind]?.until ?? "") > nowMs;

/**
 * A live Stripe press whose payouts Stripe paused (kept from account.updated): their money stops reaching their bank.
 * Square pays out by itself; a press still setting up isn't paused yet. Today and the Shops filter use the same rule.
 */
export const payoutsPaused = (row) => row?.status === "live" && !row.closure && row.payments?.provider !== "square"
  && row.payments?.detailsSubmitted === true && row.payments?.payoutsEnabled === false;

/** A web address that runs out this soon shows on Today. */
export const DOMAIN_SOON_DAYS = 14;

/** The running cost on a shop's last bill, in cents: it rides on this month's bill, at cost. */
export const runningCents = (row) => (Number.isInteger(row.billing?.lastRunningCost?.cents) ? Math.max(0, row.billing.lastRunningCost.cents) : 0);

/** One shop's monthly charge in cents, or 0 when it isn't paying. */
export function monthlyCents(row, settings) {
  const billing = row.billing ?? {};
  if (!PAYING.has(billing.status) || row.testShop === true) return 0;
  const plan = billing.plan ?? row.plan;
  // A press billed in US dollars pays the US fee (services/billing/currencies.js); the cents are in its own currency.
  const table = billingCurrency(row, settings) === "USD" && String(settings.currency ?? "CAD").toUpperCase() !== "USD" ? settings.usdPrices ?? settings.prices : settings.prices;
  // On a season's break it pays the small fee instead (services/billing/retention.js).
  const price = Number.isInteger(billing.seasonPause?.feeCents) ? billing.seasonPause.feeCents : Number.isInteger(billing.amount) ? billing.amount : table?.[plan] ?? 0;
  return price + runningCents(row);
}

/**
 * The numbers and the "needs you" list. `rows` are registry rows; `open` gives a shop's open repairs; the rest are
 * lists already read: waiting support requests, recoveries to check, shops being made.
 */
/** The currency a shop pays the platform in: kept on its registry row's `billing`, else the platform's own. */
export const billingCurrency = (row, settings) => String(row.billing?.currency ?? settings.currency ?? "CAD").toUpperCase();

/** Monthly income by currency, { CAD: cents, USD: cents }: the two are never added together. */
export function incomeByCurrency(shops, settings) {
  const out = {};
  for (const row of shops) {
    const cents = monthlyCents(row, settings);
    if (!cents) continue;
    const code = billingCurrency(row, settings);
    out[code] = (out[code] ?? 0) + cents;
  }
  return out;
}

export function todaySummary({ rows, settings, profiles = {}, checks = {}, open = {}, support = [], letters = [], recoveries = [], making = [], opening = [], parcels = [], toReach = [], ownDates = [], reports = [], takeDowns = [], privacy = [], bankDisputes = [], platform = [], errors = [], autopilot = [], now = new Date() }) {
  const shops = rows.filter((row) => row.testShop !== true);
  const counts = {
    shops: shops.length,
    live: shops.filter((r) => r.status === "live" && !r.closure).length,
    ...planCounts(shops),
    signupsThisWeek: shops.filter((r) => r.createdAt && now.getTime() - Date.parse(r.createdAt) <= 7 * DAY).length,
    failedPayments: shops.filter((r) => PAYMENT_PROBLEM.has(r.billing?.status)).length,
  };
  // The platform's own currency is the headline; presses billed in another (US dollars) are kept apart.
  const home = String(settings.currency ?? "CAD").toUpperCase();
  const byCurrency = incomeByCurrency(shops, settings);
  const monthlyIncome = byCurrency[home] ?? 0;
  const otherIncome = Object.fromEntries(Object.entries(byCurrency).filter(([code]) => code !== home));

  const needs = [];
  // Test shops have their own page: nothing about one is a job on Today.
  // A shop deleted for good is looked at by nothing any more, so what was wrong on its last day would stay here for ever.
  const here = shops.filter((row) => row.status !== "deleted" && row.closing?.stage !== "deleted");
  for (const row of here) {
    const health = shopHealth({ row, profile: profiles[row.shopId] ?? null, checks: checks[row.shopId] ?? [], repairs: open[row.shopId] ?? [] });
    // `problems`: every one of them with its kind, for the to-do list's plain words and buttons (todo.js).
    if (health.level === "problem") needs.push({ kind: "shop", shopId: row.shopId, words: `${row.pressName ?? row.shopId}: ${health.reasons[0]}`, go: "#shops",
      problems: shopProblems({ row, profile: profiles[row.shopId] ?? null, checks: checks[row.shopId] ?? [], repairs: open[row.shopId] ?? [] }) });
  }
  for (const row of shops.filter((r) => PAYMENT_PROBLEM.has(r.billing?.status))) {
    needs.push({ kind: "payment", shopId: row.shopId, words: `${row.pressName ?? row.shopId}: their plan payment failed`, go: "#shops", ...paymentReminder(row.billing), since: row.billing.troubleSince ?? null, access: row.billing.access ?? null });
  }
  // Closing a shop from here stops its sales and never its plan (closure.js), so its card would be charged for nothing.
  for (const row of shops.filter((r) => r.closure && ["trialing", "active", "past_due"].includes(r.billing?.status) && !r.billing.cancelAtPeriodEnd)) {
    needs.push({ kind: "billed", shopId: row.shopId, words: `${row.pressName ?? row.shopId} is closed and still being billed`, go: "#shops", since: row.closure.at ?? null, trial: row.billing.status === "trialing" });
  }
  // A day the owner picked to come back to a shop (reminders.js).
  for (const row of shops.filter((r) => r.reminder && reminderDue(r, now.getTime()))) {
    needs.push({ kind: "reminder", shopId: row.shopId, words: `${row.pressName ?? row.shopId}: you asked to be reminded${row.reminder.words ? ` (${row.reminder.words})` : ""}`, go: "#shops", on: row.reminder.on, note: row.reminder.words ?? "" });
  }
  // Paying presses drifting away (driftWatch.js keeps `drift` on the row once a day).
  // A press the owner snoozed stays off until the snooze ends.
  for (const row of shops.filter((r) => r.drift?.level === "drifting" && PAYING.has(r.billing?.status) && !(Date.parse(r.drift.snoozedUntil ?? "") > now.getTime()))) {
    needs.push({ kind: "drift", shopId: row.shopId, words: `${row.pressName ?? row.shopId} may be drifting away: ${row.drift.reasons.join("; ")}${row.drift.checkedInAt ? " (check-in email sent)" : ""}`, go: "#shops", reasons: row.drift.reasons, checkedInAt: row.drift.checkedInAt ?? null });
  }
  // A press part-way through moving its old shop over, with nothing ticked for a week (driftWatch.js moveStuck).
  for (const row of shops.filter((r) => r.moveStuck && r.status === "live" && !shopEnded(r))) {
    const m = row.moveStuck;
    needs.push({ kind: "move", shopId: row.shopId, words: `${row.pressName ?? row.shopId} is part-way through moving from their old shop: ${m.done} of ${m.of} parts done, still to do ${m.left.map((t) => t.toLowerCase()).join(", ")} (last part done ${m.days} days ago${m.remindedAt ? `; the shop emailed them a reminder ${String(m.remindedAt).slice(0, 10)}` : ""})`, go: "#shops", done: m.done, of: m.of, left: m.left, days: m.days });
  }
  // A newsletter that stopped part-way (driftWatch.js keeps `newsletterPaused` on the row once a day).
  for (const row of shops.filter((r) => r.newsletterPaused && r.status === "live" && !shopEnded(r))) {
    const n = row.newsletterPaused;
    needs.push({ kind: "newsletter", shopId: row.shopId, words: `${ownerOf(row.pressName ?? row.shopId)} newsletter${n.subject ? ` "${n.subject}"` : ""} stopped part-way${n.lastError ? `: ${n.lastError}` : ""}`, go: "#shops", subject: n.subject ?? "", why: n.lastError ?? "" });
  }
  // A website Google can't see (searchWatch.js keeps `searchHidden` on the row each night).
  for (const row of shops.filter((r) => r.searchHidden && r.status === "live" && !shopEnded(r))) {
    needs.push({ kind: "search", shopId: row.shopId, words: `${ownerOf(row.pressName ?? row.shopId)} website is hidden from Google: ${String(row.searchHidden.words).replace(/^./, (c) => c.toLowerCase())}`, go: "#search" });
  }
  // Web addresses (services/domains, the daily watch): one that stopped opening its shop, or runs out within two weeks.
  for (const row of here) {
    for (const d of Array.isArray(row.domains) ? row.domains : []) {
      const name = `${row.pressName ?? row.shopId}: ${d.name}`;
      const left = Date.parse(d.expiresAt ?? "") - now.getTime();
      if (d.brokeAt) needs.push({ kind: "domain", shopId: row.shopId, words: `${name} stopped opening the shop${d.brokenEmailedAt ? " (the press was emailed)" : ""}`, go: "#shops",
        domain: d.name, brokeAt: d.brokeAt, emailedAt: d.brokenEmailedAt ?? null, checkedAt: d.watchedAt ?? null, expiresAt: d.expiresAt ?? null, main: mainAddress(row) === d.name, own: ownAddress(row), standIn: row.standInFor?.domain === d.name });
      else if (left > 0 && left <= DOMAIN_SOON_DAYS * DAY) needs.push({ kind: "domain", shopId: row.shopId, words: `${name} runs out in ${Math.ceil(left / DAY)} day${Math.ceil(left / DAY) === 1 ? "" : "s"} unless renewed`, go: "#shops", domain: d.name, expiresAt: d.expiresAt });
    }
  }
  // A press pressed Switch between Stripe and Square and the move isn't finished (providerSwitch.js): finished from the
  // shop's record, and until then both accounts take sales but the shop still runs the old one.
  for (const row of here) {
    const waiting = switchWaiting(row);
    if (!waiting) continue;
    const to = waiting.to === "square" ? "Square" : "Stripe";
    const days = Math.floor((now.getTime() - Date.parse(waiting.since)) / DAY);
    needs.push({ kind: "switch", shopId: row.shopId, words: `${row.pressName ?? row.shopId} pressed Switch to move card payments to ${to} ${days < 1 ? "today" : days === 1 ? "yesterday" : `${days} days ago`} and it isn't finished${waiting.problem?.message ? ` (${String(waiting.problem.message).replace(/\.$/, "")})` : ""}: finish it from their record`, go: "#shops", to, since: waiting.since, why: waiting.problem?.message ?? "" });
  }
  // A Google setup step that failed (google/record.js keeps each step on the row): one line per step, with Run again on
  // Today. Only while the Google link is open; closing and deleting steps stay on the shop's record.
  for (const row of here.filter((r) => r.google && !r.google.closedAt && !r.google.deletedAt)) {
    for (const step of (row.google.steps ?? []).filter((s) => s.state === "failed" && CONNECT_STEPS.includes(s.step))) {
      const detail = step.detail ? `: ${String(step.detail).replace(/\.$/, "")}` : "";
      needs.push({ kind: "google", shopId: row.shopId, step: step.step, part: GOOGLE_STEP_WORDS[step.step] ?? step.step, detail: step.detail ?? "", at: step.at ?? null, words: `${row.pressName ?? row.shopId}: setting up ${GOOGLE_STEP_WORDS[step.step] ?? step.step} with Google failed${sinceWords(step.at, now)}${detail}`, go: "#shops" });
    }
  }
  // A live Stripe press whose payouts Stripe paused (kept from account.updated): their money stops reaching their bank,
  // which they notice before anything else. Square pays out by itself; a press still setting up isn't paused yet.
  for (const row of shops.filter(payoutsPaused)) {
    needs.push({ kind: "payouts", shopId: row.shopId, words: `${row.pressName ?? row.shopId}: Stripe paused their payouts${sinceWords(row.payments.stateAt, now)}${row.payments.pastDue ? ", because details are past due (the press was emailed)" : ""}`, go: "#shops", since: row.payments.stateAt ?? null, pastDue: row.payments.pastDue === true });
  }
  // Chit Chats orders (chitChats.js shops): one line per shop whose details Chit Chats refused (nothing reaches it until
  // the press fixes them), with a problem order, or with an order late for tracking.
  for (const p of parcels.filter((x) => x.lastProblem || x.problems || x.late)) {
    const parts = [p.lastProblem ? `Chit Chats refused the shop's details${p.lastProblem.words ? ` (${String(p.lastProblem.words).replace(/\.$/, "")})` : ""}${sinceWords(p.lastProblem.at, now)}, so no order reaches it` : null, p.problems ? `${p.problems} ${p.lastProblem ? "" : "Chit Chats "}order${p.problems === 1 ? "" : "s"} with a problem` : null, p.late ? `${p.lateCount ?? 1} order${(p.lateCount ?? 1) === 1 ? "" : "s"} waiting over 3 days for tracking` : null].filter(Boolean);
    needs.push({ kind: "parcels", shopId: p.shopId, words: `${p.pressName ?? p.shopId}: ${parts.join(", and ")}`, go: "#apps", refused: Boolean(p.lastProblem), problems: p.problems ?? 0, late: p.late ?? 0 });
  }
  // Somebody the owner asked to be reminded about (marketing.js).
  // Your own dates from Coming up (ahead.js), once their day is here.
  for (const d of ownDates) needs.push({ kind: "date", pressId: d.id, words: d.title, note: d.note ?? "", on: d.on, go: `#ahead/${d.id}` });
  // Reports about a shop nobody has looked at (reports.js), and shops about to miss their bank's deadline (disputes.js).
  for (const r of reports) needs.push({ kind: "report", pressId: r.id, words: `${r.name}: reported`, name: r.name, about: r.kind, at: r.at, go: `#reports/${r.id}` });
  // A privacy request with a week left or less (privacyDesk.js).
  for (const r of privacy) needs.push({ kind: "privacy", pressId: r.id, words: `A privacy request is due ${r.on}`, what: r.what, left: r.left, at: `${r.on}T12:00:00.000Z`, go: `#privacy/${r.id}` });
  // A product taken down that is on sale again (takeDowns.js, the daily look).
  for (const t of takeDowns) needs.push({ kind: "take-down", pressId: t.id, words: `${t.name}: ${t.title} is on sale again`, name: t.name, title: t.title, at: t.at, go: `#take-downs/${t.id}` });
  for (const d of bankDisputes) needs.push({ kind: "bank", pressId: d.id, words: `${d.name}: a bank is waiting`, name: d.name, cents: d.cents, currency: d.currency, dueAt: d.dueAt, go: "#disputes" });
  // Colophon itself (platformRuns.js): its newest work didn't go live, or GitHub never started what was asked for.
  for (const p of platform) needs.push({ kind: "platform", pressId: p.what, words: p.what === "stopped" ? `Colophon’s newest work isn’t live: ${p.title ?? "the last one"} stopped` : "Something you asked for hasn’t started", what: p.what, title: p.title ?? "", at: p.at ?? null, go: "#updates" });
  // Something of ours broke for several people, or came back after being fixed (errorsDesk.js).
  // A message whose first few have it, one that didn't arrive, or every message stopped (letters.js needs).
  for (const l of letters) needs.push({ ...l, pressId: l.go });
  // Something the control room does by itself stopped, can't look, or left a thing it couldn't settle (autopilot.js).
  for (const a of autopilot) needs.push({ kind: "autopilot", pressId: `${a.what}:${a.id ?? ""}`, what: a.what, title: a.title, why: a.why ?? null, count: a.count ?? null, at: a.at ?? null, go: "#autopilot",
    words: a.what === "left" ? `Autopilot left ${a.count === 1 ? "something" : `${a.count} things`} for you` : `Autopilot stopped: ${a.title}` });
  for (const e of errors) needs.push({ kind: "error", pressId: "errors", words: e.count === 1 ? "Something keeps going wrong" : `${e.count} things keep going wrong`, count: e.count, hits: e.hits, back: e.back, since: e.at, go: "#errors" });
  for (const p of toReach) needs.push({ kind: "reach", pressId: p.id, words: `Write to ${p.name}${p.step === "write" ? "" : " again"}`, name: p.name, note: p.note ?? "", first: p.step === "write", go: "#reach" });
  const repairCount = here.reduce((n, row) => n + (open[row.shopId]?.length ?? 0), 0);
  if (repairCount) needs.push({ kind: "repairs", count: repairCount, words: `${repairCount} item${repairCount === 1 ? "" : "s"} in the repair queue`, go: "#repairs" });
  if (support.length) needs.push({ kind: "support", count: support.length, words: `${support.length} support request${support.length === 1 ? "" : "s"} waiting`, go: "#tickets",
    tickets: support.map((t) => ({ id: t.id, shopId: t.shopId ?? null, pressName: t.pressName ?? null, email: t.email ?? null, subject: t.subject ?? "", at: [...(t.messages ?? [])].reverse().find((m) => m.from === "press")?.at ?? t.openedAt ?? null })) });
  if (recoveries.length) needs.push({ kind: "recovery", count: recoveries.length, words: `${recoveries.length} account recover${recoveries.length === 1 ? "y" : "ies"} to check`, go: "#recoveries" });
  const stuck = making.filter((s) => s.status === "failed" || s.status === "stopped" || s.canRetry);
  for (const press of opening) {
    const hours = Math.floor((now.getTime() - Date.parse(press.openedAt)) / 3_600_000);
    needs.push({ kind: "opening", pressId: press.pressId, words: `${press.pressName || press.ownerEmail}: signed up ${hours < 48 ? `${hours} hours` : `${Math.floor(hours / 24)} days`} ago and the store still isn't made`, go: "#setting-up" });
  }
  if (stuck.length) needs.push({ kind: "signup", count: stuck.length, words: `${stuck.length} new shop${stuck.length === 1 ? "" : "s"} stuck while being made`, go: "#making" });

  // Lines the owner snoozed leave the list until the snooze ends, and are listed apart so they can be woken early.
  const byShop = new Map(rows.map((row) => [row.shopId, row]));
  const snoozed = [];
  const shown = needs.filter((need) => {
    const row = need.shopId ? byShop.get(need.shopId) : null;
    if (!row || !SNOOZABLE.includes(need.kind) || !needSnoozed(row, need.kind, now.getTime())) return true;
    snoozed.push({ ...need, until: row.todaySnoozes[need.kind].until });
    return false;
  });
  return { counts, monthlyIncome, currency: settings.currency, otherIncome, needs: shown, snoozed };
}

/**
 * Shops by where their plan stands, as Today counts them: on a free trial, paying (a card being retried still counts),
 * paused (no card, or closed by the platform) and closed. Pass rows without the test shop. Also used by the nightly
 * income record (incomeHistory.js, plan 19.7), so both count the same way.
 */
export function planCounts(shops) {
  const access = (row) => (row.closure ? "closed-by-platform" : row.billing?.access ?? null);
  return {
    trial: shops.filter((r) => r.billing?.status === "trialing").length,
    paying: shops.filter((r) => PAYING.has(r.billing?.status)).length,
    paused: shops.filter((r) => access(r) === "paused" || access(r) === "closed-by-platform").length,
    closed: shops.filter((r) => access(r) === "closed").length,
  };
}
