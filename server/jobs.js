// Every scheduled job (services/jobs/index.js JOBS) and what runs it on the hosted jobs server. A test fails when a job
// in JOBS has no entry here, so a new job can't be added without saying how it runs.
//
//   RUNNERS[name]            (world) => () => result   the real run, given the hosted world (server/world.js)
//                            or NOT_CONNECTED piece    the job can't run yet; its schedule is made paused
//   jobsHandler(world)       the jobs server's door:   POST /jobs/<name>  runs it once and records the run
//                            200 with the run when it went well, 500 when it didn't (the scheduler then logs a failure
//                            and retries); 404 for a job that doesn't exist; 405 for anything but POST
//
// The jobs server is private: Cloud Run lets only the scheduler's own account call it (server/README.md). The jobs are
// each safe to run twice, so a retry never sends an email twice or charges twice.
import { JOBS, jobNamed } from "../services/jobs/index.js";
import { realHealth } from "../services/health/run.js";
import { realRetention } from "../services/retention/run.js";
import { runBusinessNightly } from "../control-room/nightly.js";
import { runRunningCosts } from "../services/billing/runningCostJob.js";
import { runBankFeed } from "../services/bankfeed/index.js";
import { runTexts } from "../services/texts/index.js";
import { runHelper } from "../services/helper/index.js";
import { weeklyDeletionNote } from "../control-room/deletionNote.js";
import { weeklyBannedScan } from "../control-room/bannedScan.js";
import { paymentMonitor } from "../services/health/paidNoOrder.js";
import { weeklySummary } from "../control-room/weeklySummary.js";
import { switchNote } from "../control-room/switchNote.js";
import { chitChatsNote } from "../control-room/chitChatsNote.js";
import { controlRoomPeople } from "../control-room/people.js";
import { NOT_CONNECTED, NotConnected, notConnectedFn } from "./notConnected.js";
import { runConnectionCheck } from "../control-room/connectionsDesk.js";
import { askForDrill } from "../services/health/drillRequest.js";
import { isCronDue } from "./schedules.js";

const quiet = () => {};
/** The platform owner's notes go to PLATFORM_ADMIN_EMAIL, else to the alert address. */
const ownerOf = (env) => controlRoomPeople(env).adminEmail ?? (String(env.HEALTH_ALERT_TO ?? "").trim() || null);
// The server's own platform project (PLATFORM_PROJECT), never the default one baked into the command-line runs.
const health = (parts, job) => realHealth({ job, env: parts.env, fetch: parts.fetch, token: parts.token, projectId: parts.projectId, waiting: waitingJobs(parts.env), print: quiet });

