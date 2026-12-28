// Makes the platform's own test shop for real, in the shared system (docs/shared-system.md, phase 8): the test shop is
// one folder in the shared test project `lmb-test-shop`, which every release reaches first. GitHub runs it
// (.github/workflows/test-shop.yml), signed in as the deploy account.
//
//   TEST_SHOP_OWNER_EMAIL=<owner> node setup/make-test-shop.js            # the plan: prints each step, changes nothing
//   TEST_SHOP_OWNER_EMAIL=<owner> node setup/make-test-shop.js --apply    # does it (safe to run again; it resumes)
//
// Run from the repository's root after building the apps there: the deploy reads apps/shop/dist, apps/shop/functions
// (its packages installed) and apps/stockroom/dist (clients/deploy.js).
//
// In order, each part safe to run again:
//   1. The project, readied for shops once (setup/sharedProject.js). Google sign-in for the project is turned on by a
//      person in the Firebase console; the run says so and stops there until it is.
//   2. The test shop from before the shared system (`lmb-test-shop`, the project to itself) is marked abandoned, so
//      the per-project release runner never sends its old rules over the shared ones. Its data is left where it is.
//   3. The project's first release (services/release-runner/shared.js firstSharedRelease): the rules, the shared server
//      and the one site, while it has no live shop. Every later release goes through run-shared.js, this project first.
//   4. The test shops (setup/testShopPlace.js), each made by the shared shop maker's steps (setup/sharedSteps.js): the
//      book test shop `test-press` at the project's own address (lmb-test-shop.web.app), then the general test shop
//      `test-goods` at a second Hosting site of the project (lmb-test-goods.web.app), which first gets a copy of the
//      project's site. Steps 7 (payments, in Stripe's test mode) and 8 (the owner's welcome email) run when the
//      workflow hands this script the platform's test keys, and wait otherwise; they are looked at again on every run.
//   5. Each test shop's pages drawn from its products (setup/shopSite.js), as every release does for every shop.
//
// It only ever touches `lmb-test-shop`. The release check (release-check/run.js) then buys from the test shop in test
// mode; the staged update runs it on every release.
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { runSteps } from "./runner.js";
import { sharedShopSteps } from "./sharedSteps.js";
import { PLATFORM_PROJECT, realSharedClients, sharedMakerConfig } from "./real.js";
import { runProjectSteps, sharedProjectSteps } from "./sharedProject.js";
import { REGION } from "./steps.js";
import { buildAndPublish } from "./shopSite.js";
import { deployClient } from "../clients/deploy.js";
import { firstSharedRelease, sharedProjectProfile } from "../services/release-runner/shared.js";
import { commandTail } from "../services/release-runner/run.js";
import { TEST_PROJECT, TEST_SHOPS, TEST_SHOP_ADDRESS, TEST_SHOP_ID } from "./testShopPlace.js";
import { firestoreClient } from "../clients/firestore.js";
import { AUTH_ADMIN, identityClient, projectSigner, testOwnerToken } from "../clients/identity.js";
import { BACKUP_ROLE } from "../clients/google.js";
import { sharedStores } from "../clients/shared.js";
import { API_SERVICE, JOBS_SERVICE } from "../server/schedules.js";
import { firestoreAuditLog, firestoreRegistry } from "../clients/registry.js";
import { firestoreAccounts, firestoreSentLog } from "../clients/stores.js";
import { TEST_CARD } from "../control-room/launchEvidence.js";
import { createEmailService, hasEmailSending } from "../services/email/index.js";
import { createPaymentsFromEnv, hasTestKey, refuseLiveKeys, setupClient } from "../services/payments/index.js";

