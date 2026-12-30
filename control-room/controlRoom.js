import { checkPaymentMarkers } from "../services/health/paidNoOrder.js";
import { salesOf } from "./sales.js";
import { CHECKS, cardPaymentsWaiting } from "../release-check/checks.js";
import { regionalReview } from "./region.js";
// The control room (code plan 2.8): the platform's own admin. It lists every shop with its plan, release version and
// health, and lets a platform admin "act as this shop" for support, logging every use first.
//
// Only platform admins get in: a confirmed email on the PLATFORM_ADMIN_EMAILS list (none by default, so nobody is an
// admin by accident), signed in with two steps in the last 12 hours (plan 9.1).
//
// Clients passed in (setup/fakes.js and fakes.js have pretend ones):
//   registry      listShops(); getShop(shopId); getProfile(shopId); saveProfile(shopId, profile);
//                 readReleaseChecks(shopId) -> runs, oldest first; recordEvent(shopId, entry)
//   auditLog      ready(shopId); write(shopId, id, entry): the shop's own audit log
//   profileFiles  read(shopId); write(shopId, text): the shop's /shop-profile.js as the platform keeps it
//   publish       (shopId) -> { apps }: puts the saved /shop-profile.js live (profilePublisher below)
//   shopAccess    supportSignIn(shopId, { by, reason, minutes, mode }) -> { url }: a short sign-in to the shop's admin for
//                 support (supportAccess.js; the shop copy shows a banner and treats it as staff until it ends).
//                 removeTwoStep(shopId, email) -> { found, removed }: two-step sign-in off for one person (22.11)
//   repairs       optional: the repair queue (repairs.js): open(shopId), list({ status }), markFixed(id, { by, note })
//   selfCheck     optional: the self-checks (selfChecks.js): check(shopId, { why }), run after every change here
//   shopData      optional: a shop's own database, get(shopId, path) / set(shopId, path, data) (clients/shop.js);
//                 needed to close a shop (closure.js)
//   envFiles, deploy, build, email, squareAccount   optional: the emergency payments switch (emergencyPayments.js);
//                 without envFiles, deploy and email it refuses. envFiles and deploy also finish a press's switch
//                 between Stripe and Square (providerSwitch.js); without them it waits, shown on the shop
//   stripePublishableKeys optional: the platform's Stripe publishable keys, for a shop switching to Stripe
//   breaches      optional: the breach register (breaches.js createBreachRegister)
//   people        optional: controlRoomPeople() (people.js): the privacy contact shown with the register
//   newsletters   optional: the newsletter pause (services/email/reputation.js): resume(shopId, { by, reason })
//   settings      optional: () -> the live platform settings (services/settings.js liveSettings), for Today's income
//   supportStore, recoveryStore, signups   optional: list({ status }) / list(): what's waiting, for Today (9.2)
//   platformState optional: the platform's small records (clients/stores.js firestorePlatformState)
//   feeDefaults   the platform's default per-order fee (services/payments/fees.js readFeeSettings), shown with a shop's fee
//   activity      optional: the activity log (activity.js, plan 9.9): record(entry); every logged action goes there too
//   accessRequests optional: support-access requests (accessRequests.js createAccessRequests, plan 19.6). "Make
//                 changes" asks the press first and opens only on their yes; without it, "Make changes" is refused
//   delivery      optional: (shopId) -> the last 7 days' payment events and emails (delivery.js deliveryReader, plan
//                 19.12), shown on the shop's record and in its health
import { setupSummary } from "./setupPresses.js";
import { sellsFacts, sellsLine } from "./shopSells.js";
import { sellsOf } from "../shared/sells/sells.js";
import { testShopDocs } from "../setup/test-catalogue.js";
import { testStudioDocs, testStudioStart } from "../setup/test-studio-data.js";
import { writeTestSamples } from "../setup/test-sample-data.js";
import { SAMPLE_PLAN_DOC, SAMPLE_STATUS_DOC, testShopPlanDocument, testShopStatusDocument } from "../services/billing/sampleBilling.js";
import { testShopKind, testShopServices, testShopWords } from "../setup/testShopPlace.js";
import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import { PLANS } from "../setup/steps.js";
import { SETTINGS_DOC, isPaused, pausedSettings, restoredSettings, shopEnded } from "./closure.js";
import { PAYMENT_ROUTES, emergencyPayments } from "./emergencyPayments.js";
import { providerSwitch, switchWaiting } from "./providerSwitch.js";
import { activityEntry } from "./activity.js";
import { MAX_SNOOZE_DAYS, SNOOZABLE, SNOOZE_DAYS, payoutsPaused, todaySummary } from "./today.js";
import { MAX_BASIS_POINTS, NO_FEE, feeForShop } from "../services/payments/fees.js";
import { dateText } from "../services/billing/billing.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";
import { platformWords } from "../services/email/index.js";
import { withIdentity } from "../services/email/templates.js";
import { isPlan, planPrice } from "../services/billing/plans.js";
import { platformSettings } from "../services/settings.js";
import { editVisit } from "./accessRequests.js";
import { deliveryReasons } from "./delivery.js";
import { TEST_SHOP_SCENARIOS, applyTestShopScenario } from "../services/test-shops/scenarios.js";
import { buildTestShopEmailPreviews } from "../services/test-shops/emailPreviews.js";
import { diagnoseShopOpening } from "../setup/openingDoctor.js";
import { createOpeningRescue } from "./openingRescue.js";
import { diagnoseDomainSetup } from "../services/domains/diagnostics.js";
import { DRILL_REQUEST } from "../services/health/drillRequest.js";
import { deadlineAt, isNotificationOverdue } from "./breaches.js";
import { computeShopHealthScore } from "./healthScore.js";
import { createIncident, markTold, readIncidents, updateIncident } from "./incidents.js";
import { readRingOverrides, saveShopRing, summarizeFleet } from "./fleetRelease.js";

/** Why a shop in the shared system has no ring: every shop there runs the same copy, updated together after the test shops. */
const SHARED_RING_WORDS = "This shop is on the shared system, where every shop gets each update together, right after the test shops pass. Rings only hold back shops with a project of their own.";
import { computeRevenueIntel } from "./revenueMetrics.js";
import { runBulk } from "./bulkActions.js";
import { summarizeDomainsFleet } from "./domainsFleet.js";
import { waitsFor } from "./ui/addressWords.js";
import { summarizeBackupRadar } from "./backupRadar.js";
import { summarizeDeliverability } from "./deliverabilityDesk.js";
import { summarizePricingAudit } from "./pricingAudit.js";
import { agreementProof } from "../terms/agreeing.js";
import { clearFlag } from "./bannedScan.js";
import { gapWords, protectionSummary } from "./protection.js";

const CARD_PROVIDERS = new Set(["stripe", "square"]);

export const ACT_AS_MINUTES = 30;
/**
 * The email this press would get a few days before its trial ends, in the language its emails go in (shopMailLanguage),
 * with its own plan, price and day: the control room's sample, so a question about wording is answered without waiting
 * for a real one. Nothing is sent. { kind, language, subject, text }.
 */
export function emailSample(row, settings, today) {
  const plan = isPlan(row.billing?.plan) ? row.billing.plan : "both";
  const price = planPrice(plan, settings, row.billing?.currency ?? row.currency);
  const language = shopMailLanguage(row);
  const pressName = row.pressName || row.shopId;
  const data = {
    pressName, planName: price.name, price: price.priceText, hasCard: row.billing?.hasCard === true,
    date: dateText(row.billing?.trialEnd ?? today.toISOString()),
    link: `${settings.platformUrl}/account/billing?shop=${encodeURIComponent(row.shopId)}`,
  };
  const { subject, text } = withIdentity(platformWords("trial-ending", data, { settings, pressName }, language), settings);
  return { kind: "trial-ending", language, subject, text };
}

/** A change to a press's per-order fee starts this many days after the press is emailed (Julian, 28 October 2026). */
export const FEE_NOTICE_DAYS = 30;
/**
 * A note for the log, if the person gave one. Never asked for and never required (Julian, 14 November 2026): the log
 * already says who did what and when, so an empty note is fine.
 */
export const noteOf = (reason) => (typeof reason === "string" ? reason.trim().slice(0, 500) : "");

export class ControlError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * A shop on its way out, for the Shops list: "closing" (the owner pressed Close shop and paid time is left), or the
 * closing sweep's own stage (services/billing/closing.js: paused, closed, deleted), with the dates. null otherwise.
 */
export function leavingOf(row) {
  const closing = row.closing;
  if (closing?.stage === "paused" || closing?.stage === "closed" || closing?.stage === "deleted") {
    return { stage: closing.stage, at: closing.closedAt ?? closing.pausedAt ?? null, deleteAfter: closing.stage === "closed" ? closing.deleteAfter ?? null : null, deletedAt: closing.deletedAt ?? null };
  }
  if (row.billing?.cancelAtPeriodEnd && row.billing?.access === "open") return { stage: "closing", at: row.billing.endsAt ?? row.billing.currentPeriodEnd ?? null, deleteAfter: null, deletedAt: null };
  return null;
}

/** The platform admins, from PLATFORM_ADMIN_EMAILS (comma-separated). Empty unless set. */
/**
 * A Stripe press's payouts for its record, in a few words: "on · every Friday", "on · every day, 2 days after a sale",
 * "paused". null for Square (it pays out by itself) or before Stripe has said.
 */
export function payoutWords(payments) {
  if (!payments || payments.provider === "square" || typeof payments.payoutsEnabled !== "boolean") return null;
  if (!payments.payoutsEnabled) return "paused";
  const s = payments.payoutSchedule;
  const when = !s ? null
    : s.interval === "manual" ? "started by hand"
    : s.interval === "daily" ? `every day${s.delayDays ? `, ${s.delayDays} ${s.delayDays === 1 ? "day" : "days"} after a sale` : ""}`
    : s.interval === "weekly" && s.weeklyAnchor ? `every ${s.weeklyAnchor[0].toUpperCase()}${s.weeklyAnchor.slice(1)}`
    : s.interval === "monthly" && s.monthlyAnchor ? `monthly, on day ${s.monthlyAnchor}`
    : null;
  return when ? `on · ${when}` : "on";
}

