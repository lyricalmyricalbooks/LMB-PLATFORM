// The staged update for the shared system (docs/shared-system.md, phase 7). Every shop lives in one Firebase project,
// so a release goes to a project, not to a shop: the shared test project first (`lmb-test-shop`, with the test shop in
// it), then the live shared project. Each project gets the same build the per-project runner makes (builder.js):
//
//   1. rules: the shop's (Firestore, Storage) and the stockroom's (its database, the Realtime Database, its bucket),
//      stamped with the release;
//   2. the shared server's code, with the server's own settings (`sharedServerEnv`: the same for every shop; each
//      shop's own settings are fields of its record);
//   3. the one Hosting site, the front door for every shop, with the stockroom under /stockroom (in the test project
//      it is copied to each test shop's own site too: `extraSites`);
//   4. a check: every part's stamp is this release, one shop in the project answers at its own address (home, /admin,
//      its profile, the stockroom), and in the test project every test shop answers and passes the full release check
//      (the book test shop and the general one, setup/testShopPlace.js);
//   5. each shop's own pages drawn again from its own books (setup/shopSite.js), one shop at a time. A shop whose
//      pages fail keeps its last good ones (nothing is uploaded), is listed, and the release goes on: the code is the
//      same for every shop, so one shop's catalogue never holds the others back.
//
// A failed check puts that project back on the release it had before (the stamp on its live rules), checks it again,
// and stops: the live project never gets a release its test project refused. A project with no earlier release stops
// for a person. Data changes (functions/migrations) are kept per project, so the shared release refuses to start
// while the list has any: they must first learn to run in each shop's folder.
//
// Safe to re-run: a project already on the release, with its stamps and check in order, is left alone and only its
// shops' pages are drawn again. One shared release runs at a time (a registry lock). Everything is recorded: the run
// in the registry (`recordRelease`, kind "shared-release"), each shop's pages in its audit log, and each shop whose
// pages went out gets `release: { version, at, runId }` on its row.
import { randomUUID } from "node:crypto";
import { REGION } from "../../setup/steps.js";
import { shopPlaces } from "../../clients/shared.js";

export const SHARED_RELEASE_LOCK = "_shared-release";
export const LOCK_MINUTES = 120;
export const SHARED_APPS = Object.freeze(["shop", "stockroom"]);
const VERSION = /^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/;
const PROJECT = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const REGION_NAME = /^[a-z]+-[a-z]+[0-9]{1,2}$/;

const message = (error) => (error instanceof Error ? error.message : String(error));
const usable = (version) => (version && version !== "unknown" && !version.includes("+") ? version : undefined);

/**
 * The shared server's settings file (functions/.env.<project>): what is the same for every shop. Each shop's own
 * settings (SHOP_KEYS in setup/sharedSteps.js) are fields of its record, read per request (functions/shopConfig.js).
 * `platformUrl` is the platform's address (its /api/payments, /api/email/shop, /api/domains, /api/google, /api/apps, /api/receipts and /api/bank-feed doors).
 */
