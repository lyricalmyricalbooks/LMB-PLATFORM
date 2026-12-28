// The jobs page (code plan 19.11): every job the platform runs on a schedule, each run recorded, and an email when one
// stops running.
//
//   JOBS                      every scheduled job in the code, with how often it is meant to run
//   createJobs({ store, email, alertTo, waiting, now })
//     runJob(name, fn)        runs one job and records it: { name, startedAt, finishedAt, ms, ok, error, summary }.
//                             Never throws: a failed job is a run with ok false (the hosted scheduler reads `ok`).
//                             Each job keeps its last 50 runs. After a run it checks the other jobs are on time (at
//                             most once every 5 minutes, reading only each job's newest run).
//     jobsStatus({ now })     each job: its last run, last success, how long it took, and `late` when the last run
//                             started more than twice its gap ago. A job that has never run is `never`, not late: until
//                             a schedule calls it, nothing could have run it.
//                             `waitsOn` says a job isn't in trouble, only waiting for someone to switch something on:
//                             "switch" (it is in `waiting`, so nothing calls it) or "email" (the only thing its last run
//                             couldn't do was send an email, while email sending is off).
//     alertLate({ now })      emails the alert address (HEALTH_ALERT_TO, the health checks' address) once for each job
//                             that has gone late; it emails again only after the job has run on time and gone late again
//
// Clients passed in:
//   store   the run log (fakes.js has one in memory; clients/stores.js firestoreJobRuns is the real one):
//           add(name, run) keeps the newest KEEP_RUNS per job; list(name, { limit }) -> runs, newest first;
//           getState(name) / setState(name, state): whether the late alert was sent
//   email   sendPlatform(message) (services/email)
//   switches () -> { off: { name: { by, at } }, started: { name: when } } (jobSwitches): a paused job is never late and its
//           `waitsOn` is "you"; one started again counts from then
//   waiting the jobs whose schedule is paused, { name: … } (server/jobs.js waitingJobs): never late
//   alertTo the platform's alert address; without it nothing is emailed and the page still shows the late jobs
//
// The hosted schedules wrap each job: `jobs.runJob("health-checks", () => realHealth({ job: "checks" }))`; server/jobs.js
// gives every job here its runner and server/schedules.js its time (a test fails when one is missing).
import { EMAIL_OFF } from "../settings.js";

export const KEEP_RUNS = 50;
export const LATE_TIMES = 2;
export const JOB_LATE = "job-late";
/** How often, at most, a finished run also checks the other jobs are on time. */
export const LATE_CHECK_MINUTES = 5;
const DAY = 24 * 60;