export const ADMIN_ROLES = Object.freeze(["super-admin", "support", "billing", "viewer"]);

export function controlRoomAdmins(env = process.env) {
  return String(env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"));
}

/** Parses tiered control-room roles from env into a Map<email, role>. */
export function controlRoomRoles(env = process.env) {
  const roles = new Map();
  const addList = (raw, role) => {
    for (const entry of String(raw ?? "").split(",")) {
      const email = entry.trim().toLowerCase();
      if (email.includes("@") && !roles.has(email)) roles.set(email, role);
    }
  };
  addList(env.PLATFORM_ADMIN_EMAILS, "super-admin");
  addList(env.PLATFORM_SUPPORT_EMAILS, "support");
  addList(env.PLATFORM_BILLING_EMAILS, "billing");
  addList(env.PLATFORM_VIEWER_EMAILS, "viewer");
  return roles;
}

/** Requires a non-empty plain-text audit reason for sensitive control-room actions. */
export function requireAuditReason(note, { minLength = 4 } = {}) {
  const clean = typeof note === "string" ? note.trim() : "";
  if (clean.length < minLength) throw new ControlError(400, `Write a short note (at least ${minLength} characters) explaining why.`);
  return clean.slice(0, 500);
}

/** A control-room sign-in lasts this long; after it, sign in with Google again. */
export const SIGN_IN_HOURS = 12;

/** What a listed person who signed in some other way (an emailed link) is told. */
export const GOOGLE_NEEDED = "The control room opens with Google sign-in only. Sign in with Google.";

/**
 * Why this sign-in may not open the control room, or null: it must have been made with Google (`firebase.sign_in_provider`;
 * the platform's other pages also take an emailed link, which never opens this room) and be under 12 hours old
 * (`auth_time`, in seconds). Both are on the ID token Firebase signs, so a browser can't add them. No authenticator code
 * since 22 December 2026 (Julian's choice).
 */
export function signInProblem(claims, nowMs = Date.now()) {
  if (claims?.firebase?.sign_in_provider !== "google.com") return { status: 403, message: GOOGLE_NEEDED };
  const signedInAt = Number(claims.auth_time) * 1000;
  if (!Number.isFinite(signedInAt) || nowMs - signedInAt > SIGN_IN_HOURS * 3600_000) {
    return { status: 401, message: `Your control-room sign-in is more than ${SIGN_IN_HOURS} hours old. Sign in again.` };
  }
  return null;
}

/**
 * The signed-in platform admin's email, or a refusal: an address on PLATFORM_ADMIN_EMAILS, confirmed, signed in with
 * Google in the last 12 hours. That check comes after the list, so a stranger learns nothing.
 */
export function adminOf(claims, admins, nowMs = Date.now()) {
  return adminRoleOf(claims, admins, nowMs).email;
}

/**
 * Who Autopilot acts as (autopilot.js): this very object, compared by identity. A sign-in arrives as text over the web and is
 * always a new object, so nothing a browser sends can ever be it. Every rule a desk has still holds for it.
 */
export const BY_ITSELF = Object.freeze({ email: "autopilot" });

export function adminRoleOf(claims, rolesOrAdmins, nowMs = Date.now()) {
  if (claims === BY_ITSELF) return { email: BY_ITSELF.email, role: "super-admin" };
  if (!claims?.uid) throw new ControlError(401, "Sign in first.");
  const email = String(claims.email ?? "").toLowerCase();
  const role = rolesOrAdmins instanceof Map
    ? rolesOrAdmins.get(email) ?? null
    : (Array.isArray(rolesOrAdmins) && rolesOrAdmins.includes(email) ? "super-admin" : null);
  if (claims.email_verified !== true || !role) throw new ControlError(403, "The control room is for platform admins only.");
  const problem = signInProblem(claims, nowMs);
  if (problem) throw new ControlError(problem.status, problem.message);
  return { email, role };
}

export function requireRole(claims, rolesOrAdmins, allowedRoles, nowMs = Date.now()) {
  const { email, role } = adminRoleOf(claims, rolesOrAdmins, nowMs);
  if (!allowedRoles.includes(role)) throw new ControlError(403, "Your control-room role does not allow that action.");
  return { email, role };
}

/**
 * What a shop has cost so far this month, from its budget notices (services/health/spending.js, plan 15.17), or null before
 * the first one.
 */
export function costOf(spending) {
  if (!spending || !Number.isFinite(spending.costAmount) || !spending.at) return null;
  return { amount: spending.costAmount, budget: spending.budgetAmount || null, currency: spending.currency || "", at: spending.at };
}

/**
 * What is wrong at a live shop, each with its kind (`what`), so Today can name it in plain words and offer the right
 * button (control-room/todo.js). `words` is what the shop's record says.
 */
export function shopProblems({ row, profile, checks = [], repairs = [] }) {
  const problems = [];
  if (row.status === "live" && !profile && row.billing?.access !== "closed") problems.push({ what: "profile", words: "live but has no saved profile" });
  const last = checks.at(-1);
  if (last && !last.ok) problems.push({ what: "release", at: last.finishedAt ?? null, words: `the last release check failed${last.failedCheck ? ` at check ${last.failedCheck}` : ""}: ${last.error ?? "no reason given"}` });
  for (const repair of repairs) problems.push({ what: "repair", check: repair.check ?? null, repairId: repair.id ?? null, at: repair.firstSeenAt ?? null, problem: repair.problem, detail: repair.detail ?? null, words: `in the repair queue: ${repair.problem}` });
  // The five-minute watch (services/health) keeps its latest results on the row.
  for (const [name, result] of Object.entries(row.health?.checks ?? {})) {
    if (result && result.ok === false) problems.push({ what: name, at: row.health?.checkedAt ?? null, detail: result.detail ?? null, words: `the ${name} check is failing${result.detail ? `: ${result.detail}` : ""}` });
  }
  return problems;
}

/**
 * A shop's health in three levels, with the reasons in plain words: "ok", "watch" (nothing broken, but look) or
 * "problem" (something is broken or waiting on a person).
 */
export function shopHealth({ row, profile, checks = [], repairs = [], delivery = null }) {
  const problems = shopProblems({ row, profile, checks, repairs }).map((p) => p.words);
  const watch = [];
  if (row.status !== "live") watch.push(`not live yet (${row.status ?? "being made"})`);
  const last = checks.at(-1);
  if (!last && row.testShop) watch.push("the test shop has never passed a release check");
  if (row.billing?.access === "paused") watch.push("the plan is paused until a card is added");
  if (row.billing?.access === "closed") watch.push("the plan has ended");
  const waiting = switchWaiting(row);
  if (waiting) watch.push(`switching card payments to ${waiting.to === "square" ? "Square" : "Stripe"} since ${String(waiting.since).slice(0, 10)}${waiting.problem ? `: ${waiting.problem.message}` : ""}`);
  if (row.paymentsEmergency) watch.push(`card payments moved to ${row.paymentsEmergency.to === "own" ? "the press's own Stripe keys" : "Square"} by the emergency switch`);
  if (row.closure) watch.push(`closed by the platform on ${String(row.closure.at).slice(0, 10)}${row.closure.reason ? `: ${row.closure.reason}` : ""}`);
  // Spending limits (services/health/spending.js): past its budget, a shop's costly jobs slow down or wait.
  if (row.spending?.level === "slow") watch.push("past its budget: photo copies, AI writing and imports run slowly");
  if (row.spending?.level === "held") watch.push("twice its budget: photo copies, AI writing and imports wait until next month");
  // Payments and email delivery over the last 7 days (19.12, delivery.js), when the caller read them.
  watch.push(...deliveryReasons(delivery));
  return { level: problems.length ? "problem" : watch.length ? "watch" : "ok", reasons: [...problems, ...watch] };
}

/**
 * Puts a shop's saved profile live by deploying its pages again at the release they're already on. `build(version)`
 * (the release runner's builder, which skips a release already built) makes sure that release's pages are on hand.
 */
export function profilePublisher({ deploy, registry, build = async () => {} }) {
  return async function publish(shopId) {
    const row = await registry.getShop(shopId);
    const apps = [];
    for (const app of Object.keys(PLANS[row?.plan] ?? {}).filter((name) => PLANS[row.plan][name])) {
      const live = await deploy.deployed(shopId, `pages:${app}`);
      // Pages not deployed yet get the profile when setup deploys them (step 9).
      if (!live) continue;
      await build(live.version);
      await deploy.pages(shopId, { version: live.version, app });
      apps.push(app);
    }
    return { apps };
  };
}

/**
 * A shop in the shared system has no pages of its own to deploy: the front door serves its profile from the shop's
 * record (`shops/<id>.profile`), which setup writes, and its pages read it when they open. So there is nothing to
 * publish for such a shop. `recordsFor(shopId)` (clients/shared.js shopStores) is null for a shop with a project of its
 * own, which `fallback` (profilePublisher) publishes as before.
 */
export function sharedPublisher({ recordsFor, fallback }) {
  return async function publish(shopId) {
    if (!(await recordsFor(shopId))) return fallback(shopId);
    return { apps: [] };
  };
}

/** The zone every shop followed before it had its own (shared/shopTimeZone in the shop). */
export const EASTERN_TIME = "America/Toronto";

/** A zone name this machine's calendar knows ("America/Vancouver"), else null. */
export function realTimeZone(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!/^[A-Za-z_]+\/[A-Za-z0-9_+\-/]{1,60}$/.test(name)) return null;
  try { new Intl.DateTimeFormat("en-CA", { timeZone: name }); return name; } catch { return null; }
}