export function sharedServerEnv({ platformUrl, region = REGION }) {
  const base = String(platformUrl ?? "").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/.test(base)) throw new Error(`"${platformUrl}" isn't the platform's https address`);
  if (!REGION_NAME.test(region)) throw new Error(`"${region}" isn't a functions region`);
  return [
    // Every shop pays through the platform's payment service, so the server loads the platform key at start.
    `SHOP_PAYMENT_MODE="platform"`,
    `SHOP_PAYMENTS_SERVICE_URL="${base}/api/payments"`,
    `SHOP_FUNCTIONS_REGION="${region}"`,
    `PLATFORM_EMAIL_URL="${base}/api/email/shop"`,
    `PLATFORM_DOMAINS_URL="${base}/api/domains"`,
    // Connect Google (LMB-PLATFORM google/, on the platform's web server): the shop's Settings › Google page asks it.
    // Until the platform has the Google keys it answers "coming soon".
    `PLATFORM_GOOGLE_URL="${base}/api/google"`,
    // The app store's shop door (services/apps/shopDoor.js, plan 26.5): Settings › Apps lists the installed apps and the
    // store, and Add opens each app's connect page. Without it the page shows only the shop's own app activity.
    `PLATFORM_APPS_URL="${base}/api/apps"`,
    // The QuickBooks link (services/accounting/hosted.js): Settings › Bookkeeping. The page stays hidden until the
    // platform has Intuit's keys and ACCOUNTING_ENABLED.
    `PLATFORM_ACCOUNTING_URL="${base}/api/accounting"`,
    // Social channels (services/social/hosted.js): Channels connects Facebook & Instagram, Pinterest and TikTok.
    // Until the platform has the networks' keys and SOCIAL_ENABLED, the page shows the by-hand steps.
    `PLATFORM_SOCIAL_URL="${base}/api/social"`,
    // Ads (services/ads/hosted.js): Marketing › Ads makes ads in the shop's own ad accounts. Until ADS_PLACES names a
    // place, the page stays hidden.
    `PLATFORM_ADS_URL="${base}/api/ads"`,
    // Marketplaces (services/marketplaces/hosted.js): Channels lists products on eBay and Amazon, and their orders arrive in Orders.
    // Until MARKETPLACE_PLACES names a place, a place stays out of the list.
    `PLATFORM_MARKETPLACES_URL="${base}/api/marketplaces"`,
    // Receipts by email (services/receipts, beta): Bookkeeping › Receipts gives the shop its receipts address and
    // collects what was forwarded to it. Until the platform has RECEIPT_MAIL on, the card says "Opening soon".
    `PLATFORM_RECEIPTS_URL="${base}/api/receipts"`,
    // Bank feed (services/bankfeed, beta, a paid add-on): Bookkeeping › Transactions connects the shop's bank through
    // Plaid. Until the platform has BANK_FEED on, the card says "Opening soon".
    `PLATFORM_BANK_FEED_URL="${base}/api/bank-feed"`,
    // Text-message reminders (services/texts): Bookings sends reminders by text to clients who asked. Until the platform
    // has TEXTS on, the switch says "Opening soon".
    `PLATFORM_TEXTS_URL="${base}/api/texts"`,
    // The shop helper (services/helper): the one door to the AI, with the owner's switch and monthly limit.
    `PLATFORM_HELPER_URL="${base}/api/helper"`,
    "",
  ].join("\n");
}

/**
 * The profile the shared project's own deploy reads (never served: the front door answers each shop's own). It names
 * the project, the stockroom's database and bucket (apps/stockroom/scripts/deployConfig.mjs), both apps (so the site
 * carries the stockroom under /stockroom) and the functions' region (the front door's rewrites).
 */
export function sharedProjectProfile(projectId, { region = REGION } = {}) {
  if (!PROJECT.test(projectId ?? "")) throw new Error(`"${projectId}" isn't a Firebase project id`);
  const profile = {
    version: 1,
    shared: true,
    apps: { shop: true, stockroom: true },
    functionsRegion: region,
    firebase: { projectId },
    stockroom: { firestoreDatabase: "stockroom", storageBucket: `${projectId}-stockroom` },
  };
  return `window.__SHOP_PROFILE__=${JSON.stringify(profile)};`;
}

/**
 * `runSharedRelease({ version, projects, registry, auditLog, builder, deploy, siteCheck, releaseCheck, publishShop,
 *                     migrations, platformUrl, region, dryRun, print, paused, keepOnFailedCheck })`
 * - `projects`: the shared projects in order, `[{ projectId, test: true }, { projectId }]`; the first must be the test one.
 * - `deploy`: clients/deploy.js (its profile for a shared project is `sharedProjectProfile`).
 * - `publishShop(row, version)`: draws one shop's pages from the release's build and uploads them (setup/shopSite.js).
 * - `notesOf(version)`: what's new in it, in shop owners' words (notes.js), kept with the run for the control room.
 * - `migrations`: the number of data changes in the release (apps/shop/functions/migrations/list.js).
 * - `keepOnFailedCheck`: a merge's update of the test shop alone. When only the release check fails (every part is on
 *   the version and answers), the test shop keeps it to be looked at (status "kept-check-failed") and the run fails;
 *   a broken deploy still goes back. Never with the live project: real shops only get a version that passed.
 */
