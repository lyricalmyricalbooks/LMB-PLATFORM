// Firestore stores for the platform services' own records, in the platform project, with the shapes of their fakes:
// the email service's sent log (services/email/fakes.js `fakeSentLog`), the payment service's account record
// (services/payments/fakes.js `fakeAccounts`), the support inbox (services/support/fakes.js `fakeSupportStore`) and the
// repair queue (control-room/fakes.js `fakeRepairStore`).

/** emailSent/<key>: { shopId, kind, status, at, … }. */
export function firestoreSentLog(firestore) {
  // A document id can't hold "/" (clients/firestore.js escapes everything else in the address).
  const id = (key) => String(key).replace(/\//g, "_");
  return {
    get: (key) => firestore.get(`emailSent/${id(key)}`),
    put: (key, entry) => firestore.set(`emailSent/${id(key)}`, entry),
    /** One email's copy, for somebody who asked to be deleted (control-room/forgetPerson.js). `key` as the lists give it. */
    remove: async (key) => void (await firestore.remove(`emailSent/${id(key)}`)),
    async findSent(shopId, kind) {
      const rows = await firestore.query("emailSent", { where: [["shopId", "==", shopId], ["kind", "==", kind], ["status", "==", "sent"]], limit: 1 });
      return rows[0]?.data ?? null;
    },
    async countSince(shopId, since) {
      // Equality filters only, which need no extra index; the date is compared here. A shop's sent emails are read
      // in full, so this suits the daily-limit check while shops are small; an index on (shopId, status, at) replaces
      // it once one shop sends tens of thousands.
      const rows = await firestore.query("emailSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"]], limit: 20000 });
      return rows.filter((row) => row.data.at >= since).length;
    },
    // The shop's emails sent in one month ("2026-11"), for its usage meter (services/usage). Same query as countSince,
    // subtracting gmail/platform emails via count() aggregation when the index is present.
    async countInMonth(shopId, month) {
      if (typeof firestore.count === "function" && /^\d{4}-\d{2}$/.test(month ?? "")) {
        const [y, m] = month.split("-").map(Number);
        const start = `${month}-01T00:00:00.000Z`;
        const end = new Date(Date.UTC(y, m, 1)).toISOString();
        try {
          const [total, gmail, plat] = await Promise.all([
            firestore.count("emailSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"], ["at", ">=", start], ["at", "<", end]] }),
            firestore.count("emailSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"], ["via", "==", "gmail"], ["at", ">=", start], ["at", "<", end]] }),
            firestore.count("emailSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"], ["platform", "==", true], ["at", ">=", start], ["at", "<", end]] }),
          ]);
          return Math.max(0, total - gmail - plat);
        } catch { /* fall back to equality-only scan if composite index is not yet built */ }
      }
      const rows = await firestore.query("emailSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"]], limit: 20000 });
      // Only what the platform sent for the shop: not the press's own Gmail, not the platform's emails about the shop.
      return rows.filter((row) => String(row.data.at ?? "").slice(0, 7) === month && row.data.via !== "gmail" && row.data.platform !== true).length;
    },
    // Every platform email to one address, newest first, each with its `key` (control room › People).
    async listByAddress(to, { limit = 50 } = {}) {
      const rows = await firestore.query("emailSent", { where: [["to", "==", to], ["platform", "==", true]], limit: 2000 });
      return rows.map((row) => ({ ...row.data, key: row.id })).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit);
    },
    // Every email logged since a time (control room › Emails: each kind's sends over 30 days). One range filter on `at`,
    // which needs no extra index.
    async listSince(since, { limit = 20000 } = {}) {
      return (await firestore.query("emailSent", { where: [["at", ">=", since]], limit })).map((row) => row.data);
    },
    // The platform's own emails about one shop, newest first (control-room/timeline.js, plan 19.10). Equality filters
    // only; the date order is put here.
    async listForShop(shopId, { limit = 200 } = {}) {
      const rows = await firestore.query("emailSent", { where: [["shopId", "==", shopId], ["platform", "==", true]], limit: 5000 });
      return rows.map((row) => row.data).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, limit);
    },
  };
}

