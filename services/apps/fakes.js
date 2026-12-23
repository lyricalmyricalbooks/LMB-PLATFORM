// An in-memory app store with the shape of the real one (clients/stores.js `firestoreApps`), for tests and the walkthrough.
export function fakeAppStore() {
  const apps = new Map();
  const all = () => [...apps.values()].map((app) => structuredClone(app));
  return {
    apps,
    get: async (appId) => structuredClone(apps.get(appId) ?? null),
    put: async (appId, app) => void apps.set(appId, structuredClone(app)),
    listByMaker: async (email) => all().filter((app) => app.makerEmail === email),
    listByStatus: async (status) => all().filter((app) => app.status === status),
    listOnStore: async () => all().filter((app) => app.onStore === true),
  };
}

/** In-memory installs and one-time codes, the shape of `firestoreAppInstalls` / `firestoreAppCodes`. */
export function fakeAppInstallStores() {
  const installs = new Map();
  const codes = new Map();
  const all = () => [...installs.values()].map((row) => structuredClone(row));
  return {
    installs: {
      rows: installs,
      get: async (id) => structuredClone(installs.get(id) ?? null),
      put: async (id, row) => void installs.set(id, structuredClone(row)),
      getByKeyHash: async (hash) => all().find((row) => row.keyHash === hash) ?? null,
      listByShop: async (shopId) => all().filter((row) => row.shopId === shopId),
      listByApp: async (appId) => all().filter((row) => row.appId === appId),
      listActive: async () => all().filter((row) => row.status === "active"),
    },
    codes: {
      rows: codes,
      get: async (hash) => structuredClone(codes.get(hash) ?? null),
      put: async (hash, row) => void codes.set(hash, structuredClone(row)),
    },
  };
}

/** In-memory alert outbox and per-shop look state, the shape of `firestoreAppAlerts` / `firestoreAppAlertState`. */
export function fakeAppAlertStores() {
  const alerts = new Map();
  const looks = new Map();
  return {
    outbox: {
      rows: alerts,
      get: async (id) => structuredClone(alerts.get(id) ?? null),
      put: async (id, row) => void alerts.set(id, structuredClone(row)),
      listDue: async (nowIso, limit) => [...alerts.values()].filter((a) => a.status === "waiting" && a.nextAt <= nowIso).sort((a, b) => (a.nextAt < b.nextAt ? -1 : 1)).slice(0, limit).map((a) => structuredClone(a)),
      listByStatus: async (status) => [...alerts.values()].filter((a) => a.status === status).map((a) => structuredClone(a)),
      listByInstall: async (installId) => [...alerts.values()].filter((a) => a.installId === installId).map((a) => structuredClone(a)),
    },
    state: {
      rows: looks,
      get: async (shopId) => structuredClone(looks.get(shopId) ?? null),
      put: async (shopId, row) => void looks.set(shopId, structuredClone(row)),
    },
  };
}

/** The Chit Chats app's stores in memory (services/chitchats/app.js). */
export function fakeChitChatsStores() {
  const shops = new Map();
  const sent = new Map();
  return {
    shops, sent,
    connections: {
      get: async (shopId) => structuredClone(shops.get(shopId) ?? null),
      put: async (shopId, row) => { shops.set(shopId, structuredClone(row)); },
      remove: async (shopId) => shops.delete(shopId),
      list: async () => [...shops.values()].map((row) => structuredClone(row)),
    },
    shipments: {
      get: async (id) => structuredClone(sent.get(id) ?? null),
      put: async (id, row) => { sent.set(id, structuredClone(row)); },
      listOpen: async (shopId) => [...sent.values()].filter((row) => row.shopId === shopId && row.status === "open").map((row) => structuredClone(row)),
      listProblems: async (shopId) => [...sent.values()].filter((row) => row.shopId === shopId && row.status === "problem").map((row) => structuredClone(row)),
    },
  };
}

/** The Mailchimp app's stores in memory (services/mailchimp/app.js). */
export function fakeMailchimpStores() {
  const shops = new Map();
  const people = new Map();
  return {
    shops, people,
    connections: {
      get: async (shopId) => structuredClone(shops.get(shopId) ?? null),
      put: async (shopId, row) => { shops.set(shopId, structuredClone(row)); },
      remove: async (shopId) => shops.delete(shopId),
      list: async () => [...shops.values()].map((row) => structuredClone(row)),
    },
    members: {
      get: async (id) => structuredClone(people.get(id) ?? null),
      put: async (id, row) => { people.set(id, structuredClone(row)); },
      removeShop: async (shopId) => { for (const [id, row] of people) if (row.shopId === shopId) people.delete(id); },
    },
  };
}

/** The pasted-in apps' stores in memory (services/connectors/connectors.js). */
export function fakeConnectorStores() {
  const links = new Map();
  const items = new Map();
  const copy = (value) => structuredClone(value ?? null);
  const base = (map) => ({
    get: async (id) => copy(map.get(id)),
    put: async (id, row) => { map.set(id, copy(row)); },
    remove: async (id) => { map.delete(id); },
  });
  return {
    rows: { links, items },
    links: {
      ...base(links),
      update: async (id, change) => { const next = links.has(id) ? change(copy(links.get(id))) : null; if (next) links.set(id, copy(next)); return copy(next); },
      listByShop: async (shopId) => [...links.values()].filter((row) => row.shopId === shopId).map(copy),
      list: async () => [...links.values()].map(copy),
    },
    items: {
      ...base(items),
      update: async (id, change) => { const next = change(copy(items.get(id))); if (next) items.set(id, copy(next)); return copy(next); },
      listByStatus: async (link, status) => [...items.values()].filter((row) => row.link === link && row.status === status).map(copy),
      removeLink: async (link) => { for (const [id, row] of items) if (row.link === link) items.delete(id); },
    },
  };
}
