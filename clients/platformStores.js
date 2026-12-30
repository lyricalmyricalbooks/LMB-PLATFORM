// The rest of the platform's own records in Firestore (the platform project), one store per fake the hosted web door
// uses (server/world.js), each with exactly its fake's calls and answers. clients/stores.js has the older ones.
//
//   store                       collection (platform project)            its fake
//   firestoreSignupStores       accounts/<uid>, signups/<shopId>,        signup/fakes.js fakeSignupStores
//                               signupClaims/<uid>, signupDays/<day>
//   firestoreThrottle           throttle/<hash of the key>               signup/fakes.js fakeThrottle
//   firestoreBillingStores      billingCustomers/<accountId>,            services/billing/fakes.js fakeBillingStores
//                               billingSubscriptions/<shopId>,
//                               billingEvents/<eventId>                  (fakeEventClaims)
//   firestoreFeeLedger          feeMonths/<shopId>_<month>,              services/payments/feeLedgerFakes.js
//                               feePayments/<shopId>_<paymentId>
//   firestoreAccountStores      memberships/<shopId>_<email>,            accounts/fakes.js fakeAccountStores
//                               teamInvites/<id>
//   firestoreAccessRequests     accessRequests/<id>                      control-room/fakes.js fakeAccessRequestStore
//   firestorePressMessages      pressMessages/<id>                       control-room/messagesFakes.js
//   firestoreLetters            shopLetters/<id>                         control-room/lettersFakes.js
//   firestoreMarketing          campaigns|shopStories|peopleToReach/<id> control-room/lettersFakes.js
//   firestoreShopReports        shopReports/<id>                         control-room/lettersFakes.js
//   firestoreTakeDowns          takeDowns/<shopId>_<hash of the product> control-room/lettersFakes.js
//   firestorePrivacyRequests    privacyRequests/<id>                     control-room/lettersFakes.js
//   firestoreOwnCosts           ownCosts/<id>                            control-room/lettersFakes.js
//   firestoreShopIdeas          shopIdeas/<id>                           control-room/lettersFakes.js
//   firestoreHelpPages          helpPages/, helpLooks/, helpVotes/<id>   control-room/lettersFakes.js
//   firestoreBankDisputes       bankDisputes/<shopId>_<dispute>          control-room/lettersFakes.js
//   firestoreErrors             platformErrors/<id>, platformErrorCodes/<code>   control-room/fakes.js fakeErrorStore
//   firestoreAutopilot          autopilotActions/<id>                    control-room/fakes.js fakeAutopilotStore
//   firestoreLetterPhotos       shopLetterPhotos/<id>                    control-room/lettersFakes.js
//   firestoreDataExports        dataExports/<id>                         services/export/fakes.js fakeExportStore
//   firestoreShopRecords        trialTips/<shopId>, checkups/<shopId>    services/trial-tips/fakes.js fakeTipStore
//   firestoreFrontDoorStores    presses/<pressId>,                       signup/fakes.js fakeFrontDoorStores
//                               signInCodes/<hash of the address>
//
// Team invites are `teamInvites`, not `invites`: `invites` already holds the waitlist's invites (stores.js
// firestoreInvites), whose rows carry a `shopId` once used, so a shared collection would list them as a shop's team.
//
// Reads that pick rows use equality filters only (no extra index to make); sorting and date compares happen here, which
// suits the platform's size. Every "read, then write what it says" call is one Firestore transaction, so of two calls at
// the same moment exactly one wins (the client tries a turned-away transaction again).
import { createHash } from "node:crypto";

