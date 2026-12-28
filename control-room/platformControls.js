// The owner's controls over the platform itself (code plan 9.4, 9.5, 9.9): the platform settings that change without a
// release, the waitlist and its invites, and the activity log of every control-room action. Platform admins only, the
// same check as the rest of the control room (adminOf).
//
// Clients passed in (fakes.js has pretend ones):
//   settingsStore  the platform's small records (clients/stores.js firestorePlatformState): get(name); set(name, value)
//   env            the service's environment, read by services/settings.js
//   activity       the activity log (clients/stores.js firestoreActivity): record(entry); list({ shopId, limit })
//   waitlist       optional: the waitlist (clients/stores.js firestoreWaitlist): list() -> rows
//   invites        optional: waitlist/invites.js createInvites(...)
//   signups        optional: shops in the making (signup stores): list() -> rows
//   project        optional: the platform's Google project, for the Secret Manager link on the Launch page
//   keyEnv         optional: where the keys are read (the walkthrough passes pretend ones); default env
//   shopMaking     optional: whether Create my shop can make a press's Google project here (false on the hosted server
//                  until its Google access is connected)
import { EDITABLE, SETTINGS_RECORD, editableValues, liveSettings, platformSettings, savedSettingsProblems, withoutRetired } from "../services/settings.js";
import { ControlError, adminOf, noteOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { EMAIL_SETTING } from "../services/email/index.js";
import { RECEIPT_MAIL_SETTING } from "../services/receipts/index.js";
import { BANK_FEED_SETTING } from "../services/bankfeed/config.js";
import { TEXTS_SETTING } from "../services/texts/config.js";
import { GITHUB_START_SECRETS } from "../services/release-runner/githubRuns.js";
import { JOURNEYS, launchChecks } from "./launch.js";
import { LIVE_PAYMENT_SECRETS, PAYMENTS_SECRETS } from "../services/payments/index.js";
import { BILLING_SECRETS } from "../services/billing/index.js";
import { WAIT_FOR_A_PERSON_MS } from "../signup/shopMaker.js";

/**
 * The keys the Launch page checks, in the order to add them. Their names come from their own services; the page gets
 * only whether each is there, never a value.
 */
const LAUNCH_KEYS = Object.freeze([
  { id: "stripe", label: "Stripe test key", key: PAYMENTS_SECRETS[0], getIt: "https://dashboard.stripe.com/test/apikeys",
    gives: "Plans, cards on file and presses connecting Stripe." },
  { id: "connect-events", label: "Stripe events secret (presses' payments)", key: PAYMENTS_SECRETS[1], events: "/api/payments/stripe/events",
    gives: "Tells the platform when a press's Stripe account or payment changes." },
  { id: "billing-events", label: "Stripe events secret (plans)", key: BILLING_SECRETS[0], events: "/api/billing/events",
    gives: "Tells the platform when a plan is paid, fails or ends." },
  { id: "email", label: "Email through Google", setting: EMAIL_SETTING, getIt: "https://admin.google.com/ac/owl/domainwidedelegation",
    gives: "Sign-in codes, receipts and every email to presses, from your Google Workspace mailbox." },
  { id: "receipt-mail", label: "Receipts by email (beta)", optional: true, setting: RECEIPT_MAIL_SETTING, getIt: "https://admin.google.com/ac/owl/domainwidedelegation",
    gives: "Shops forward receipts to their own address and check them in Bookkeeping. Optional: shops see \"Opening soon\" until it is on." },
  { id: "bank-feed", label: "Bank feed add-on (beta)", optional: true, setting: BANK_FEED_SETTING, getIt: "https://dashboard.plaid.com/developers/keys",
    gives: "Shops add the bank feed to their plan and connect their bank through Plaid. Optional: shops see \"Opening soon\" until it is on." },
  { id: "texts", label: "Text-message reminders", optional: true, setting: TEXTS_SETTING, getIt: "https://console.twilio.com/",
    gives: "Services shops send booking reminders by text, billed to each shop at cost. Optional: shops see \"Opening soon\" until it is on." },
  { id: "start-now", label: "Start updates at once", optional: true, key: GITHUB_START_SECRETS[0], getIt: "https://github.com/settings/personal-access-tokens/new",
    gives: "The buttons on Updates start in seconds. Without it GitHub picks them up a few times a day." },
]);

/** Where Support's saved replies live in the platform's records, and how many are kept. */
export const SAVED_REPLIES = "savedReplies";
const MAX_SAVED_REPLIES = 40;
export const TODAY_NOTES = "todayNotes";
const MAX_TODAY_NOTES = 200;


const reasonOf = noteOf;

export function createPlatformControls({ admins, settingsStore, env = process.env, activity, waitlist, invites, signups, project = null, testShops = async () => [], shopMaking = true, keyEnv = env, openShops = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  const record = async (entry) => (activity ? activity.record(activityEntry({ at: at(), ...entry })) : null);

  const controls = {
    /** The editable settings: what each is now, what the environment alone says, and the words for the page. */
    async settings(claims) {
      adminOf(claims, admins, now().getTime());
      const saved = await settingsStore.get(SETTINGS_RECORD);
      const current = await liveSettings({ env, store: settingsStore });
      return {
        fields: Object.entries(EDITABLE).filter(([, field]) => !field.hidden).map(([path, field]) => ({ path, ...field })),
        values: editableValues(current),
        defaults: editableValues(platformSettings(env)),
        changed: Object.keys(withoutRetired(saved?.values)),
        updatedAt: saved?.updatedAt ?? null,
        updatedBy: saved?.updatedBy ?? null,
      };
    },

    /**
     * Saves changed settings ({ path: value }), with a reason. A value equal to what the environment says is dropped,
     * so the saved record only holds real changes; `reset: [path]` drops a change. Each changed value is logged.
     */
    async saveSettings(claims, { values = {}, reset = [], reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      if (!Array.isArray(reset) || reset.some((path) => !EDITABLE[path])) throw new ControlError(400, "Only settings on this page can be reset.");
      const problems = savedSettingsProblems(values);
      if (problems.length) throw new ControlError(400, `Nothing was saved: ${problems.join("; ")}.`);
      const defaults = editableValues(platformSettings(env));
      const saved = await settingsStore.get(SETTINGS_RECORD);
      const before = editableValues(await liveSettings({ env, store: settingsStore }));
      const next = withoutRetired(saved?.values);
      for (const path of reset) delete next[path];
      for (const [path, value] of Object.entries(values)) {
        if (value === defaults[path]) delete next[path];
        else next[path] = value;
      }
      const liveMode = env.BILLING_MODE === "live";
      const opening = values.signupOpen === true || (values.signupOpen === undefined && reset.includes("signupOpen") && defaults.signupOpen);
      if (liveMode && !before.signupOpen && !opening) next.signupOpen = false;
      const after = editableValues(await liveSettings({ env, store: { get: async () => ({
        values: next, approvedSignupProject: env.PLATFORM_PROJECT,
      }) } }));
      if (after["payAsYouSell.on"] && after["payAsYouSell.basisPoints"] < 1) throw new ControlError(400, "Nothing was saved: set the share of each website sale before turning on pay as you sell.");
      if (liveMode && opening && (!project || env.PLATFORM_PROJECT !== project)) throw new ControlError(409, "Review Launch before opening registration. Missing deployment project.");
      // Enforce the same checks for the Settings form and the Launch page, including resets.
      if (env.BILLING_MODE === "live" && !before.signupOpen && after.signupOpen) {
        const readiness = await controls.launch(claims);
        const pending = launchChecks({ ...readiness, servicesOpen: after.servicesShops }, await testShops(claims))
          .filter(check => !check.ready && check.id !== "signup");
        if (pending.length) throw new ControlError(409, "Review Launch before opening registration. " + pending.map(c => c.label).join(", "));
      }
      const changes = Object.keys(EDITABLE).filter((path) => before[path] !== after[path]).map((path) => ({ path, from: before[path], to: after[path] }));
      if (!changes.length) return { changed: [], values: after };
      await settingsStore.set(SETTINGS_RECORD, { values: next, updatedAt: at(), updatedBy: by,
        ...(liveMode && after.signupOpen ? { approvedSignupProject: project } : {}),
      });
      await record({ by, what: "settings-changed", detail: { changes, reason: why } });
      return { changed: changes, values: after };
    },

    /**
     * The Launch page: what the platform needs before a press can sign up, each key there or not (never its value), the
     * sign-up switch, and the addresses the walkthrough opens.
     */
    async launch(claims) {
      adminOf(claims, admins, now().getTime());
      const current = await liveSettings({ env, store: settingsStore });
      const platformUrl = current.platformUrl;
      const production = env.BILLING_MODE === "live";
      const evidence = production ? await settingsStore.get("launchEvidence") : null;
      // Only dated review references for this project and deployed revision may leave the server.
      const reviews = {};
      const journeys = {};
      if (production && project && env.K_REVISION && evidence?.project === project && evidence.revision === env.K_REVISION) {
        for (const { id } of JOURNEYS) {
          const item = evidence.journeys?.cases?.[id];
          if (item?.passed !== true || typeof item.reference !== "string" || !/^[a-zA-Z0-9_-]{1,60}$/.test(item.reference)) continue;
          const time = Date.parse(item.verifiedAt);
          if (typeof item.verifiedAt !== "string" || !Number.isFinite(time) || time > now().getTime()) continue;
          const { testers, independent, withinHour } = item;
          if (![testers, independent, withinHour].every(n => Number.isSafeInteger(n) && n >= 0)
            || !testers || independent > testers || withinHour > testers) continue;
          journeys[id] = { reference: item.reference, verifiedAt: new Date(time).toISOString(), testers, independent, withinHour };
        }
        for (const id of ["transactions", "journeys", "recovery", "reviews", "monitoring", "owner"]) {
          const item = evidence[id];
          const time = Date.parse(item?.verifiedAt);
          if (typeof item?.reference !== "string" || typeof item.verifiedAt !== "string") continue;
          if (!Number.isFinite(time) || time > now().getTime() || !/^[a-zA-Z0-9_-]{1,60}$/.test(item?.reference ?? "")) continue;
          if (id === "monitoring" && !(time - Date.parse(item.startedAt) >= 7 * 86400000 && item.criticalIncidents === 0)) continue;
          if (id === "journeys" && Object.values(journeys).some(row => Date.parse(row.verifiedAt) > time)) continue;
          if (id === "owner" && Object.values(reviews).some(row => Date.parse(row.verifiedAt) > time)) continue;
          reviews[id] = { verifiedAt: new Date(time).toISOString(), reference: item.reference };
        }
      }
      return {
        project,
        platformUrl,
        checkedAt: at(), mode: production ? "live" : "test", revision: env.K_REVISION ?? null, reviews, journeys,
        servicesOpen: current.servicesShops === true, countries: current.openCountries,
        livePayments: production && LIVE_PAYMENT_SECRETS.every(({ env: name }) => Boolean(keyEnv[name]?.trim()))
          && Boolean(keyEnv[BILLING_SECRETS[0].env]?.trim()),
        signupOpen: current.signupOpen === true,
        invites: Boolean(invites),
        shopMaking: shopMaking === true,
        keys: [...LAUNCH_KEYS.map(({ id, label, key, setting, getIt, events, gives, optional }) => ({
          id, label, gives, ...(optional ? { optional: true } : {}),
          ...(setting
            ? { secret: null, setting: `${setting.env}: "${setting.value}"`, ready: String(keyEnv[setting.env] ?? "").trim().toLowerCase() === setting.value }
            : { secret: key.secret, ready: String(keyEnv[key.env] ?? "").trim() !== "" }),
          getIt: getIt ?? null, events: events ? `${platformUrl}${events}` : null,
        })), ...(openShops ? [await openShops().then(({ project: at, ready }) => ({
          // A permission in Google, not a key: one yes from the owner, given outside this room on purpose.
          id: "open-shops", label: "Open a shop's admin from here", optional: true, secret: null, ready: ready === true, project: at, getIt: null, events: null,
          gives: "Look inside a shop's admin to help, or change it once its owner says yes.",
        }))] : [])],
      };
    },

    /** The waitlist, newest first, each marked invited or not, with the shops in the making. */
    async waitlist(claims) {
      adminOf(claims, admins, now().getTime());
      const rows = waitlist ? await waitlist.list() : [];
      const people = [];
      for (const row of rows) {
        people.push({
          email: row.email, name: row.name ?? "", press: row.press ?? "", plan: row.plan ?? "unsure",
          joinedAt: row.firstSignedUpAt ?? row.at ?? null,
          invited: invites ? await invites.isInvited(row.email) : false,
        });
      }
      people.sort((a, b) => String(b.joinedAt ?? "").localeCompare(String(a.joinedAt ?? "")));
      // Shops being made, and ready shops whose plan change (an app added or dropped) has stopped (signup/shopMaker.js).
      const signupRows = signups ? await signups.list() : [];
      // A shop whose new web address Google is still securing waits calmly (`waitingSince`); a person is told after a day.
      const making = signupRows.filter((row) => row.status !== "ready").map(({ shopId, pressName, ownerEmail, status, message, canRetry, createdAt, waitingSince }) => ({
        shopId, pressName, ownerEmail, status, message: message ?? null, canRetry: canRetry === true, createdAt,
        waitingSince: status === "waiting" && waitingSince ? waitingSince : null,
        waitedTooLong: status === "waiting" && Boolean(waitingSince) && now().getTime() - Date.parse(waitingSince) >= WAIT_FOR_A_PERSON_MS,
      }));
      const planStops = signupRows.filter((row) => row.status === "ready" && row.planSync).map(({ shopId, pressName, ownerEmail, planSync, createdAt }) => ({
        shopId, pressName, ownerEmail, status: "plan-change-stopped", createdAt, canRetry: planSync.needsHelp === true,
        message: `Moving to the ${planSync.plan} plan stopped at step ${planSync.failedStep ?? "?"}${planSync.needsHelp ? " and needs you" : `, tried ${planSync.tries} time${planSync.tries === 1 ? "" : "s"}`}: ${planSync.error ?? "no reason given"}`,
      }));
      return {
        waiting: people.filter((p) => !p.invited).length,
        people,
        inTheMaking: [...making, ...planStops],
      };
    },

    /** Invites one address from the waitlist (or any address). A repeat sends nothing new. */
    async invite(claims, { email } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!invites) throw new ControlError(503, "Invites aren't set up here, so nobody was invited.");
      let result;
      try {
        result = await invites.invite({ by, to: email });
      } catch (error) {
        if (error?.status === 400) throw new ControlError(400, error.message);
        throw error;
      }
      if (result.sent) await record({ by, what: "waitlist-invite", detail: { email: result.email } });
      return result;
    },

    /**
     * Try again for a shop whose making stopped (the shop maker's sweep picks it up). Unlike the press's own button,
     * this also restarts a stop that needed a person, once the person (you) has fixed what stopped it, and a stopped
     * plan change on a ready shop. Logged.
     */
    async retry(claims, { shopId, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      const row = signups && typeof shopId === "string" ? await signups.get(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop being made with that id.");
      // A ready shop whose plan change stopped: the next sweep tries the change again at once.
      if (row.status === "ready" && row.planSync) {
        await signups.set(shopId, { ...row, planSync: null });
        await record({ by, what: "plan-change-retry", shopId, detail: { reason: why, plan: row.planSync.plan, step: row.planSync.failedStep ?? null } });
        return { shopId, status: "ready", changed: true };
      }
      if (["ready", "queued", "making"].includes(row.status)) return { shopId, status: row.status, changed: false };
      await signups.set(shopId, { ...row, status: "queued", message: null, canRetry: false, nextTryAt: null, attempts: 0 });
      await record({ by, what: "signup-retry", shopId, detail: { reason: why, was: row.status } });
      return { shopId, status: "queued", changed: true };
    },

    /** Saved replies for Support (Inbox): a short name and the words, kept in the platform's own records. */
    async savedReplies(claims) {
      adminOf(claims, admins, now().getTime());
      return { replies: (await settingsStore.get(SAVED_REPLIES))?.replies ?? [] };
    },

    /**
     * Replaces the saved replies with `replies` (the page sends the whole list after an add or a delete). Each keeps a
     * name of at most 60 characters and words of at most 5,000; empty ones are dropped, and at most 40 are kept. Logged.
     */
    async saveReplies(claims, { replies } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!Array.isArray(replies)) throw new ControlError(400, "Send the list of saved replies.");
      const clean = replies
        .map((r) => ({ name: String(r?.name ?? "").trim().slice(0, 60), body: String(r?.body ?? "").trim().slice(0, 5000) }))
        .filter((r) => r.name && r.body)
        .slice(0, MAX_SAVED_REPLIES);
      await settingsStore.set(SAVED_REPLIES, { replies: clean, updatedAt: at(), updatedBy: by });
      await record({ by, what: "saved-replies", detail: { count: clean.length } });
      return { replies: clean };
    },

    /** Notes on Today's lines ("called them, waiting"), keyed by the line: { key: { words, at, by } }. */
    async todayNotes(claims) {
      adminOf(claims, admins, now().getTime());
      return { notes: (await settingsStore.get(TODAY_NOTES))?.notes ?? {} };
    },

    /**
     * Sets or clears (empty words) the note on one Today line. The key is the line's kind and shop (the page builds it).
     * Words up to 200 characters; at most 200 notes are kept, the oldest dropped first. Logged without the words.
     */
    async setTodayNote(claims, { key, words } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (typeof key !== "string" || !key.trim() || key.length > 200) throw new ControlError(400, "Say which line the note is for.");
      const text = String(words ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
      const notes = { ...((await settingsStore.get(TODAY_NOTES))?.notes ?? {}) };
      if (text) notes[key] = { words: text, at: at(), by };
      else delete notes[key];
      const kept = Object.fromEntries(Object.entries(notes).sort(([, a], [, b]) => (a.at < b.at ? 1 : -1)).slice(0, MAX_TODAY_NOTES));
      await settingsStore.set(TODAY_NOTES, { notes: kept, updatedAt: at(), updatedBy: by });
      await record({ by, what: "today-note", detail: { key, cleared: !text } });
      return { notes: kept };
    },

    /** The activity log, newest first; supports filtering by shopId, admin (`by`), action (`what`), and `since` ISO date. Read only. */
    async activity(claims, { shopId, by, what, since, limit = 200 } = {}) {
      adminOf(claims, admins, now().getTime());
      if (!activity) return { entries: [] };
      const n = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 1000) : 200;
      let entries = await activity.list({ shopId: typeof shopId === "string" && shopId ? shopId : null, limit: n });
      const who = typeof by === "string" ? by.trim().toLowerCase() : "";
      const action = typeof what === "string" ? what.trim().toLowerCase() : "";
      const sinceMs = typeof since === "string" && since ? Date.parse(since) : NaN;
      if (who) entries = entries.filter((e) => String(e.by ?? "").toLowerCase().includes(who));
      if (action) entries = entries.filter((e) => String(e.what ?? "").toLowerCase().includes(action));
      if (Number.isFinite(sinceMs)) entries = entries.filter((e) => Date.parse(e.at ?? "") >= sinceMs);
      return { entries };
    },
  };
  return controls;
}

export function platformRoutes(controls) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/settings": (claims) => controls.settings(claims),
    "GET /api/control/launch": (claims) => controls.launch(claims),
    "POST /api/control/settings": (claims, request) => controls.saveSettings(claims, body(request)),
    "GET /api/control/waitlist": (claims) => controls.waitlist(claims),
    "POST /api/control/invite": (claims, request) => controls.invite(claims, body(request)),
    "POST /api/control/retry": (claims, request) => controls.retry(claims, body(request)),
    "POST /api/control/activity": (claims, request) => controls.activity(claims, body(request)),
    "GET /api/control/saved-replies": (claims) => controls.savedReplies(claims),
    "POST /api/control/saved-replies": (claims, request) => controls.saveReplies(claims, body(request)),
    "GET /api/control/today-notes": (claims) => controls.todayNotes(claims),
    "POST /api/control/today-note": (claims, request) => controls.setTodayNote(claims, body(request)),
  };
}
