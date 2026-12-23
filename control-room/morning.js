// Shops › This morning: one line for every open shop, read once at six. Its last sale, the last email it sent, its last
// good backup and how fast it opens on a phone (phoneSpeed.js), with the worst trouble first and in plain words.
//
// Read only on each shop, and little of it: its 20 newest orders, its 20 newest lines of the email log and what its own
// retry queue still holds (never an email's words). The one thing it changes is `sendAgain`: the emails a shop's queue
// gave up on are due again, so the shop's own 15-minute sweep sends them. The sweep still drops an email its order has
// moved past, so nobody hears about a payment that was refunded since.
//
// The result is one platform record (`morning`): { at, shops: [{ shopId, name, testShop, paused, lastSale, usual, lastEmail,
// stuck: { n, since, kinds, gaveUp }, backupAt, backupLate, unread }] }.
//
//   GET  /api/control/morning              the page
//   POST /api/control/morning/send-again   { shopId }
//
// Clients passed in:
//   registry   listShops(), getShop(shopId)
//   shopData   find(shopId, collection, { where, orderBy, limit, select }), set(shopId, path, data, { fields })
//   state      the platform's small records: get(name), set(name, value)
//   activity   record(entry)
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { summarizeBackupRadar } from "./backupRadar.js";
import { activityEntry } from "./activity.js";
import { SALES_DAYS, realSale } from "./sales.js";
import { SPEED_RECORD, isSlow } from "./phoneSpeed.js";
import { notLive } from "../services/release-runner/rings.js";

export const MORNING_RECORD = "morning";
const AT_ONCE = 6;
const NEWEST = 20;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** An email still waiting after this long is stuck; the shop's own queue tries again after 15 and 45 minutes. */
export const STUCK_AFTER_MS = HOUR;
/** A shop is quiet once this many days, and four times its usual gap, have passed with no sale. */
const QUIET_DAYS = 5;
const QUIET_TIMES = 4;
const KNOWN_AFTER = 6;
const QUEUE_MOST = 200;
/** Older than this, an email nobody could deliver is history, not something to send now. */
const STILL_USEFUL_DAYS = 7;
/** The address itself is wrong, which sending again can't fix (apps/shop/functions/emailOutbox.js says the same). */
const WRONG_ADDRESS = /not a valid email|invalid (?:email|recipient|`?to`? field)|recipient address rejected|mailbox (?:unavailable|does not exist)|no such user|user unknown/i;

/** Whether an email in a shop's queue is stuck, and worth sending again. */
export function isStuck(entry, nowMs) {
  const waited = nowMs - Date.parse(entry.createdAt ?? "");
  if (!(waited < STILL_USEFUL_DAYS * DAY) || WRONG_ADDRESS.test(entry.lastError ?? "")) return false;
  return entry.status === "failed" || (entry.status === "pending" && waited >= STUCK_AFTER_MS);
}

/** Days between this shop's sales over the last 12 weeks, or null before it has sold on six different days. */
export function usualGap(row) {
  const days = [...new Set([row.sales?.days, row.sales?.fair].flatMap((list) => Object.entries(list ?? {}).filter(([, d]) => d?.orders > 0).map(([day]) => day)))].sort();
  if (days.length < KNOWN_AFTER) return null;
  const span = (Date.parse(days.at(-1)) - Date.parse(days[0])) / DAY;
  return Math.min(SALES_DAYS, Math.max(1, Math.round((span / (days.length - 1)) * 10) / 10));
}

/** Whether a shop that sells often has stopped. `lastSale` is a time, or a day for a sale at a fair. */
export const goneQuiet = ({ lastSale, usual, paused }, nowMs) => Boolean(!paused && usual && lastSale)
  && (nowMs - Date.parse(lastSale)) / DAY >= Math.max(QUIET_DAYS, usual * QUIET_TIMES);

const newest = (...times) => times.filter((t) => typeof t === "string" && Number.isFinite(Date.parse(t))).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

/** What a shop's retry queue still holds: how many are stuck, since when, and what kind. */
export function stuckOf(entries, nowMs) {
  const stuck = entries.filter((e) => isStuck(e, nowMs));
  if (!stuck.length) return null;
  const kinds = {};
  for (const e of stuck) kinds[e.kind || "other"] = (kinds[e.kind || "other"] ?? 0) + 1;
  return { n: stuck.length, since: stuck.map((e) => e.createdAt).filter(Boolean).sort()[0] ?? null, kinds, gaveUp: stuck.filter((e) => e.status === "failed").length };
}

/** Shops anyone can still visit: a closed one has nothing to sell or send. */
const isOpen = (row) => !notLive(row) && !row.closure && row.billing?.access !== "closed";

/** The troubles worth a tile, worst first: [{ kind, shopId }]. */
export function troublesOf(shops, speeds, nowMs) {
  const found = [];
  for (const shop of shops) {
    if (shop.stuck) found.push({ kind: "emails", shopId: shop.shopId, rank: 0 });
    if (shop.backupLate && !shop.testShop) found.push({ kind: "backup", shopId: shop.shopId, rank: 1 });
    if (goneQuiet(shop, nowMs)) found.push({ kind: "quiet", shopId: shop.shopId, rank: 2 });
    if (!shop.paused && isSlow(speeds[shop.shopId])) found.push({ kind: "slow", shopId: shop.shopId, rank: 3 });
  }
  return found.sort((a, b) => a.rank - b.rank).map(({ kind, shopId }) => ({ kind, shopId }));
}

