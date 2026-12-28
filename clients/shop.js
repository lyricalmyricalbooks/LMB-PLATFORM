// The shop maker's clients for a shop's own data and its stockroom (setup/later-steps.js): `shopData`, `stockroom`,
// `inventoryLink`, `siteCheck`, and the per-shop files kept in the registry (`envFiles`, `profileFiles`).
//
// - shopData and stockroom write with the platform's token through clients/firestore.js. The stockroom's data is its
//   own named database in the shop's project (plan 1.20, decided 28 October 2026), laid out as the stockroom copy
//   keeps it: settings/catalog { data: <JSON of every book by id>, ts }, settings/modeFlags { fs_mode_global,
//   fs_mode_<book> } (which storage each book uses; the link reads only books on the newer one), and
//   books/<id>/data/<part> { data: <JSON>, ts } (apps/stockroom/src/firebase.js).
// - inventoryLink calls the shop's own link admin, as the shop would from its admin page: POST
//   <functions>/createStripeCheckoutSession { action: "inventoryLink", op, … } with an admin's sign-in
//   (apps/shop/functions/checkoutAdmin.js handleInventoryLinkAdmin). Only the test shop uses it, signed in as the test
//   owner (clients/identity.js).
import { missingDatabase } from "./firestore.js";

/**
 * The stockroom's own named database in each shop's project (plan 1.20). Its name is set in one place: setup step 5
 * creates it and step 6 writes it into the profile's `stockroom` block, which the stockroom copy opens and deploys
 * its rules to (apps/stockroom/scripts/deployConfig.mjs).
 */
export const STOCKROOM_DATABASE = "stockroom";

/** `firestoreFor(projectId)` gives the shop's default database. */
export function shopDataClient(firestoreFor) {
  return {
    get: (projectId, path) => firestoreFor(projectId).get(path),
    // `{ fields }` writes only those fields and leaves the rest of the document as it is.
    set: (projectId, path, data, options) => firestoreFor(projectId).set(path, data, options),
    remove: (projectId, path) => firestoreFor(projectId).remove(path),
    /** Changes one field in a transaction, the rest of the document untouched: `fn(newest value)` gives the next one, or null to leave it. */
    changeField: (projectId, path, field, fn) => firestoreFor(projectId).transaction(async (tx) => {
      const doc = await tx.get(path);
      const next = doc ? fn(doc[field]) : null;
      if (next) tx.update(path, { [field]: next });
    }),
    /**
     * The documents directly in one collection, as [{ id, data }] (the accounts team sync reads `members`, whose ids are
     * email addresses: the id is taken from the decoded path, so an `@` sent back as `%40` reads as `@`).
     */
    list: async (projectId, collection) => (await firestoreFor(projectId).query(collection)).map(({ path, data }) => ({ id: path.split("/").at(-1), data })),
    /** Only the documents in one collection that pass `where` ([field, op, value], clients/firestore.js query), as [{ id, data }]. */
    find: async (projectId, collection, { where = [], orderBy = [], limit, select } = {}) => (await firestoreFor(projectId).query(collection, { where, orderBy, limit, ...(select ? { select } : {}) }))
      .map(({ path, data }) => ({ id: path.split("/").at(-1), data })),
    async create(projectId, path, data) {
      if (!(await firestoreFor(projectId).create(path, data))) throw new Error(`${path} already exists`);
    },
  };
}

const parse = (text) => {
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
};

/** `firestoreFor(projectId)` gives the stockroom's named database in that project. */
export function stockroomClient(firestoreFor, { now = () => new Date() } = {}) {
  return {
    async books(projectId) {
      const doc = await firestoreFor(projectId).get("settings/catalog");
      const catalog = doc ? parse(doc.data) : {};
      return Object.fromEntries(Object.entries(catalog).filter(([key, book]) => !key.startsWith("_") && book && typeof book === "object"));
    },
    // One transaction: books already in the catalogue are never changed, the others are added, switched to the newer
    // storage and given an empty details document (a book with none counts as still on the old storage).
    async addBooks(projectId, books) {
      await firestoreFor(projectId).transaction(async (tx) => {
        const catalogDoc = await tx.get("settings/catalog");
        const catalog = catalogDoc ? parse(catalogDoc.data) : {};
        const flags = (await tx.get("settings/modeFlags")) ?? {};
        const added = books.filter((book) => !catalog[book.id]);
        if (!added.length) return;
        const ts = now().getTime();
        for (const book of added) {
          catalog[book.id] = book;
          flags[`fs_mode_${book.id}`] = true;
          if (!(await tx.get(`books/${book.id}/data/metadata`))) tx.create(`books/${book.id}/data/metadata`, { data: "{}", ts });
        }
        flags.fs_mode_global = true;
        tx.set("settings/catalog", { data: JSON.stringify(catalog), ts });
        tx.set("settings/modeFlags", flags);
      });
    },
    // One document, as stored (the test shops' sample records, setup/test-sample-data.js).
    get: (projectId, path) => firestoreFor(projectId).get(path),
    set: (projectId, path, data) => firestoreFor(projectId).set(path, data),
  };
}

/**
 * `functionsBase(projectId)` is like https://<region>-<project>.cloudfunctions.net; `idToken(projectId)` an admin's
 * sign-in for that shop (the test owner's).
 */