/** A document id can't hold "/": the only character Firestore refuses that our ids could carry. */
const safe = (part) => String(part).replace(/\//g, "_");
const rowsOf = (found) => found.map((row) => row.data);

/** Sign-up's own records (signup/signup.js): the person's account and each shop in the making. */
export function firestoreSignupStores(firestore) {
  return {
    accounts: {
      get: (id) => firestore.get(`accounts/${safe(id)}`),
      set: (id, row) => firestore.set(`accounts/${safe(id)}`, row),
      remove: async (id) => void (await firestore.remove(`accounts/${safe(id)}`)),
      /** The account with this (lower-case) email, for account recovery (accounts/recovery.js findAccount). */
      async findByEmail(email) {
        const found = await firestore.query("accounts", { where: [["email", "==", String(email ?? "").toLowerCase()]], limit: 1 });
        return found[0]?.data ?? null;
      },
    },
    signups: {
      get: (id) => firestore.get(`signups/${safe(id)}`),
      set: (id, row) => firestore.set(`signups/${safe(id)}`, row),
      remove: async (id) => void (await firestore.remove(`signups/${safe(id)}`)),
      listByAccount: async (accountId) => rowsOf(await firestore.query("signups", { where: [["accountId", "==", accountId]], limit: 500 })),
      list: async () => rowsOf(await firestore.query("signups", { limit: 5000 })),
      /** The rows in one status (the daily line), so the line never depends on the whole list fitting in one read. */
      listByStatus: async (status) => rowsOf(await firestore.query("signups", { where: [["status", "==", status]], limit: 5000 })),
      /**
       * The account's claim on a press and the new sign-up row, in one transaction (signup/signup.js start): the press
       * already claimed gives back its row; otherwise the row is written when the account has fewer than `max` live
       * claims and nobody holds its shop id. The claims record keeps a hash of each press key, never the name.
       */
      claim: (accountId, key, row, { max }) => firestore.transaction(async (tx) => {
        const claimsPath = `signupClaims/${safe(accountId)}`;
        const keyHash = createHash("sha256").update(String(key)).digest("hex").slice(0, 32);
        const held = (await tx.get(claimsPath))?.presses ?? {};
        const live = {};
        for (const [k, shopId] of Object.entries(held)) {
          const existing = await tx.get(`signups/${safe(shopId)}`);
          if (!existing) continue; // A removed sign-up (a deleted account) no longer holds a place.
          if (k === keyHash) return { row: existing, made: false };
          live[k] = shopId;
        }
        if (Object.keys(live).length >= max) return { full: true };
        if (await tx.get(`signups/${safe(row.shopId)}`)) return { taken: true };
        tx.set(claimsPath, { accountId, presses: { ...live, [keyHash]: row.shopId } });
        tx.set(`signups/${safe(row.shopId)}`, row);
        return { row, made: true };
      }),
      /** One more shop started on a Toronto day, under `cap`, in one transaction; `seed()` counts a day not yet kept. */
      async takeDaySlot(day, { cap, seed }) {
        const path = `signupDays/${safe(day)}`;
        const start = (await firestore.get(path)) ? null : await seed();
        return firestore.transaction(async (tx) => {
          const count = (await tx.get(path))?.count ?? start ?? 0;
          if (count >= cap) return false;
          tx.set(path, { day, count: count + 1 });
          return true;
        });
      },
      giveBackDaySlot: (day) => firestore.transaction(async (tx) => {
        const path = `signupDays/${safe(day)}`;
        const found = await tx.get(path);
        if (found) tx.set(path, { day, count: Math.max(0, (found.count ?? 0) - 1) });
      }),
    },
    throttle: firestoreThrottle(firestore),
  };
}

/** Reads one document, lets `change(row | null)` decide { row, result }, and writes `row` (unless null) in one step. */
const inTransaction = (firestore, path, change) => firestore.transaction(async (tx) => {
  const { row, result } = change(await tx.get(path));
  if (row) tx.set(path, row);
  return result;
});

/**
 * The front door's records (signup/frontDoor.js): each press's setup record (signup/pressRecord.js; the presses rules in
 * waitlist/firestore.rules let its owner read it) and the sign-in codes, which no page can read (only a hash of a code
 * is kept, signup/signInCode.js). `create` never overwrites: of two presses taking one id, one gets false. `update`
 * reads and writes in one transaction, so two requests at the same moment can't both act on the same old row.
 */
export function firestoreFrontDoorStores(firestore) {
  return {
    presses: {
      get: (id) => firestore.get(`presses/${safe(id)}`),
      set: (id, row) => firestore.set(`presses/${safe(id)}`, row),
      create: (id, row) => firestore.create(`presses/${safe(id)}`, row),
      listByOwner: async (ownerUid) => rowsOf(await firestore.query("presses", { where: [["ownerUid", "==", ownerUid]], limit: 50 })),
      /** Presses that picked this name for their free address (frontDoor.js: two presses can't hold one name). */
      listByFreeName: async (name) => rowsOf(await firestore.query("presses", { where: [["freeName", "==", name]], limit: 10 })),
      /** Presses that opened this shop's invite link (services/billing/shopReferrals.js). */
      listByInvite: async (shopId) => rowsOf(await firestore.query("presses", { where: [["from", "==", shopId]], limit: 200 })),
      /** Every setup record, for the control room's Setting up page (control-room/setupPresses.js). */
      list: async () => rowsOf(await firestore.query("presses", { limit: 5000 })),
      update: (id, change) => inTransaction(firestore, `presses/${safe(id)}`, change),
      remove: async (id) => void (await firestore.remove(`presses/${safe(id)}`)),
    },
    codes: {
      get: (key) => firestore.get(`signInCodes/${safe(key)}`),
      update: (key, change) => inTransaction(firestore, `signInCodes/${safe(key)}`, change),
    },
  };
}

/** How long a hit is kept, and at most how many per key: longer and more than any limit counts (signup/limits.js). */
export const THROTTLE_KEEP_MS = 24 * 3600_000;
export const THROTTLE_CAP = 1000;

/**
 * The fair-use and sign-in-link counter: one document per key (its id a hash, so no address or id is kept in the clear)
 * holding the times of its recent hits. `add` is a transaction that also drops hits older than a day; `addIfUnder`
 * counts and adds in the same transaction, so a burst of calls can't all pass the count.
 */
export function firestoreThrottle(firestore, { keepMs = THROTTLE_KEEP_MS, cap = THROTTLE_CAP } = {}) {
  const path = (key) => `throttle/${createHash("sha256").update(String(key)).digest("hex").slice(0, 40)}`;
  return {
    async count(key, since) {
      const row = await firestore.get(path(key));
      return (row?.hits ?? []).filter((at) => at >= since).length;
    },
    add: (key, at) => firestore.transaction(async (tx) => {
      const row = await tx.get(path(key));
      const cutoff = new Date(Date.parse(at) - keepMs).toISOString();
      const hits = [...(row?.hits ?? []).filter((hit) => hit >= cutoff), at].sort().slice(-cap);
      tx.set(path(key), { hits, updatedAt: at });
    }),
    /** Counts the hits since `since` and adds one only when fewer than `max`, in one transaction. True when added. */
    addIfUnder: (key, since, at, max) => firestore.transaction(async (tx) => {
      const row = await tx.get(path(key));
      const kept = row?.hits ?? [];
      if (kept.filter((hit) => hit >= since).length >= max) return false;
      const cutoff = new Date(Date.parse(at) - keepMs).toISOString();
      tx.set(path(key), { hits: [...kept.filter((hit) => hit >= cutoff), at].sort().slice(-cap), updatedAt: at });
      return true;
    }),
  };
}

/**
 * Billing's records (services/billing/billing.js): who pays, each shop's subscription, and each Stripe event claimed
 * once (eventClaims.js). `claim` is create-if-absent in a transaction; a claim older than `holdMs` may be taken over.
 */
export function firestoreBillingStores(firestore) {
  return {
    customers: {
      get: (id) => firestore.get(`billingCustomers/${safe(id)}`),
      set: (id, row) => firestore.set(`billingCustomers/${safe(id)}`, row),
    },
    subscriptions: {
      get: (shopId) => firestore.get(`billingSubscriptions/${safe(shopId)}`),
      set: (shopId, row) => firestore.set(`billingSubscriptions/${safe(shopId)}`, row),
      // Every change to a row goes through here: two events for one shop can be handled at the same moment.
      update: updateIn(firestore, (shopId) => `billingSubscriptions/${safe(shopId)}`),
      async findBySubscriptionId(id) {
        const found = await firestore.query("billingSubscriptions", { where: [["subscriptionId", "==", id]], limit: 1 });
        return found[0]?.data ?? null;
      },
      list: async () => rowsOf(await firestore.query("billingSubscriptions", { limit: 5000 })),
    },
    events: firestoreEventClaims(firestore),
  };
}

export function firestoreEventClaims(firestore, collection = "billingEvents") {
  const path = (eventId) => `${collection}/${safe(eventId)}`;
  return {
    claim: (eventId, { at, holdMs }) => firestore.transaction(async (tx) => {
      const row = await tx.get(path(eventId));
      if (row?.state === "done") return false;
      if (row && Date.parse(at) - Date.parse(row.claimedAt) < holdMs) return false;
      tx.set(path(eventId), { state: "claimed", claimedAt: at, ...(row ? { tookOverFrom: row.claimedAt } : {}) });
      return true;
    }),
    release: (eventId) => firestore.transaction(async (tx) => {
      if ((await tx.get(path(eventId)))?.state === "claimed") tx.remove(path(eventId));
    }),
    mark: (eventId, entry) => firestore.set(path(eventId), { ...entry, state: "done" }),
    seen: async (eventId) => (await firestore.get(path(eventId)))?.state === "done",
  };
}

/** The pay-as-you-sell ledger (services/payments/payAsYouSell.js): a month's record, changed in a transaction. */
export function firestoreFeeLedger(firestore) {
  const month = (shopId, m) => `feeMonths/${safe(`${shopId}_${m}`)}`;
  const payment = (shopId, id) => `feePayments/${safe(`${shopId}_${id}`)}`;
  return {
    get: (shopId, m) => firestore.get(month(shopId, m)),
    update: (shopId, m, fn) => firestore.transaction(async (tx) => {
      const next = fn(await tx.get(month(shopId, m)));
      if (next) tx.set(month(shopId, m), next);
      return next;
    }),
    link: (shopId, paymentId, ref) => firestore.set(payment(shopId, paymentId), { ...ref }),
    find: (shopId, paymentId) => firestore.get(payment(shopId, paymentId)),
  };
}

/** One sign-in for every shop (accounts/accounts.js): who is in each shop's team, and the invites not yet taken. */
export function firestoreAccountStores(firestore) {
  const member = (shopId, email) => `memberships/${safe(`${shopId}_${email}`)}`;
  return {
    memberships: {
      get: (shopId, email) => firestore.get(member(shopId, email)),
      set: (shopId, email, row) => firestore.set(member(shopId, email), row),
      remove: async (shopId, email) => void (await firestore.remove(member(shopId, email))),
      listByShop: async (shopId) => rowsOf(await firestore.query("memberships", { where: [["shopId", "==", shopId]], limit: 1000 })),
      list: async () => rowsOf(await firestore.query("memberships", { limit: 5000 })),
      listByEmail: async (email) => rowsOf(await firestore.query("memberships", { where: [["email", "==", email]], limit: 1000 })),
    },
    invites: {
      get: (id) => firestore.get(`teamInvites/${safe(id)}`),
      set: (id, row) => firestore.set(`teamInvites/${safe(id)}`, row),
      remove: async (id) => void (await firestore.remove(`teamInvites/${safe(id)}`)),
      listByShop: async (shopId) => rowsOf(await firestore.query("teamInvites", { where: [["shopId", "==", shopId]], limit: 1000 })),
      listByEmail: async (email) => rowsOf(await firestore.query("teamInvites", { where: [["email", "==", email]], limit: 1000 })),
    },
  };
}

/** `update(id, fn)` for a store whose rows change by "read it, then write what fn says" (null writes nothing). */
const updateIn = (firestore, path) => (id, fn) => firestore.transaction(async (tx) => {
  const next = fn(await tx.get(path(id)));
  if (next) tx.set(path(id), next);
  return next ?? null;
});

/** "Make changes" asks the press first (control-room/accessRequests.js, plan 19.6). */
export function firestoreAccessRequests(firestore) {
  const path = (id) => `accessRequests/${safe(id)}`;
  return {
    get: (id) => firestore.get(path(id)),
    async create(id, row) {
      if (!(await firestore.create(path(id), row))) throw new Error(`request ${id} already exists`);
    },
    listByShop: async (shopId) => rowsOf(await firestore.query("accessRequests", { where: [["shopId", "==", shopId]], limit: 1000 })),
    update: updateIn(firestore, path),
  };
}

/** Messages to presses (control-room/messages.js, plan 19.14). Never deleted from here: an ended one stays on record. */
export function firestorePressMessages(firestore) {
  return {
    get: (id) => firestore.get(`pressMessages/${safe(id)}`),
    set: (id, row) => firestore.set(`pressMessages/${safe(id)}`, row),
    list: async () => rowsOf(await firestore.query("pressMessages", { limit: 5000 })),
  };
}

/** Rows by id in one collection of the platform's own project. No browser reads or writes any of them. */
function rowStore(firestore, collection) {
  const path = (id) => `${collection}/${safe(id)}`;
  return {
    get: (id) => firestore.get(path(id)),
    list: async () => rowsOf(await firestore.query(collection, { limit: 2000 })),
    create: (id, row) => firestore.create(path(id), row),
    update: updateIn(firestore, path),
    remove: (id) => firestore.remove(path(id)),
  };
}
/** Emails to shops (control-room/letters.js) and the photos in them. */
export const firestoreLetters = (firestore) => rowStore(firestore, "shopLetters");
/** Campaigns, the shops that said yes to being shown, and the people to reach (control-room/marketing.js). */
export const firestoreMarketing = (firestore) => ({ campaigns: rowStore(firestore, "campaigns"), stories: rowStore(firestore, "shopStories"), reach: rowStore(firestore, "peopleToReach") });
/** Reports about a shop (control-room/reports.js) and banks taking a payment back (control-room/disputes.js). */
export const firestoreShopReports = (firestore) => rowStore(firestore, "shopReports");
/** Privacy requests (control-room/privacyDesk.js): the proof that each was answered in time. */
export const firestorePrivacyRequests = (firestore) => rowStore(firestore, "privacyRequests");
/** Products taken off a shop's website (control-room/takeDowns.js). */
export const firestoreTakeDowns = (firestore) => rowStore(firestore, "takeDowns");
/** What Colophon itself spends (control-room/books.js). */
export const firestoreOwnCosts = (firestore) => rowStore(firestore, "ownCosts");
/** What shops ask for (control-room/ideas.js). */
export const firestoreShopIdeas = (firestore) => rowStore(firestore, "shopIdeas");
/** Help pages written in the control room, what owners looked for, and what helped (control-room/helpPages.js). */
export const firestoreHelpPages = (firestore) => ({ pages: rowStore(firestore, "helpPages"), looks: rowStore(firestore, "helpLooks"), votes: rowStore(firestore, "helpVotes") });
export const firestoreBankDisputes = (firestore) => rowStore(firestore, "bankDisputes");
/** What went wrong on the platform's own server (services/errors/errorBook.js). */
export function firestoreErrors(firestore) {
  const path = (id) => `platformErrors/${safe(id)}`;
  return {
    get: (id) => firestore.get(path(id)),
    /** `before`: only those last seen before then, so the quiet ones are never crowded out by newer ones. */
    list: async ({ since, before = null, limit = 200 }) => rowsOf(await firestore.query("platformErrors", { where: [["lastAt", ">=", since], ...(before ? [["lastAt", "<=", before]] : [])], orderBy: [["lastAt", "desc"]], limit })),
    update: updateIn(firestore, path),
    code: (code) => firestore.get(`platformErrorCodes/${safe(code)}`),
    saveCode: (code, row) => firestore.set(`platformErrorCodes/${safe(code)}`, row),
  };
}
/** What Autopilot did, one row a thing (control-room/autopilot.js). */
export function firestoreAutopilot(firestore) {
  const path = (id) => `autopilotActions/${safe(id)}`;
  return {
    get: (id) => firestore.get(path(id)),
    list: async ({ since, limit = 200 }) => rowsOf(await firestore.query("autopilotActions", { where: [["at", ">=", since]], orderBy: [["at", "desc"]], limit })),
    withState: async (states) => rowsOf(await firestore.query("autopilotActions", { where: [["state", "in", states]], limit: 300 })),
    update: updateIn(firestore, path),
  };
}
export function firestoreLetterPhotos(firestore) {
  return { get: (id) => firestore.get(`shopLetterPhotos/${safe(id)}`), set: (id, row) => firestore.set(`shopLetterPhotos/${safe(id)}`, row) };
}

/** A press's data on request (services/export/export.js, plan 19.16): each export made, and the owner's daily lock. */
export function firestoreDataExports(firestore) {
  const path = (id) => `dataExports/${safe(id)}`;
  return {
    get: (id) => firestore.get(path(id)),
    set: (id, row) => firestore.set(path(id), row),
    list: async ({ shopId } = {}) => rowsOf(await firestore.query("dataExports", { ...(shopId ? { where: [["shopId", "==", shopId]] } : {}), limit: 5000 })),
    update: updateIn(firestore, path),
  };
}

/** One small record per shop: the trial tips' (`trialTips`) and the monthly check-up's (`checkups`) own rows. */
export function firestoreShopRecords(firestore, collection) {
  if (!["trialTips", "checkups"].includes(collection)) throw new Error(`there is no shop record called ${collection}`);
  return {
    get: (shopId) => firestore.get(`${collection}/${safe(shopId)}`),
    set: (shopId, row) => firestore.set(`${collection}/${safe(shopId)}`, row),
  };
}
