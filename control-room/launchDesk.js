// Signing off the launch from the control room (28 December 2026). The Launch page always read the sign-offs; writing
// one meant opening the database. Now the owner records each review here: what shows it was done, and (for a tried
// journey) how the testers got on. Every rule for what counts is launchEvidence.js, the same one the page reads with.
//
//   POST /api/control/launch/sign-off   { revision, id, reference, startedOn?, calm? }   one of SIGN_OFFS; signed at this moment
//   POST /api/control/launch/journey    { revision, id, reference, on, testers, independent, withinHour }
//   POST /api/control/launch/take-back  { revision, id }  or  { revision, journey }
//   POST /api/control/launch/test-card  { key }        the public test card key, put on every test shop
//
// A sign-off is a person's word that a review happened: nothing here does the review, and nothing here opens sign-up.
// It counts for the version that is live, in the project that takes real payments; a new version starts again, and the
// last one's sign-offs are kept beside it (`previous`). Only the owner, each asked first on the page and written in the
// activity log.
import { isDeepStrictEqual } from "node:util";
import { ControlError, requireRole } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { JOURNEYS, journeyReport } from "./launch.js";
import { CALM_DAYS, EVIDENCE, SIGN_OFFS, TEST_CARD, evidenceFor, referenceOf } from "./launchEvidence.js";
import { accountInKey } from "../services/payments/config.js";
import { profileProblems } from "../profile/profile.js";

const DAY = 86_400_000;
const whole = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000;

/**
 * `state` is the platform's small records (get, change), `env` the server's own settings (which version, which payments),
 * `project` this platform's project, `testAccount` the Stripe account its own test key is for (services/payments platformTestAccount), `recordsFor(shopId)` a shop's record in the shared
 * system (null without one).
 */