/** textSent/<shopId>_<key>: the platform's text-message log (services/texts). Equality filters only, no extra index. */
export function firestoreTextLog(firestore) {
  const id = (key) => String(key).replace(/\//g, "_");
  return {
    get: (key) => firestore.get(`textSent/${id(key)}`),
    put: (key, entry) => firestore.set(`textSent/${id(key)}`, entry),
    async countSince(shopId, since) {
      const rows = await firestore.query("textSent", { where: [["shopId", "==", shopId], ["status", "==", "sent"]], limit: 20000 });
      return rows.filter((row) => row.data.at >= since).length;
    },
    async listMonth(month) {
      const rows = await firestore.query("textSent", { where: [["month", "==", month]], limit: 50000 });
      return rows.map((row) => row.data);
    },
  };
}

/** Replies by text (services/texts): textRoutes/<hash of a number> and textReplies/<Twilio's message id>. */
export function firestoreTextReplies(firestore) {
  return {
    routeGet: (key) => firestore.get(`textRoutes/${key}`),
    routePut: (key, value) => firestore.set(`textRoutes/${key}`, value),
    inboxPut: (id, value) => firestore.set(`textReplies/${id}`, value),
    inboxGet: (id) => firestore.get(`textReplies/${id}`),
    async inboxList(shopId) {
      const rows = await firestore.query("textReplies", { where: [["shopId", "==", shopId]], limit: 200 });
      return rows.map((row) => ({ id: row.path.split("/").pop(), ...row.data })).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    },
    inboxRemove: (id) => firestore.remove(`textReplies/${id}`),
  };
}

/** paymentAccounts/<shopId>: { provider, accountId, mode, createdAt }. */
export function firestoreAccounts(firestore) {
  return {
    get: (shopId) => firestore.get(`paymentAccounts/${shopId}`),
    set: (shopId, record) => firestore.set(`paymentAccounts/${shopId}`, record),
  };
}

/**
 * support/<id>: one help request with all its messages (services/support/inbox.js). Queries use equality filters only,
 * which need no extra index; sorting and the date compare happen here, which suits a support inbox's size.
 */
export function firestoreSupport(firestore) {
  const rows = async (where, limit) => (await firestore.query("support", { where, limit })).map((row) => row.data);
  return {
    get: (id) => firestore.get(`support/${id}`),
    put: (id, ticket) => firestore.set(`support/${id}`, ticket),
    saveRevision: (id, ticket, expected) => firestore.transaction(async tx => {
      const path = "support/" + id;
      const current = await tx.get(path);
      if ((current ? current.revision ?? 0 : null) !== expected) return false;
      tx.set(path, ticket);
      return true;
    }),
    list: ({ status, limit = 200 }) => rows([["status", "==", status]], limit),
    async listByEmail(email) {
      return (await rows([["email", "==", email]], 500)).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    },
    async countSince(email, since) {
      return (await rows([["email", "==", email]], 500)).filter((t) => t.openedAt >= since).length;
    },
    // One shop's requests, newest first (control-room/timeline.js, plan 19.10).
    async listByShop(shopId) {
      return (await rows([["shopId", "==", shopId]], 500)).sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1));
    },
  };
}

/**
 * apps/<appId>: one outside app registered by an app maker (services/apps/makers.js, code plan 26.1). Equality filters
 * only, no extra index; sorting happens in the service.
 */
export function firestoreApps(firestore) {
  const rows = async (where) => (await firestore.query("apps", { where, limit: 1000 })).map((row) => row.data);
  return {
    get: (appId) => firestore.get(`apps/${appId}`),
    put: (appId, app) => firestore.set(`apps/${appId}`, app),
    listByMaker: (email) => rows([["makerEmail", "==", email]]),
    listByStatus: (status) => rows([["status", "==", status]]),
    listOnStore: () => rows([["onStore", "==", true]]),
  };
}