/** Every scheduled job in the platform's code. `every` is the intended gap, in minutes. */
export const JOBS = Object.freeze([
  { name: "health-checks", words: "Health checks of every shop, and the status page", every: 15, code: "services/health/run.js checks" },
  { name: "shop-maker", words: "Make the shops waiting in the sign-up line", every: 5, code: "signup/shopMaker.js sweep" },
  { name: "shop-pages", words: "Draw a shop's pages again minutes after its products, pages or services change, so search engines read what is there now", every: 5, code: "services/release-runner/drawing.js startDrawing" },
  { name: "web-addresses", words: "Check web addresses: new ones until they work, and each one once a day (still working, and when it runs out)", every: 10, code: "services/domains/domains.js checkAll" },
  { name: "nightly-backups", words: "Nightly backups of every shop and the stockroom", every: DAY, code: "services/health/run.js nightly" },
  { name: "bot-check", words: "Watch for sudden bot traffic on live shops", every: DAY, code: "services/health/run.js botcheck" },
  { name: "keep-times", words: "Remove records past the time they are kept", every: DAY, code: "services/retention/run.js" },
  { name: "self-checks", words: "Self-checks of every live shop", every: DAY, code: "control-room/self-check.js" },
  { name: "closing", words: "Close unpaid or ended shops on their dates", every: DAY, code: "services/billing/closing.js sweep" },
  { name: "terms-notice", words: "Email presses on older terms what changed, 30 days before the new words apply", every: DAY, code: "terms/notice.js sweep" },
  { name: "every-app", words: "Give a shop still on the shop or stockroom plan both apps, at the same fee", every: DAY, code: "services/billing/billing.js giveEveryApp" },
  { name: "dropped-apps", words: "Close an app a plan dropped once its month ends", every: DAY, code: "services/billing/billing.js closeDroppedApps" },
  { name: "drift-watch", words: "Spot paying presses whose shop has gone quiet (and send one gentle check-in), moves from an old shop left part-way, and newsletters that stopped", every: DAY, code: "control-room/driftWatch.js sweep" },
  { name: "setup-clock", words: "Warn presses whose setup hasn't been visited, then clear it after 60 days", every: DAY, code: "signup/setupClock.js sweep" },
  { name: "trial-tips", words: "Setup tips during the free trial", every: DAY, code: "services/trial-tips/index.js run" },
  { name: "shop-checkup", words: "The monthly check-up email to each live shop (it runs daily and sends each shop one a month)", every: DAY, code: "services/checkup/index.js run" },
  { name: "connection-check", words: "Check each shop's Google, QuickBooks and social connections still work, and list the ones that stopped", every: DAY, code: "control-room/connectionsDesk.js runConnectionCheck" },
  { name: "bookkeeping", words: "Send the day's sales to each press's bookkeeping", every: DAY, code: "services/accounting/index.js nightly" },
  { name: "usage-meters", words: "Count each shop's use in the shared system, and split last month's Google bill by it", every: DAY, code: "services/usage/meters.js runUsageMeters" },
  { name: "running-costs", words: "Put last month's running cost on each shop's next bill (from the 3rd), and email presses whose month looks set to pass their amount", every: DAY, code: "services/billing/runningCostJob.js runRunningCosts" },
  { name: "bank-feed", words: "Disconnect the banks of paused and closed shops, and put last month's bank feed add-on on each shop's next bill", every: DAY, code: "services/bankfeed/index.js runBankFeed" },
  { name: "texts", words: "Put last month's text-message reminders on each shop's next bill, at cost", every: DAY, code: "services/texts/index.js runTexts" },
  { name: "helper", words: "Put last month's shop helper use on each shop's next bill, at cost", every: DAY, code: "services/helper/index.js runHelper" },
  { name: "income-record", words: "Write down the night's income, and remind presses a month before their card runs out", every: DAY, code: "control-room/nightly.js runBusinessNightly" },
  { name: "app-alerts", words: "Tell installed apps about new orders, sent orders, refunds, product and stock changes", every: 5, code: "services/apps/alerts.js sweep" },
  { name: "chitchats-tracking", words: "Mark orders sent once Chit Chats has their tracking numbers", every: 10, code: "services/chitchats/app.js sweep" },
  { name: "mailchimp-sync", words: "Add confirmed newsletter readers to each press's Mailchimp audience and carry unsubscribes both ways", every: 15, code: "services/mailchimp/app.js sweep" },
  { name: "ads", words: "Look after every shop's running ads: what they spent, products that sold out, last days, and any pause a company didn't take", every: 60, code: "services/ads/ads.js sweep" },
  { name: "connectors", words: "Keep the apps shops connected in step: newsletter readers in Klaviyo and MailerLite, orders to send again, and Stallion tracking", every: 10, code: "services/connectors/connectors.js sweep" },
  { name: "press-messages", words: "Take ended messages off shop admins, and reach shops opened since", every: 60, code: "control-room/messages.js sweep" },
  { name: "letters", words: "Send the messages you just approved in Messages, once their five minutes to stop have passed", every: 5, code: "control-room/letters.js tick" },
  { name: "chitchats-note", words: "Morning note to the platform owner (and each press) naming orders that went late or hit a problem in Chit Chats, and shops whose Chit Chats details stopped working", every: DAY, code: "control-room/chitChatsNote.js chitChatsNote" },
  { name: "switch-note", words: "Morning note to the platform owner naming card switches between Stripe and Square left waiting two days, and presses whose Stripe payouts have been paused two days", every: DAY, code: "control-room/switchNote.js switchNote" },
  { name: "weekly-summary", words: "Monday email to the platform owner: income, new shops, shops leaving and what is waiting", every: 7 * DAY, code: "control-room/weeklySummary.js weeklySummary" },
  { name: "paid-no-order", words: "Daily look for cards the card company says were paid while the shop's order is still unpaid, with a note to the platform owner", every: DAY, code: "services/health/paidNoOrder.js dailyPaidNoOrder" },
  { name: "starter-scores", words: "Weekly speed and accessibility test of every starter website's sample shop (Google PageSpeed Insights, free), shown on Websites › Starter websites", every: 7 * DAY, code: "control-room/starterScores.js run" },
  { name: "search-watch", words: "Nightly read of what Google reads on every live shop's website (robots file, sitemap, home page, three product pages), shown on Websites › Search", every: DAY, code: "control-room/searchWatch.js run" },
  { name: "phone-speed", words: "Nightly test of how fast shops' home pages open on a phone (Google PageSpeed Insights, free): each shop once a week, a slow one every night, shown on Websites › Speed on phones", every: DAY, code: "control-room/phoneSpeed.js run" },
  { name: "morning-look", words: "Early look at every open shop: its last sale, last email, emails that are stuck and its last backup, shown on Shops › This morning", every: DAY, code: "control-room/morning.js run" },
  { name: "morning-note", words: "Morning email to the platform owner: what needs them today, and what Autopilot did since yesterday", every: DAY, code: "control-room/morningNote.js run" },
  { name: "autopilot", words: "What the control room does by itself: finds what needs doing, and does the parts that are switched on", every: 15, code: "control-room/autopilot.js run" },
  { name: "banned-scan", words: "Weekly look through live shops' products for things that can't be sold on Colophon, with a note to the platform owner", every: 7 * DAY, code: "control-room/bannedScan.js weeklyBannedScan" },
  { name: "deletion-note", words: "Weekly note to the platform owner listing closed apps about to be deleted", every: 7 * DAY, code: "control-room/deletionNote.js weeklyDeletionNote" },
  { name: "restore-drill", words: "Monthly test that a backup can be restored", every: 30 * DAY, code: "services/health/run.js drill" },
]);

