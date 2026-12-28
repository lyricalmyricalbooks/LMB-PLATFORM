// Colophon's own books (control room, 26 December 2026): what came in, what went out and what is left, a year at a time.
// Money in is read from Stripe (paid bills, without the sales tax on them and less money sent back), and so are the card
// fees. Campaign spend is what you typed under Marketing. Everything else you spend is typed here once; a cost that comes
// back every month or year counts itself from then on. Money › Books (ui/booksPage.js).
//
//   POST /api/control/books          { year? } -> the year, see `yearBooks`
//   POST /api/control/books/save     { id?, what, kind, other?, cents, on, every?, note? } -> { id }
//   POST /api/control/books/stop     { id }    a cost that comes back stops; what it cost so far stays in the books
//   POST /api/control/books/remove   { id }    it was a mistake: gone from every month
//
// A cost (`ownCosts/<id>`, never readable from a browser): { id, what, kind, other, cents, on, every: null|"month"|"year",
// until: null | day, note, at, by }. Always in the home currency, as it left your bank, so nothing is converted by guess.
import { randomBytes } from "node:crypto";
import { ControlError, EASTERN_TIME, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { nextTurn } from "./ahead.js";
import { spentCents } from "./marketingWords.js";
import { COST_KINDS } from "./bookWords.js";

const DAY = 86_400_000;
const MOST = 1000;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const isDay = (on) => /^\d{4}-\d{2}-\d{2}$/.test(on ?? "") && Number.isFinite(Date.parse(`${on}T12:00:00Z`)) && new Date(`${on}T12:00:00Z`).toISOString().slice(0, 10) === on;
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: EASTERN_TIME, year: "numeric", month: "2-digit", day: "2-digit" });
/** The day a moment falls on, on the platform owner's calendar. */
export const bookDay = (time) => dayFormat.format(new Date(time));

/** Every day a cost was paid, up to `today` (and not after it was stopped). */
export function paidOn(cost, today) {
  const last = cost.until && cost.until < today ? cost.until : today;
  const days = [];
  for (let on = cost.on; on <= last && days.length < 1200; on = nextTurn({ on, every: cost.every, first: cost.on })) {
    days.push(on);
    if (!cost.every) break;
  }
  return days;
}
/** The next day it comes back, or null. */
export function comesBack(cost, today) {
  if (!cost.every || cost.until) return null;
  let on = cost.on;
  while (on <= today) on = nextTurn({ on, every: cost.every, first: cost.on });
  return on;
}

/** A campaign's spend as [day, cents]: what was typed on its day, and a daily amount month by month. */
export function campaignDays(campaign, year, nowMs) {
  const out = (campaign.spent ?? []).map((one) => [one.on, one.cents]);
  const daily = { ...campaign, spent: [] };
  for (let m = 0; m < 12; m += 1) {
    const from = Date.UTC(year, m, 1);
    if (from > nowMs) break;
    const upTo = Math.min(nowMs, Date.UTC(year, m + 1, 1) - 1);
    const cents = spentCents(daily, upTo) - spentCents(daily, from - 1);
    if (cents > 0) out.push([new Date(upTo).toISOString().slice(0, 10), cents]);
  }
  return out;
}

/**
 * The year from what is known. `lines` is every movement, oldest first, for the spreadsheet: { on, what, kind, in | out }.
 * Bills in another currency are never added to the home one: `others` holds what each brought in.
 */
export function yearBooks({ year, currency, bills = [], fees = [], costs = [], campaigns = [], nowMs }) {
  const today = bookDay(nowMs);
  const inYear = (on) => on.slice(0, 4) === String(year);
  const lines = [];
  const others = {};
  let tax = 0;
  for (const bill of bills) {
    if (bill.status !== "paid") continue;
    const on = bookDay(bill.paidAt ?? bill.date);
    if (!inYear(on)) continue;
    const back = Math.min(bill.refundedCents ?? 0, bill.totalCents);
    // Money sent back takes its share of the tax with it.
    const taxed = Math.round((bill.taxCents ?? 0) * (1 - back / bill.totalCents));
    const kept = bill.totalCents - back - taxed;
    if (bill.currency !== currency) { others[bill.currency] = (others[bill.currency] ?? 0) + kept; continue; }
    tax += taxed;
    if (kept) lines.push({ on, what: `${bill.name ?? "A shop"}, bill ${bill.number || bill.id}`, kind: "bill", in: kept });
  }
  for (const fee of fees) if (inYear(fee.on) && fee.cents && fee.currency === currency) lines.push({ on: fee.on, what: "Stripe’s card fees", kind: "fees", out: fee.cents });
  const spent = costs.map((cost) => {
    const days = paidOn(cost, today).filter(inYear);
    for (const on of days) lines.push({ on, what: cost.what, kind: cost.kind, out: cost.cents });
    return { ...cost, total: days.length * cost.cents, times: days.length, next: comesBack(cost, today) };
  }).filter((cost) => cost.times || (inYear(today) && cost.next) || inYear(cost.on)).sort((a, b) => b.total - a.total || a.what.localeCompare(b.what));
  let ads = 0;
  for (const campaign of campaigns) for (const [on, cents] of campaignDays(campaign, year, nowMs)) if (inYear(on)) { ads += cents; lines.push({ on, what: campaign.title, kind: "ads", out: cents }); }
  lines.sort((a, b) => a.on.localeCompare(b.on));
  const sum = (list, side) => list.reduce((total, l) => total + (l[side] ?? 0), 0);
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    const mine = lines.filter((l) => l.on.startsWith(month));
    return { month, in: sum(mine, "in"), out: sum(mine, "out"), ahead: month > today.slice(0, 7) };
  });
  const kinds = {};
  for (const l of lines) if (l.out) kinds[l.kind] = (kinds[l.kind] ?? 0) + l.out;
  return {
    year, currency, in: sum(lines, "in"), out: sum(lines, "out"), left: sum(lines, "in") - sum(lines, "out"), tax, others, months,
    kinds: Object.entries(kinds).map(([kind, cents]) => ({ kind, cents })).sort((a, b) => b.cents - a.cents), costs: spent, fees: kinds.fees ?? 0, ads, lines,
  };
}