export function createMorning({ admins, registry, shopData, state, activity = null, now = () => new Date() }) {
  const queueOf = (shopId) => shopData.find(shopId, "emailOutbox", { where: [["status", "in", ["pending", "failed"]]], limit: QUEUE_MOST, select: ["status", "kind", "createdAt", "leaseUntil", "lastError"] });

  async function lookAt(row, backups) {
    const nowMs = now().getTime();
    const [orders, log, queue] = await Promise.all([
      shopData.find(row.shopId, "orders", { orderBy: [["createdAt", "desc"]], limit: NEWEST, select: ["createdAt", "paymentStatus", "isTest", "sandboxPayment", "source"] }),
      shopData.find(row.shopId, "emailLog", { orderBy: [["at", "desc"]], limit: NEWEST, select: ["at", "status"] }),
      queueOf(row.shopId),
    ]);
    const counted = [row.sales?.days, row.sales?.fair].flatMap((list) => Object.entries(list ?? {}).filter(([, d]) => d?.orders > 0).map(([day]) => day)).sort().at(-1);
    const sale = orders.find(({ data }) => realSale(data))?.data.createdAt;
    const backup = backups.get(row.shopId);
    return {
      // A counted day only says more than the newest orders when it is a later day (a sale at a fair).
      lastSale: counted && (!sale || counted > sale.slice(0, 10)) ? counted : sale ?? null,
      usual: usualGap(row),
      lastEmail: newest(...log.filter(({ data }) => data.status === "sent").map(({ data }) => data.at)),
      stuck: stuckOf(queue.map(({ data }) => data), nowMs),
      backupAt: backup?.backupAt ?? null, backupLate: backup ? !backup.backupOk : false,
    };
  }

  async function lines(rows) {
    const backups = new Map(summarizeBackupRadar({ rows, now: now() }).shops.map((s) => [s.shopId, s]));
    const shops = [];
    await eachInTurn(rows, AT_ONCE, async (row) => {
      const line = { shopId: row.shopId, name: row.pressName ?? row.shopId, testShop: row.testShop === true, paused: row.billing?.access === "paused" };
      // One shop that can't be read says so on its own line; the rest are read as usual.
      try { shops.push({ ...line, ...(await lookAt(row, backups)) }); } catch (failure) { shops.push({ ...line, unread: String(failure?.message ?? failure).slice(0, 200) }); }
    });
    return shops;
  }

  async function view() {
    const [record, speed] = await Promise.all([state.get(MORNING_RECORD), state.get(SPEED_RECORD)]);
    const speeds = speed?.shops ?? {};
    const shops = record?.shops ?? [];
    const troubles = troublesOf(shops, speeds, now().getTime());
    const place = new Map(troubles.map((t, i) => [t.shopId, i]).reverse());
    const order = (s) => (place.get(s.shopId) ?? 500) + (s.paused ? 1000 : 0) + (s.testShop ? 2000 : 0);
    return {
      at: record?.at ?? null, troubles,
      shops: [...shops].sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name))
        .map((s) => ({ ...s, quiet: goneQuiet(s, now().getTime()), speed: speeds[s.shopId]?.seconds ?? null, slow: isSlow(speeds[s.shopId]) })),
    };
  }

  return {
    /** Every morning at six. Safe to run twice: the newest look replaces the record. */
    async run() {
      const shops = await lines((await registry.listShops()).filter(isOpen));
      await state.set(MORNING_RECORD, { at: now().toISOString(), shops });
      return { looked: shops.length, unread: shops.filter((s) => s.unread).length, stuckEmails: shops.reduce((n, s) => n + (s.stuck?.n ?? 0), 0) };
    },

    async view(claims) {
      adminOf(claims, admins, now().getTime());
      return view();
    },

    /** Makes a shop's stuck emails due now. The shop sends them within 15 minutes, and drops any that no longer fit. */
    async sendAgain(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row || !isOpen(row)) throw new ControlError(404, "There’s no open shop with that name.");
      const nowMs = now().getTime();
      const at = now().toISOString();
      let due = 0;
      for (const { id, data } of await queueOf(shopId)) {
        if (!isStuck(data, nowMs) || Date.parse(data.leaseUntil ?? "") > nowMs) continue; // fine, or on its way out right now
        const again = data.status === "failed" ? { status: "pending", attempts: 1, gaveUpAt: null, nextAttemptAt: at } : { nextAttemptAt: at };
        await shopData.set(shopId, `emailOutbox/${id}`, again, { fields: Object.keys(again) });
        due += 1;
      }
      if (!due) throw new ControlError(409, "Nothing is waiting there any more.");
      if (activity) await activity.record(activityEntry({ at, by, what: "emails-sent-again", shopId, detail: { emails: due } }));
      // The page says they're on their way until the next look.
      const record = await state.get(MORNING_RECORD);
      if (record) await state.set(MORNING_RECORD, { ...record, shops: record.shops.map((s) => (s.shopId === shopId ? { ...s, stuck: null, sentAgainAt: at } : s)) });
      return { due };
    },
  };
}

export function morningRoutes(desk) {
  return {
    "GET /api/control/morning": (claims) => desk.view(claims),
    "POST /api/control/morning/send-again": (claims, request) => desk.sendAgain(claims, request.body && typeof request.body === "object" ? request.body : {}),
  };
}
