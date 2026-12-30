// In-memory stand-ins for the accounts stores and a shop's own database, for tests. The real stores are Firestore
// collections in the platform project (`memberships/<shopId>_<email>`, `invites/<id>`); a shop's database is its own
// project's Firestore.
import { matchesWhere } from "../clients/fake-firestore.js";

/** The documents directly in one collection of an in-memory "project path" map that pass `where`: [{ id, data }]. */
export function childrenOf(docs, projectId, collection, where = []) {
  const prefix = `${projectId} ${collection}/`;
  return [...docs.entries()]
    .filter(([key, data]) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/") && matchesWhere(data, where))
    .map(([key, data]) => ({ id: key.slice(prefix.length), data: structuredClone(data) }));
}

export function fakeAccountStores() {
  const members = new Map();
  const invites = new Map();
  const key = (shopId, email) => `${shopId} ${email}`;
  return {
    memberships: {
      rows: members,
      get: async (shopId, email) => structuredClone(members.get(key(shopId, email)) ?? null),
      set: async (shopId, email, row) => void members.set(key(shopId, email), structuredClone(row)),
      remove: async (shopId, email) => void members.delete(key(shopId, email)),
      listByShop: async (shopId) => structuredClone([...members.values()].filter((m) => m.shopId === shopId)),
      list: async () => structuredClone([...members.values()]),
      listByEmail: async (email) => structuredClone([...members.values()].filter((m) => m.email === email)),
    },
    invites: {
      rows: invites,
      get: async (id) => structuredClone(invites.get(id) ?? null),
      set: async (id, row) => void invites.set(id, structuredClone(row)),
      remove: async (id) => void invites.delete(id),
      listByShop: async (shopId) => structuredClone([...invites.values()].filter((i) => i.shopId === shopId)),
      listByEmail: async (email) => structuredClone([...invites.values()].filter((i) => i.email === email)),
    },
  };
}

/** A shop's database: documents by `projectId path`. */
export function fakeShopData() {
  const docs = new Map();
  return {
    docs,
    get: async (projectId, path) => structuredClone(docs.get(`${projectId} ${path}`) ?? null),
    // `fields` is the real client's update mask (clients/firestore.js): only those fields change, the rest are kept.
    set: async (projectId, path, data, options) => {
      const had = docs.get(`${projectId} ${path}`) ?? {};
      const next = options?.fields ? { ...had, ...Object.fromEntries(options.fields.filter((f) => f in data).map((f) => [f, data[f]])) } : options?.merge ? { ...had, ...data } : data;
      docs.set(`${projectId} ${path}`, structuredClone(next));
    },
    remove: async (projectId, path) => void docs.delete(`${projectId} ${path}`),
    create: async (projectId, path, data) => {
      if (docs.has(`${projectId} ${path}`)) throw new Error(`${path} already exists`);
      docs.set(`${projectId} ${path}`, structuredClone(data));
    },
    changeField: async (projectId, path, field, fn) => {
      const doc = docs.get(`${projectId} ${path}`);
      const next = doc ? fn(structuredClone(doc[field])) : null;
      if (next) docs.set(`${projectId} ${path}`, { ...doc, [field]: structuredClone(next) });
    },
    /** The documents directly in one collection: [{ id, data }]. */
    list: async (projectId, collection) => childrenOf(docs, projectId, collection),
    find: async (projectId, collection, { where = [], orderBy = [], limit } = {}) => sortedBy(orderBy, childrenOf(docs, projectId, collection, where)).slice(0, limit ?? Infinity),
  };
}

/** The devices store (accounts/devices.js), like clients/stores.js `firestoreDevices`. */
export function fakeDeviceStore() {
  const rows = new Map();
  return {
    rows,
    get: async (accountId) => structuredClone(rows.get(accountId) ?? null),
    set: async (accountId, row) => void rows.set(accountId, structuredClone(row)),
    remove: async (accountId) => void rows.delete(accountId),
  };
}

/** The platform's sign-ins (clients/identity.js `platformAuthUsers`): the uids still able to sign in; `emails` names each one's address. */
export function fakeAuthUsers(uids = []) {
  const live = new Set(uids);
  const emails = new Map();
  const signedOut = [];
  const find = async ({ email = null, uid = null }) => [...emails].filter(([id, address]) => live.has(id) && (uid ? id === uid : address === email)).map(([id, address]) => ({ uid: id, email: address }));
  return { live, emails, signedOut, find, remove: async (uid) => void live.delete(uid), signOut: async (uid) => void signedOut.push(uid) };
}

/** The recovery requests store (accounts/recovery.js), like clients/stores.js `firestoreRecoveries`. */
export function fakeRecoveryStore() {
  const rows = new Map();
  const all = () => [...rows.values()].map((r) => structuredClone(r));
  const newestFirst = (a, b) => (a.askedAt < b.askedAt ? 1 : -1);
  return {
    rows,
    get: async (id) => structuredClone(rows.get(id) ?? null),
    put: async (id, row) => void rows.set(id, structuredClone(row)),
    update: async (id, change) => { const { row, result } = change(structuredClone(rows.get(id) ?? null)); if (row) rows.set(id, structuredClone(row)); return structuredClone(result); },
    list: async ({ status, limit = 200 }) => all().filter((r) => r.status === status).slice(0, limit),
    listByRequester: async (email) => all().filter((r) => r.requesterEmail === email).sort(newestFirst),
    listByOld: async (email) => all().filter((r) => r.oldEmail === email).sort(newestFirst),
    countSince: async (email, since) => all().filter((r) => r.requesterEmail === email && r.askedAt >= since).length,
  };
}

/** `find`'s order, as clients/firestore.js query gives it: by each [field, "asc" | "desc"] in turn. */
function sortedBy(orderBy, rows) {
  if (!orderBy.length) return rows;
  return [...rows].sort((a, b) => {
    for (const [field, direction = "asc"] of orderBy) {
      const x = a.data?.[field], y = b.data?.[field];
      if (x === y) continue;
      return (x < y ? -1 : 1) * (direction === "desc" ? -1 : 1);
    }
    return 0;
  });
}