export const RUNNERS = Object.freeze({
  "health-checks": ({ parts }) => () => health(parts, "checks"),
  // The shared system makes shops once its two settings are there (server/world.js sharedShopRun).
  "shop-maker": ({ shopMaker, parts }) => (parts?.sharedShops ? () => shopMaker.sweep() : notConnectedFn(NOT_CONNECTED.shopMaking)),
  "web-addresses": ({ parts }) => (parts?.domains ? () => parts.domains.checkAll() : notConnectedFn(NOT_CONNECTED.domains)),
  // Changed shops' pages, drawn on Google within minutes (services/release-runner/drawing.js).
  "shop-pages": ({ parts }) => () => parts.drawing.run(),
  "nightly-backups": ({ parts }) => () => health(parts, "nightly"),
  "bot-check": ({ parts }) => () => health(parts, "botcheck"),
  "keep-times": ({ parts }) => () => realRetention({ fetch: parts.fetch, token: parts.token, projectId: parts.projectId, print: quiet }),
  "self-checks": ({ parts }) => parts?.selfCheck ? () => parts.selfCheck.sweep() : notConnectedFn(NOT_CONNECTED.selfChecks),
  closing: ({ closing }) => () => closing.sweep(),
  "dropped-apps": ({ billing }) => () => billing.closeDroppedApps(),
  // Every shop gets the website and the stockroom (10 November 2026): shops on an older plan move to it.
  "every-app": ({ billing }) => () => billing.giveEveryApp(),
  // The terms changed: presses on older words are emailed 30 days ahead (terms/notice.js).
  "terms-notice": ({ termsNotice }) => () => termsNotice.sweep(),
  // Pay what you use: needs a way to read each shop's cost (the billing export or the shared system's meters).
  // The shared system's per-shop meters (services/usage), written before the running costs read them.
  "usage-meters": ({ parts }) => (parts?.usage ? () => parts.usage.run() : notConnectedFn(NOT_CONNECTED.usageMeters)),
  "running-costs": ({ billing, parts }) => (parts?.costReader?.configured || parts?.usageMeters
    ? () => runRunningCosts({ billing, registry: parts.registry, meters: parts.usageMeters ?? null, reader: parts.costReader ?? null, now: parts.now })
    : notConnectedFn(NOT_CONNECTED.runningCosts)),
  // The bank feed add-on: disconnect paused and closed shops' banks, and bill last month (services/bankfeed).
  "bank-feed": ({ billing, parts }) => () => runBankFeed({ bankFeed: parts.bankFeed, billing, now: parts.now }),
  // Text-message reminders: bill last month's texts at cost (services/texts).
  texts: ({ billing, parts }) => () => runTexts({ texts: parts.texts, billing, now: parts.now }),
  // The shop helper: bill last month's AI use at cost (services/helper).
  helper: ({ billing, parts }) => () => runHelper({ helper: parts.helper, billing, now: parts.now }),
  "trial-tips": ({ trialTips }) => (trialTips ? () => trialTips.run() : notConnectedFn(NOT_CONNECTED.trialTips)),
  "shop-checkup": ({ checkups }) => (checkups ? () => checkups.run() : notConnectedFn(NOT_CONNECTED.checkups)),
  // QuickBooks: warns each owner 30 days before their connection ends (services/accounting nightly()). The sales
  // themselves are sent by each shop's own nightly run.
  // Every Google connection is asked for a fresh pass, so one Google refused shows on the Shops page next morning.
  "connection-check": ({ parts }) => () => runConnectionCheck({ platform: parts.platform, registry: parts.registry, tokens: parts.googleLink?.link?.tokens ?? null }),
  bookkeeping: ({ parts }) => (parts?.accounting ? () => parts.accounting.service.nightly() : notConnectedFn(NOT_CONNECTED.bookkeeping)),
  "income-record": ({ parts }) => async () => runBusinessNightly({ registry: parts.registry, settings: await parts.live(), incomeHistory: parts.incomeHistory, billing: parts.billing, now: parts.now }),
  // The starter websites choice (control-room/starterSites.js) rides along: shops made since the last save get it.
  "press-messages": ({ pressMessages, starterSites, letters, marketing }) => async () => {
    // Emails to shops go out as each shop's own morning comes, before the slower round (control-room/letters.js).
    if (letters) { await letters.noteOpened(); await letters.run(); await letters.monthDraft(); }
    // A campaign that reached the limit its owner set tells them once.
    if (marketing) await marketing.checkLimits();
    const messages = await pressMessages.sweep();
    return starterSites ? { messages, starters: await starterSites.sweep() } : messages;
  },
  // Emails that couldn't go out earlier are tried again here too (services/email/waiting.js).
  letters: ({ letters, parts }) => async () => {
    let broke = null;
    const waited = await Promise.resolve().then(() => parts?.email?.drainOutbox?.()).catch((error) => { broke = error; });
    const sent = letters ? await letters.tick() : { idle: true };
    // Said after the letters went: one line's trouble never holds up the other.
    if (broke) throw broke;
    return waited && Object.values(waited).some(Boolean) ? { ...sent, waited } : sent;
  },
  // Colophon's own apps are put (back) on the store first, so their alerts always have a listing to go to.
  "app-alerts": ({ appAlerts, parts }) => async () => {
    await parts?.ownApps?.ensure();
    return appAlerts.sweep();
  },
  "chitchats-tracking": ({ chitchats }) => () => chitchats.sweep(),
  connectors: ({ parts }) => () => parts.connectors.sweep(),
  // Ads shops make in their own ad accounts: figures, sold-out products, last days, and any pause still owed.
  ads: ({ parts }) => (parts?.ads ? () => parts.ads.service.sweep() : notConnectedFn(NOT_CONNECTED.ads)),
  "setup-clock": ({ setupClock }) => () => setupClock.sweep(),
  "drift-watch": ({ driftWatch }) => () => driftWatch.sweep(),
  "paid-no-order": ({ parts }) => () => paymentMonitor({ registry: parts.registry, shopData: parts.shopData ?? null, email: parts.email, to: ownerOf(parts.env), now: parts.now }),
  "starter-scores": ({ starterScores }) => () => starterScores.run(),
  "search-watch": ({ searchWatch }) => () => searchWatch.run(),
  "phone-speed": ({ phoneSpeed }) => () => phoneSpeed.run(),
  "morning-look": ({ morning }) => () => morning.run(),
  // What the control room does by itself (control-room/autopilot.js). Off jobs only look.
  autopilot: ({ autopilot }) => () => autopilot.run(),
  "morning-note": ({ morningNote }) => () => morningNote.run(),
  "banned-scan": ({ parts }) => () => weeklyBannedScan({ registry: parts.registry, shopData: parts.shopData ?? null, email: parts.email, to: ownerOf(parts.env), now: parts.now }),
  "deletion-note": ({ parts }) => () => weeklyDeletionNote({ registry: parts.registry, email: parts.email, to: ownerOf(parts.env), now: parts.now }),
  "weekly-summary": ({ parts }) => async ({ byHand = false } = {}) => weeklySummary({ byHand, registry: parts.registry, email: parts.email, to: ownerOf(parts.env), settings: await parts.live(), shopData: parts.shopData ?? null, now: parts.now }),
  "switch-note": ({ parts }) => () => switchNote({ registry: parts.registry, email: parts.email, to: ownerOf(parts.env), now: parts.now }),
  "chitchats-note": ({ parts }) => () => chitChatsNote({ stores: parts.chitchatsStores, registry: parts.registry, email: parts.email, to: ownerOf(parts.env), now: parts.now }),
  // Only asked for here: it needs to make and remove a database, which the server's account may not (drillRequest.js).
  "restore-drill": ({ parts }) => () => askForDrill({ state: parts.platformState, now: parts.now }),
});