/**
 * appInstalls/<shopId>~<appId>: one app on one shop, with its key's fingerprint (services/apps/installs.js, 26.2), and
 * appInstallCodes/<hash>: the one-time codes of the install step. Equality filters only, no extra index.
 */
export function firestoreAppInstalls(firestore) {
  const rows = async (where) => (await firestore.query("appInstalls", { where, limit: 1000 })).map((row) => row.data);
  return {
    get: (id) => firestore.get(`appInstalls/${id}`),
    put: (id, row) => firestore.set(`appInstalls/${id}`, row),
    getByKeyHash: async (hash) => (await firestore.query("appInstalls", { where: [["keyHash", "==", hash]], limit: 1 }))[0]?.data ?? null,
    listByShop: (shopId) => rows([["shopId", "==", shopId]]),
    listByApp: (appId) => rows([["appId", "==", appId]]),
    listActive: () => rows([["status", "==", "active"]]),
  };
}

/**
 * appAlerts/<id>: one alert to one app (services/apps/alerts.js, 26.4), and appAlertState/<shopId>: what the last look
 * at a shop saw. Equality filters only (the due time is compared here), so no extra index.
 */
export function firestoreAppAlerts(firestore) {
  const rows = async (where, limit = 1000) => (await firestore.query("appAlerts", { where, limit })).map((row) => row.data);
  return {
    get: (id) => firestore.get(`appAlerts/${id}`),
    put: (id, row) => firestore.set(`appAlerts/${id}`, row),
    async listDue(nowIso, limit) {
      return (await rows([["status", "==", "waiting"]])).filter((a) => a.nextAt <= nowIso).sort((a, b) => (a.nextAt < b.nextAt ? -1 : 1)).slice(0, limit);
    },
    listByStatus: (status) => rows([["status", "==", status]]),
    listByInstall: (installId) => rows([["installId", "==", installId]], 5000),
  };
}

export function firestoreAppAlertState(firestore) {
  return {
    get: (shopId) => firestore.get(`appAlertState/${shopId}`),
    put: (shopId, row) => firestore.set(`appAlertState/${shopId}`, row),
  };
}

export function firestoreAppCodes(firestore) {
  return {
    get: (hash) => firestore.get(`appInstallCodes/${hash}`),
    put: (hash, row) => firestore.set(`appInstallCodes/${hash}`, row),
  };
}

/**
 * chitchatsShops/<shopId>: a press's sealed Chit Chats details and the app's key; chitchatsShipments/<shopId~orderId>: one
 * paid order sent to Chit Chats (services/chitchats/app.js). Equality filters only, no extra index.
 */
export function firestoreChitChats(firestore) {
  return {
    connections: {
      get: (shopId) => firestore.get(`chitchatsShops/${shopId}`),
      put: (shopId, row) => firestore.set(`chitchatsShops/${shopId}`, row),
      remove: (shopId) => firestore.remove(`chitchatsShops/${shopId}`),
      list: async () => (await firestore.query("chitchatsShops", { limit: 5000 })).map((row) => row.data),
    },
    shipments: {
      get: (id) => firestore.get(`chitchatsShipments/${encodeURIComponent(id)}`),
      put: (id, row) => firestore.set(`chitchatsShipments/${encodeURIComponent(id)}`, row),
      listOpen: async (shopId) => (await firestore.query("chitchatsShipments", { where: [["shopId", "==", shopId], ["status", "==", "open"]], limit: 1000 })).map((row) => row.data),
      // The control room's Chit Chats view: orders that didn't become a shipment, or whose tracking the shop didn't take.
      listProblems: async (shopId) => (await firestore.query("chitchatsShipments", { where: [["shopId", "==", shopId], ["status", "==", "problem"]], limit: 1000 })).map((row) => row.data),
    },
  };
}