/**
 * What the owner may pause from the control room is every job but these: shops stop working, a promise is broken, or a
 * month is never billed without them (the last four bill the month before, and only that one).
 */
export const NEVER_PAUSED = Object.freeze(new Set(["health-checks", "shop-maker", "web-addresses", "nightly-backups", "keep-times", "closing", "terms-notice", "income-record", "usage-meters", "autopilot", "running-costs", "bank-feed", "texts", "helper"]));
/** platformState/jobSwitches { off: { <job>: { by, at } }, started: { <job>: when it was started again } }. */
export const JOB_SWITCHES = "jobSwitches";
export const jobSwitches = (state) => async () => {
  const { off = {}, started = {} } = (await state.get(JOB_SWITCHES)) ?? {};
  return { off: Object.fromEntries(Object.entries(off).filter(([name, one]) => one && !NEVER_PAUSED.has(name))), started };
};

const BY_NAME = new Map(JOBS.map((job) => [job.name, job]));
export const jobNamed = (name) => BY_NAME.get(name) ?? null;

const plainError = (error) => String(error?.message ?? error ?? "it stopped with no reason given").replace(/\s+/g, " ").trim().slice(0, 300);

/**
 * The entries of a sweep that answers one line per shop (web addresses, own sending addresses) whose check threw:
 * those sweeps catch each shop's failure so the others still run, and mark it `state: "failed"`.
 */