export async function runSharedRelease({
  version, projects = [], registry, auditLog, builder, deploy, siteCheck, releaseCheck, publishShop, migrations = 0,
  migrationList = [], runMigration = null, prepareTestShops = null, notesOf = null, functionsHashOf = null,
  platformUrl, region = REGION, dryRun = false, print = () => {}, now = () => new Date(), runId = randomUUID(),
  lockMinutes = LOCK_MINUTES, paused = async () => null, keepOnFailedCheck = false,
}) {
  if (!VERSION.test(version ?? "")) throw new Error(`"${version}" isn't a release version (like 1.4.0)`);
  if (!projects.length || projects[0].test !== true) throw new Error("a shared release starts with the shared test project");
  if (new Set(projects.map((p) => p.projectId)).size !== projects.length) throw new Error("a shared project is named twice");
  if (keepOnFailedCheck && projects.length !== 1) throw new Error("only a release to the shared test project alone may keep a version whose release check failed");
  for (const { projectId } of projects) if (!PROJECT.test(projectId ?? "")) throw new Error(`"${projectId}" isn't a Firebase project id`);
  if (migrations > 0 && typeof runMigration !== "function") {
    const error = `the release has ${migrations} data change(s), which still run per project; teach them to run in each shop's folder first`;
    print(`Release ${version} can't start: ${error}.`);
    return { ok: false, version, error, projects: [] };
  }
  const envFile = sharedServerEnv({ platformUrl, region });

  const rows = (await registry.listShops()).filter((row) => row?.shared === true && row.status === "live" && row.closing?.stage !== "deleted");
  const shopsOf = (projectId) => rows.filter((row) => row.projectId === projectId).sort((a, b) => a.shopId.localeCompare(b.shopId));
  const testShops = shopsOf(projects[0].projectId).filter((row) => row.testShop === true);
  if (!testShops.length) {
    const error = `${projects[0].projectId} has no live test shop, so the release has nowhere to be tried first`;
    print(`Release ${version} can't start: ${error}.`);
    return { ok: false, version, error, projects: [] };
  }
  for (const { projectId } of projects) print(`${projectId}: ${shopsOf(projectId).length} shop(s).`);
  if (dryRun) return { ok: true, dryRun: true, version, projects: projects.map(({ projectId }) => ({ projectId, shops: shopsOf(projectId).map((r) => r.shopId) })) };

  const pause = await paused();
  if (pause) {
    print(`Releases are paused by ${pause.by} (${pause.reason}); release ${version} doesn't start.`);
    return { ok: false, version, paused: pause, projects: [] };
  }
  const lockFor = () => ({ runId, takenAt: now().toISOString(), expiresAt: new Date(now().getTime() + lockMinutes * 60_000).toISOString() });
  const lock = await registry.takeLock(SHARED_RELEASE_LOCK, lockFor());
  if (!lock.taken) {
    print(`Another shared release (${lock.runId}) is running until ${lock.expiresAt}; this one stops.`);
    return { ok: false, version, locked: true, projects: [] };
  }

  const startedAt = now().toISOString();
  const results = projects.map(({ projectId }) => ({ projectId, status: "not-run" }));
  let error = null;
  let notes = null;
  try {
    try {
      await builder.build(version);
      // Only words for a page: a release never fails over them.
      notes = notesOf ? await notesOf(version).catch(() => null) : null;
    } catch (buildError) {
      error = `the build of ${version} failed: ${message(buildError)}`;
      print(`${error}. Nothing was deployed.`);
      return { ok: false, version, error, projects: results };
    }
    const ctx = { deploy, siteCheck, releaseCheck, builder, envFile, region, print, now, runId, registry, auditLog, publishShop, keepOnFailedCheck, migrations, migrationList, runMigration, functionsHashOf, functionsHashes: new Map(), drawn: new Set() };
    for (const [index, given] of projects.entries()) {
      const project = given.test ? { ...given, extraSites: extraSites(given.projectId, testShops) } : given;
      if (!(await registry.takeLock(SHARED_RELEASE_LOCK, lockFor())).taken) {
        error = "the release lock was taken over by another run";
        break;
      }
      const pausedNow = await paused();
      if (pausedNow) {
        error = `releases were paused by ${pausedNow.by} (${pausedNow.reason}) before ${project.projectId}`;
        break;
      }
      if (migrations > 0 && typeof runMigration === "function") {
        const list = migrationList.length ? migrationList : [version];
        for (const shop of shopsOf(project.projectId)) {
          for (const migration of list) {
            await runMigration(shop, migration);
            if (auditLog?.record) await auditLog.record(shop.shopId, { action: "migration", version, migration, at: now().toISOString() }).catch(() => {});
          }
        }
      }
      const samples = project.test ? testShops : shopsOf(project.projectId).slice(0, 1);
      if (project.test && typeof prepareTestShops === "function") await prepareTestShops(testShops);
      const result = await releaseProject(ctx, project, samples, version);
      if (result.status === "shipped" || result.status === "already-on" || result.status === "kept-check-failed") {
        result.pages = await publishAll(ctx, shopsOf(project.projectId), version);
      }
      Object.assign(results[index], result);
      if (result.status !== "shipped" && result.status !== "already-on") {
        error = `${project.projectId}: ${result.error}`;
        break;
      }
    }
    return { ok: !error, version, ...(error ? { error } : {}), projects: results };
  } catch (thrown) {
    // Anything thrown on the way (a check, the lock, the log) is a failed release, never one recorded as good.
    error ||= message(thrown);
    throw thrown;
  } finally {
    await registry.recordRelease({ kind: "shared-release", version, runId, startedAt, finishedAt: now().toISOString(), ok: !error, ...(error ? { error } : {}), ...(notes ? { notes } : {}), projects: results });
    await registry.releaseLock(SHARED_RELEASE_LOCK, runId);
    print(error ? `Release ${version} stopped: ${error}.` : `Release ${version} reached every shared project.`);
  }
}

