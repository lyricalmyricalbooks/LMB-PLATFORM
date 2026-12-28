// Behind the scenes › Errors: what went wrong on Colophon's own server and in the shops, how often, and for whom
// (services/errors/errorBook.js writes the first; each shop's own scrubbed `clientErrors` records are the second).
//
//   GET  /api/control/errors             { items, today, week }: the server's errors, newest first
//   POST /api/control/errors/find        { code } -> { item, at, shop }: what a code someone was shown stands for
//   POST /api/control/errors/state       { id, fixed }: mark it fixed, or take that back. It opens again by itself if it returns
//   POST /api/control/errors/shops       {} -> { items, looked, unread }: what broke on shops' websites and stockrooms this week
//
// A shop's records are read only when asked for: that is a read of every open shop.
import { missingDatabase } from "../clients/firestore.js";
import { CODE, scrub } from "../services/errors/errorBook.js";
import { activityEntry } from "./activity.js";
import { ControlError, adminOf } from "./controlRoom.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const DAYS_SHOWN = 14;
export const MOST_SHOPS = 150;
const AT_ONCE = 8;
/** An error comes to Today once it was hit this often in a day, or as soon as one marked fixed is back. */
export const TODAY_HITS = 3;

const isoOf = (value) => { const t = typeof value === "number" ? value : Date.parse(value?.toDate?.() ?? value ?? ""); return Math.abs(t) <= 8.64e15 ? new Date(t).toISOString() : null; };
const sum = (days = {}, since) => Object.entries(days).reduce((n, [day, count]) => n + (day >= since ? Number(count) || 0 : 0), 0);
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

/** One error as the page shows it: a count for each of the last days, and the shops by name. */
export function errorView(row, { shops = new Map(), now = new Date() }) {
  const days = [...Array(DAYS_SHOWN)].map((_, i) => dayOf(now.getTime() - (DAYS_SHOWN - 1 - i) * DAY)).map((day) => ({ day, n: Number(row.days?.[day]) || 0 }));
  const nameOf = (shopId) => (shopId ? { shopId, name: shops.get(shopId)?.pressName ?? shopId } : null);
  return {
    id: row.id, source: row.source ?? "server", route: row.route ?? "", message: row.message ?? "", where: row.where ?? [], provider: row.provider ?? null,
    count: row.count ?? 0, firstAt: row.firstAt, lastAt: row.lastAt, days, today: days.at(-1).n, week: sum(row.days, dayOf(now.getTime() - 6 * DAY)),
    shops: (row.shops ?? []).map(nameOf), codes: (row.codes ?? []).map((c) => ({ code: c.code, at: c.at, shop: nameOf(c.shopId) })),
    fixed: row.state === "fixed", fixedAt: row.fixedAt ?? null, cameBackAt: row.cameBackAt ?? null,
  };
}

const said = (message) => scrub(typeof message === "string" ? message : "").replace(/\s+/g, " ").trim().slice(0, 300);

/** Shops' own records, the same error in several shops as one line. All shops wear one version, so it is one thing to fix. */
export function acrossShops(found) {
  const all = new Map();
  for (const { shop, app, rows } of found) for (const row of rows) {
    const message = said(row.message);
    const lastAt = isoOf(row.lastSeenAt ?? row.ts);
    if (!message || !lastAt) continue;
    const place = said(row.lastPath ?? row.tab ?? "");
    const kind = said(row.kind).slice(0, 30);
    const key = [app, kind, said(row.section).slice(0, 60), message.replace(/\d+/g, "#")].join("|");
    const line = all.get(key) ?? { id: key, app, kind: kind || null, message, count: 0, lastAt, places: [], shops: [], where: String(typeof row.stack === "string" ? row.stack : "").slice(0, 2000).split("\n").slice(0, 5).map(said).filter(Boolean), build: said(row.build).slice(0, 40) || null };
    line.count += Number(row.count) || 1;
    if (lastAt > line.lastAt) line.lastAt = lastAt;
    if (place && !line.places.includes(place)) line.places = [...line.places, place].slice(0, 4);
    if (!line.shops.some((one) => one.shopId === shop.shopId)) line.shops.push({ shopId: shop.shopId, name: shop.pressName ?? shop.shopId, test: shop.testShop === true });
    all.set(key, line);
  }
  return [...all.values()].sort((a, b) => b.shops.length - a.shops.length || b.count - a.count).slice(0, 100);
}