// The shared test project, and the test shop: a folder in it, at the project's own address.
export { TEST_PROJECT, TEST_SHOPS, TEST_SHOP_ADDRESS, TEST_SHOP_ID };
/** The test shop's id when it had the project to itself (before the shared system). */
export const OLD_TEST_SHOP_ID = TEST_PROJECT;
export const PLATFORM_URL = "https://lmb-platform-prod.web.app";
export const SENDER_EMAIL = "notifications@colophon.example";
// The release the project is first sent. Later updates go out with the staged update (services/release-runner).
export const FIRST_RELEASE = "1.0.0";
// Steps whose part may only be connected after the first run.
export const LATER_STEPS = Object.freeze({ 7: "payments (the platform payment service)", 9: "the owner's welcome email (the platform email service)" });
// Looked at on every run, so a test shop made before a part existed gets it on the next run. Each adds only what is
// missing: 5, the shop's address on the sign-in list (the general shop's own site was never on it, so its owner couldn't
// sign in); 6, the products and sample records (setup/test-sample-data.js).
export const TEST_AGAIN_STEPS = Object.freeze([5, 6]);

const message = (error) => (error instanceof Error ? error.message : String(error));

/** A test shop as the shop maker gets it: the book test shop unless `place` names another (setup/testShopPlace.js). */
export function testShop(ownerEmail, place = TEST_SHOPS[0]) {
  const email = String(ownerEmail ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("TEST_SHOP_OWNER_EMAIL must be the owner's Google address");
  return {
    shopId: place.shopId,
    pressName: place.pressName,
    publishes: place.publishes,
    ownerEmail: email,
    plan: "both",
    country: place.country ?? "CA",
    currency: place.currency ?? "CAD",
    ...(place.timeZone ? { timeZone: place.timeZone } : {}),
    paymentProvider: "stripe",
    testMode: true,
    testShop: true,
    freeAddress: place.address,
  };
}

/**
 * The shared shop maker's steps, with any step whose part isn't connected yet standing in as "waiting" (checked as
 * done, so the run goes on; `again` makes the next run look at it anew). `connected` is { 7: bool, 8: bool }. The free
 * address is the project's own, so no web address is put on the site (no domain service).
 */
export function testShopSteps({ clients, config, connected, print = () => {} }) {
  return sharedShopSteps({ ...clients, addresses: null, config }).map((step) => {
    if (step.number === 7 && connected[7]) return paymentsOrWait(step, print, { forget: (shop) => forgetTestAccount({ registry: clients.registry, shop, print }) });
    if (!(step.number in LATER_STEPS) || connected[step.number]) return step;
    return { number: step.number, name: `${step.name} (waits for ${LATER_STEPS[step.number]})`, check: async () => true, act: async () => {} };
  });
}

/** Stripe's answer when the platform's Stripe account hasn't turned on Connect (connected accounts) yet. */
export const CONNECT_OFF = /signed up for Connect|dashboard\.stripe\.com\/connect/i;
/** Stripe's answer when it takes new connected accounts only through its newer accounts API (/v2/core/accounts). */
export const ACCOUNTS_V2_ONLY = /Accounts v1|\/v2\/core\/accounts/i;

/** The shop maker's words when the registry names an account the payment service can't find (setup/payments.js). */
export const ACCOUNT_LOST = /but the payment service can't find it/;

/**
 * Drops the registry's note of a test shop's Stripe test account that Stripe no longer has, so step 7 makes a new one.
 * Only for one of the platform's own test shops and only an account in test mode: anything else answers false and the
 * run stops for a person, as before. The dropped account id is kept as a registry event.
 */
export async function forgetTestAccount({ registry, shop, print = () => {}, now = () => new Date() }) {
  const row = await registry.getShop(shop.shopId);
  const saved = row?.payments;
  if (row?.testShop !== true || shop.testMode !== true || !saved?.accountId || saved.mode !== "test") return false;
  const at = now().toISOString();
  await registry.recordEvent(shop.shopId, { id: `payments-test-account-lost-${at}`, kind: "payments.test-account-lost", accountId: saved.accountId, at });
  await registry.updateShop(shop.shopId, { payments: null });
  print(`Step 7: Stripe no longer has the test account ${saved.accountId} for ${shop.shopId}; a new test account is made.`);
  return true;
}

/**
 * Step 7 on the test shop: payments can't be connected while the platform's Stripe account has Connect off (a one-time
 * choice in Stripe's dashboard), or while Stripe takes new connected accounts only through its newer accounts API, which
 * the payments service doesn't use yet. Until then the step waits (the shop is made without payments) instead of
 * stopping the run; it is looked at again on every run, so it connects once the cause is gone.
 */
export function paymentsOrWait(step, print = () => {}, { forget = null } = {}) {
  // The runner checks again after `act`: a step that waited counts as passed for this run (every run looks at it anew).
  let waited = false;
  const wait = (line, waiting) => {
    print(line);
    waited = true;
    return { detail: { waiting } };
  };
  // A test shop's Stripe account is throwaway test data. When Stripe no longer has it (the platform's test key was
  // changed, or the test accounts were cleared in Stripe), the registry's note of it is dropped and a new test account
  // is made, instead of stopping for a person as a press's shop does (setup/payments.js compare).
  const lost = (error) => typeof forget === "function" && ACCOUNT_LOST.test(String(error?.message));
  return {
    ...step,
    async check(ctx) {
      if (waited) return true;
      try {
        return await step.check(ctx);
      } catch (error) {
        if (lost(error)) return false;
        throw error;
      }
    },
    async act(ctx) {
      try {
        try {
          return await step.act(ctx);
        } catch (error) {
          if (!lost(error) || !(await forget(ctx.shop))) throw error;
          return await step.act(ctx);
        }
      } catch (error) {
        const said = String(error?.message);
        if (CONNECT_OFF.test(said)) {
          return wait("Step 7 waits: the platform's Stripe account has Connect off. Turn it on at https://dashboard.stripe.com/connect (test mode) and run again.", "Stripe Connect is off for the platform's Stripe account");
        }
        if (ACCOUNTS_V2_ONLY.test(said)) {
          return wait("Step 7 waits: Stripe makes new connected accounts only through its newer accounts API, which the payments service doesn't use yet.", "Stripe asks for its newer accounts API to make the shop's payments account");
        }
        throw error;
      }
    },
  };
}

/**
 * Marks the test shop from before the shared system abandoned (registry only; its data stays). Without this the
 * per-project release runner would still count it as the test shop and send its old rules to the shared project.
 */
export async function retireOldTestShop({ registry, apply, print = () => {}, now = () => new Date() }) {
  const row = await registry.getShop(OLD_TEST_SHOP_ID);
  if (!row || row.shared === true || row.status === "abandoned") return { changed: false };
  if (!apply) {
    print(`The old test shop ${OLD_TEST_SHOP_ID} (${row.status ?? "no status"}) would be marked abandoned; its data stays.`);
    return { changed: false, would: true };
  }
  await registry.updateShop(OLD_TEST_SHOP_ID, { status: "abandoned", abandonedAt: now().toISOString(), abandonedWhy: `moved into the shared system as ${TEST_SHOP_ID}` });
  print(`The old test shop ${OLD_TEST_SHOP_ID} is marked abandoned (it is ${TEST_SHOP_ID} in the shared system now); its data stays.`);
  return { changed: true };
}

/** The platform server's own account (the web door, server/deploy.js ACCOUNTS): the control room runs in it. */
export const PLATFORM_SERVER_ACCOUNT = `${API_SERVICE}@${PLATFORM_PROJECT}.iam.gserviceaccount.com`;
/** The scheduled jobs' own account: the five-minute health checks and the nightly backup run in it. */
export const PLATFORM_JOBS_ACCOUNT = `${JOBS_SERVICE}@${PLATFORM_PROJECT}.iam.gserviceaccount.com`;

/**
 * What each of the platform's server accounts may do in the test project. Both live in the platform's own project and
 * start with nothing here, so until this is given the control room can't sign anyone in to a test shop and every
 * health check that reads a shop's data fails. `signIn`: the account also makes the test owner's sign-in pass.
 *   web door: reads and writes each shop's data, and looks up (or adds) the owner on a shop's own sign-in list. A
 *     sign-in list is an Identity Platform tenant, which Firebase Authentication Admin alone doesn't reach.
 *   jobs: reads each shop's data for the checks, and exports the databases for the nightly backup.
 */
export const PLATFORM_ACCESS = Object.freeze([
  // Deleting a closed shop (services/billing/eraser.js) needs to delete its files and its part of the live database.
  { account: PLATFORM_SERVER_ACCOUNT, words: "the control room", signIn: true, roles: ["roles/datastore.user", AUTH_ADMIN, "roles/identitytoolkit.admin", "roles/serviceusage.serviceUsageConsumer", "roles/storage.objectAdmin", "roles/firebasedatabase.admin"] },
  // The jobs take a deleted shop's backups away 30 days later.
  { account: PLATFORM_JOBS_ACCOUNT, words: "the health checks", signIn: false, roles: ["roles/datastore.user", BACKUP_ROLE, "roles/firebasestorage.viewer", "roles/storage.objectAdmin", "roles/serviceusage.serviceUsageConsumer"] },
]);

/**
 * Tries, as each of the platform's server accounts, what it was just allowed: reading every test shop's data, and for
 * the control room making the owner's sign-in pass on that shop's own list. A new permission takes a minute or two to
 * reach all of Google, so a refusal is tried again for a while. Throws with Google's own words when it still fails, so
 * the run stops instead of leaving a control room that can't open the shops.
 *   as(account) -> { identity, shopDb(shopId) }: clients that act as that account.
 */
export async function provePlatformAccess({ shopIds, registry, as, access = PLATFORM_ACCESS, signer = projectSigner(TEST_PROJECT), tries = 12, waitMs = 15_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), print = () => {} }) {
  for (const { account, words, signIn } of access) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        const { identity, shopDb } = await as(account);
        for (const shopId of shopIds) {
          await shopDb(shopId).get("systemStatus/backup");
          if (!signIn) continue;
          const shop = await registry.getShop(shopId);
          const profile = await registry.getProfile(shopId);
          await testOwnerToken({ identity, shop, profile, serviceAccount: signer });
        }
        break;
      } catch (error) {
        if (attempt >= tries) throw new Error(`${account} (${words}) still can't reach the test shops: ${message(error)}`);
        await sleep(waitMs);
      }
    }
    print(`Checked as ${account}: ${words} can ${signIn ? "open" : "read"} ${shopIds.join(", ")}.`);
  }
}