/**
 * A shared project's first release (setup/make-test-shop.js): before it holds a live shop there is nothing to try a
 * release on, so `runSharedRelease` can't start there. This sends the build once (rules, the shared server, the site)
 * and checks only the stamps. It refuses a project that already has a live shop: from then on every release goes
 * through `runSharedRelease`, test project first. Takes the same lock, and records the run (kind
 * "shared-first-release").
 */
export async function firstSharedRelease({
  version, projectId, registry, builder, deploy, platformUrl, region = REGION, dryRun = false, print = () => {},
  now = () => new Date(), runId = randomUUID(), lockMinutes = LOCK_MINUTES, sleep = undefined,
}) {
  if (!VERSION.test(version ?? "")) throw new Error(`"${version}" isn't a release version (like 1.4.0)`);
  if (!PROJECT.test(projectId ?? "")) throw new Error(`"${projectId}" isn't a Firebase project id`);
  const envFile = sharedServerEnv({ platformUrl, region });
  const live = (await registry.listShops()).filter((row) => row?.shared === true && row.projectId === projectId && row.status === "live");
  if (live.length) {
    print(`${projectId} already has ${live.length} live shop(s): its releases go through the staged update (run-shared.js).`);
    return { ok: true, skipped: true, version, projectId };
  }
  if (dryRun) {
    print(`${projectId}: would build ${version} and send it (rules, the shared server, the site).`);
    return { ok: true, dryRun: true, version, projectId };
  }
  const lock = await registry.takeLock(SHARED_RELEASE_LOCK, { runId, takenAt: now().toISOString(), expiresAt: new Date(now().getTime() + lockMinutes * 60_000).toISOString() });
  if (!lock.taken) {
    print(`Another shared release (${lock.runId}) is running until ${lock.expiresAt}; this one stops.`);
    return { ok: false, locked: true, version, projectId };
  }
  const startedAt = now().toISOString();
  let error = null;
  try {
    await builder.build(version);
    await ship({ deploy, envFile, region, ...(sleep ? { sleep } : {}) }, projectId, version);
    const problems = await checkProject({ deploy }, { projectId }, [], version);
    if (problems.length) error = problems.join("; ");
  } catch (shipError) {
    error = `the first release failed: ${message(shipError)}`;
  } finally {
    await registry.recordRelease({ kind: "shared-first-release", version, runId, startedAt, finishedAt: now().toISOString(), ok: !error, ...(error ? { error } : {}), projects: [{ projectId, status: error ? "failed" : "shipped" }] });
    await registry.releaseLock(SHARED_RELEASE_LOCK, runId);
  }
  print(error ? `${projectId}: ${error}.` : `${projectId}: ${version} sent and its stamps checked.`);
  return { ok: !error, version, projectId, ...(error ? { error } : {}) };
}