const failedEntries = (list) => list.filter((entry) => entry && typeof entry === "object" && entry.state === "failed");

/** A short summary of what a job returned: its own `summary`, or its counts ("checked 3, sent 1"). */
export function summaryOf(result) {
  if (typeof result === "string") return result.slice(0, 200);
  if (Array.isArray(result)) {
    const failed = failedEntries(result).length;
    return `checked ${result.length}${failed ? `, failed ${failed}` : ""}`;
  }
  if (!result || typeof result !== "object") return "";
  if (typeof result.summary === "string") return result.summary.slice(0, 200);
  const counts = Object.entries(result).filter(([, v]) => Number.isInteger(v)).map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()} ${v}`);
  const lists = Object.entries(result).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()} ${v.length}`);
  return [...counts, ...lists].join(", ").slice(0, 200);
}

export function drillSummary(result) {
  if (result?.ran === false) return ("Skipped · " + (result.reason || "no drill performed")).slice(0, 200);
  if (result?.ran === true) return ((result.ok === true ? "Passed" : "Failed") + " · " + result.shopId).slice(0, 200);
  return summaryOf(result);
}

/**
 * True when every failure a run names is "email sending is off". Runs list their failures with ";" between them, so one
 * shop's real trouble next to an unsent email still counts as trouble (and so does a list cut short).
 */
export const onlyEmailOff = (error) => Boolean(error) && String(error).split(/;\s*/).every((one) => one.includes(EMAIL_OFF));