export function inventoryLinkClient({ fetch, functionsBase, idToken, functionUrl = null }) {
  // `functionUrl(projectId, name)`, when given, is the whole address: the shared server's carries `?shop=<id>`.
  const addressOf = async (projectId) => (functionUrl ? functionUrl(projectId, "createStripeCheckoutSession") : `${await functionsBase(projectId)}/createStripeCheckoutSession`);
  const ask = async (projectId, body) => {
    const response = await fetch(await addressOf(projectId), {
      method: "POST",
      headers: { Authorization: `Bearer ${await idToken(projectId)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "inventoryLink", ...body }),
    });
    let answer = {};
    try { answer = await response.json(); } catch { /* empty */ }
    if (!response.ok) throw new Error(answer.error ?? `the shop's link answered ${response.status}`);
    return answer;
  };
  return {
    state: async (projectId) => (await ask(projectId, { op: "status" })).state ?? null,
    async check(projectId) {
      const { connection = {} } = await ask(projectId, { op: "check" });
      return connection.ok ? { ok: true } : { ok: false, problem: connection.problem ?? connection.error ?? "unreachable" };
    },
    startSales: (projectId, { startDay }) => ask(projectId, { op: "startSales", startDay }),
    async saveLinks(projectId, links) {
      const { links: saved, errors = [] } = await ask(projectId, { op: "saveLinks", links });
      return { links: saved, errors };
    },
  };
}

/**
 * The app's own script and look files a page names (`/assets/…js` and `/assets/…css`), at most four, as full addresses.
 * A page whose files are gone shows as plain unstyled text (24 November 2026: a shop's old drawn pages named files an
 * update had removed), so the site check fetches them too.
 */
export function pageAssets(html, pageUrl) {
  const found = new Set();
  for (const m of String(html ?? "").matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]*\/assets\/[^"]+\.(?:js|css))"/g)) found.add(m[1]);
  return [...found].slice(0, 4).map((path) => new URL(path, pageUrl).href);
}

/** A page answers: its status, and problems such as a page that says it is broken or whose look files are missing. */
export function siteCheckClient({ fetch }) {
  return {
    async get(url) {
      try {
        const response = await fetch(url, { method: "GET", redirect: "follow" });
        const text = await response.text();
        const problems = [];
        if (response.status === 200 && !text.trim()) problems.push("the page is empty");
        if (response.status === 200) {
          // Relative look files resolve against where the page ended up, as a browser's do (after any redirect).
          const assets = pageAssets(text, response.url || url);
          const checked = await Promise.all(assets.map(async (asset) => {
            // Hosting answers a missing file with the app's page (200, text/html), so the type matters as much as the status.
            const file = await fetch(asset, { method: "GET", redirect: "follow" });
            const type = String(file.headers?.get?.("content-type") ?? "");
            if (file.status !== 200 || /text\/html/i.test(type)) {
              return `its look file ${new URL(asset).pathname} is missing (${file.status}${/text\/html/i.test(type) ? ", a page instead" : ""})`;
            }
            return null;
          }));
          for (const problem of checked) if (problem) problems.push(problem);
        }
        return { status: response.status, problems };
      } catch (error) {
        return { status: 0, problems: [`no answer (${error.message})`] };
      }
    },
  };
}

/**
 * A per-shop text file kept in the registry (`shops/<id>/files/<name>`): the functions env file (step 8) and the
 * served /shop-profile.js (step 6). The release build copies them into each shop's deploy.
 */
export function registryFiles(registryFirestore, name) {
  const path = (shopId) => `shops/${shopId}/files/${name}`;
  return {
    read: async (shopId) => (await registryFirestore.get(path(shopId)))?.text ?? null,
    write: (shopId, text) => registryFirestore.set(path(shopId), { text }),
  };
}

/**
 * The stockroom's own named database in each shop's project, read and written by the platform (the shop's plan copy,
 * services/billing/shopPlan.js; a press's data export, services/export): the same calls as
 * services/billing/closingFakes.js fakeStockroomData. `firestoreFor(projectId)` gives the stockroom database.
 * `ready(shopId)` is false until setup step 5 has made that database (or the project), like the audit log's.
 */
export function stockroomDataClient(firestoreFor) {
  return {
    async ready(shopId) {
      try {
        await firestoreFor(shopId).get("settings/catalog");
        return true;
      } catch (error) {
        if (missingDatabase(error) || error?.status === 404 || error?.status === 403) return false;
        throw error;
      }
    },
    get: (shopId, path) => firestoreFor(shopId).get(path),
    set: (shopId, path, data) => firestoreFor(shopId).set(path, data),
    /** Changes one document in a transaction: `fn(newest copy or null)` gives the next one, or null to leave it. */
    change: (shopId, path, fn) => firestoreFor(shopId).transaction(async (tx) => {
      const next = fn((await tx.get(path)) ?? null);
      if (next) tx.set(path, next);
    }),
    /** The documents directly in one collection, as [{ id, data }] (the control room reads the fair helpers' `fairSales`). */
    list: async (shopId, collection) => (await firestoreFor(shopId).query(collection)).map(({ path, data }) => ({ id: path.split("/").at(-1), data })),
  };
}