/** One project: deploy, check, and go back to the release before on a failed check. */
async function releaseProject(ctx, project, samples, version) {
  const { deploy, print } = ctx;
  const { projectId } = project;
  const previous = usable((await deploy.deployed(projectId, "rules"))?.version);
  if (previous === version) {
    const parts = await checkParts(ctx, project, samples, version);
    const { problems, waiting } = parts.length ? { problems: parts } : await checkPurchase(ctx, project, samples, version);
    if (!problems.length) {
      print(projectId + " is already on " + version + "." + (waiting ? " Test purchase pending. " + waiting : ""));
      return { status: "already-on", previous, ...(waiting ? { waiting } : {}) };
    }
  }
  try {
    await ship(ctx, projectId, version, project.extraSites);
    await drawSample(ctx, project, samples, version);
    const broken = await checkParts(ctx, project, samples, version);
    if (broken.length) return rollBack(ctx, project, samples, version, previous, broken.join("; "));
    const { problems: refused, waiting } = await checkPurchase(ctx, project, samples, version);
    if (!refused.length) {
      print(waiting ? `${projectId}: ${version} sent and checked, but the test purchase waits: ${waiting}. Real shops can't get it until a purchase passes.` : `${projectId}: ${version} sent and checked.`);
      return { status: "shipped", previous: previous ?? null, ...(waiting ? { waiting } : {}) };
    }
    // A merge's own update of the test shop: the parts answer, only the release check failed. The test shop keeps the
    // new version so it can be seen and fixed; the failed check is what keeps it from any real shop.
    if (project.test === true && ctx.keepOnFailedCheck === true) {
      print(`${projectId}: ${version} stays on the test shop to look at, but ${refused.join("; ")}, so it can't go to real shops.`);
      return { status: "kept-check-failed", previous: previous ?? null, error: refused.join("; ") };
    }
    return rollBack(ctx, project, samples, version, previous, refused.join("; "));
  } catch (deployError) {
    return rollBack(ctx, project, samples, version, previous, `the deploy failed: ${message(deployError)}`);
  }
}

async function rollBack(ctx, project, samples, version, previous, error) {
  ctx.print(`${project.projectId}: ${error}.`);
  if (!previous || previous === version) {
    return { status: "failed", previous: previous ?? null, error: `${error}; there is no earlier release to go back to, so a person looks at it` };
  }
  try {
    await ctx.builder.build(previous);
    await ship(ctx, project.projectId, previous, project.extraSites);
    await drawSample(ctx, project, samples, previous);
    const problems = await checkProject(ctx, project, samples, previous);
    if (problems.length) throw new Error(problems.join("; "));
    ctx.print(`${project.projectId}: back on ${previous}.`);
    return { status: "rolled-back", previous, error };
  } catch (rollbackError) {
    return { status: "rollback-failed", previous, error: `${error}; going back to ${previous} failed too: ${message(rollbackError)}` };
  }
}