export function createLaunchDesk({ admins, state, registry, recordsFor = async () => null, activity, env = {}, testAccount = null, project = null, now = () => new Date() }) {
  const record = async (entry) => (activity ? activity.record(activityEntry({ at: now().toISOString(), ...entry })) : null);

  // Only the owner's own role: a helper let in with a smaller one can read this page and sign nothing.
  const owner = (claims) => requireRole(claims, admins, ["super-admin"], now().getTime()).email;

  /**
   * The version being signed, or plain words for why nothing can be signed yet. `seen` is the version the page showed: every
   * deploy is a new one, so a page left open must not sign for a version nobody has looked at.
   */
  function version(seen) {
    if (env.BILLING_MODE !== "live") throw new ControlError(409, "Colophon still takes practice payments. Sign this off once it takes real ones, because it counts for that version.");
    if (!project || !env.K_REVISION) throw new ControlError(409, "This version of Colophon can’t be told apart from the last one, so nothing was signed.");
    if (seen !== env.K_REVISION) throw new ControlError(409, "Colophon was updated since you opened this page. Refresh it and look again before you sign.");
    return { project, revision: env.K_REVISION };
  }

  /** Changes this version's sign-offs. The first one on a new version starts a clean page and keeps the last version's. */
  async function change(seen, fn) {
    const at = version(seen);
    const nowMs = now().getTime();
    let refused = null;
    await state.change(EVIDENCE, (kept) => {
      const same = kept?.project === at.project && kept?.revision === at.revision;
      const { previous: _older, ...last } = kept ?? {};
      const page = same ? structuredClone(kept) : { ...at, ...(kept ? { previous: last } : {}) };
      refused = null;
      try { return fn(page, evidenceFor(page, { ...at, nowMs }), nowMs); } catch (error) { refused = error; return null; }
    });
    if (refused) throw refused;
    return at;
  }

  const shown = (words) => {
    const reference = referenceOf(words);
    if (!reference) throw new ControlError(400, "Say in a few words what shows it was done, like Refund check 3 January.");
    return reference;
  };

  return {
    /** Writes down that one review is done. */
    async signOff(claims, { id, reference, startedOn, calm, revision } = {}) {
      const by = owner(claims);
      if (!SIGN_OFFS.includes(id)) throw new ControlError(400, "Choose something on the list to sign off.");
      const shows = shown(reference);
      const at = await change(revision, (page, counts, nowMs) => {
        const entry = { reference: shows, verifiedAt: new Date(nowMs).toISOString(), by };
        if (id === "monitoring") {
          const from = /^\d{4}-\d{2}-\d{2}$/.test(startedOn ?? "") ? Date.parse(`${startedOn}T00:00:00Z`) : NaN;
          if (!Number.isFinite(from)) throw new ControlError(400, "Choose the day the calm week started.");
          if (nowMs - from < CALM_DAYS * DAY) throw new ControlError(400, "That isn’t seven full days yet.");
          if (calm !== true) throw new ControlError(400, "This one is for a week with no serious trouble. Tick that there was none.");
          Object.assign(entry, { startedAt: new Date(from).toISOString(), criticalIncidents: 0 });
        }
        if (id === "journeys") {
          const report = journeyReport({ journeys: counts.journeys });
          if (report.passed < report.rows.length) throw new ControlError(409, `${report.passed} of the ${report.rows.length} kinds of shop have been tried so far. Write the others down first.`);
          if (!report.ready) throw new ControlError(409, "Nine in ten testers have to reach their shop alone, and eight in ten make a test sale within an hour. They aren’t there yet.");
        }
        if (id === "owner") {
          const waiting = SIGN_OFFS.filter((other) => other !== "owner" && !counts.reviews[other]);
          if (waiting.length) throw new ControlError(409, `Your go-ahead comes last. ${waiting.length === 1 ? "One other thing is" : `${waiting.length} other things are`} still to be signed off.`);
        }
        const next = { ...page, [id]: { ...(id === "journeys" ? { cases: page.journeys?.cases ?? {} } : {}), ...entry } };
        // Your go-ahead was given on what stood then: anything signed again after it asks for it again.
        if (id !== "owner") delete next.owner;
        return next;
      });
      await record({ by, what: "launch-signed", detail: { id, reference: shows, revision: at.revision } });
      return { id, reference: shows, revision: at.revision };
    },

    /** Writes down one kind of shop that was tried start to finish, and how its testers got on. */
    async journey(claims, { id, reference, on, testers, independent, withinHour, revision } = {}) {
      const by = owner(claims);
      if (!JOURNEYS.some((row) => row.id === id)) throw new ControlError(400, "Choose which kind of shop was tried.");
      const shows = shown(reference);
      if (![testers, independent, withinHour].every(whole) || testers < 1) throw new ControlError(400, "Say how many people tried it: at least one.");
      if (independent > testers || withinHour > testers) throw new ControlError(400, "No more people can finish than tried it.");
      const at = await change(revision, (page, _counts, nowMs) => {
        const day = /^\d{4}-\d{2}-\d{2}$/.test(on ?? "") ? Date.parse(`${on}T12:00:00Z`) : NaN;
        if (!Number.isFinite(day) || day > nowMs + DAY) throw new ControlError(400, "Choose the day it was tried, today or earlier.");
        const entry = { passed: true, reference: shows, verifiedAt: new Date(Math.min(day, nowMs)).toISOString(), testers, independent, withinHour, by };
        const next = { ...page, journeys: { cases: { ...page.journeys?.cases, [id]: entry } } };
        // The numbers changed, so the sign-off made on the old ones, and the go-ahead after it, are asked for again.
        delete next.owner;
        return next;
      });
      await record({ by, what: "launch-tried", detail: { id, reference: shows, testers, independent, withinHour, revision: at.revision } });
      return { id, reference: shows };
    },

    /** Takes one sign-off or tried journey back. Your go-ahead goes with it, because it rested on it. */
    async takeBack(claims, { id, journey, revision } = {}) {
      const by = owner(claims);
      const one = JOURNEYS.some((row) => row.id === journey) ? journey : null;
      if (!one && !SIGN_OFFS.includes(id)) throw new ControlError(400, "Choose something on the list to take back.");
      const at = await change(revision, (page) => {
        const there = one ? page.journeys?.cases?.[one] : page[id]?.verifiedAt;
        if (!there) throw new ControlError(409, "That isn’t signed off, so there’s nothing to take back.");
        const next = structuredClone(page);
        if (one) { delete next.journeys.cases[one]; next.journeys = { cases: next.journeys.cases }; }
        else if (id === "journeys") next.journeys = { cases: next.journeys.cases ?? {} };
        else delete next[id];
        delete next.owner;
        return next;
      });
      await record({ by, what: "launch-taken-back", detail: { id: one ?? id, revision: at.revision } });
      return { id: one ?? id };
    },

    /**
     * Stripe's public test key, so the test shops can take a practice card. It is public by design (every checkout page
     * shows it) and can't move money; a real one or a secret one is refused. Kept in `platformState`, where "Make the
     * test shop" reads it (setup/make-test-shop.js), and put on every test shop now. Safe to press again.
     */
    async testCard(claims, { key } = {}) {
      const by = owner(claims);
      const given = String(key ?? "").trim();
      if (/^(sk|rk|whsec)_/.test(given)) throw new ControlError(400, "That’s a secret key. Don’t paste it anywhere but the secret store. The one for here starts with pk_test_.");
      if (/^pk_live_/.test(given)) throw new ControlError(400, "That’s the key for real payments. The test shops need the one that starts with pk_test_.");
      if (!/^pk_test_[A-Za-z0-9]{10,200}$/.test(given)) throw new ControlError(400, "That doesn’t look like Stripe’s test key. It starts with pk_test_.");
      // Stripe writes the account into both of its keys, so a key from another Stripe account shows before a card fails.
      if (testAccount && accountInKey(given) && testAccount !== accountInKey(given)) throw new ControlError(400, "That key belongs to another Stripe account. Copy the one from the account Colophon uses, in test mode.");
      await state.change(TEST_CARD, () => ({ key: given, by, at: now().toISOString() }));
      const done = [];
      const later = [];
      for (const row of await registry.listShops()) {
        if (row.testShop !== true) continue;
        const name = row.pressName ?? row.shopId;
        const profile = await registry.getProfile(row.shopId);
        const payments = profile?.payments;
        if (row.testMode !== true || payments?.provider !== "stripe" || payments.mode !== "platform" || !payments.stripe?.accountId) { later.push(name); continue; }
        const withKey = (from) => ({ ...from, payments: { ...from.payments, stripe: { ...from.payments.stripe, testPublishableKey: given } } });
        const next = withKey(profile);
        if (profileProblems(next).length) { later.push(name); continue; }
        const records = await recordsFor(row.shopId);
        const shared = records ? await records.get(row.shopId) : null;
        if (shared?.profile && !isDeepStrictEqual(shared.profile, withKey(shared.profile))) await records.set(row.shopId, { profile: withKey(shared.profile) }, { fields: ["profile"] });
        // Last: this copy is the one that says the key is in (controlRoom.js cardKey), so a press cut short is asked for again.
        if (!isDeepStrictEqual(profile, next)) await registry.saveProfile(row.shopId, next);
        done.push(name);
      }
      await record({ by, what: "test-card-key", detail: { shops: done.length, waiting: later.length } });
      return { done, later };
    },
  };
}

export function launchDeskRoutes(desk) {
  const post = (path, name) => [`POST /api/control/launch/${path}`, (claims, request) => desk[name](claims, request.body && typeof request.body === "object" ? request.body : {})];
  return Object.fromEntries([post("sign-off", "signOff"), post("journey", "journey"), post("take-back", "takeBack"), post("test-card", "testCard")]);
}