/**
 * The apps a shop connects by pasting one thing (services/connectors/connectors.js): connectorLinks/<app~shopId>, and what
 * each is keeping track of, connectorItems/<app~shopId~key> (fingerprints and order ids, never a customer's details).
 * Equality filters only, no extra index.
 */
export function firestoreConnectors(firestore) {
  const linkPath = (id) => `connectorLinks/${encodeURIComponent(id)}`;
  const itemPath = (id) => `connectorItems/${encodeURIComponent(id)}`;
  const update = (path, change) => firestore.transaction(async (tx) => {
    const next = await change(await tx.get(path));
    if (next) tx.set(path, next);
    return next ?? null;
  });
  return {
    links: {
      get: (id) => firestore.get(linkPath(id)),
      put: (id, row) => firestore.set(linkPath(id), row),
      // A link that's gone stays gone: nothing still running can bring it back.
      update: (id, change) => update(linkPath(id), (row) => (row ? change(row) : null)),
      remove: (id) => firestore.remove(linkPath(id)),
      listByShop: async (shopId) => (await firestore.query("connectorLinks", { where: [["shopId", "==", shopId]], limit: 100 })).map((row) => row.data),
      list: async () => (await firestore.query("connectorLinks", { limit: 10000 })).map((row) => row.data),
    },
    items: {
      get: (id) => firestore.get(itemPath(id)),
      put: (id, row) => firestore.set(itemPath(id), row),
      update: (id, change) => update(itemPath(id), change),
      remove: (id) => firestore.remove(itemPath(id)),
      listByStatus: async (link, status) => (await firestore.query("connectorItems", { where: [["link", "==", link], ["status", "==", status]], limit: 500 })).map((row) => row.data),
      async removeLink(link) {
        for (;;) {
          const rows = await firestore.query("connectorItems", { where: [["link", "==", link]], limit: 500 });
          for (const row of rows) await firestore.remove(row.path);
          if (rows.length < 500) return;
        }
      },
    },
  };
}

/** repairs/<id>: one problem for a person (control-room/repairs.js). Equality filters only, no extra index. */
export function firestoreRepairs(firestore) {
  return {
    get: (id) => firestore.get(`repairs/${id}`),
    set: (id, item) => firestore.set(`repairs/${id}`, item),
    async list({ shopId, status }) {
      const where = [...(shopId ? [["shopId", "==", shopId]] : []), ...(status ? [["status", "==", status]] : [])];
      return (await firestore.query("repairs", { where, limit: 1000 })).map((row) => row.data);
    },
  };
}

/** breaches/<id>: the breach register (control-room/breaches.js). Never deleted from here; kept at least five years. */
export function firestoreBreaches(firestore) {
  return {
    get: (id) => firestore.get(`breaches/${id}`),
    set: (id, entry) => firestore.set(`breaches/${id}`, entry),
    list: async () => (await firestore.query("breaches", { limit: 5000 })).map((row) => row.data),
  };
}

/**
 * platformState/<name>: small platform-wide records the run book keeps (control-room/runbook.js): `releasePause`
 * { paused, by, reason, at }, `statusNote` { text, by, at } and `backupSeal` { by, reason, openedAt, until }.
 * emergencyLog/<id>: every use of the backup person's access (control-room/backupPerson.js), never deleted from here.
 */
export function firestorePlatformState(firestore) {
  return {
    get: (name) => firestore.get(`platformState/${name}`),
    set: (name, value) => firestore.set(`platformState/${name}`, value),
    /** Changes one record in a transaction: `fn(newest copy or null)` gives the next one, or null to leave it. */
    change: (name, fn) => firestore.transaction(async (tx) => {
      const next = fn((await tx.get(`platformState/${name}`)) ?? null);
      if (next) tx.set(`platformState/${name}`, next);
      return next ?? null;
    }),
    log: (id, entry) => firestore.set(`emergencyLog/${id}`, entry),
  };
}