/**
 * The test project's Hosting sites besides its own: each test shop that answers at a `<site>.web.app` of its own (the
 * general test shop, setup/testShopPlace.js). A release copies the project's site to each, so every test shop runs it.
 */
export function extraSites(projectId, testShops = []) {
  const sites = new Set();
  for (const row of testShops) {
    const site = /^([a-z0-9][a-z0-9-]{4,61}[a-z0-9])\.web\.app$/.exec(String(row?.freeAddress ?? "").toLowerCase())?.[1];
    if (site && site !== projectId) sites.add(site);
  }
  return [...sites].sort();
}

async function mapConcurrent(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const count = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: count }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  }));
  return results;
}

async function functionsHashFor(ctx, version) {
  if (typeof ctx.functionsHashOf !== "function") return null;
  if (!ctx.functionsHashes.has(version)) {
    const hash = await ctx.functionsHashOf(version, { region: ctx.region, envFile: ctx.envFile });
    ctx.functionsHashes.set(version, hash || null);
  }
  return ctx.functionsHashes.get(version);
}

const functionsMatch = (live, version, region, functionsHash) =>
  live?.version === version
  || (Boolean(functionsHash) && live?.hash === functionsHash && live?.region === region && !live?.version?.includes("+"));

/**
 * The checked shops' own pages, drawn from the same build before they are checked. Sending the site replaces its script
 * files, so pages drawn from the build before point at files that are gone: checked like that the shop can't load,
 * the purchase times out and a good release is rolled back (10 November 2026). Every other shop is drawn after.
 */
async function drawSample({ publishShop, print, drawn }, project, samples, version) {
  if (!project.test || !publishShop) return;
  await mapConcurrent(samples ?? [], 4, async (sample) => {
    try {
      await publishShop(sample, version);
      drawn?.add(`${sample.shopId}@${version}`);
    } catch (error) {
      print(`${sample.shopId}: its pages weren't drawn before the check (${message(error)}).`);
    }
  });
}

/**
 * Rules, then the server code, then the site: the order the shop's own deploy uses, so new pages never meet old rules.
 * The site then goes to each of the project's `extraSites` too (a test shop at a site of its own).
 */
async function ship(ctx, projectId, version, sites = []) {
  const { deploy, envFile, region, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), print = () => {} } = ctx;
  await deploy.rules(projectId, { version, apps: [...SHARED_APPS] });
  const functionsHash = await functionsHashFor(ctx, version);
  const live = functionsHash ? await deploy.deployed(projectId, "functions") : null;
  if (functionsHash && live && live.hash === functionsHash && live.region === region && !live.version?.includes("+")) {
    print(`${projectId}: server code unchanged (${live.version}), skipping functions deploy.`);
  } else {
    const options = { version, region, envFile, ...(functionsHash ? { functionsHash } : {}) };
    try {
      await deploy.functions(projectId, options);
    } catch (error) {
      // A project's first database triggers often fail while Google still sets up their event delivery ("Failed to
      // create function …"); Firebase's own advice is to deploy again a little later. Once, and only for that.
      if (!/Failed to create function/.test(String(error?.message))) throw error;
      await sleep(90_000);
      await deploy.functions(projectId, options);
    }
  }
  await deploy.pages(projectId, { version, app: "shop" });
  // A late Hosting release could overwrite rollback, so drain every copy before reporting a failure.
  const copies = await Promise.allSettled(sites.map(async (site) => deploy.copySite(projectId, { site, version })));
  const failed = copies.find((copy) => copy.status === "rejected");
  if (failed) throw failed.reason;
}

/** What is wrong with the project on `version`, in plain words; empty when it passes. */
export async function checkProject(ctx, project, samples, version) {
  const problems = await checkParts(ctx, project, samples, version);
  return problems.length ? problems : (await checkPurchase(ctx, project, samples, version)).problems;
}

