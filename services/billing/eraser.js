// Deleting a closed shop for good in the shared system (docs/shared-system.md). The shop's project is everyone's, so
// only the shop's own pieces go: its web addresses, its sign-in list, its records in the three databases, its files and
// the platform's connections for it (which hold other companies' access). The registry row, the invoices and the usage
// records stay. The shop's backups stay for BACKUP_KEEP_DAYS more, as the terms say, then `eraseBackups` takes them.
//
// Every step only removes what belongs to this one shop, found from its own registry row, and counts a thing already
// gone as done, so a run that stops half way is simply run again. Nothing here decides when a shop may be deleted: the
// closing sweep does (closing.js deletionAllowed), and it is the only caller.
//
// Clients:
//   storesOf(row)   clients/shared.js: the shared project the row places the shop in
//   sharedProject   the project real shops live in (SHARED_SHOPS_PROJECT); no shop anywhere else is deleted
//   tenants         clients/google.js tenants: list(projectId), remove(projectId, tenantId)
//   files           clients/shopFiles.js, or null when the buckets aren't known
//   domains         services/domains: removeDomain(shopId, { domain, deleting: true }), or null
//   connections     { [name]: (shopId) => promise }: the platform's records that hold access to other companies
import { tenantName, tenantIdOf } from "../../setup/shopTenant.js";

const SHOP_ID = /^[a-z][a-z0-9-]{2,62}$/;

export class EraseRefused extends Error {}

/** Every document under a folder, deepest first, so nothing is left without the collection that holds it. */
async function documentsUnder(db, path = "") {
  const found = [];
  for (const name of await db.collections(path)) {
    for (const doc of await db.list(path ? `${path}/${name}` : name)) {
      found.push(...(await documentsUnder(db, doc)), doc);
    }
  }
  return found;
}

export function createShopEraser({ storesOf, sharedProject, tenants, files = null, domains = null, connections = {} }) {
  /** The shop's own places, or a refusal when the row doesn't describe a shop this may delete. */
  function placeOf(row) {
    if (!SHOP_ID.test(row?.shopId ?? "")) throw new EraseRefused("That isn't a shop.");
    if (row.testShop === true) throw new EraseRefused("Test shops are never deleted.");
    const stores = row.shared === true ? storesOf(row) : null;
    if (!stores) throw new EraseRefused("This shop has a project of its own, so it isn't deleted from here.");
    // The files are looked for in this project's buckets, so only its shops are deleted here.
    if (stores.projectId !== sharedProject) throw new EraseRefused("This shop lives somewhere else, so it isn't deleted from here.");
    return stores;
  }

  const hostsOf = (row) => [...new Set([row.freeAddress, row.mainDomain, ...(Array.isArray(row.domains) ? row.domains.map((d) => d?.name) : [])]
    .map((h) => String(h ?? "").trim().toLowerCase()).filter((h) => h.includes(".")))];

  const countIn = async (db) => (await documentsUnder(db)).length;

  return {
    /** What the shop holds now: { records, files, bytes, backups, addresses }. Changes nothing. */
    async holds(row) {
      const stores = placeOf(row);
      const [shop, stockroom] = await Promise.all([countIn(stores.shopDb(row.shopId)), countIn(stores.stockroomDb(row.shopId))]);
      const held = files ? await files.list(row.shopId) : null;
      const own = held?.filter((f) => !f.backup) ?? [];
      return {
        records: shop + stockroom,
        files: held ? own.length : null,
        bytes: held ? own.reduce((sum, f) => sum + f.size, 0) : null,
        backups: held ? held.length - own.length : null,
        addresses: hostsOf(row),
      };
    },

    /** Deletes the shop, all but its backups. Safe to run again. */
    async erase(row) {
      const stores = placeOf(row);
      const { shopId } = row;
      // Files first need the buckets: without them the shop would look deleted while its pictures stayed.
      if (!files) throw new EraseRefused("The shops' file storage isn't set up here, so nothing was deleted.");
      // The sign-in list is checked before anything goes: it must be the one made for this shop.
      let list = null;
      if (row.tenant) {
        list = (await tenants.list(stores.projectId)).find((t) => tenantIdOf(t) === row.tenant) ?? null;
        if (list && list.displayName !== tenantName(shopId)) {
          throw new EraseRefused(`The sign-in list on this shop's row is called ${list.displayName}, not this shop's. Nothing was deleted.`);
        }
      }

      // 1. The web addresses: the site stops answering.
      for (const host of hostsOf(row)) {
        if (domains) await domains.removeDomain(shopId, { domain: host, deleting: true });
        if ((await stores.addresses.get(host))?.shopId === shopId) await stores.addresses.remove(host);
      }
      // 2. Signing in.
      if (list) await tenants.remove(stores.projectId, row.tenant);
      // 3. The records: the shop's folder in both databases, their record documents, and the live database.
      for (const db of [stores.shopDb(shopId), stores.stockroomDb(shopId)]) await db.removeMany(await documentsUnder(db));
      await stores.records.remove(shopId);
      await stores.stockroomRecords.remove(shopId);
      await stores.liveRecords?.removeShop(shopId);
      // 4. Its files, but not yet its backups.
      await files.remove(shopId, (await files.list(shopId)).filter((f) => !f.backup));
      // 5. The platform's connections for it.
      for (const remove of Object.values(connections)) await remove(shopId);
    },

    /** The backups, once their days are up. */
    async eraseBackups(row) {
      placeOf(row);
      if (!files) throw new EraseRefused("The shops' file storage isn't set up here.");
      await files.remove(row.shopId, await files.list(row.shopId));
    },
  };
}