/** devices/<accountId>: { known: { <hash>: { firstSeenAt, lastSeenAt, browser } } } (accounts/devices.js). */
export function firestoreDevices(firestore) {
  return {
    get: (accountId) => firestore.get(`devices/${accountId}`),
    set: (accountId, row) => firestore.set(`devices/${accountId}`, row),
    remove: async (accountId) => void (await firestore.remove(`devices/${accountId}`)),
  };
}

/** recoveries/<id>: one account recovery request with its history (accounts/recovery.js). Equality filters only. */
export function firestoreRecoveries(firestore) {
  const rows = async (where) => (await firestore.query("recoveries", { where, limit: 200 })).map((row) => row.data);
  const newestFirst = (a, b) => (a.askedAt < b.askedAt ? 1 : -1);
  return {
    get: (id) => firestore.get(`recoveries/${id}`),
    put: (id, row) => firestore.set(`recoveries/${id}`, row),
    /** `change(row)` -> { row, result } in one transaction, so a stop and a move can't both win (accounts/recovery.js). */
    update: (id, change) => firestore.transaction(async (tx) => {
      const { row, result } = change(await tx.get(`recoveries/${id}`));
      if (row) tx.set(`recoveries/${id}`, row);
      return result;
    }),
    list: ({ status }) => rows([["status", "==", status]]),
    listByRequester: async (email) => (await rows([["requesterEmail", "==", email]])).sort(newestFirst),
    listByOld: async (email) => (await rows([["oldEmail", "==", email]])).sort(newestFirst),
    async countSince(email, since) {
      return (await rows([["requesterEmail", "==", email]])).filter((r) => r.askedAt >= since).length;
    },
  };
}

/**
 * controlActivity/<id>: the control room's activity log (control-room/activity.js, plan 9.9), kept a year. All entries
 * come newest first by their time; one shop's are read with an equality filter (no extra index) and sorted here.
 */
export function firestoreActivity(firestore) {
  const newestFirst = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
  return {
    record: (entry) => firestore.set(`controlActivity/${String(entry.id).replace(/[/]/g, "_")}`, entry),
    async list({ shopId, limit = 200 } = {}) {
      const rows = shopId
        ? (await firestore.query("controlActivity", { where: [["shopId", "==", shopId]], limit: 5000 })).map((row) => row.data).sort(newestFirst)
        : (await firestore.query("controlActivity", { orderBy: [["at", "desc"]], limit })).map((row) => row.data);
      return rows.slice(0, limit);
    },
  };
}

/** waitlist/<id>: the waitlist page's sign-ups (waitlist/signup.js), read by the control room only. */
export function firestoreWaitlist(firestore) {
  return {
    list: async () => (await firestore.query("waitlist", { limit: 5000 })).map((row) => row.data),
    /** Somebody who asked to be forgotten (control-room/privacyDesk.js). Says how many rows went. */
    async removeByEmail(email) {
      const rows = await firestore.query("waitlist", { where: [["email", "==", email]], limit: 20 });
      for (const row of rows) await firestore.remove(row.path);
      return rows.length;
    },
  };
}

/** invites/<id>: waitlist invites (waitlist/invites.js, plan 9.5). */
export function firestoreInvites(firestore) {
  return {
    get: (id) => firestore.get(`invites/${id}`),
    set: (id, row) => firestore.set(`invites/${id}`, row),
    remove: async (id) => void (await firestore.remove(`invites/${id}`)),
    since: async (at, field = "at") => (await firestore.query("invites", { where: [[field, ">=", at]], limit: 500 })).map((row) => row.data),
  };
}

/**
 * incomeHistory/<YYYY-MM-DD>: one record a night of the platform's own income (control-room/incomeHistory.js, plan
 * 19.7). `list` reads one range on the record's own `day` field, which needs no extra index.
 */