/**
 * The whole run, with its clients passed in (tests use fakes): `google`, `registry`, `auditLog`, `stepClients` (what
 * sharedShopSteps takes), `deploy` and `builder` (the first release), `makerConfig()` (sharedMakerConfig) and
 * `publishPages(shopId)` and `copySite(site)` (the project's site copied to a test shop's own site). Returns
 * `{ ok, stage, shopId?, dryRun?, error? }`: `stage` is where it ended.
 */
export async function makeTestShopWith({
  apply, ownerEmail, version = FIRST_RELEASE, google, registry, auditLog, stepClients, deploy, builder, makerConfig, publishPages, copySite = null,
  allowOwnerSigning = null, allowPlatformSignIn = null, provePlatform = null, connected = {}, platformUrl = PLATFORM_URL, region = REGION, print = () => {}, now = () => new Date(),
}) {
  testShop(ownerEmail); // the owner's address is checked before anything is touched
  print(`The shared test project ${TEST_PROJECT}:`);
  const project = await runProjectSteps({ projectId: TEST_PROJECT, steps: sharedProjectSteps({ google, region }), apply, print });
  if (!project.ok) return { ok: false, stage: "project", error: project.error };
  if (!project.ready) {
    print("The rest waits until the project is ready.");
    return { ok: true, stage: "project", dryRun: true };
  }

  await retireOldTestShop({ registry, apply, print, now });

  const first = await firstSharedRelease({ version, projectId: TEST_PROJECT, registry, builder, deploy, platformUrl, region, dryRun: !apply, print, now });
  if (!first.ok) return { ok: false, stage: "first-release", error: first.error ?? "another release is running" };
  if (!apply && !first.skipped) {
    print(`The test shop ${TEST_SHOP_ID} is made once the project has its first release.`);
    return { ok: true, stage: "first-release", dryRun: true };
  }

  // Steps 6 and 10 reach the shop's server as the test owner, whose pass only the project's own Firebase admin account
  // may sign: the deploy account is let sign as it (it owns the project, so it can grant this itself).
  if (allowOwnerSigning && apply) {
    try {
      const { changed } = await allowOwnerSigning();
      print(changed ? "The deploy account may now sign the test owner's sign-in." : "The deploy account may sign the test owner's sign-in.");
    } catch (error) {
      return { ok: false, stage: "owner-signing", error: `the deploy account couldn't be let sign the test owner's sign-in (${message(error)}); give it Service Account Token Creator on ${projectSigner(TEST_PROJECT)}` };
    }
  }

  // The control room's "Open admin" signs the platform's admin in to each test shop as its owner: the platform's server
  // may sign that pass and add the owner to a test shop's sign-in list (control-room/supportAccess.js).
  if (allowPlatformSignIn && apply) {
    try {
      const { changed } = await allowPlatformSignIn();
      print(changed ? "The control room may now open the test shops' admins." : "The control room may open the test shops' admins.");
    } catch (error) {
      return { ok: false, stage: "platform-sign-in", error: `the platform's server couldn't be let open the test shops' admins (${message(error)}); on ${TEST_PROJECT} give ${PLATFORM_ACCESS.map(({ account, roles }) => `${account} ${roles.join(", ")}`).join("; and ")}; and give ${PLATFORM_SERVER_ACCOUNT} Service Account Token Creator on ${projectSigner(TEST_PROJECT)}` };
    }
  }

  for (const [number, words] of Object.entries(LATER_STEPS)) if (!connected[number]) print(`Step ${number} waits for ${words}.`);
  const config = await makerConfig();
  for (const place of TEST_SHOPS) {
    const shop = testShop(ownerEmail, place);
    print(`The test shop ${place.shopId} (${place.kind === "books" ? "sells books" : place.kind === "services" ? "takes bookings" : "sells other things"}${place.currency === "USD" ? ", in US dollars" : ""}), at ${place.address}:`);
    // A test shop at a site of its own gets a copy of the project's site first, so its address answers in step 9.
    if (place.site !== TEST_PROJECT) {
      if (!apply) print(`${place.site}: would get a copy of ${TEST_PROJECT}'s site.`);
      else {
        if (typeof copySite !== "function") return { ok: false, stage: "site", shopId: place.shopId, error: `nothing can copy the site to ${place.site}` };
        try {
          await copySite(place.site);
          print(`${place.site}: it has a copy of ${TEST_PROJECT}'s site.`);
        } catch (error) {
          return { ok: false, stage: "site", shopId: place.shopId, error: `the site couldn't be copied to ${place.site} (${message(error)})` };
        }
      }
    }
    const made = await runSteps({
      shop,
      steps: testShopSteps({ clients: stepClients, config, connected, print }),
      registry,
      auditLog,
      dryRun: !apply,
      print,
      again: [...TEST_AGAIN_STEPS, ...Object.keys(LATER_STEPS).map(Number).filter((n) => connected[n])],
    });
    if (!made.ok) return { ok: false, stage: "shop", shopId: place.shopId, error: made.error, ...(made.waiting ? { waiting: true } : {}) };
    if (!apply) continue;

    // Its own pages, as every release draws them. A failure keeps the app's own pages and is said, not fatal.
    try {
      await publishPages(place.shopId);
      print(`${place.shopId}: its pages were drawn from its products.`);
    } catch (error) {
      print(`${place.shopId}: its pages weren't drawn (${message(error)}); the next release draws them.`);
    }
    print(`${place.shopId} is ready at https://${place.address}.`);
  }
  if (!apply) return { ok: true, stage: "shop", dryRun: true };
  // Proof, not hope: the platform's own server accounts are tried against the shops just made.
  if (provePlatform) {
    try {
      await provePlatform(TEST_SHOPS.map((place) => place.shopId));
    } catch (error) {
      return { ok: false, stage: "platform-access", error: message(error) };
    }
  }
  print(`The test shops are ready. Run the release check (node release-check/run.js <shop id>) for a test purchase.`);
  return { ok: true, stage: "done" };
}