/**
 * Writes a shop's time zone into its record in the shared system: the record's `SHOP_TIME_ZONE` (the server's clock,
 * functions/shopConfig.js) and `profile.timeZone` (the pages'). Eastern time is written as no zone, as setup does.
 * Null for a shop with a project of its own: its zone is in its own env file, set by setup. Safe to repeat.
 */
export function zoneWriter({ recordsFor }) {
  return async function write(shopId, zone) {
    const records = await recordsFor(shopId);
    if (!records) return null;
    const record = (await records.get(shopId)) ?? {};
    const { timeZone: _old, ...rest } = record.profile ?? {};
    const profile = record.profile ? (zone === EASTERN_TIME ? rest : { ...rest, timeZone: zone }) : undefined;
    const next = { server: { SHOP_TIME_ZONE: zone }, ...(profile ? { profile } : {}) };
    if (record.server?.SHOP_TIME_ZONE !== zone || (profile && !isDeepStrictEqual(profile, record.profile))) {
      await records.set(shopId, next, { fields: ["server.SHOP_TIME_ZONE", ...(profile ? ["profile"] : [])] });
    }
    return { written: true };
  };
}

/** How many shops the shop list and Today read at the same time. */
export const SHOPS_AT_ONCE = 8;

/** Runs `work` for every item, at most `limit` at a time. Rejects with the first failure, like a plain loop would. */
export async function eachInTurn(items, limit, work) {
  let next = 0;
  const runner = async () => {
    while (next < items.length) await work(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
}

// An update can succeed without a card form. Require every purchase-dependent step
// on the installed version, including refund and stock restoration.
export function checkoutEvidence(row, profile, check, nowMs = Date.now()) {
  const version = row.release?.version;
  const at = check?.finishedAt;
  const blocked = action => ({ ready: false, action });
  if (row.status !== "live") return blocked("Bring the test shop online.");
  if (row.testMode !== true) return blocked("Confirm that this shop uses test payments.");
  const reason = cardPaymentsWaiting(profile);
  if (reason) return blocked("Connect test checkout. " + reason + ".");
  if (!version || check?.version !== version || !Number.isFinite(Date.parse(at)) || Date.parse(at) > nowMs) {
    return blocked("Run the purchase check on the installed version.");
  }
  if (check.waiting || check.ok !== true || !Array.isArray(check.results) ||
      !CHECKS.filter(step => step.needsPayment).every(step =>
        check.results.some(result => result?.check === step.number && result.status === "passed"))) {
    return blocked("Repeat the test purchase, order and refund checks.");
  }
  return { ready: true, verifiedAt: at, version };
}

function accessActions(client, allowed = null) {
  const ready = fn => typeof fn === "function" && fn.available !== false;
  return {
    visit: ready(client?.supportSignIn) && allowed !== false,
    // Connected, and waiting for the one yes on the Launch page (supportAccess.js canOpen).
    ...(ready(client?.supportSignIn) && allowed === false ? { visitWaits: true } : {}),
    reset: ready(client?.removeTwoStep),
    safety: ready(client?.signInSafety),
  };
}

export function createControlRoom({
  lastNudgeOk = () => null,
  registry, recordsFor, auditLog, profileFiles, publish, shopAccess, repairs, selfCheck, shopData, stockroomData = null, envFiles, deploy, build, email, breaches, people = {}, newsletters, activity, settings, supportStore, recoveryStore, signups, platformState, stripePublishableKeys = {}, googleSteps, googleReady, taxWatch, bills = null, feeDefaults = NO_FEE, accessRequests, admins, env = process.env, now = () => new Date(), delivery, presses = null, parcels = null, toReach = null, platformNeeds = null, errorNeeds = null, autopilotNeeds = null, letterNeeds = null, ownDates = null, reports = null, bankDisputes = null, writeZone = null, statusPublisher = null, domains = null,
}) {
  /** Whether Google lets the control room open shops in this project: true, false, or null when it can't be told. */
  const mayOpenIn = async (projectId) => (projectId && shopAccess?.canOpen ? shopAccess.canOpen(projectId).catch(() => null) : null);
  const at = () => now().toISOString();

  // Problems on the platform (plan part 6): which shops hear by email, and telling them. Each email has its own key,
  // so opening or fixing twice never sends a second copy.
  function incidentShops(rows, tell) {
    const live = rows.filter((row) => row?.status === "live" && row.ownerEmail && !row.testShop && !shopEnded(row) && row.closing?.stage !== "deleted");
    if (tell === "all") return live;
    if (tell === "trouble") return live.filter((row) => Object.values(row.health?.checks ?? {}).some((check) => check && check.ok === false));
    return [];
  }
  async function tellShops(incident, kind, rows) {
    if (!email || !rows.length) return [];
    const base = (settings ? await settings() : platformSettings({})).platformUrl;
    const told = [];
    for (const row of rows) {
      try {
        await email.sendPlatform({
          kind, to: row.ownerEmail, shopId: row.shopId, idempotencyKey: `${kind}/${incident.id}/${row.shopId}`,
          data: { pressName: row.pressName ?? row.shopId, title: incident.title, note: [...(incident.timeline ?? [])].reverse().map((t) => t.note).find((n) => n && n !== "Incident opened." && !/^Marked \w+\.$/.test(n)) ?? "", link: `${base}/status/` },
        });
        told.push(row.shopId);
      } catch { /* one shop's email failing never stops the rest; the sent log shows it */ }
    }
    return told;
  }
  async function republish() {
    if (statusPublisher) await statusPublisher().catch(() => null);
  }

  // Every control-room action is logged in the registry and, once the shop's database exists, in its own audit log.
  async function log(shopId, what, detail) {
    const stamp = at();
    const entry = { id: `control-room-${stamp}-${what}-${createHash("sha256").update(JSON.stringify(detail)).digest("hex").slice(0, 8)}`, source: "control-room", at: stamp, what, ...detail };
    await registry.recordEvent(shopId, entry);
    if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
    // The activity log (9.9): every admin action in one list, newest first.
    if (activity) await activity.record(activityEntry({ at: stamp, by: detail.by, what, shopId, detail }));
    return entry;
  }

  const paymentsSwitch = envFiles && deploy && email
    ? emergencyPayments({ registry, envFiles, profileFiles, deploy, build, publish, shopData, email, log, now })
    : null;

  const switches = envFiles && deploy
    ? providerSwitch({ registry, envFiles, profileFiles, deploy, build, publish, log, email, now, publishableKeys: stripePublishableKeys })
    : null;

  const reasonOf = noteOf;

  /**
   * Each shop's profile, release checks and open repairs, for the shop list and Today. A few shops at a time with the
   * three reads side by side: one shop after another made the page wait on three reads per shop in a row.
   */
  async function shopFacts(rows) {
    const facts = new Map();
    await eachInTurn(rows, SHOPS_AT_ONCE, async (row) => {
      const [profile, checks, open] = await Promise.all([
        registry.getProfile(row.shopId),
        registry.readReleaseChecks(row.shopId),
        repairs ? repairs.open(row.shopId) : [],
      ]);
      facts.set(row.shopId, { profile, checks, open });
    });
    return facts;
  }

  async function shopOr404(shopId) {
    const row = typeof shopId === "string" ? await registry.getShop(shopId) : null;
    if (!row) throw new ControlError(404, "There's no shop with that id.");
    return row;
  }

  /**
   * Moves one shop to another time zone: its sale and release dates, the end day of its codes, its daily numbers and
   * its morning emails follow it from then on. Saved on the profile and the registry row, written into the shop's
   * record, and logged. Safe to repeat.
   */
  async function setTimeZone({ by, shopId, timeZone, reason }) {
    const zone = realTimeZone(timeZone);
    if (!zone) throw new ControlError(400, "Choose a time zone from the list, like America/Vancouver.");
    const why = reasonOf(reason);
    const row = await shopOr404(shopId);
    if (!writeZone) throw new ControlError(501, "Time zones can't be changed from here yet.");
    const from = realTimeZone(row.timeZone) ?? EASTERN_TIME;
    const written = await writeZone(shopId, zone);
    if (!written) throw new ControlError(409, "This shop runs in a project of its own. Its time zone is set when its setup runs again.");
    const saved = await registry.getProfile(shopId);
    if (saved) {
      const { timeZone: _old, ...rest } = saved;
      const profile = zone === EASTERN_TIME ? rest : { ...rest, timeZone: zone };
      if (!isDeepStrictEqual(saved, profile)) await registry.saveProfile(shopId, profile);
    }
    await registry.updateShop(shopId, { timeZone: zone });
    await log(shopId, "time-zone-set", { by, from, to: zone, reason: why });
    return { shopId, from, to: zone, changed: from !== zone };
  }

  return {
    setTimeZone,

    /** One shop's time zone (its day, its dates and its morning emails), with a reason for its log. */
    async timeZone(claims, { shopId, timeZone, reason } = {}) {
      return setTimeZone({ by: adminOf(claims, admins, now().getTime()), shopId, timeZone, reason });
    },

    /** Every shop, for the control room's list. */
    async shops(claims) {
      // Availability is independent of authorization. Each handler still checks its caller.
      adminOf(claims, admins, now().getTime());
      const rows = await registry.listShops();
      const [facts, ringOverrides, asked] = await Promise.all([shopFacts(rows), readRingOverrides(platformState), signups?.list ? signups.list().catch(() => []) : []]);
      const owners = new Map(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim()]));
      const shops = [];
      const mayOpen = new Map(await Promise.all([...new Set(rows.filter((row) => row.testShop !== true).map((row) => row.projectId).filter(Boolean))].slice(0, 5).map(async (id) => [id, await mayOpenIn(id)])));
      for (const row of rows) {
        const { profile, checks, open } = facts.get(row.shopId);
        const item = {
          shopId: row.shopId,
          pressName: row.pressName ?? row.shopId,
          plan: row.plan ?? null,
          status: row.status ?? null,
          testShop: row.testShop === true,
          accessActions: accessActions(shopAccess, mayOpen.get(row.projectId) ?? null),
          version: row.release?.version ?? null,
          ring: row.testShop === true ? "test" : (ringOverrides[row.shopId]?.ring ?? "general"),
          access: row.billing?.access ?? null,
          lastCheck: checks.at(-1) ? { ok: checks.at(-1).ok, at: checks.at(-1).finishedAt ?? null, version: checks.at(-1).version ?? null } : null,
          health: shopHealth({ row, profile, checks, repairs: open }),
          siteUrl: profile?.siteUrl ?? null,
          ownerEmail: row.ownerEmail ?? null,
          ownerName: owners.get(row.shopId) ?? null,
          reminder: row.reminder ? { on: row.reminder.on, words: row.reminder.words ?? "" } : null,
          billingStatus: row.billing?.status ?? null,
          // For the list's count of presses by email language (when a full French admin is worth building).
          emailLanguage: shopMailLanguage(row),
          createdAt: row.createdAt ?? null,
          closed: row.closure ? { by: row.closure.by, reason: row.closure.reason, at: row.closure.at } : null,
          // Closing by its owner (Settings › Close shop, or a plan that ran out): where it is and the dates, for the
          // Shops list's Closing filter.
          leaving: leavingOf(row),
          costThisMonth: costOf(row.spending),
          paymentsMoved: row.paymentsEmergency ? { to: row.paymentsEmergency.to, by: row.paymentsEmergency.by, at: row.paymentsEmergency.at } : null,
          // A press's switch between Stripe and Square (providerSwitch.js) and the accounts it sold through before.
          paymentsSwitch: switchWaiting(row),
          cardProvider: row.payments?.provider ?? null,
          earlierPayments: (row.payments?.earlier ?? []).map((a) => ({ provider: a.provider, until: a.until ?? null })),
          // The daily drift watch (driftWatch.js): its level and reasons, and the owner's snooze while it lasts.
          drift: row.drift?.level ? {
            level: row.drift.level, reasons: row.drift.reasons ?? [], at: row.drift.at ?? null, checkedInAt: row.drift.checkedInAt ?? null,
            snoozedUntil: Date.parse(row.drift.snoozedUntil ?? "") > now().getTime() ? row.drift.snoozedUntil : null, snoozedBy: row.drift.snoozedBy ?? null,
          } : null,
          moveStuck: row.moveStuck ?? null,
          // The look its website wears ({ starter, style }, driftWatch.js), for its picture.
          website: row.website ?? null,
          // Its orders and what they came to, by week (sales.js), and when its free trial ends.
          sales: salesOf(row, now().getTime()),
          trialEnd: row.billing?.trialEnd ?? null,
          // What it sells (the sign-up answer) against the category its Stripe account was filed under (12.18).
          sells: sellsFacts(row.publishes ?? null, row.payments),
          // Every web address the shop answers on (free and own, #381), so the list's search finds a shop by it.
          // Who takes its card payments (Stripe or Square, #386), so an outage at one shows which shops it stops.
          cards: CARD_PROVIDERS.has(row.payments?.provider) ? row.payments.provider : null,
          // Stripe paused its payouts (the same rule as Today), for the Cards filter.
          payoutsPaused: payoutsPaused(row),
          addresses: [row.freeAddress, ...(row.domains ?? []).map((d) => d?.name)].filter((a) => typeof a === "string" && a),
        };
        item.healthScore = computeShopHealthScore(item);
        shops.push(item);
      }
      const order = { problem: 0, watch: 1, ok: 2 };
      return { shops: shops.sort((a, b) => order[a.health.level] - order[b.health.level] || a.pressName.localeCompare(b.pressName)) };
    },

    /**
     * "Act as this shop": a short sign-in to the shop's admin for support. It is logged in the registry and the shop's
     * own audit log before the sign-in is made, with who, why and until when; with no log, no sign-in.
     */
    async actAs(claims, { shopId, reason, mode = "view", requestId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!accessActions(shopAccess).visit) throw new ControlError(503, "Support access is unavailable. No request was sent.");
      // Asked before anything is written down or the press is emailed: a visit that can't open is never recorded.
      if ((await shopOr404(shopId)).status === "live") await shopAccess.mayVisit?.(shopId);
      // "Make changes" waits for the press's yes (19.6): it asks them, or opens on an approved request, once.
      if (mode === "edit") return editVisit({ requests: accessRequests, shopAccess, log, reasonOf, shopOr404, minutes: ACT_AS_MINUTES, now }, by, { shopId, reason, requestId });
      const why = reasonOf(reason);
      // "view" (the default, plan 9.8) looks only: the shop's server and rules refuse its changes. "edit" is staff.
      if (mode !== "view" && mode !== "edit") throw new ControlError(400, "Choose to view the shop or to make changes.");
      const row = await shopOr404(shopId);
      if (row.status !== "live") throw new ControlError(409, "That shop isn't live yet, so there's no admin to open.");
      const expiresAt = new Date(now().getTime() + ACT_AS_MINUTES * 60_000).toISOString();
      await log(shopId, "act-as", { by, reason: why, expiresAt, mode });
      const { url } = await shopAccess.supportSignIn(shopId, { by, reason: why, minutes: ACT_AS_MINUTES, mode });
      return { shopId, url, expiresAt, mode };
    },

    /**
     * Your test shops (9.10; two since 12 November 2026, setup/testShopPlace.js): the platform's own shops (`testShop:
     * true` in the registry), the book shop first, then the general one. `testShop` is the first (the book shop), for
     * the pages that name one; `testShops` lists every one, each with its `kind` ("books" or "general"). Empty until
     * they exist; `npm run demo` is the test shop on Julian's computer until then.
     */
    async testShop(claims) {
      adminOf(claims, admins, now().getTime());
      const rows = (await registry.listShops()).filter((r) => r.testShop === true)
        .sort((a, b) => (testShopKind(a) === testShopKind(b) ? a.shopId.localeCompare(b.shopId) : testShopKind(a) === "books" ? -1 : 1));
      if (!rows.length) return { testShop: null, testShops: [] };
      // The newest update run (docs/updating.md), so Today says when one didn't go through. It covers every test shop.
      const runs = registry.listReleases ? await registry.listReleases({ limit: 10 }) : [];
      const run = runs.filter((r) => r.kind === "shared-release").sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))[0];
      const lastUpdate = run ? { ok: run.ok === true, version: run.version ?? null, at: run.finishedAt ?? run.startedAt ?? null, error: run.ok === true ? null : run.error ?? "no reason given" } : null;
      const testShops = [];
      for (const row of rows) {
        const profile = await registry.getProfile(row.shopId);
        const checks = await registry.readReleaseChecks(row.shopId);
        const last = checks.at(-1);
        const siteUrl = profile?.siteUrl ?? null;
        const kind = testShopKind(row);
        testShops.push({
          shopId: row.shopId,
          pressName: row.pressName ?? row.shopId,
          kind,
          services: testShopServices(row),
          kindWords: `${testShopWords(row)}${row.currency === "USD" ? ", US dollars" : ""}`,
          status: row.status ?? null,
          version: row.release?.version ?? null,
          updatedAt: row.release?.at ?? null,
          storefrontUrl: siteUrl,
          adminUrl: siteUrl ? `${siteUrl}/admin/` : null,
          lastUpdate,
          checkout: checkoutEvidence(row, profile, last, now().getTime()),
          // False only when Stripe's test key is what its checkout waits for (Launch can add it).
          cardKey: !(profile?.payments?.provider === "stripe" && profile.payments.mode === "platform" && profile.payments.stripe?.accountId && cardPaymentsWaiting(profile)),
          lastCheck: last ? { ok: last.ok, at: last.finishedAt ?? null, version: last.version ?? null, failedCheck: last.failedCheck ?? null } : null,
          health: shopHealth({ row, profile, checks, repairs: repairs ? await repairs.open(row.shopId) : [] }),
          scenario: row.testScenario?.id ?? "live-paying",
          samplePaymentsState: row.samplePaymentsState ?? "live",
          requireTwoStep: row.sampleBilling?.requireTwoStep === true,
          sampleDomains: Array.isArray(row.sampleDomains) ? row.sampleDomains : [],
        });
      }
      return { testShop: testShops[0], testShops, scenarios: TEST_SHOP_SCENARIOS };
    },

    /**
     * Open a test shop's admin, signed in as its owner (the platform's admin): one click from Today or Launch, no
     * Google pop-up. Only the platform's own test shops, only once live; logged in the registry, the shop's audit log
     * and the activity log before the sign-in is made. { shopId, url }: the browser opens `url`.
     */
    async openTestShop(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop !== true) throw new ControlError(409, "Only the platform's own test shops open this way. Use Act as this shop for a press's shop.");
      if (row.status !== "live") throw new ControlError(409, "That test shop isn't live yet, so there's no admin to open.");
      if (!shopAccess?.testOwnerSignIn) throw new ControlError(503, "Opening a test shop's admin from here isn't switched on yet.");
      await log(shopId, "test-shop-open", { by });
      try {
        const { url } = await shopAccess.testOwnerSignIn(shopId);
        return { shopId, url };
      } catch (error) {
        if (error?.status === 503) throw error;
        // Google refused the sign-in (most likely the server's access to the test project isn't given yet).
        throw new ControlError(502, `Google didn't let the control room sign you in to ${row.pressName ?? shopId} (${String(error?.message ?? error).slice(0, 160)}). The platform's server is missing its access to the test shops; the "Make the test shop" run on GitHub gives it and checks it.`);
      }
    },

    /**
     * Reset the sample data (9.10): the test shop's starter products and shipping zone go back to how setup step 12 made
     * them, 5 copies each (setup/test-catalogue.js), and its sample records are written again with today's dates
     * (setup/test-sample-data.js: past orders, a code, reviews and, when the stockroom answers, the stockroom's sample
     * history). Only the test shop; its other orders, settings and stockroom items stay as they are. Logged.
     */
    async resetTestShop(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop !== true) throw new ControlError(409, "Only a test shop's sample products can be reset.");
      if (row.status !== "live") throw new ControlError(409, "That test shop isn't live yet, so there are no sample products to reset.");
      if (!shopData) throw new ControlError(503, "The control room can't reach the test shop's products, so nothing was reset.");
      const kind = testShopKind(row);
      const docs = [...testShopDocs(kind), ...(testShopServices(row) ? testStudioDocs() : [])];
      await log(shopId, "test-shop-reset", { by, books: docs.map((d) => d.path) });
      for (const { path, data } of docs) await shopData.set(shopId, path, data);
      // The services test shop goes back to Products and services, services first (its other setup answers kept).
      if (testShopServices(row)) await shopData.set(shopId, "firstWeek/start", testStudioStart(await shopData.get(shopId, "firstWeek/start")));
      const stockroom = stockroomData && (await stockroomData.ready(shopId)) ? stockroomData : null;
      const samples = await writeTestSamples({ shop: shopData, stockroom }, shopId, kind, { replace: true, now: now(), pressName: row.pressName, currency: row.currency });
      // Sample billing (services/billing/sampleBilling.js): reset to a clean new-shop trial, with today's dates,
      // and open the storefront again. Never over a real plan's copy (a test shop someone put on a real plan keeps it).
      const plan = await shopData.get(shopId, SAMPLE_PLAN_DOC);
      if (!plan || plan.sample === true) {
        const { platformUrl } = settings ? await settings() : platformSettings({});
        await registry.updateShop(shopId, { sampleBilling: null });
        const freshPlan = testShopPlanDocument({ ...row, sampleBilling: null }, { platformUrl, now: now() });
        await shopData.set(shopId, SAMPLE_PLAN_DOC, freshPlan);
        await shopData.set(shopId, SAMPLE_STATUS_DOC, testShopStatusDocument(freshPlan));
        if (stockroom) await stockroom.set(shopId, SAMPLE_PLAN_DOC, freshPlan);
        samples.push(SAMPLE_PLAN_DOC, SAMPLE_STATUS_DOC);
      }
      return { shopId, reset: docs.length, samples: samples.length, stockroom: Boolean(stockroom) };
    },

    /** Switch one test shop between lifecycle scenarios (Day-1, Trial ending, Live paying, Payment declined, Paused, Closed). */
    async setTestShopScenario(claims, { shopId, scenario, options = {} } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop !== true) throw new ControlError(409, "Only the platform's own test shops can switch scenarios.");
      const currentSettings = settings ? await settings() : platformSettings({});
      const result = await applyTestShopScenario({
        shopId,
        scenario,
        options,
        by,
        registry,
        shopData,
        stockroomData,
        settings: currentSettings,
        now,
      });
      await log(shopId, "test-shop-scenario", { by, scenario });
      return result;
    },

    /** Read-only preview of the 6 lifecycle emails a test shop would receive. */
    async testShopEmails(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop !== true) throw new ControlError(409, "Only the platform's own test shops have email previews.");
      const currentSettings = settings ? await settings() : platformSettings({});
      return { shopId, emails: buildTestShopEmailPreviews(row, { settings: currentSettings, now: now() }) };
    },

    /** Prepare a test shop in Day-1 mode and return the safe /join/?preview=<shopId> URL. */
    async testShopSignupPreview(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop !== true) throw new ControlError(409, "Only the platform's own test shops can preview sign-up.");
      const currentSettings = settings ? await settings() : platformSettings({});
      await applyTestShopScenario({
        shopId,
        scenario: "day-1",
        options: { withHandover: true },
        by,
        registry,
        shopData,
        stockroomData,
        settings: currentSettings,
        now,
      });
      await log(shopId, "test-shop-scenario", { by, scenario: "day-1", previewSignup: true });
      const base = String(currentSettings.platformUrl || "https://lmb-platform-prod.web.app").replace(/\/+$/, "");
      let adminUrl = null;
      if (shopAccess?.testOwnerSignIn) {
        try { adminUrl = (await shopAccess.testOwnerSignIn(shopId)).url; } catch { adminUrl = null; }
      }
      return {
        shopId,
        previewUrl: `${base}/join/?preview=${encodeURIComponent(shopId)}`,
        adminUrl,
      };
    },

    /**
     * One shop's record (9.3): owner, plan and billing, setup progress, connections, fee, version, checks, health and
     * its control-room history. Customer details are never part of it.
     */
    async shop(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      const profile = await registry.getProfile(shopId);
      const checks = await registry.readReleaseChecks(shopId);
      const open = repairs ? await repairs.open(shopId) : [];
      const steps = registry.readSteps ? await registry.readSteps(shopId) : [];
      const lastByStep = new Map();
      for (const step of steps) lastByStep.set(step.step, step);
      const fee = feeForShop(row, feeDefaults, now());
      const next = row.platformFee?.next && Date.parse(row.platformFee.next.from) > now().getTime() ? row.platformFee.next : null;
      // Payments and email delivery (19.12); a count that can't be read leaves the rest of the record.
      const counts = delivery ? await delivery(shopId).catch(() => null) : null;
      // An answer changed later in the shop's Settings wins over the sign-up one; a shop that can't be read keeps it.
      const start = row.status === "live" && shopData?.get ? await shopData.get(shopId, "firstWeek/start").catch(() => null) : null;
      const sells = sellsFacts(sellsOf(start, row), row.payments);
      return {
        shopId,
        pressName: row.pressName ?? shopId,
        ownerEmail: row.ownerEmail ?? null,
        plan: row.plan ?? null,
        status: row.status ?? null,
        testShop: row.testShop === true,
        accessActions: accessActions(shopAccess, row.testShop === true ? null : await mayOpenIn(row.projectId)),
        createdAt: row.createdAt ?? null,
        siteUrl: profile?.siteUrl ?? null,
        region: await regionalReview(row, profile, { shopData, stockroomData, envFiles, registry, realTimeZone, recordsFor }),
        version: row.release?.version ?? null,
        billing: row.billing ?? null,
        // The language of the platform's emails to this press (services/email/templatesFr.js): "fr", "fr+en" or "en".
        emailLanguage: shopMailLanguage(row),
        // The shop's own clock: its day, its dates and its morning emails (shared/shopTimeZone in the shop).
        timeZone: realTimeZone(row.timeZone) ?? EASTERN_TIME,
        sells: { ...sells, line: sellsLine(sells) },
        emailSample: emailSample(row, settings ? await settings() : platformSettings({}), now()),
        setup: [...lastByStep.values()].map(({ step, name, ok, error, at, finishedAt }) => ({ step, name: name ?? null, ok: ok !== false && !error, at: finishedAt ?? at ?? null, error: error ?? null })),
        connections: {
          payments: row.payments ? { provider: row.payments.provider ?? null, connected: Boolean(row.payments.accountId), payouts: payoutWords(row.payments) } : null,
          domains: row.domains ?? null,
          google: row.google ?? null,
          email: row.emailSending ?? null,
          // Receipts by email (services/receipts): on or off, since when and today's count. Never the address itself.
          receipts: row.receiptMail ? { on: row.receiptMail.on === true, since: row.receiptMail.startedAt ?? null, today: row.receiptMail.day === now().toISOString().slice(0, 10) ? Number(row.receiptMail.handed) || 0 : 0 } : null,
          // The bank feed add-on (services/bankfeed): on or off, since when and the banks by name. Never their access.
          bankFeed: row.bankFeed ? { on: row.bankFeed.on === true, since: row.bankFeed.onSince ?? null, offAt: row.bankFeed.offAt ?? null, banks: (row.bankFeed.banks ?? []).map((b) => String(b.name ?? "Bank")) } : null,
        },
        fee: { ...fee, next, defaults: feeDefaults },
        lastChecks: checks.slice(-5).reverse(),
        health: shopHealth({ row, profile, checks, repairs: open, delivery: counts }),
        closed: row.closure ?? null,
        // Closing an unpaid or dropped shop (6.8): stage, dates and the warning emails sent.
        closing: row.closing ?? null,
        // Every Google step with its state (6.20, google/status.js); a failed read leaves the rest of the record.
        google: googleSteps ? await googleSteps.googleStatus(shopId).catch(() => null) : null,
        history: activity ? await activity.list({ shopId, limit: 50 }) : [],
        delivery: counts ? { payments: counts.payments, email: counts.email } : null,
        // Proof of agreement to the terms (legal protection plan part 4): who agreed to which words, when and from where.
        agreement: agreementProof({ signup: signups ? await signups.get(shopId).catch(() => null) : null, shop: row }),
        // What the shop's policies, sales tax and prices said and when they changed (the shop's server keeps it).
        changes: row.status === "live" && shopData?.find
          ? await shopData.find(shopId, "change-history", { orderBy: [["at", "desc"]], limit: 25 }).then((rows) => rows.map(({ id, data }) => ({ id, ...data })), () => null)
          : null,
        // The weekly look for things that can't be sold (part 5): products to look at, until cleared.
        paymentReviewAvailable: Boolean(shopData?.find && row.status === "live" && !row.testShop && !row.closure && row.plan !== "stockroom"),
        paymentCheckFailedAt: row.paymentCheckFailedAt ?? null,
        paidNoOrder: row.paidNoOrder?.at ? { at: row.paidNoOrder.at ?? null, count: row.paidNoOrder.count, orders: row.paidNoOrder.orders ?? [] } : null,
        bannedScan: row.bannedScan ? { at: row.bannedScan.at ?? null, flags: row.bannedScan.flags ?? [] } : null,
        // Whether its website says who sells (weekly, protection.js): the gaps, if any.
        sellerCheck: row.sellerCheck ? { at: row.sellerCheck.at ?? null, missing: row.sellerCheck.missing ?? [], words: gapWords(row.sellerCheck.missing ?? []) } : null,
      };
    },

    /** Clears one flag from the weekly look after a person has looked: it stays cleared until the product's words change. */
    async clearBannedFlag(claims, { shopId, key } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      const flag = (row.bannedScan?.flags ?? []).find((f) => f.key === key);
      if (!flag) throw new ControlError(404, "That flag is already cleared.");
      await registry.updateShop(shopId, { bannedScan: clearFlag(row.bannedScan, key) });
      await log(shopId, "banned-flag-cleared", { by, productId: flag.productId, title: flag.title });
      return { shopId, key };
    },

    /**
     * One shop's platform bills (what Colophon charged it), newest first, a page at a time, each with Stripe's PDF: the
     * same list the shop's Settings › Billing shows. `after` (from the last page) reads older ones.
     */
    async shopBills(claims, { shopId, after } = {}) {
      adminOf(claims, admins, now().getTime());
      await shopOr404(shopId);
      if (!bills) throw new ControlError(503, "The control room can't reach billing right now.");
      try {
        return await bills(shopId, { after: typeof after === "string" ? after : null });
      } catch (failure) {
        throw new ControlError(502, `Couldn't read the bills: ${failure.message}`);
      }
    },

    /** Colophon's plan sales by province against the lines where registering for tax is due (15.20). */
    async taxWatch(claims) {
      adminOf(claims, admins, now().getTime());
      if (!taxWatch) throw new ControlError(503, "The control room can't reach the plan sales right now.");
      try {
        return await taxWatch();
      } catch (failure) {
        throw new ControlError(502, `Couldn't read the plan sales: ${failure.message}`);
      }
    },

    /** What is still to do before Connect Google can be switched on (15.4), each item in plain words. */
    async googleReadiness(claims) {
      adminOf(claims, admins, now().getTime());
      if (!googleReady) throw new ControlError(503, "The control room can't reach the Google settings right now.");
      return googleReady(now().getTime());
    },

    /**
     * Run again (6.20 on the shop record): one Google step of one shop, through google/status.js `runAgain`, which keeps
     * its own rules (nothing deleted ahead of 6.8's dates). Logged before it runs.
     */
    async googleRunAgain(claims, { shopId, step } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      await shopOr404(shopId);
      if (!googleSteps) throw new ControlError(503, "The control room can't reach the Google steps right now.");
      if (typeof step !== "string" || !step) throw new ControlError(400, "Choose a Google step to run again.");
      await log(shopId, "google-run-again", { by, step });
      try {
        return { shopId, step, outcome: await googleSteps.runAgain(shopId, step) };
      } catch (failure) {
        throw new ControlError(409, failure.message);
      }
    },

    /**
     * Sets one shop's per-order fee (9.6): a share of each payment, in hundredths of a percent, and whether a refund
     * gives it back. The change starts 30 days after the press is emailed. Setting the fee it already has cancels a
     * change still waiting. Logged; safe to repeat.
     */
    async setFee(claims, { shopId, basisPoints, refunded, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > MAX_BASIS_POINTS) throw new ControlError(400, "The fee must be a percentage from 0 to 100, in steps of 0.01.");
      if (typeof refunded !== "boolean") throw new ControlError(400, "Say whether a refund gives the fee back.");
      const row = await shopOr404(shopId);
      const current = feeForShop(row, feeDefaults, now());
      const pending = row.platformFee?.next && Date.parse(row.platformFee.next.from) > now().getTime() ? row.platformFee.next : null;
      const own = { basisPoints: current.basisPoints, refunded: current.refunded };
      if (current.basisPoints === basisPoints && current.refunded === refunded) {
        if (!pending) return { shopId, changed: false, fee: own };
        await log(shopId, "fee-change-cancelled", { by, reason: why, was: pending });
        await registry.updateShop(shopId, { platformFee: own });
        return { shopId, changed: true, cancelled: true, fee: own };
      }
      const tell = async (from) => email.sendPlatform({
        kind: "platform-fee-changing", to: row.ownerEmail, shopId, idempotencyKey: `platform-fee/${shopId}/${basisPoints}/${refunded}/${from.slice(0, 10)}`,
        data: { pressName: row.pressName ?? shopId, fromPercent: own.basisPoints / 100, toPercent: basisPoints / 100, refunded, startsOn: dateText(from), link: `${(settings ? await settings() : platformSettings({})).platformUrl}/account/billing?shop=${encodeURIComponent(shopId)}` },
      });
      if (pending && pending.basisPoints === basisPoints && pending.refunded === refunded) {
        // Pressed again because the email failed: it goes now. One that went has the same key, so it never goes twice.
        if (email && row.ownerEmail) await tell(pending.from);
        return { shopId, changed: false, fee: own, next: pending };
      }
      const from = new Date(now().getTime() + FEE_NOTICE_DAYS * 86_400_000).toISOString();
      const next = { basisPoints, refunded, from, by, reason: why };
      if (!email) throw new ControlError(503, "The control room can't email the press here, so the fee wasn't changed.");
      if (!row.ownerEmail) throw new ControlError(409, "That shop has no owner email to tell, so the fee wasn't changed.");
      await log(shopId, "fee-change-scheduled", { by, reason: why, from: own, to: { basisPoints, refunded }, startsAt: from });
      await registry.updateShop(shopId, { platformFee: { ...own, next } });
      await tell(from);
      return { shopId, changed: true, fee: own, next };
    },

    /** Today (9.2): the numbers, monthly income and everything that needs a person. */
    async today(claims) {
      const by = adminOf(claims, admins, now().getTime());
      const rows = await registry.listShops();
      const facts = await shopFacts(rows);
      const profiles = {}, checks = {}, open = {};
      for (const row of rows) {
        const fact = facts.get(row.shopId);
        profiles[row.shopId] = fact.profile;
        checks[row.shopId] = fact.checks;
        open[row.shopId] = fact.open;
      }
      const asked = signups ? await signups.list() : [];
      // A part that can't be read leaves its lines out, and is named in `unread` so nobody is told that all is well.
      const unread = [];
      const part = async (name, read) => (read ? await read().catch(() => { unread.push(name); return []; }) : []);
      const summary = todaySummary({
        rows, profiles, checks, open, now: now(),
        settings: settings ? await settings() : platformSettings({}),
        support: supportStore ? await supportStore.list({ status: "open", limit: 200 }) : [],
        recoveries: recoveryStore ? await recoveryStore.list({ status: "waiting" }) : [],
        making: asked.filter((s) => s.status !== "ready"),
        // Presses that pressed Open my shop over a day ago with no live shop yet (setupPresses.js "stuck").
        // Chit Chats orders late for tracking or with a problem (chitChats.js shops); a failed read leaves Today as it was.
        parcels: await part("parcels", parcels),
        toReach: await part("toReach", toReach),
        ownDates: await part("ownDates", ownDates),
        platform: await part("platform", platformNeeds),
        errors: await part("errors", errorNeeds),
        autopilot: await part("autopilot", autopilotNeeds),
        letters: await part("letters", letterNeeds),
        reports: await part("reports", reports),
        bankDisputes: await part("bankDisputes", bankDisputes),
        opening: presses?.list ? setupSummary({ records: await presses.list(), rows, now: now().getTime() }).presses.filter((p) => p.flag === "stuck") : [],
      });
      const role = admins && !Array.isArray(admins) && typeof admins === "object"
        ? (admins[by]?.role ?? "super-admin")
        : "super-admin";
      // The first name each owner gave at sign-up, so a note to them can start with it.
      const owners = Object.fromEntries(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim().split(/\s+/)[0]]));
      // Every live shop with the picture of its website (shopPicture.js), for Today's strip and the to-do list's rows.
      const level = (row) => shopHealth({ row, profile: profiles[row.shopId], checks: checks[row.shopId], repairs: open[row.shopId] }).level;
      const faces = rows.filter((row) => row.testShop !== true && !row.closure && row.billing?.access !== "closed")
        .map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, live: row.status === "live", health: level(row), createdAt: row.createdAt ?? null, week: salesOf(row, now().getTime())?.thisWeek.orders ?? null, firstOrderOn: row.sales?.firstOrderOn ?? null }));
      return { ...summary, owners, faces, role, unread };
    },

    /**
     * Leave one shop's line of a kind off Today for `days` (7 by default, 0 wakes it now). It comes back by itself when
     * the snooze ends; logged like every other control-room action.
     */
    async snoozeNeed(claims, { shopId, kind, days = SNOOZE_DAYS } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!SNOOZABLE.includes(kind)) throw new ControlError(400, "That line can't be snoozed.");
      const length = Number(days);
      if (!Number.isInteger(length) || length < 0 || length > MAX_SNOOZE_DAYS) throw new ControlError(400, `Snooze for 0 to ${MAX_SNOOZE_DAYS} whole days.`);
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      const { [kind]: _old, ...others } = row.todaySnoozes ?? {};
      const until = length ? new Date(now().getTime() + length * 86_400_000).toISOString() : null;
      await registry.updateShop(shopId, { todaySnoozes: { ...others, ...(until ? { [kind]: { until, by } } : {}) } });
      await log(shopId, length ? "today-snoozed" : "today-woken", { by, kind, days: length, until });
      return { shopId, kind, until };
    },

    /** The repair queue: open items (or fixed ones), newest first. */
    async repairs(claims, { status = "open" } = {}) {
      adminOf(claims, admins, now().getTime());
      if (!repairs) return { repairs: [] };
      if (!["open", "fixed"].includes(status)) throw new ControlError(400, "Choose open or fixed.");
      return { repairs: await repairs.list({ status }) };
    },

    /** A person marks a repair fixed, with what they did. */
    async markFixed(claims, { id, note } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!repairs) throw new ControlError(404, "There's no repair queue.");
      const item = await repairs.markFixed(id, { by, note: typeof note === "string" ? note.trim() : "" });
      if (!item) throw new ControlError(404, "That repair isn't there.");
      return { repair: item };
    },

    /** Runs the self-checks for one shop now (the page's "Check now"). */
    async paymentReview(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (!shopData?.find || row.status !== "live" || row.testShop || row.closure || row.plan === "stockroom") {
        throw new ControlError(409, "Payment review requires an active merchant website.");
      }
      const stamp = now();
      await log(shopId, "payment-review", { by });
      try {
        const orders = await checkPaymentMarkers({ registry, shopData, shopId, at: stamp });
        return { at: stamp.toISOString(), count: orders.length, orders: orders.slice(0, 10).map(({ orderId, at }) => ({ orderId, at })) };
      } catch {
        throw new ControlError(502, "Could not refresh payment checks. The previous result is still shown.");
      }
    },

    async checkNow(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!selfCheck) throw new ControlError(404, "The self-checks aren't set up.");
      await shopOr404(shopId);
      return selfCheck.check(shopId, { why: `asked by ${by}` });
    },

    /**
     * "Close this shop" for abuse (plan 8.4): its checkout and pages close (closure.js), with a reason. Logged before
     * anything changes. Closing a closed shop changes nothing.
     */
    /**
     * Two-step sign-in off for one person on a shop (plan 22.11), for someone who lost both their phone and their backup
     * codes. Only after the platform admin has checked it's really them: the reason says how, and it is logged in the
     * registry and the shop's own audit log before anything changes. Google alone then lets them in, and their admin's
     * Settings › Security asks them to set it up again.
     */
    async resetTwoStep(claims, { shopId, email, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      const address = typeof email === "string" ? email.trim().toLowerCase() : "";
      if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(address)) throw new ControlError(400, "Type the email address the person signs in with.");
      const row = await shopOr404(shopId);
      if (row.status !== "live") throw new ControlError(409, "That shop isn't live yet, so no one signs in to it.");
      if (!accessActions(shopAccess).reset) throw new ControlError(503, "The control room can't reach the shop's sign-in yet, so nothing was changed.");
      await log(shopId, "two-step-reset", { by, reason: why, email: address });
      const { found, removed } = await shopAccess.removeTwoStep(shopId, address);
      if (!found) throw new ControlError(404, `No one signs in to ${row.pressName ?? shopId} as ${address}. Nothing was changed.`);
      return { shopId, email: address, removed };
    },

    async closeShop(claims, { shopId, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      const row = await shopOr404(shopId);
      if (row.closure) return { shopId, closed: true, changed: false, at: row.closure.at };
      const hasPages = Boolean(PLANS[row.plan]?.shop);
      if (hasPages && !shopData) throw new ControlError(503, "The control room can't reach the shop's settings, so nothing was closed.");
      const settings = hasPages ? await shopData.get(shopId, SETTINGS_DOC) : null;
      const closure = { by, reason: why, at: at(), pauseBefore: settings?.maintenance ?? null };
      await log(shopId, "shop-closed", { by, reason: why });
      // The registry first: from here the payment service refuses the shop, even before its pause page is on.
      await registry.updateShop(shopId, { closure });
      if (hasPages && !isPaused(settings)) await shopData.set(shopId, SETTINGS_DOC, pausedSettings(settings));
      return { shopId, closed: true, changed: true, at: closure.at };
    },

    /** Opens a closed shop again: its pause goes back to what it was before, with a reason in the log. */
    async reopenShop(claims, { shopId, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      const row = await shopOr404(shopId);
      if (!row.closure) return { shopId, closed: false, changed: false };
      const hasPages = Boolean(PLANS[row.plan]?.shop);
      if (hasPages && !shopData) throw new ControlError(503, "The control room can't reach the shop's settings, so nothing was opened.");
      await log(shopId, "shop-reopened", { by, reason: why, closedBy: row.closure.by, closedAt: row.closure.at });
      if (hasPages) await shopData.set(shopId, SETTINGS_DOC, restoredSettings(await shopData.get(shopId, SETTINGS_DOC), row.closure.pauseBefore));
      await registry.updateShop(shopId, { closure: null, lastClosure: { ...row.closure, reopenedBy: by, reopenedAt: at(), reopenReason: why } });
      return { shopId, closed: false, changed: true };
    },

    /**
     * The emergency payments switch (plan 8.5): one shop, or every live shop (`all: true`), to the press's own Stripe
     * keys ("own"), or back to the platform's Stripe ("platform"). Each press is emailed at once.
     */
    async movePayments(claims, { shopId, all, to, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!PAYMENT_ROUTES.includes(to)) throw new ControlError(400, "Choose own keys or back to the platform.");
      const why = reasonOf(reason);
      if (all !== true) await shopOr404(shopId);
      if (!paymentsSwitch) throw new ControlError(503, "The emergency payments switch isn't set up here, so nothing was moved.");
      return paymentsSwitch.move({ by, reason: why, to, shopId, all: all === true });
    },

    /**
     * Finishes a press's switch between Stripe and Square (providerSwitch.js): the shop's server and pages move to the
     * new provider, then the old account keeps only its older orders. Safe to run again.
     */
    async finishPaymentSwitch(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      await shopOr404(shopId);
      if (!switches) throw new ControlError(503, "Deploys aren't connected here, so the switch waits. It still takes sales on both accounts.");
      return switches.finish(shopId, { by });
    },

    /** Tries every waiting switch once (after deploys come back, say); one shop's trouble never stops the others. */
    async finishPaymentSwitches(claims) {
      const by = adminOf(claims, admins, now().getTime());
      if (!switches) throw new ControlError(503, "Deploys aren't connected here, so the switches wait. They still take sales on both accounts.");
      return switches.finishAll({ by });
    },

    /** The breach register (plan 8.6): every entry, newest first, and who the privacy contact is. */
    async breaches(claims) {
      adminOf(claims, admins, now().getTime());
      if (!breaches) return { breaches: [], privacyContact: people.privacyContact ?? null };
      const list = (await breaches.list()).map((entry) => ({
        ...entry,
        deadlineAt: entry.notificationDeadlineAt ?? deadlineAt(entry.foundOn),
        overdue: isNotificationOverdue(entry, now),
      }));
      return { breaches: list, privacyContact: people.privacyContact ?? null };
    },

    async recordBreach(claims, details = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!breaches) throw new ControlError(503, "The breach register isn't set up here, so nothing was written.");
      return { breach: await breaches.record({ ...details, by }) };
    },

    async updateBreach(claims, { id, reportedToCommissioner, peopleTold, note } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!breaches) throw new ControlError(503, "The breach register isn't set up here, so nothing was written.");
      return { breach: await breaches.update({ by, id, reportedToCommissioner, peopleTold, note }) };
    },

    /**
     * Turns a shop's newsletter back on after it paused itself (too many spam reports or bounces, plan 8.3), once the
     * press has cleaned its list. Logged with the reason; receipts never stopped, so there is nothing else to restart.
     */
    async resumeNewsletter(claims, { shopId, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = reasonOf(reason);
      if (!newsletters) throw new ControlError(404, "The newsletter pause isn't set up.");
      await shopOr404(shopId);
      const { resumed } = await newsletters.resume(shopId, { by, reason: why });
      if (!resumed) throw new ControlError(409, "That shop's newsletter isn't paused.");
      await log(shopId, "newsletter-resumed", { by, reason: why });
      return { shopId, resumed };
    },


    /** A shop's support-access requests (19.6), newest first, for the shop drawer's "Ask the press". */
    async accessRequests(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      await shopOr404(shopId);
      return { requests: accessRequests ? await accessRequests.forShop(shopId) : [] };
    },

    /** Pre-flight Opening Doctor check for shop sign-ups and queue health. */
    async openingDoctor(claims) {
      adminOf(claims, admins, now().getTime());
      const signupRows = signups?.list ? await signups.list() : [];
      const active = signupRows.filter(row => ["queued", "making", "waiting"].includes(row.status));
      const locks = await Promise.all(active.map(async ({ shopId }) => {
        const lock = await registry.readLock?.(shopId);
        return lock && { shopId, expiresAt: lock.expiresAt };
      }));
      return diagnoseShopOpening({ env, signups: signupRows, locks, nudgeOk: lastNudgeOk(), now: now().getTime() });
    },

    /** Force-resume a stalled shop opening (clears expired lock and re-queues). */
    async forceResumeOpening(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (typeof shopId !== "string" || !shopId.trim()) throw new ControlError(400, "Name the shop.");
      if (!signups) throw new ControlError(503, "Sign-ups aren't reachable here.");
      const rescue = createOpeningRescue({ signups, registry, email, now });
      try {
        const res = await rescue.forceResume(shopId.trim());
        await log(shopId.trim(), "opening-force-resume", { by });
        return res;
      } catch (err) {
        if (/not found/i.test(String(err?.message))) throw new ControlError(404, err.message);
        throw err;
      }
    },

    /** Resend the welcome email once a new shop has finished opening. */
    async resendOpeningWelcome(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (typeof shopId !== "string" || !shopId.trim()) throw new ControlError(400, "Name the shop.");
      if (!signups) throw new ControlError(503, "Sign-ups aren't reachable here.");
      const rescue = createOpeningRescue({ signups, registry, email, now });
      try {
        const res = await rescue.resendWelcome(shopId.trim());
        await log(shopId.trim(), "opening-resend-welcome", { by });
        return res;
      } catch (err) {
        throw new ControlError(409, err?.message ?? "Couldn't resend welcome email.");
      }
    },

    /** Run pure pre-flight domain diagnostics for a shop's connected custom domains. */
    async domainDiagnostics(claims, { shopId, domain = "" } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      const custom = [
        ...(Array.isArray(row.domains) ? row.domains.filter((d) => d && !d.free) : []),
        ...(Array.isArray(row.sampleDomains) ? row.sampleDomains : []),
      ];
      const target = domain ? custom.find((d) => d.name === domain) ?? { name: domain, state: "unknown" } : custom[0] ?? null;
      if (!target) {
        return {
          shopId,
          domain: null,
          summary: "No custom domain connected yet — shop uses its free address.",
          findings: null,
        };
      }
      // A fresh look, line by line, then what the address waits for in words.
      let seen = null, latest = target;
      if (domains && (row.domains ?? []).some((d) => d?.name === target.name)) {
        try {
          seen = await domains.check(shopId, target.name);
          latest = (await registry.getShop(shopId))?.domains?.find((d) => d?.name === target.name) ?? target;
        } catch (err) { console.error(`Looking at ${target.name} failed:`, err?.message || err); }
      }
      const state = seen?.state ?? target.state ?? "connecting";
      const lines = (seen?.guide?.lines ?? []).map((l) => ({ action: l.action, host: l.name === "@" ? target.name : `${l.name}.${seen.guide.zone}`, type: l.pick, value: l.value, status: l.status }));
      const seller = latest.connect?.seller ?? target.seller ?? null;
      const findings = diagnoseDomainSetup({
        domain: target.name,
        desiredRecords: lines.length ? lines.filter((l) => l.action === "add") : target.records ?? [],
        observedRecords: lines.filter((l) => l.status === "in" || l.status === "in_the_way"),
        seller,
        connectedDomains: custom.map((d) => d.name),
      });
      return {
        shopId,
        domain: target.name,
        state,
        summary: state === "live" ? `${target.name} opens the shop.` : waitsFor(latest.needs, seller) || `${target.name} doesn’t open the shop yet.`,
        findings,
      };
    },

    /** Fleet version distribution, release rings, and release window (E2). */
    async fleet(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, ringOverrides] = await Promise.all([registry.listShops(), readRingOverrides(platformState)]);
      return summarizeFleet({ rows, ringOverrides, now: now() });
    },

    /** Assigns a shop's release ring ("canary" | "general" | "pinned") (E2). */
    async setReleaseRing(claims, { shopId, ring } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (row.testShop === true) throw new ControlError(400, "Test shops always stay in the test ring.");
      if (row.shared === true) throw new ControlError(409, SHARED_RING_WORDS);
      const out = await saveShopRing(platformState, { shopId, ring, by, at: at() });
      await log(shopId, "release-ring-set", { by, ring });
      return out;
    },

    /** Executive SaaS revenue metrics, unit economics, and weekly digest summary (E3). */
    async revenueIntel(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, currentSettings] = await Promise.all([registry.listShops(), settings ? settings() : {}]);
      return computeRevenueIntel({ rows, settings: currentSettings, now: now() });
    },

    /** Safe audited bulk operation across up to 50 shops ("check" | "ring" | "retry-signups") (E1). */
    async bulk(claims, { action, shopIds, ring } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!["check", "ring", "retry-signups"].includes(action)) throw new ControlError(400, "Pick check, ring, or retry-signups.");
      const rescue = signups ? createOpeningRescue({ signups, registry, email, now }) : null;
      const result = await runBulk({
        shopIds,
        action,
        handler: async (shopId) => {
          if (action === "check") {
            if (!selfCheck) throw new ControlError(503, "Self-checks aren't set up here.");
            await shopOr404(shopId);
            const outcome = await selfCheck.check(shopId, { why: `control-room bulk by ${by}` });
            if (outcome.skipped) throw new ControlError(409, outcome.skipped);
            const results = Array.isArray(outcome) ? outcome : outcome.results;
            if (!results?.length || results.some(r => !r.ok)) throw new ControlError(409, "Check the repair queue for this shop.");
            return { okCount: results.filter((r) => r.ok).length, failCount: results.filter((r) => !r.ok).length };
          }
          if (action === "ring") {
            const row = await shopOr404(shopId);
            if (row.testShop === true) throw new ControlError(400, "Test shops stay in test ring.");
            if (row.shared === true) throw new ControlError(409, SHARED_RING_WORDS);
            return saveShopRing(platformState, { shopId, ring, by, at: at() });
          }
          if (!rescue) throw new ControlError(503, "Sign-ups aren't reachable here.");
          return rescue.forceResume(shopId);
        },
      });
      if (activity) {
        await activity.record(activityEntry({
          at: at(), by, what: `bulk-${action}`,
          detail: { batchId: result.batchId, total: result.total, succeeded: result.succeeded, failed: result.failed },
        }));
      }
      return result;
    },

    /** Read-only Control Room team & effective role matrix (E6). */
    async team(claims) {
      adminOf(claims, admins, now().getTime());
      const envRoles = controlRoomRoles(process.env);
      for (const emailAddr of admins ?? []) {
        const clean = String(emailAddr ?? "").trim().toLowerCase();
        if (clean && !envRoles.has(clean)) envRoles.set(clean, "super-admin");
      }
      const entries = activity ? await activity.list({ limit: 500 }) : [];
      const lastByEmail = new Map();
      for (const e of entries) {
        const who = String(e.by ?? "").trim().toLowerCase();
        if (who && (!lastByEmail.has(who) || e.at > lastByEmail.get(who))) lastByEmail.set(who, e.at);
      }
      const PERMS = {
        "super-admin": "All controls, billing, flags, incidents, emergency",
        support: "Support inbox, act-as, repairs, account recovery",
        billing: "Money, fees, failed payments, costs",
        viewer: "Read-only across dashboards",
      };
      const members = [...envRoles.entries()].map(([emailAddr, role]) => ({
        email: emailAddr,
        role,
        permissions: PERMS[role] ?? "Platform admin",
        lastActiveAt: lastByEmail.get(emailAddr) ?? null,
      }));
      const backup = people?.backupPerson?.();
      if (backup?.email) {
        members.push({ email: backup.email, role: "backup", permissions: "Emergency & Run book only", lastActiveAt: lastByEmail.get(backup.email.toLowerCase()) ?? null });
      }
      return { members };
    },

    /** The Protection tile on Today (legal protection plan part 7): four lists, each count opening its own. */
    async protection(claims) {
      adminOf(claims, admins, now().getTime());
      return protectionSummary({
        rows: await registry.listShops(),
        signupOf: async (shopId) => (signups?.get ? signups.get(shopId) : null),
        incidents: await readIncidents(platformState),
        now,
      });
    },

    /** Active incidents and recent resolved history (E6). */
    async incidents(claims) {
      adminOf(claims, admins, now().getTime());
      return readIncidents(platformState);
    },

    /** Opens an active incident (E6). */
    async openIncident(claims, { title, severity, area, note, tell = "none" } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const out = await createIncident(platformState, { title, severity, area, note, tell, by, at: at() });
      if (activity) await activity.record(activityEntry({ at: at(), by, what: "incident-opened", detail: { id: out.incident.id, severity: out.incident.severity, title: out.incident.title, tell } }));
      const told = await tellShops(out.incident, "problem-started", incidentShops(await registry.listShops(), tell));
      if (told.length) out.incident = (await markTold(platformState, { id: out.incident.id, told })) ?? out.incident;
      await republish();
      return { ...out, told: told.length };
    },

    /** Updates or resolves an active incident (E6). Fixing one emails the shops told it started, and the status page. */
    async updateIncident(claims, { id, state, note } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const out = await updateIncident(platformState, { id, state, note, by, at: at() });
      if (activity) await activity.record(activityEntry({ at: at(), by, what: "incident-updated", detail: { id, state } }));
      let told = 0;
      // A shop whose first email is still waiting to go never hears of a problem that is over.
      if (state === "resolved") await Promise.resolve().then(() => email.dropWaiting?.(`problem-started/${id}/`)).catch((error) => console.error("a waiting problem email couldn't be taken off:", error?.message ?? error));
      if (state === "resolved" && out.incident.told) {
        const rows = [];
        // Told at once, or later when its email had waited (services/email/waiting.js).
        for (const row of await registry.listShops()) if (out.incident.told.includes(row.shopId) || (row.status === "live" && await email.went?.(`problem-started/${id}/${row.shopId}`))) rows.push(row);
        if (rows.length) told = (await tellShops(out.incident, "problem-fixed", rows)).length;
      }
      await republish();
      return { ...out, told };
    },

    /** Looks at one shop's web address now ("Check again" in the Fix it panel): `{ shopId, domain }` -> { domain, state, live }. */
    async checkAddress(claims, { shopId, domain } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (!domains) throw new ControlError(503, "Web addresses can't be checked from here yet.");
      const { state } = await domains.check(row.shopId, domain);
      await log(shopId, "address-checked", { by, domain, state });
      return { shopId, domain, state, live: state === "live" };
    },

    /** "Use the free address for now": the shop's links move to the address it came with until its own works again. */
    async useFreeAddress(claims, { shopId, domain } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await shopOr404(shopId);
      if (!domains) throw new ControlError(503, "Web addresses can't be changed from here yet.");
      const { own } = await domains.standIn(row.shopId, domain);
      await log(shopId, "free-address-used", { by, domain, own });
      return { shopId, domain, own };
    },

    /** Fleet-wide custom domain, SSL state, expiry, and external pipes summary (P1 + P6). */
    async domainsFleet(claims) {
      adminOf(claims, admins, now().getTime());
      return summarizeDomainsFleet({ rows: await registry.listShops(), now: now() });
    },

    /** Nightly backup freshness and monthly restore-drill radar (P2). */
    async backups(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, drillRequest] = await Promise.all([registry.listShops(), platformState?.get(DRILL_REQUEST) ?? null]);
      return summarizeBackupRadar({ rows, drillRequest, now: now() });
    },

    /** 7-day email deliverability and newsletter reputation desk (P3). */
    async deliverability(claims) {
      adminOf(claims, admins, now().getTime());
      return summarizeDeliverability({ rows: await registry.listShops(), delivery, newsletters });
    },

    /** Custom per-order fee audit (P4). */
    async pricingAudit(claims) {
      adminOf(claims, admins, now().getTime());
      return summarizePricingAudit({ rows: await registry.listShops(), feeDefaults, now: now() });
    },
  };
}