export function firestoreIncomeHistory(firestore) {
  return {
    get: (day) => firestore.get(`incomeHistory/${day}`),
    set: (day, record) => firestore.set(`incomeHistory/${day}`, record),
    async list({ since = "" } = {}) {
      const rows = await firestore.query("incomeHistory", { where: [["day", ">=", since]], orderBy: [["day", "asc"]], limit: 1000 });
      return rows.map((row) => row.data);
    },
  };
}

/**
 * jobRuns/<name>-<startedAt>: the scheduled jobs' runs (services/jobs, plan 19.11), the newest 50 kept per job;
 * jobState/<name>: that job's late-alert state plus its rolling recent runs (avoids scanning jobRuns on every read);
 * platformState/jobSummary: one-doc summary of every job's newest run and alert state for alertLate().
 */
export function firestoreJobRuns(firestore, { keep = 50, retentionDays = 30 } = {}) {
  const id = (name, run) => `${name}-${run.startedAt}`.replace(/[^0-9A-Za-z_-]/g, "_");
  const newestFirst = (a, b) => (a.data.startedAt < b.data.startedAt ? 1 : a.data.startedAt > b.data.startedAt ? -1 : 0);
  const newestRunFirst = (a, b) => (a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : 0);
  const rows = async (name) => (await firestore.query("jobRuns", { where: [["name", "==", name]], limit: 500 })).sort(newestFirst);
  const DAY_MS = 86_400_000;
  const SUMMARY_PATH = "platformState/jobSummary";

  async function writeSummaryEntry(name, patch) {
    const update = (current) => {
      const jobs = { ...(current?.jobs ?? {}) };
      jobs[name] = { ...(jobs[name] ?? {}), ...patch };
      return { jobs };
    };
    if (typeof firestore.transaction === "function") {
      await firestore.transaction(async (tx) => {
        tx.set(SUMMARY_PATH, update(await tx.get(SUMMARY_PATH)));
      });
    } else {
      await firestore.set(SUMMARY_PATH, update(await firestore.get(SUMMARY_PATH)));
    }
  }

  return {
    async add(name, run) {
      const atMs = Date.parse(run.startedAt);
      const entry = { ...run, name };
      const expiresAt = Number.isFinite(atMs) ? new Date(atMs + retentionDays * DAY_MS).toISOString() : undefined;
      await firestore.set(`jobRuns/${id(name, run)}`, expiresAt ? { ...entry, expiresAt } : entry);

      const prevState = (await firestore.get(`jobState/${name}`)) ?? {};
      const recent = [entry, ...(Array.isArray(prevState.recent) ? prevState.recent : []).filter((r) => r.startedAt !== run.startedAt)]
        .sort(newestRunFirst)
        .slice(0, keep);
      const lastSuccessAt = run.ok ? run.startedAt : (prevState.lastSuccessAt ?? recent.find((r) => r.ok)?.startedAt ?? null);
      let prunedAt = prevState.prunedAt ?? null;
      if (!prunedAt || (Number.isFinite(atMs) && atMs - Date.parse(prunedAt) >= DAY_MS)) {
        for (const old of (await rows(name)).slice(keep)) await firestore.remove(`jobRuns/${old.id}`);
        prunedAt = run.startedAt;
      }
      await firestore.set(`jobState/${name}`, { ...prevState, lastRun: entry, lastSuccessAt, recent, prunedAt });
      await writeSummaryEntry(name, {
        lastRun: entry,
        lastSuccessAt,
        lateAlertedAt: prevState.lateAlertedAt ?? null,
        backOnTimeAt: prevState.backOnTimeAt ?? null,
      });
    },
    async list(name, { limit = keep } = {}) {
      const state = await firestore.get(`jobState/${name}`);
      if (Array.isArray(state?.recent)) return state.recent.slice(0, limit);
      return (await rows(name)).slice(0, limit).map((row) => row.data);
    },
    getState: (name) => firestore.get(`jobState/${name}`),
    async setState(name, state) {
      const prev = (await firestore.get(`jobState/${name}`)) ?? {};
      const next = { ...prev, ...state };
      await firestore.set(`jobState/${name}`, next);
      await writeSummaryEntry(name, {
        lateAlertedAt: next.lateAlertedAt ?? null,
        backOnTimeAt: next.backOnTimeAt ?? null,
      });
    },
    async getAllSummaries() {
      const doc = await firestore.get(SUMMARY_PATH);
      return doc?.jobs ?? {};
    },
  };
}

