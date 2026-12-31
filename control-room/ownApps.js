// Colophon's own apps in the control room (services/apps/ownApps.js): for each one, whether it's on the app store, and
// when it isn't, what it's still waiting for. How many shops added each one comes from app use (appUse.js), which the
// App store page already reads. The ones a shop connects by pasting one thing (services/connectors) come with the shops
// using them, the ones that have stopped first. Read only; never a pasted code, an address or a customer.
//
// Clients passed in:
//   ownApps  names; appOf(name); needs(name); titleOf(name)
//   apps     the app store: get(appId)
//   connectors  list() -> each shop's connected app and how it's doing
//   registry    getShop(shopId) for the shop's name
import { adminOf } from "./controlRoom.js";
import { ownAppId } from "../services/apps/ownApps.js";
import { CONNECTORS, ownOf } from "../services/connectors/connectors.js";

const NEEDS = new Set(["secret", "company", "zapier"]);

/** One own app as the page shows it. */
export function ownAppRow(name, ownApps, record) {
  const needs = ownApps?.needs ? ownApps.needs(name) : "secret";
  return {
    name,
    title: ownApps?.titleOf?.(name) ?? name,
    appId: ownAppId(name),
    onStore: record?.onStore === true,
    // Taken off the store by an admin (not by Colophon while it waited): it stays off until someone puts it back.
    takenOff: record?.status === "unlisted" && record.unlisted?.by !== "colophon",
    // Connected straight from Settings › Apps in every shop, with no store listing of its own.
    builtIn: record?.status === "built-in",
    needs: NEEDS.has(needs) ? needs : null,
  };
}

const RANK = { fix: 0, choose: 1, working: 2 };
/** One shop's connected app as the page shows it. */
export function connectedShop(row, shop) {
  return {
    shopId: row.shopId, pressName: shop?.pressName ?? row.shopId, state: Object.hasOwn(RANK, row.state) ? row.state : "working",
    counts: row.counts === "readers" ? "readers" : "orders", count: Number(row.count) || 0, connectedAt: row.connectedAt ?? null, lastAt: row.lastAt ?? null,
    stoppedAt: row.state === "fix" ? row.since ?? null : null,
    // Orders it still hasn't got: given up on until the shop sends them again, and waiting for the next try.
    failed: Number(row.failed) || 0, waiting: Number(row.waiting) || 0,
    problem: row.problem ? String(row.problem).slice(0, 200) : null, note: row.note ? String(row.note).slice(0, 200) : null,
  };
}

export function createOwnAppsDesk({ admins, ownApps, apps, connectors, registry, now = () => new Date() }) {
  return {
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      const rows = [];
      for (const name of ownApps?.names ?? []) rows.push(ownAppRow(name, ownApps, await apps.get(ownAppId(name)).catch(() => null)));
      const connected = {};
      for (const row of connectors?.list ? await connectors.list() : []) {
        (connected[Object.hasOwn(CONNECTORS, row.name) ? ownOf(row.name) : row.name] ??= []).push(connectedShop(row, await registry?.getShop(row.shopId).catch(() => null)));
      }
      for (const shops of Object.values(connected)) shops.sort((a, b) => RANK[a.state] - RANK[b.state] || a.pressName.localeCompare(b.pressName));
      return { apps: rows, connected };
    },
  };
}

//   POST /api/control/own-apps  {}: each of Colophon's own apps, on the store or what it waits for (read only)
export function ownAppsDeskRoutes(desk) {
  return { "POST /api/control/own-apps": (claims) => desk.list(claims) };
}