export function createBooks({ admins, registry, settings, store, bills = null, cardFees = null, campaigns = null, activity = null, now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const live = async () => (typeof settings === "function" ? settings() : settings);
  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That cost isn't there any more."); })();
  const record = (by, what, detail) => activity?.record(activityEntry({ at: at(), by, what, detail }));
  const quietly = async (read, ...with_) => { try { return read ? await read(...with_) : null; } catch { return null; } };

  return {
    async year(claims, { year } = {}) {
      mine(claims);
      const nowMs = now().getTime();
      const thisYear = Number(bookDay(nowMs).slice(0, 4));
      const [costs, rows, runs] = await Promise.all([store.list(), registry.listShops(), quietly(campaigns)]);
      // The first year with anything in it: a cost, a shop or a campaign.
      const first = Math.min(thisYear, ...[...costs.map((c) => c.on), ...rows.map((row) => row.testShop !== true && row.createdAt), ...(runs ?? []).map((run) => run.createdAt)].map((on) => Number(String(on || "").slice(0, 4))).filter((y) => y >= 2020));
      const wanted = Number.isInteger(year) && year >= first && year <= thisYear ? year : thisYear;
      // A bill made late in December can be paid in January, so the reading starts a month before.
      const since = new Date(Date.UTC(wanted - 1, 11, 1));
      const [found, fees, current] = await Promise.all([quietly(bills, { since, limit: 2000 }), quietly(cardFees, { since: new Date(Date.UTC(wanted, 0, 1)), until: new Date(Date.UTC(wanted + 1, 0, 2)) }), live()]);
      const names = new Map(rows.map((row) => [row.shopId, row]));
      const bySubscription = new Map(rows.filter((row) => row.billing?.subscriptionId).map((row) => [row.billing.subscriptionId, row]));
      const real = (found?.bills ?? []).map((bill) => ({ bill, row: names.get(bill.shopId) ?? bySubscription.get(bill.subscriptionId) })).filter(({ row }) => row?.testShop !== true).map(({ bill, row }) => ({ ...bill, name: row?.pressName ?? "A shop that has gone" }));
      const missing = [found ? null : "what shops paid", fees ? null : "Stripe’s card fees", runs ? null : "your campaigns"].filter(Boolean);
      return {
        ...yearBooks({ year: wanted, currency: String(current.currency ?? "CAD").toUpperCase(), bills: real, fees: fees ?? [], costs, campaigns: runs ?? [], nowMs }),
        years: Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i), missing, partly: Boolean(found?.more),
      };
    },

    async save(claims, { id = null, what, kind, other = "", cents, on, every = "", note = "" } = {}) {
      const by = mine(claims);
      const words = line(what, 90);
      if (!words) throw new ControlError(400, "Write what you paid for.");
      if (!Object.hasOwn(COST_KINDS, kind ?? "") || COST_KINDS[kind].auto) throw new ControlError(400, "Pick what kind of cost it is.");
      const own = line(other, 60);
      if (kind === "other" && !own) throw new ControlError(400, "Say what kind of cost it is.");
      if (!Number.isInteger(cents) || cents < 1 || cents > 100_000_000) throw new ControlError(400, "Write what you paid as an amount, like 25.");
      if (!isDay(on) || on < "2020-01-01" || on > bookDay(now().getTime() + 366 * DAY)) throw new ControlError(400, "Pick the day you paid.");
      if (every && !["month", "year"].includes(every)) throw new ControlError(400, "Pick how often it comes back.");
      const fields = { what: words, kind, other: kind === "other" ? own : "", cents, on, every: every || null, note: line(note, 200) };
      if (id) {
        await need(id);
        await store.update(id, (was) => ({ ...was, ...fields, until: fields.every ? was.until ?? null : null }));
        return { id };
      }
      if ((await store.list()).length >= MOST) throw new ControlError(409, `${MOST} costs is the most the books hold.`);
      const made = newId();
      await store.create(made, { id: made, ...fields, until: null, at: at(), by });
      await record(by, "cost-kept", { what: words, cents });
      return { id: made };
    },

    async stop(claims, { id } = {}) {
      const by = mine(claims);
      const cost = await need(id);
      if (!cost.every) throw new ControlError(409, "That cost doesn't come back.");
      if (!cost.until) {
        await store.update(id, (was) => ({ ...was, until: bookDay(now()) }));
        await record(by, "cost-stopped", { what: cost.what });
      }
      return { id };
    },

    async remove(claims, { id } = {}) {
      const by = mine(claims);
      const cost = await need(id);
      await store.remove(id);
      await record(by, "cost-removed", { what: cost.what });
      return { id };
    },

    /** For Coming up: the costs that come back once a year, so a renewal is never a surprise. */
    async renewals() {
      const today = bookDay(now());
      const currency = String((await live()).currency ?? "CAD").toUpperCase();
      return (await store.list()).filter((c) => c.every === "year").map((c) => ({ id: c.id, what: c.what, cents: c.cents, currency, on: comesBack(c, today) })).filter((c) => c.on);
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const bookRoutes = (books) => Object.fromEntries([["", "year"], ["/save", "save"], ["/stop", "stop"], ["/remove", "remove"]].map(([path, name]) => [`POST /api/control/books${path}`, (claims, request) => books[name](claims, body(request))]));