const exec = promisify(execFile);

/** The deploy account's access token from gcloud, renewed every 30 minutes. */
function gcloudToken() {
  let cached = null;
  return async () => {
    if (!cached || Date.now() - cached.at > 30 * 60 * 1000) {
      const { stdout } = await exec("gcloud", ["auth", "print-access-token"]);
      cached = { value: stdout.trim(), at: Date.now() };
    }
    return cached.value;
  };
}

/** The account this run is signed in as (the workflow names it; else gcloud's). */
async function deployAccount(env) {
  const named = String(env.DEPLOY_ACCOUNT ?? "").trim();
  if (named) return named;
  const { stdout } = await exec("gcloud", ["config", "get-value", "account"]);
  return stdout.trim();
}

const runCommand = async (command, args, { cwd, env } = {}) => {
  try {
    const { stdout, stderr } = await exec(command, args, { cwd, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
    return `${stdout}${stderr}`;
  } catch (error) {
    // execFile says only "Command failed: …": keep what the command printed, so the run log names the cause.
    const said = commandTail(`${error.stdout ?? ""}\n${error.stderr ?? ""}`);
    if (said) error.message = `${error.message}\n${said}`;
    throw error;
  }
};

/**
 * The platform's payment and email services for steps 7 and 8, built here in test mode when the workflow hands this
 * script their keys (from Secret Manager). Only the services read the keys;
 * a live Stripe key is refused. Without a key the step waits, as before.
 */
export function platformServices({ env, fetch, token, platform = firestoreClient({ fetch, token, projectId: PLATFORM_PROJECT }) }) {
  refuseLiveKeys(env);
  const registry = firestoreRegistry(platform);
  const email = hasEmailSending(env) ? createEmailService({ env, fetch, token, registry, sentLog: firestoreSentLog(platform) }) : null;
  const payments = hasTestKey(env)
    ? setupClient(createPaymentsFromEnv({ env, fetch, registry, auditLog: firestoreAuditLog(() => platform), accounts: firestoreAccounts(platform), email }))
    : null;
  return { platform, payments, email };
}

/**
 * The platform's Stripe publishable key for test mode (public: it goes in the shop's profile, for the checkout's card
 * form), from the repository variable STRIPE_TEST_PUBLISHABLE_KEY, or else the one added on the control room's Launch page
 * (`saved`, control-room/launchDesk.js). Without it the test shop's checkout shows no card form and the release check's
 * purchase waits (release-check/checks.js cardPaymentsWaiting). A live key is refused.
 */
export function testPublishableKeys(env = process.env, saved = null) {
  const test = String(env.STRIPE_TEST_PUBLISHABLE_KEY ?? "").trim() || String(saved?.key ?? "").trim();
  if (test && !/^pk_test_[A-Za-z0-9]{10,}$/.test(test)) throw new Error("STRIPE_TEST_PUBLISHABLE_KEY must be a Stripe test publishable key (pk_test_…)");
  return { live: "", test };
}

/** The real clients for `makeTestShopWith`: Google, the platform's registry and the shared test project. */
export async function makeTestShop({ apply, ownerEmail, serviceAccount, root = process.cwd(), print = console.log, env = process.env }) {
  const token = gcloudToken();
  const region = String(env.SHOP_FUNCTIONS_REGION ?? "").trim() || REGION;
  const services = platformServices({ env, fetch, token });
  serviceAccount ||= projectSigner(TEST_PROJECT);
  const clients = realSharedClients({
    fetch, token, projectId: TEST_PROJECT, env, region, serviceAccount, registryFirestore: services.platform,
    paymentService: services.payments, emailService: services.email,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
  const version = env.TEST_SHOP_RELEASE || FIRST_RELEASE;
  return makeTestShopWith({
    apply, ownerEmail, version, region, print,
    google: clients.google, registry: clients.registry, auditLog: clients.auditLog, stepClients: clients,
    // The workflow builds the apps in the checkout before this runs, so the build is the checkout itself.
    builder: { build: async () => {}, dir: () => root },
    deploy: deployClient({
      fetch, token, run: runCommand, buildDir: () => root,
      // The rules name no owner (each shop's record does), and the project's own profile is never served.
      ownerEmailOf: async () => "", profileScriptOf: async (projectId) => sharedProjectProfile(projectId, { region }),
    }),
    makerConfig: async () => sharedMakerConfig({ google: clients.google, projectId: TEST_PROJECT, shopDomain: "", platformUrl: PLATFORM_URL, senderEmail: SENDER_EMAIL, version, stripePublishableKeys: testPublishableKeys(env, await services.platform.get(`platformState/${TEST_CARD}`)) }),
    copySite: (site) => deployClient({ fetch, token, run: runCommand, buildDir: () => root }).copySite(TEST_PROJECT, { site }),
    async publishPages(shopId) {
      const record = await clients.shared.records.get(shopId);
      if (!record) throw new Error("its record is missing from the shared project");
      await buildAndPublish({ shop: { id: shopId, record, tenant: record.tenant }, siteFiles: clients.google.siteFiles, projectId: TEST_PROJECT, appDir: join(root, "apps", "shop"), print });
    },
    async allowOwnerSigning() {
      const account = await deployAccount(env);
      if (!account) throw new Error("this run's own account isn't known (DEPLOY_ACCOUNT)");
      const member = `${account.endsWith(".gserviceaccount.com") ? "serviceAccount" : "user"}:${account}`;
      return identityClient({ fetch, token }).allowSigning(serviceAccount, member);
    },
    async allowPlatformSignIn() {
      const identity = identityClient({ fetch, token });
      const member = (account) => `serviceAccount:${account}`;
      let changed = false;
      for (const { account, signIn } of PLATFORM_ACCESS) {
        if (signIn) changed = (await identity.allowSigning(serviceAccount, member(account))).changed || changed;
      }
      const grants = PLATFORM_ACCESS.flatMap(({ account, roles }) => roles.map((role) => ({ role, member: member(account) })));
      return { changed: (await identity.allowProjectRoles(TEST_PROJECT, grants)).changed || changed };
    },
    async provePlatform(shopIds) {
      const identity = identityClient({ fetch, token });
      const account = await deployAccount(env);
      if (!account) throw new Error("this run's own account isn't known (DEPLOY_ACCOUNT)");
      const me = `${account.endsWith(".gserviceaccount.com") ? "serviceAccount" : "user"}:${account}`;
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      await provePlatformAccess({
        shopIds, registry: clients.registry, signer: serviceAccount, sleep, print,
        // The deploy account acts as each server account for this one check (it manages them already).
        async as(platformAccount) {
          await identity.allowSigning(platformAccount, me);
          const value = await identity.accessTokenAs(platformAccount);
          const asAccount = async () => value;
          return { identity: identityClient({ fetch, token: asAccount, signRetries: 0 }), shopDb: sharedStores({ fetch, token: asAccount, projectId: TEST_PROJECT }).shopDb };
        },
      });
    },
    // Payments and email join when the workflow hands this script their keys (platformServices).
    connected: { 7: Boolean(clients.providers.stripe), 9: Boolean(clients.email) },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await makeTestShop({
      apply: process.argv.includes("--apply"),
      ownerEmail: process.env.TEST_SHOP_OWNER_EMAIL,
      serviceAccount: process.env.PLATFORM_SERVICE_ACCOUNT,
    });
    if (!result.ok) console.error(`Stopped at ${result.stage}: ${result.error}`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