/** Every part on `version` (each extra site too), and each sample shop answering at its addresses. */
async function checkParts(ctx, project, samples, version) {
  const { deploy, siteCheck, region } = ctx;
  const parts = ["rules", "functions", "pages:shop", ...(project.extraSites ?? []).map((site) => `site:${site}`)];
  const functionsHash = await functionsHashFor(ctx, version);
  const partProblems = await Promise.all(parts.map(async (part) => {
    const live = await deploy.deployed(project.projectId, part);
    if (part === "functions" && functionsMatch(live, version, region, functionsHash)) return null;
    return live?.version === version ? null : `its ${part} are on ${live?.version ?? "nothing"}, not ${version}`;
  }));
  const problems = partProblems.filter(Boolean);
  if (problems.length) return problems;
  const urls = (samples ?? []).flatMap((sample) => {
    const { site, stockroom } = shopPlaces(sample);
    return [site, `${site}/admin`, `${site}/shop-profile.js`, stockroom];
  });
  const urlProblems = await Promise.all(urls.map(async (url) => {
    const { status, problems: found = [] } = await siteCheck.get(url);
    return status !== 200 || found.length
      ? `${url} answered ${status}${found.length ? ` (${found.join("; ")})` : ""}`
      : null;
  }));
  return urlProblems.filter(Boolean);
}

/**
 * In the test project, the full release check on every test shop (a purchase, the stockroom, the admin, a refund).
 * `{ problems, waiting }`. A check that couldn't buy because a test shop's card payments aren't connected yet
 * (release-check/runner.js `waiting`) passes a merge's own update of the test shops, with `waiting` saying why, and is a
 * problem everywhere else: no version reaches a real shop without a test purchase on each test shop.
 */
async function checkPurchase({ releaseCheck, keepOnFailedCheck }, project, samples, version) {
  if (project.test !== true) return { problems: [] };
  const list = samples ?? [];
  const many = list.length > 1;
  const outcomes = await mapConcurrent(list, 4, async (sample) => ({
    who: many ? `${sample.shopId}: ` : "",
    result: await releaseCheck(sample.shopId, version),
  }));
  const problems = [];
  const waits = [];
  for (const { who, result } of outcomes) {
    if (!result?.ok) problems.push(`${who}the release check failed: ${result?.error ?? "no result"}`);
    else if (result.waiting && keepOnFailedCheck === true) waits.push(`${who}${result.waiting}`);
    else if (result.waiting) problems.push(`${who}the release check couldn't make a test purchase: ${result.waiting}`);
  }
  return problems.length || !waits.length ? { problems } : { problems, waiting: waits.join("; ") };
}

/** Every shop's own pages, up to four at a time. A failure keeps the shop's last good pages and is listed, never fatal. */
async function publishAll({ publishShop, registry, auditLog, print, now, runId, drawn }, rows, version) {
  const outcomes = await mapConcurrent(rows, 4, async (row) => {
    const at = now().toISOString();
    try {
      if (!drawn?.has(`${row.shopId}@${version}`)) await publishShop(row, version);
      await registry.updateShop(row.shopId, { release: { version, at, runId } });
      await auditLog.write(row.shopId, `${at}-release-${runId}`, { kind: "release", version, runId, at, status: "pages-published" });
      return { ok: true, shopId: row.shopId };
    } catch (publishError) {
      const error = message(publishError);
      print(`${row.shopId}: its pages weren't drawn again (${error}); its last good pages stay.`);
      await auditLog.write(row.shopId, `${at}-release-${runId}`, { kind: "release", version, runId, at, status: "pages-failed", error });
      return { ok: false, shopId: row.shopId, error };
    }
  });
  const done = [];
  const failed = [];
  for (const item of outcomes) {
    if (item.ok) done.push(item.shopId);
    else failed.push({ shopId: item.shopId, error: item.error });
  }
  return { done, failed };
}