/** `readShop(shopId, since)` -> [{ app: "website" | "stockroom", rows }], what one shop wrote down since then. */
export function createErrorsDesk({ admins, store, registry, readShop, activity = null, now = () => new Date() }) {
  const shopMap = async () => new Map((await registry.listShops()).map((row) => [row.shopId, row]));
  const since = () => new Date(now().getTime() - 30 * DAY).toISOString();
  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, shops] = await Promise.all([store.list({ since: since() }), shopMap()]);
      const items = rows.map((row) => errorView(row, { shops, now: now() })).sort((a, b) => Number(a.fixed) - Number(b.fixed) || (a.lastAt < b.lastAt ? 1 : -1));
      return { items, today: items.reduce((n, i) => n + i.today, 0), week: items.reduce((n, i) => n + i.week, 0) };
    },
    async find(claims, { code } = {}) {
      adminOf(claims, admins, now().getTime());
      const clean = String(code ?? "").trim().toLowerCase();
      if (!CODE.test(clean)) throw new ControlError(400, "A code is eight letters and numbers, like 4f1c9a2b.");
      const hit = await store.code(clean);
      const row = hit ? await store.get(hit.id) : null;
      if (!row) throw new ControlError(404, "Nothing is kept under that code. It may be older than 30 days, or one of very many at the same moment. Look at the list below.");
      const shops = await shopMap();
      return { item: errorView(row, { shops, now: now() }), code: clean, at: hit.at, shop: hit.shopId ? { shopId: hit.shopId, name: shops.get(hit.shopId)?.pressName ?? hit.shopId } : null };
    },
    /** `seenAt`: when it was last seen as that was decided. One met again since is left open (Autopilot clears by this). */
    async setState(claims, { id, fixed, seenAt = null } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (typeof id !== "string" || !/^[0-9a-f]{24}$/.test(id) || typeof fixed !== "boolean") throw new ControlError(400, "Pick an error first.");
      const at = now().toISOString();
      let changed = false;
      let back = false;
      const row = await store.update(id, (was) => {
        back = Boolean(was) && seenAt !== null && was.lastAt !== seenAt;
        changed = Boolean(was) && !back && (was.state === "fixed") !== fixed;
        if (!changed) return null;
        const { fixedAt, fixedBy, cameBackAt, ...rest } = was;
        return fixed ? { ...rest, state: "fixed", fixedAt: at, fixedBy: by } : { ...rest, state: "open" };
      }) ?? await store.get(id);
      if (!row) throw new ControlError(404, "That error isn’t kept any more.");
      if (back) throw new ControlError(409, "It happened again since.");
      if (changed && activity) await activity.record(activityEntry({ at, by, what: fixed ? "error-fixed" : "error-open", detail: { route: row.route, error: id } }));
      return { item: errorView(row, { shops: await shopMap(), now: now() }) };
    },
    async inShops(claims) {
      adminOf(claims, admins, now().getTime());
      const all = (await registry.listShops()).filter((row) => row.status === "live" && !row.closure);
      const shops = all.slice(0, MOST_SHOPS);
      const from = new Date(now().getTime() - 7 * DAY);
      const found = [];
      const unread = [];
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(AT_ONCE, shops.length) }, async () => {
        while (next < shops.length) {
          const shop = shops[next++];
          try { for (const part of await readShop(shop.shopId, from)) found.push({ shop, ...part }); } catch { unread.push(shop.pressName ?? shop.shopId); }
        }
      }));
      return { items: acrossShops(found), looked: shops.length - unread.length, unread, left: all.length - shops.length };
    },
    /** For Today: errors still open that several people hit today, or that came back after being marked fixed. Never throws. */
    async needs() {
      try {
        const today = dayOf(now().getTime());
        const yesterday = new Date(now().getTime() - DAY).toISOString();
        const open = (await store.list({ since: yesterday })).filter((row) => row.state !== "fixed");
        const back = open.filter((row) => row.cameBackAt && row.cameBackAt >= yesterday);
        const often = open.filter((row) => (Number(row.days?.[today]) || 0) >= TODAY_HITS);
        const all = [...new Set([...back, ...often])];
        return all.length ? [{ count: all.length, hits: all.reduce((n, row) => n + (Number(row.days?.[today]) || 0), 0), back: back.length, at: all[0].lastAt }] : [];
      } catch { return []; }
    },
  };
}

/** What a shop's website and stockroom wrote down since `from`. `shopDb` and `stockroomDb` give one shop's database. */
export const shopErrorsReader = ({ shopDb, stockroomDb }) => async (shopId, from) => {
  const [website, stockroom] = await Promise.allSettled([
    shopDb(shopId).query("clientErrors", { where: [["lastSeenAt", ">=", from]], orderBy: [["lastSeenAt", "desc"]], limit: 50 }),
    stockroomDb(shopId).query("clientErrors", { where: [["ts", ">=", from.getTime()]], orderBy: [["ts", "desc"]], limit: 50 }),
  ]);
  // A shop without a stockroom has no such database. Anything else that couldn't be read is said, never shown as "nothing".
  const failed = [website, stockroom].find((one) => one.status === "rejected" && !missingDatabase(one.reason));
  if (failed) throw failed.reason;
  return [["website", website], ["stockroom", stockroom]].flatMap(([app, one]) => (one.status === "fulfilled" ? [{ app, rows: one.value.map((row) => row.data) }] : []));
};

export function errorsRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/errors": (claims) => desk.view(claims),
    "POST /api/control/errors/find": (claims, request) => desk.find(claims, body(request)),
    "POST /api/control/errors/state": (claims, request) => desk.setState(claims, body(request)),
    "POST /api/control/errors/shops": (claims) => desk.inShops(claims),
  };
}