export function createJobs({ store, email = null, alertTo = null, waiting = {}, switches = async () => ({ off: {}, started: {} }), now = () => new Date() }) {
  if (!store) throw new Error("the jobs page needs its run log");

  /** A job started again counts from then, not from its last run before the pause: it gets its usual time to run. */
  const isLate = (job, last, nowMs, { off, started }) => !waiting[job.name] && !off[job.name] && Boolean(last)
    && nowMs - Math.max(Date.parse(last.startedAt), Date.parse(started?.[job.name] ?? "") || 0) > LATE_TIMES * job.every * 60_000;
  const waitsOn = (job, last, late, off) => (waiting[job.name] ? "switch" : off[job.name] ? "you" : last && !late && last.ok === false && onlyEmailOff(last.error) ? "email" : null);

  async function statusRows(at, newestOnly, prefetchedSummaries = null) {
    const nowMs = at.getTime();
    const flips = await switches();
    const { off } = flips;
    const summaries = prefetchedSummaries ?? (newestOnly && typeof store.getAllSummaries === "function" ? await store.getAllSummaries() : null);
    const rows = [];
    for (const job of JOBS) {
      if (summaries) {
        const entry = summaries[job.name] ?? null;
        const last = entry?.lastRun ?? null;
        const late = isLate(job, last, nowMs, flips);
        rows.push({
          name: job.name, words: job.words, every: job.every,
          lastRun: last ? { startedAt: last.startedAt, finishedAt: last.finishedAt, ms: last.ms, ok: last.ok, error: last.error ?? null, summary: last.summary ?? "" } : null,
          lastSuccessAt: entry?.lastSuccessAt ?? null,
          late,
          waitsOn: waitsOn(job, last, late, off), pausedAt: off[job.name]?.at ?? null, pausedBy: off[job.name]?.by ?? null,
          never: !last,
          runs: last ? 1 : 0,
        });
        continue;
      }
      const runs = await store.list(job.name, { limit: newestOnly ? 1 : KEEP_RUNS });
      const last = runs[0] ?? null;
      const lastOk = runs.find((run) => run.ok) ?? null;
      const late = isLate(job, last, nowMs, flips);
      rows.push({
        name: job.name, words: job.words, every: job.every,
        lastRun: last ? { startedAt: last.startedAt, finishedAt: last.finishedAt, ms: last.ms, ok: last.ok, error: last.error ?? null, summary: last.summary ?? "" } : null,
        lastSuccessAt: lastOk?.startedAt ?? null,
        late,
        waitsOn: waitsOn(job, last, late, off), pausedAt: off[job.name]?.at ?? null, pausedBy: off[job.name]?.by ?? null,
        never: !last,
        runs: runs.length,
      });
    }
    return rows;
  }

  /** `newestOnly` reads just each job's last run (enough to tell late from on time): what the late check uses. */
  async function jobsStatus({ now: at = now(), newestOnly = false } = {}) {
    return statusRows(at, newestOnly);
  }

  async function alertLate({ now: at = now() } = {}) {
    const sent = [];
    const summaries = typeof store.getAllSummaries === "function" ? await store.getAllSummaries() : null;
    const rows = await statusRows(at, true, summaries);
    for (const row of rows) {
      const state = summaries ? (summaries[row.name] ?? {}) : ((await store.getState(row.name)) ?? {});
      if (!row.late) {
        // Back on time: the next time it goes late is a new alert.
        if (state.lateAlertedAt) await store.setState(row.name, { ...(summaries ? ((await store.getState(row.name)) ?? {}) : state), lateAlertedAt: null, backOnTimeAt: at.toISOString() });
        continue;
      }
      if (state.lateAlertedAt || !email || !alertTo) continue;
      try {
        await email.sendPlatform({
          kind: JOB_LATE, to: alertTo, idempotencyKey: `job-late-${row.name}-${row.lastRun.startedAt}`,
          data: { job: row.name, words: row.words, every: row.every, lastRunAt: row.lastRun.startedAt },
        });
      } catch (failure) {
        // Left unmarked, so the next check sends it again.
        console.error(`couldn't send the late alert for ${row.name}: ${plainError(failure)}`);
        continue;
      }
      const latestState = summaries ? ((await store.getState(row.name)) ?? {}) : state;
      await store.setState(row.name, { ...latestState, lateAlertedAt: at.toISOString() });
      sent.push(row.name);
    }
    return { alerted: sent };
  }

  // The check after each run happens at most once every LATE_CHECK_MINUTES (the shop maker runs every minute, and each
  // check reads two records per job).
  let lastCheckMs = -Infinity;

  return {
    jobsStatus,
    alertLate,

    /** Runs one job and records the run. Returns the run. */
    async runJob(name, fn, { by = null, reason = null } = {}) {
      if (!jobNamed(name)) throw new Error(`there is no job called ${name}`);
      const started = now();
      let ok = true;
      let error = null;
      let result;
      try {
        result = await fn();
        if (result && typeof result === "object" && result.ok === false) {
          ok = false;
          error = plainError(result.error ?? (typeof result.detail === "string" && result.detail ? result.detail : null) ?? "it finished but said something went wrong");
        } else if (Array.isArray(result) && failedEntries(result).length) {
          // Every shop failing (a refused key, a provider down) must not show as a run that went well.
          const failed = failedEntries(result);
          ok = false;
          error = plainError(`${failed.length} of ${result.length} failed: ${failed.slice(0, 3).map((f) => `${f.shopId ?? "?"}: ${f.detail ?? "no reason given"}`).join("; ")}`);
        }
      } catch (failure) {
        ok = false;
        error = plainError(failure);
      }
      const finished = now();
      const run = {
        name, startedAt: started.toISOString(), finishedAt: finished.toISOString(), ms: Math.max(0, finished.getTime() - started.getTime()),
        ok, error, summary: name === "restore-drill" ? drillSummary(result) : summaryOf(result), ...(by ? { by } : {}), ...(reason ? { reason } : {}),
      };
      await store.add(name, run);
      if (finished.getTime() - lastCheckMs >= LATE_CHECK_MINUTES * 60_000) {
        lastCheckMs = finished.getTime();
        try {
          await alertLate({ now: finished });
        } catch (failure) {
          console.error(`couldn't check the jobs are on time: ${plainError(failure)}`);
        }
      }
      return run;
    },
  };
}
