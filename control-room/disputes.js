// Bank disputes across every shop (control room, 26 December 2026): a shopper asked their bank for the money back. The shop
// answers its bank from the order in its own admin (apps/shop/functions/disputes.js); here Julian sees all of them, who is
// about to run out of time and which shop has too many. The payment service writes one line for each when it passes
// Stripe's news on (services/payments/service.js): which shop, how much, the bank's reason, the day to answer by.
// Never who bought or what.
//
//   GET /api/control/disputes  { items: [...], shops: [...], open, soon, heldCents: { CAD: n }, year: { won, lost } }
//     item  { id, shopId, name, website, cents, currency, reason, state, asking, dueAt, openedAt, closedAt, practice? }
//             state: "answer" (the shop has to), "waiting" (the bank is deciding), "won" or "lost"
//             asking: the bank only wants to know more; no money is held yet
//     shop  { shopId, name, website, count, orders, often }   in the last 90 days, most first
//
// `store`: get(id), update(id, change), list() (clients/platformStores.js firestoreBankDisputes, lettersFakes.js)
import { adminOf } from "./controlRoom.js";
import { salesOf } from "./sales.js";

const DAY = 86_400_000;
/** An answer due within this many days comes to Today's list. */
export const SOON_DAYS = 3;
const RECENT_DAYS = 90;
// Above about three in four hundred orders the card networks start to look at a shop. One or two alone say nothing.
const OFTEN = { least: 3, share: 0.0075 };
export const DISPUTE_EVENTS = Object.freeze(["charge.dispute.created", "charge.dispute.updated", "charge.dispute.closed"]);

const STATES = {
  needs_response: "answer", warning_needs_response: "answer", under_review: "waiting", warning_under_review: "waiting",
  won: "won", warning_closed: "won", prevented: "won", lost: "lost",
};
const isoOf = (seconds) => (Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null);

/** The line for one dispute, or null when Stripe's object isn't one. `event` is Stripe's own. */
export function disputeOf({ shopId, event, practice = false }) {
  const d = event?.data?.object;
  const state = STATES[d?.status];
  if (!/^(dp|du|pdp)_[A-Za-z0-9_]+$/.test(d?.id ?? "") || !state || !Number.isInteger(d.amount)) return null;
  const at = isoOf(event.created) ?? new Date().toISOString();
  return {
    id: `${shopId}_${d.id}`.replace(/[^0-9A-Za-z_-]/g, "_"), shopId, cents: d.amount, currency: String(d.currency ?? "").toUpperCase(),
    reason: /^[a-z_]{1,60}$/.test(d.reason ?? "") ? d.reason : "general", state, asking: String(d.status).startsWith("warning_"),
    dueAt: isoOf(d.evidence_details?.due_by), openedAt: isoOf(d.created) ?? at, closedAt: ["won", "lost"].includes(state) ? at : null, newsAt: at,
    ...(practice ? { practice: true } : {}),
  };
}

/** Keeps the newest news: Stripe can send an older one again, or out of order, and a decided one never opens again. */
export const saveDispute = (store, row) => store.update(row.id, (was) => (was && (was.newsAt > row.newsAt || (was.closedAt && !row.closedAt)) ? null : { ...was, ...row }));

export const soonDue = (row, nowMs) => row.state === "answer" && !row.practice && Boolean(row.dueAt) && Date.parse(row.dueAt) - nowMs <= SOON_DAYS * DAY && Date.parse(row.dueAt) > nowMs;

export function createDisputes({ admins, registry, store, now = () => new Date() }) {
  const nowMs = () => now().getTime();
  return {
    async read(claims) {
      adminOf(claims, admins, nowMs());
      const [all, shops] = await Promise.all([store.list(), registry.listShops()]);
      const byId = new Map(shops.map((row) => [row.shopId, row]));
      const faceOf = (shopId) => ({ shopId, name: byId.get(shopId)?.pressName ?? shopId, website: byId.get(shopId)?.website ?? null });
      const items = all.map(({ newsAt: _news, ...row }) => ({ ...row, ...faceOf(row.shopId) }))
        .sort((a, b) => Number(Boolean(a.closedAt)) - Number(Boolean(b.closedAt)) || (a.closedAt ? b.closedAt.localeCompare(a.closedAt) : (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9")));
      const real = items.filter((row) => !row.practice);
      const open = real.filter((row) => !row.closedAt);
      const heldCents = {};
      for (const row of open) if (!row.asking) heldCents[row.currency] = (heldCents[row.currency] ?? 0) + row.cents;
      const recent = real.filter((row) => Date.parse(row.openedAt) >= nowMs() - RECENT_DAYS * DAY);
      const counted = new Map();
      for (const row of recent) counted.set(row.shopId, (counted.get(row.shopId) ?? 0) + 1);
      const decided = real.filter((row) => row.closedAt && Date.parse(row.closedAt) >= nowMs() - 365 * DAY);
      return {
        items, open: open.length, soon: open.filter((row) => soonDue(row, nowMs())).length, heldCents,
        year: { won: decided.filter((row) => row.state === "won").length, lost: decided.filter((row) => row.state === "lost").length },
        shops: [...counted].map(([shopId, count]) => {
          const orders = salesOf(byId.get(shopId), nowMs())?.weeks?.reduce((sum, week) => sum + week.orders, 0) ?? null;
          return { ...faceOf(shopId), count, orders, often: count >= OFTEN.least && (!orders || count / orders >= OFTEN.share) };
        }).sort((a, b) => Number(b.often) - Number(a.often) || b.count - a.count),
      };
    },
    /** For Today's list and Coming up: the ones the shop still has to answer. */
    async toAnswer() {
      const rows = (await store.list()).filter((row) => row.state === "answer" && !row.practice && row.dueAt && Date.parse(row.dueAt) > nowMs());
      return Promise.all(rows.map(async (row) => ({ ...row, name: (await registry.getShop(row.shopId))?.pressName ?? row.shopId, soon: soonDue(row, nowMs()) })));
    },
  };
}

export const disputeRoutes = (desk) => ({ "GET /api/control/disputes": (claims) => desk.read(claims) });
