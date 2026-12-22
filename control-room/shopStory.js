// One shop's story (control room, December 2026): the few things that happened to it that matter to a person, newest
// first, each in one plain line. The full record, every check and release, stays in its history (timeline.js).
//
// Read only, from what the platform already keeps: the daily count of orders (sales.js), its questions (support), its
// paid bills (Stripe), its web addresses and the dates on its row.
//
//   shopStory({ row, tickets, bills, sales, nowMs }) -> [{ kind, title, detail?, at }]
//   workingNow({ row, newest })                       -> [{ words, state }]   "good", "bad" or "off" (not switched on)
//
// Clients passed in:
//   registry      getShop(shopId), listShops()
//   supportStore  optional: listByShop(shopId)
//   bills         optional: (shopId) -> { invoices } (billing.invoicePage)
import { ControlError, adminOf } from "./controlRoom.js";
import { summarizeFleet } from "./fleetRelease.js";
import { salesOf } from "./sales.js";
import { mainAddress } from "../services/domains/names.js";
import { appsOf } from "../setup/later-steps.js";

const DAY = 86_400_000;
const MINUTE = 60_000;
const MAX_LINES = 14;

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const money = (cents, currency) => `${currency === "USD" ? "US$" : "CA$"}${(cents / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "12 minutes", "2 hours", "3 days". */
export function tookWords(ms) {
  if (ms < 60 * MINUTE) return plural(Math.max(1, Math.round(ms / MINUTE)), "minute");
  if (ms < DAY) return plural(Math.round(ms / 3_600_000), "hour");
  return plural(Math.round(ms / DAY), "day");
}

function questionLine(ticket, owner) {
  const first = ticket.messages?.[0];
  if (ticket.startedBy || first?.from === "support") return { kind: "question", title: `You wrote to ${owner}`, detail: ticket.subject, at: ticket.openedAt };
  const answer = (ticket.messages ?? []).find((m) => m.from === "support" && m.at);
  return {
    kind: "question", title: `${owner} asked: ${ticket.subject}`, at: ticket.openedAt, ticket: ticket.id,
    detail: answer ? `Answered in ${tookWords(Math.max(0, Date.parse(answer.at) - Date.parse(ticket.openedAt)))}` : ticket.status === "closed" ? "Closed" : "Waiting for your answer",
  };
}

export function shopStory({ row, owner = null, tickets = [], bills = [], nowMs }) {
  const who = owner || "The owner";
  const lines = [];
  const tell = (kind, title, at, detail = null, extra = {}) => { if (at && Number.isFinite(Date.parse(at))) lines.push({ kind, title, detail, at: new Date(at).toISOString(), ...extra }); };
  const joined = Date.parse(row.createdAt ?? "");

  const sales = salesOf(row, nowMs);
  if (sales?.thisWeek.orders) tell("orders", `${plural(sales.thisWeek.orders, "order")} this week`, sales.at, `${sales.best ? "Its best week so far, " : ""}${money(sales.thisWeek.cents, sales.currency)} in all`);
  if (sales?.firstOrderOn) {
    const days = Number.isFinite(joined) ? Math.max(0, Math.round((Date.parse(sales.firstOrderOn) - Date.parse(new Date(joined).toISOString().slice(0, 10))) / DAY)) : null;
    tell("first", "First order", `${sales.firstOrderOn}T12:00:00Z`, days === null ? null : days === 0 ? "On the day it joined" : `${plural(days, "day")} after joining`);
  }
  for (const ticket of tickets) lines.push(questionLine(ticket, who));
  for (const bill of bills) {
    if (bill.status === "paid" && bill.totalCents > 0) tell("bill", `Paid its bill, ${money(bill.totalCents, bill.currency)}`, bill.date, bill.covers || null);
    else if (bill.status === "open" && bill.remainingCents > 0) tell("late", `A bill for ${money(bill.remainingCents, bill.currency)} isn’t paid yet`, bill.date);
  }
  for (const d of row.domains ?? []) if (d?.name && !d.free && !d.redirectTo && !d.former) tell(d.brokeAt ? "trouble" : "address", d.brokeAt ? `${d.name} stopped working` : "Added its own web address", d.brokeAt ?? d.addedAt, d.brokeAt ? null : d.name);
  if (row.closing?.pausedAt) tell("trouble", "Paused, because its plan wasn’t paid", row.closing.pausedAt);
  if (row.closing?.closedAt) tell("trouble", "Closed", row.closing.closedAt);
  if (row.closure?.at) tell("trouble", "You closed it", row.closure.at);
  tell("joined", "Joined Colophon", row.createdAt);
  lines.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  // A long story keeps its beginning: the day it joined is always the last line.
  return lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES - 1), lines.at(-1)] : lines;
}

/**
 * What works at a shop right now, one short line each, from the five-minute checks kept on its row. A part nobody has
 * checked yet is left out rather than guessed.
 */
export function workingNow({ row, newest = null }) {
  if (row.status !== "live") return [];
  const checks = row.health?.checks ?? {};
  const lines = [];
  const say = (state, words) => lines.push({ state, words });
  const sellsOnline = appsOf(row).includes("shop");
  const main = mainAddress(row);
  if (row.closure || row.billing?.access === "closed") say("off", "Closed to shoppers");
  else if ((row.domains ?? []).some((d) => d?.brokeAt && d.name === main) || checks.pages?.ok === false) say("bad", sellsOnline ? "Website is down" : "Stockroom isn’t opening");
  else if (checks.pages) say("good", sellsOnline ? "Website opens" : "Stockroom opens");
  if (sellsOnline) {
    if (!row.payments?.provider) say("off", "Card payments aren’t set up yet");
    else if (checks.checkout?.ok === false) say("bad", "Shoppers can’t pay");
    else if (checks.webhook?.ok === false) say("bad", "Orders may not be recorded");
    else if (checks.checkout) say("good", "Takes cards");
  }
  if (checks.backup) say(checks.backup.ok ? "good" : "bad", checks.backup.ok ? "Backed up last night" : "Wasn’t backed up last night");
  if (newest && row.release?.version) say(row.release.version === newest ? "good" : "off", row.release.version === newest ? "On the newest version" : "An update is waiting");
  return lines;
}

export function createShopStories({ admins, registry, supportStore = null, signups = null, bills = null, now = () => new Date() }) {
  return {
    async story(claims, { shopId } = {}) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      const [tickets, paid, signup, rows] = await Promise.all([
        supportStore?.listByShop ? supportStore.listByShop(shopId).catch(() => []) : [],
        // Stripe being slow or away leaves the bills out, never the story.
        bills ? bills(shopId).then((page) => page.invoices ?? [], () => null) : [],
        signups?.get ? signups.get(shopId).catch(() => null) : null,
        registry.listShops ? registry.listShops().catch(() => []) : [],
      ]);
      const owner = String(signup?.ownerName ?? "").trim().split(/\s+/)[0] || null;
      return { shopId, owner, lastSignInAt: row.drift?.lastSignInAt ?? null, sales: salesOf(row, nowMs), billsRead: paid !== null, working: workingNow({ row, newest: summarizeFleet({ rows }).latestVersion }), lines: shopStory({ row, owner, tickets, bills: paid ?? [], nowMs }) };
    },
  };
}

//   POST /api/control/shop-story  { shopId }: what happened at one shop, newest first, with its orders by week (read only)
export function shopStoryRoutes(stories) {
  return { "POST /api/control/shop-story": (claims, request) => stories.story(claims, request.body && typeof request.body === "object" ? request.body : {}) };
}