/**
 * deliveryStats/<shopId>_<kind>_<day>: per shop, per day, how many payment events came in and how many failed
 * (services/payments, plan 19.12). One counter a day, raised in a transaction.
 */
export function firestoreDeliveryStats(firestore) {
  const docOf = (shopId, kind, day) => `deliveryStats/${`${shopId}_${kind}_${day}`.replace(/[^0-9A-Za-z_-]/g, "_")}`;
  return {
    add: (shopId, kind, at) => firestore.transaction(async (tx) => {
      const day = String(at).slice(0, 10);
      const path = docOf(shopId, kind, day);
      const found = await tx.get(path);
      tx.set(path, { shopId, kind, day, count: (found?.count ?? 0) + 1 });
    }),
    async count(shopId, kind, sinceIso) {
      const rows = await firestore.query("deliveryStats", { where: [["shopId", "==", shopId], ["kind", "==", kind]], limit: 1000 });
      return rows.filter((row) => row.data.day >= String(sinceIso).slice(0, 10)).reduce((sum, row) => sum + (row.data.count ?? 0), 0);
    },
  };
}

/**
 * liveSales/<shopId>_<payment>: one line for each card payment, for the control room's Live page (control-room/live.js):
 * the shop, the amount and when, never who or what. Kept a few days.
 */
export function firestoreLiveSales(firestore) {
  return {
    add: (sale) => firestore.set(`liveSales/${sale.id}`, sale),
    since: async (from, to = null) => (await firestore.query("liveSales", { where: [["at", ">=", from], ...(to ? [["at", "<", to]] : [])], orderBy: [["at", "asc"]], limit: 5000 })).map((row) => row.data),
    async forget(before) {
      for (const row of await firestore.query("liveSales", { where: [["at", "<", before]], limit: 2000 })) await firestore.remove(row.path);
    },
  };
}

/** siteVisits/<day>: how many visits Colophon's own website had that day, and how they came (signup/visits.js). */
export function firestoreSiteVisits(firestore) {
  return {
    add: (day, by) => firestore.transaction(async (tx) => {
      const found = await tx.get(`siteVisits/${day}`);
      tx.set(`siteVisits/${day}`, { day, visits: (found?.visits ?? 0) + 1, from: { ...(found?.from ?? {}), [by]: (found?.from?.[by] ?? 0) + 1 } });
    }),
    list: async (since) => (await firestore.query("siteVisits", { where: [["day", ">=", since]], limit: 400 })).map((row) => row.data),
  };
}

/** shopNotes/<shopId>: the control room's private notes and tags on a shop (control-room/notes.js, plan 19.13). */
/** personNotes/<hash of the address>: the control room's private notes about a person (control-room/peopleDesk.js). */
export function firestorePersonNotes(firestore) {
  return {
    get: (id) => firestore.get(`personNotes/${id}`),
    set: (id, doc) => firestore.set(`personNotes/${id}`, doc),
    remove: async (id) => void (await firestore.remove(`personNotes/${id}`)),
  };
}

export function firestoreShopNotes(firestore) {
  return {
    get: (shopId) => firestore.get(`shopNotes/${shopId}`),
    set: (shopId, doc) => firestore.set(`shopNotes/${shopId}`, doc),
    list: async () => (await firestore.query("shopNotes", { limit: 5000 })).map((row) => row.data),
  };
}