/**
 * The jobs that can't run yet, whatever the settings: their schedules are made paused. (Trial tips and the check-up
 * also need their secrets; server/deploy.js stops before deploying when a secret is missing, so on a deployed server
 * they run, and without them each run answers "not connected yet" and fails, which the late-job alert reports.)
 */
export const WAITING_JOBS = Object.freeze({
  "shop-maker": NOT_CONNECTED.shopMaking,
  "self-checks": NOT_CONNECTED.selfChecks,
  "running-costs": NOT_CONNECTED.runningCosts,
  "usage-meters": NOT_CONNECTED.usageMeters,
});

/** The jobs still waiting with the server's settings (server/env.yaml). */
export function waitingJobs(env = {}) {
  const shared = Boolean(String(env.SHARED_SHOPS_PROJECT ?? "").trim() && String(env.SHARED_SHOPS_DOMAIN ?? "").trim());
  // With the shared system on, it makes shops, meters each one's use and bills running costs by those meters.
  // Web addresses wait on nothing (14 November 2026): a press's own domain is looked after in whichever shared project
  // its shop is in, so that job is never in the waiting list.
  const on = new Set(shared ? ["shop-maker", "usage-meters", "running-costs", "self-checks"] : []);
  return Object.fromEntries(Object.entries(WAITING_JOBS).filter(([name]) => !on.has(name)));
}

/** The run function for one job in this world. */
export function runnerFor(world, name) {
  const make = RUNNERS[name];
  if (!make) throw new Error(`no runner for the job ${name}`);
  return make(world);
}

export const JOB_LOCK_TTL_MS = 10 * 60_000;

/** The jobs server's door. */
export function jobsHandler(world, { log = console.error, locks = null, fetch = globalThis.fetch } = {}) {
  const activeLocks = new Map();
  const acquireLock = async (name, nowMs) => {
    if (locks?.acquire) return locks.acquire(name, JOB_LOCK_TTL_MS, nowMs);
    const prev = activeLocks.get(name);
    if (prev && prev > nowMs) return false;
    activeLocks.set(name, nowMs + JOB_LOCK_TTL_MS);
    return true;
  };
  const releaseLock = async (name) => {
    if (locks?.release) return locks.release(name);
    activeLocks.delete(name);
  };

  return async function handle(request) {
    const path = String(request?.path ?? "");
    if (/^\/jobs\/_tick\/?$/.test(path)) {
      if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
      const nowMs = (world.parts?.now?.() ?? new Date()).getTime();
      const waiting = waitingJobs(world.parts?.env ?? {});
      const statuses = new Map((await world.jobs.jobsStatus({ now: new Date(nowMs), newestOnly: true })).map((s) => [s.name, s]));
      const due = JOBS.filter((job) => {
        // Paused by the owner, or waiting for something to be switched on: nothing calls it.
        if (waiting[job.name] || statuses.get(job.name)?.waitsOn === "you" || !RUNNERS[job.name]) return false;
        const lastMs = statuses.get(job.name)?.lastRun?.startedAt ? Date.parse(statuses.get(job.name).lastRun.startedAt) : 0;
        return isCronDue(job, nowMs, lastMs);
      });
      const ran = [];
      let next = 0;
      const worker = async () => {
        while (next < due.length) {
          const job = due[next++];
          if (!(await acquireLock(job.name, nowMs))) {
            ran.push({ name: job.name, ok: true, skipped: true, reason: "already_running" });
            continue;
          }
          try {
            const run = await world.jobs.runJob(job.name, runnerFor(world, job.name));
            if (!run.ok) log(`job ${job.name} failed: ${run.error}`);
            ran.push({ name: job.name, ok: run.ok, ms: run.ms });
          } finally {
            await releaseLock(job.name);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, due.length) }, worker));
      const heartbeatUrl = String(world.parts?.env?.HEARTBEAT_URL ?? "").trim();
      if (heartbeatUrl && typeof fetch === "function") {
        await fetch(heartbeatUrl, { method: "POST", signal: AbortSignal.timeout(5000) }).catch(() => {});
      }
      return { status: 200, body: { ok: ran.every((r) => r.ok), ran } };
    }
    const match = /^\/jobs\/([a-z0-9-]+)\/?$/.exec(path);
    if (!match || !jobNamed(match[1]) || !RUNNERS[match[1]]) return { status: 404, body: { ok: false, message: "There's no job with that name." } };
    if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
    const name = match[1];
    const run = await world.jobs.runJob(name, runnerFor(world, name));
    if (!run.ok) log(`job ${name} failed: ${run.error}`);
    return { status: run.ok ? 200 : 500, body: { ok: run.ok, run } };
  };
}

export { JOBS, NotConnected };
