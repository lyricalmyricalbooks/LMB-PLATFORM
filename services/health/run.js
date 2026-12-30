// Runs the health checks or the nightly backups for real. Needs the platform project (docs/test-shop.md steps 1–2) and
// a schedule to call it (every 15 minutes, and once a night); nothing in the platform's tests runs it.
//
//   HEALTH_ALERT_TO=<the platform's alert address> node services/health/run.js checks
//   node services/health/run.js nightly
//   HEALTH_ALERT_TO=<the platform's alert address> node services/health/run.js botcheck   # daily (plan 15.18)
//   HEALTH_ALERT_TO=<the platform's alert address> node services/health/run.js drill   # monthly (plan 13.5)
//
// The token comes from `gcloud auth print-access-token`. Alerts go through the platform's email service, which reads its own
// settings; this file never reads a key.
import { pathToFileURL } from "node:url";
import { shopStores } from "../../clients/shared.js";
import { firestoreClient } from "../../clients/firestore.js";
import { googleClients } from "../../clients/google.js";
import { firestoreRegistry } from "../../clients/registry.js";
import { siteCheckClient } from "../../clients/shop.js";
import { firestoreJobRuns, firestorePlatformState, firestoreSentLog, firestoreSupport } from "../../clients/stores.js";
import { gcloudToken } from "../../release-check/run.js";
import { PLATFORM_PROJECT } from "../../setup/real.js";
import { republishStatus } from "../../status/publish.js";
import { guardRelease } from "./releaseGuard.js";
import { createEmailService } from "../email/index.js";
import { createEmailSwitch } from "../email/switch.js";
import { withAlertFallback } from "./alertSink.js";
import { firestoreSignupStores } from "../../clients/platformStores.js";
import { alertStuckSignups, healthChecks } from "./checks.js";
import { runBotCheckWatch } from "./botCheck.js";
import { runNightlyBackups } from "./nightly.js";
import { runRestoreDrill } from "./restoreDrill.js";
import { runHealth } from "./runner.js";
import { createJobs, jobSwitches } from "../jobs/index.js";
import { createOwnerAlerts } from "../ownerAlerts/index.js";
import { watchForPhone } from "../ownerAlerts/watch.js";
import { controlRoomAdmins } from "../../control-room/controlRoom.js";
import { platformSettings } from "../settings.js";
import { recordDay } from "../../control-room/thirtyDays.js";
import { stuckNow } from "../../setup/openingDoctor.js";

/** `projectId`: the platform project; the hosted jobs server passes its own (server/jobs.js). */
export async function realHealth({ job, env = process.env, fetch = globalThis.fetch, token = gcloudToken, projectId = PLATFORM_PROJECT, waiting = {}, print = console.log }) {
  if (!["checks", "nightly", "drill", "botcheck"].includes(job)) throw new Error('say which job to run: "checks", "nightly", "drill" or "botcheck"');
  if (job !== "nightly" && !env.HEALTH_ALERT_TO) throw new Error("HEALTH_ALERT_TO is not set");
  const platform = firestoreClient({ fetch, token, projectId });
  const registry = firestoreRegistry(platform);
  // Each shop's data: its folder in the shared project once SHARED_SHOPS_PROJECT is set (clients/shared.js).
  const { shopDb } = shopStores({ env, fetch, token, rowOf: (shopId) => registry.getShop(shopId) });
  const nightly = job === "nightly"
    ? await runNightlyBackups({ registry, backups: googleClients({ fetch, token }).backups, shopDb, print })
    : null;
  if (job === "nightly" && !env.HEALTH_ALERT_TO) return nightly;
  const sentLog = firestoreSentLog(platform);
  const emailSwitch = createEmailSwitch({ env, state: firestorePlatformState(platform) });
  const baseNotify = createEmailService({ env, fetch, token, registry, sentLog, sending: () => emailSwitch.isOn() });
  const notify = withAlertFallback(baseNotify, {
    webhookUrl: env.ALERT_WEBHOOK_URL, fetch,
    sentCountToday: () => sentLog.countSince?.("platform", new Date(Date.now() - 24 * 3600_000).toISOString()) ?? 0,
  });
  if (job === "nightly") {
    const { signups } = firestoreSignupStores(platform);
    // Only a note about sign-ups: one that can't be sent must never make the night's copies look like they failed.
    await alertStuckSignups({ signups, notify, alertTo: env.HEALTH_ALERT_TO }).catch((error) => console.error(`the stuck sign-ups note wasn't sent: ${error.message}`));
    return nightly;
  }
  if (job === "drill") {
    const google = googleClients({ fetch, token });
    // Written down like any other job's run, so "What runs by itself" shows how the drill went, not only that it was asked for.
    let result = null;
    const run = await createJobs({ store: firestoreJobRuns(platform), waiting }).runJob("restore-drill", async () => (result = await runRestoreDrill({ registry, backups: google.backups, firestore: google.firestore, notify, config: { alertTo: env.HEALTH_ALERT_TO }, print })));
    if (!result) throw new Error(run.error);
    return result;
  }
  if (job === "botcheck") {
    await runBotCheckWatch({ registry, google: googleClients({ fetch, token }), platformState: firestorePlatformState(platform), notify, config: { alertTo: env.HEALTH_ALERT_TO }, print });
    return { ok: true };
  }
  const result = await runHealth({ registry, checks: healthChecks({ siteCheck: siteCheckClient({ fetch }), fetch, shopDb }), notify, config: { alertTo: env.HEALTH_ALERT_TO }, print });
  // The public status page's summary, from the rows this run just updated (status/), keeping any active team note.
  const state = firestorePlatformState(platform);
  await republishStatus({ registry, platform, state });
  // Today's square on Behind the scenes' 30-day strips (control-room/thirtyDays.js). Never fails the checks.
  const jobs = await createJobs({ store: firestoreJobRuns(platform), waiting, switches: jobSwitches(state) }).jobsStatus({ newestOnly: true }).catch(() => null);
  const stuck = await firestoreSignupStores(platform).signups.list().then((list) => stuckNow(list), () => null);
  await recordDay({ rows: await registry.listShops(), jobs, stuck, state }).catch((error) => print(`The day's record wasn't kept: ${error.message}`));
  // An update that shops started failing right after stops by itself (releaseGuard.js).
  const guard = await guardRelease({ registry, state, notify, alertTo: env.HEALTH_ALERT_TO }).catch((error) => ({ error: error.message }));
  if (guard?.stopped) print(`Updates paused: ${guard.failing.length} of ${guard.onRelease} shops on ${guard.version} started failing after it.`);
  // Last, so it sees everything this run wrote: what stopped or came back buzzes the owner's phone (services/ownerAlerts).
  const alerts = createOwnerAlerts({ state, admins: controlRoomAdmins(env), fetch, subject: `mailto:${platformSettings(env).supportEmail}`, print });
  await watchForPhone({ alerts, registry, state, sentLog, tickets: firestoreSupport(platform), signups: firestoreSignupStores(platform).signups }).catch((error) => print(`Phone alerts weren't checked: ${error.message}`));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await realHealth({ job: process.argv[2] });
  process.exitCode = result.ok === false ? 1 : 0;
}
