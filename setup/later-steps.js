// Steps 7–16 of the shop maker (docs/shop-setup.md): rules, server code, pages, backup, private storage check, starter
// content, payments, the owner's email, the shop check and the stockroom link (plan 17.12: every shop with both apps). As in steps.js, `check` only looks and `act` only changes;
// runner.js runs them. Each step stops for a person when what it finds is neither "done" nor "not started".
//
// Everything is reached through clients passed in. There is no real client in this folder yet, so nothing here can
// deploy, back up, charge or email for real; fakes.js has pretend ones.
//
//   deploy      deployed(projectId, part) -> { version, region?, apps?, url? } | null
//                 part is "rules", "functions", "pages:shop" or "pages:stockroom". The real client reads the release
//                 version it stamped on what it deployed (ruleset and hosting release labels, function labels).
//               rules(projectId, { version, apps })                Firestore and Storage rules and indexes for those apps
//               functions(projectId, { version, region, envFile })  the shop's server code, in `region`
//               pages(projectId, { version, app }) -> { url }       one app's pages; the client picks the Hosting site
//   envFiles    read(projectId) -> text | null; write(projectId, text)    functions/.env.<project id> for the deploy
//   google.backups       hasPermission(projectId); grantPermission(projectId); latest(projectId) -> { name } | null;
//                        run(projectId) -> { name }
//   google.storageProbe  hasTestFile(projectId); writeTestFile(projectId); readUnsigned(projectId) -> { status }
//   google.secrets       latest(projectId, name) -> value | null; add(projectId, name, value)   the shop's Functions
//                        secrets (only PLATFORM_SERVICE_KEY, serviceKey.js)
//   shopData    get(projectId, path) -> data | null; create(projectId, path, data)   create refuses a document that exists;
//               set(projectId, path, data, { fields })   writes only `fields` (step 16 turns the link off)
//   providers   payment providers by name (payments.js)
//   email       wasSent(shopId, kind) -> boolean; send(shopId, { kind, to, pressName, links, idempotencyKey })
//   siteCheck   get(url) -> { status, problems: [text] }
//   inventoryLink  the shop's link to its stockroom, through the shop's own admin calls (functions/inventoryLinkAdmin.js):
//                  state(projectId) -> { startDay?, connection?, links? } | null (op "status");
//                  check(projectId) -> { ok, problem? } (op "check"); startSales(projectId, { startDay }) (op "startSales");
//                  saveLinks(projectId, links) -> { links, errors } (op "saveLinks": the whole map, checked by the shop)
//   stockroom   the stockroom's own data: books(projectId) -> { [id]: book } (its catalogue);
//               addBooks(projectId, [book]) adds the books its catalogue lacks and never changes one already there
//               get(projectId, path) / set(projectId, path, data): one document as stored (the test shops' samples)
//
// `config.release` is the release being set up: `{ version, starterContent(shop) -> [{ path, data }] }`. The starter
// documents come from the release because the shop copy owns their shape. `config.senderEmail` is the platform address
// shop email is sent from (the email service adds the press's name and reply-to). `config.paymentsServiceUrl` is the
// platform payment service's address, which every shop's server code calls (payments through the platform, plan 2.2);
// `config.stripePublishableKeys` ({ live, test }, public) go in the profile for the card form (payments.js).
import { createHash } from "node:crypto";
import { PLANS, REGION, STOCKROOM_DATABASE, firstSteps } from "./steps.js";
import { connectPaymentsStep, paymentProviderOf } from "./payments.js";
import { ensureServiceKey, hasServiceKey } from "./serviceKey.js";
import { stockedIds, testCatalogue } from "./test-catalogue.js";
import { writeTestSamples } from "./test-sample-data.js";
import { SAMPLE_PLAN_DOC, SAMPLE_STATUS_DOC, testShopPlanDocument, testShopStatusDocument } from "../services/billing/sampleBilling.js";
import { testShopKind } from "./testShopPlace.js";
import { upkeepStep } from "./upkeep.js";
import { spendGuardsStep } from "./spend.js";
import { twoStepSignInStep } from "./twoStep.js";
import { botCheckStep } from "./botCheck.js";
import { handoverStep } from "./handover.js";
import { domainOrigins, siteUrlOf } from "../services/domains/names.js";
import { sellsServices } from "../shared/sells/sells.js";
import { WAY_IDS } from "../shared/ways/ways.js";
import { cleanProductGroups } from "../signup/form.js";
import { kindList, offerOf } from "../signup/kinds.js";

export const OWNER_WELCOME = "owner-welcome";
// Step 14 after a plan change adds an app: the link to the new app.
export const APP_ADDED = "app-added";

/** The apps a shop's plan includes, as a list: ["shop"], ["stockroom"] or ["shop", "stockroom"]. */
export function appsOf(shop) {
  return Object.entries(PLANS[shop.plan] ?? {}).filter(([, on]) => on).map(([app]) => app);
}

/** The sign-up answer for the first-week list (signup/form.js QUESTION ids), or null when skipped or unknown. */
export const sellingToday = (shop) => (typeof shop.sellingToday === "string" && /^[a-z]{2,20}$/.test(shop.sellingToday) ? shop.sellingToday : null);

/** The ways to sell (beta) the press asked for at sign-up ("Anything else you'll sell?"; shared/ways/ways.js), or []. */
export const alsoSells = (shop) => (Array.isArray(shop.alsoSells) ? WAY_IDS.filter((id) => shop.alsoSells.includes(id)) : []);

/** The kinds of things a product shop sells, picked at sign-up (signup/form.js PRODUCT_GROUPS), or []. */
export const productGroups = (shop) => cleanProductGroups(shop.productGroups);

/** Both (signup/form.js SHOP_TYPES): a services shop that sells products too, saved as the shop's "Sell products too". */
export const sellsProductsToo = (shop) => shop.sellsProducts === true && sellsServices(publishes(shop));

/**
 * What the shop's own "What you offer" step would have saved (apps/shop admin/offerStage.ts), when sign-up asked it
 * (signup/kinds.js): the shop then opens on its Home instead of asking the same question again.
 */
export function offerAnswer(shop, at) {
  const { kinds, otherSells, leadSide } = offerOf(shop);
  if (!kinds) return {};
  const booked = sellsServices(publishes(shop));
  // The words belong to what people book only when that is where Something else went.
  const service = kindList(kinds).includes("booked");
  return { offer: { at }, ...(otherSells ? { [service ? "otherService" : "otherSells"]: otherSells } : {}), ...(booked && leadSide ? { leadSide } : {}) };
}

/** Where a shop's feature switches live in its own folder (control-room/bookingsBeta.js FEATURES_DOC). */
const FEATURES_PATH = "platform/features";

/** "What do you sell?" (signup/form.js, plans 6.2 and 10.1), for the theme suggestions (6.3) and the kind of new products, or null when skipped. */
export const publishes = (shop) => (typeof shop.publishes === "string" && /^[a-z]{2,20}$/.test(shop.publishes) ? shop.publishes : null);

/** The country the press signed up from (two capital letters), for the setup guide's shipping starter, or null. */
const countryOf = (shop) => (typeof shop.country === "string" && /^[A-Z]{2}$/.test(shop.country) ? shop.country : null);

/**
 * The release's starter documents, with a press's new shop starting private (plan 6.9): the under-construction wall
 * is up in the starting design until the owner presses Open your shop in the setup guide. The platform's test shop
 * stays open, since the release check buys on it.
 */
export function privateStart(shop, docs) {
  if (shop.testShop === true) return docs;
  return docs.map((doc) => (doc.path === "settings/website"
    ? { ...doc, data: { ...doc.data, design: { ...(doc.data?.design ?? {}), showUnderConstruction: true } } }
    : doc));
}

/** The shop's functions/.env.<project id>, read by the shop's server code (apps/shop/functions/shopConfig.js). */
export function envFileText(shop, { senderEmail, paymentsServiceUrl, region = REGION, platformEmailUrl = "", platformDomainsUrl = "", platformAccountingUrl = "", platformAccountsUrl = "", platformAppsUrl = "", extraOrigins = [], siteUrl = "" }) {
  // Quotes and line breaks would end the value early; shopConfig.js drops the same characters from the sender name.
  const quote = (value) => `"${String(value).replace(/[\r\n"\\<>]+/g, " ").replace(/\s+/g, " ").trim()}"`;
  return [
    `SHOP_OWNER_EMAIL=${quote(shop.ownerEmail.toLowerCase())}`,
    `SHOP_SENDER_NAME=${quote(shop.pressName)}`,
    `SHOP_SENDER_EMAIL=${quote(senderEmail)}`,
    // The shop's main address (plan 5.9): the registry's `mainDomain` once the press chose one (services/domains),
    // else the address Firebase gave the shop.
    `SHOP_SITE_URL=${quote(siteUrl || `https://${shop.shopId}.web.app`)}`,
    // Set even when empty: unset keeps the shop copy's placeholder addresses. The press's own addresses (plan 2.9,
    // services/domains, which rewrites this line when one is added) come from the registry row's `domains`.
    `SHOP_EXTRA_ORIGINS=${quote(extraOrigins.join(","))}`,
    // The provider the press chose (payments.js). The shop's server refuses to start on a name it hasn't built, so a
    // provider step 1 let through but the release can't use stops at deploy instead of at a shopper's checkout.
    `SHOP_PAYMENT_PROVIDER=${quote(paymentProviderOf(shop))}`,
    // Every shop the platform makes takes payments through the platform's payment service (plan 2.2), with no provider
    // key of its own; the shop refuses to start in this mode without the service's address.
    `SHOP_PAYMENT_MODE="platform"`,
    // The currency the shop prices and sells in (sign-up's country). The shop treats one it doesn't know as CAD.
    `SHOP_CURRENCY=${quote(/^[A-Za-z]{3}$/.test(shop.currency ?? "") ? shop.currency.toUpperCase() : "CAD")}`,
    // The shop's own time zone; the shop reads a missing or unknown one as Eastern time.
    `SHOP_TIME_ZONE=${quote(zoneOf(shop))}`,
    `SHOP_PAYMENTS_SERVICE_URL=${quote(paymentsServiceUrl)}`,
    // Where the server code runs (step 8 deploys it there); the shop reads it for its function addresses.
    `SHOP_FUNCTIONS_REGION=${quote(region)}`,
    // "true" only for the platform's own test shop (docs/test-shop.md): its test-card checkouts then move stock like
    // real ones, for the release check. Every other shop gets "false", so the shop never guesses.
    `SHOP_TEST_SHOP=${quote(shop.testShop === true)}`,
    // The stockroom's named database in this project (step 5), where the shop's link to it reads and writes
    // (apps/shop/functions/inventoryLinkStore.js, plan 1.21). Written for every shop so the server never guesses.
    `SHOP_STOCKROOM_DATABASE=${quote(STOCKROOM_DATABASE)}`,
    // The platform email service's shop door (services/email/http.js): the backup sender for a shop that hasn't
    // connected its own Gmail. Written only once the platform has one (config.platformEmailUrl).
    ...(platformEmailUrl ? [`PLATFORM_EMAIL_URL=${quote(platformEmailUrl)}`] : []),
    // The platform domain service (services/domains, plan 2.9): the press's own web address from the shop's settings.
    // Written only once the platform hosts it (config.platformDomainsUrl).
    ...(platformDomainsUrl ? [`PLATFORM_DOMAINS_URL=${quote(platformDomainsUrl)}`] : []),
    // The platform bookkeeping service (services/accounting, plan 7.15): Settings › Bookkeeping's QuickBooks link.
    // Written only once the platform hosts it (config.platformAccountingUrl); without it the page stays hidden.
    ...(platformAccountingUrl ? [`PLATFORM_ACCOUNTING_URL=${quote(platformAccountingUrl)}`] : []),
    // The platform accounts' shop door (accounts/teamSync.js, plan 5.11): told when Settings › Team changes, so the
    // account switcher lists the people added there. Written only once the platform hosts it (config.platformAccountsUrl).
    ...(platformAccountsUrl ? [`PLATFORM_ACCOUNTS_URL=${quote(platformAccountsUrl)}`] : []),
    // The platform's app store door (services/apps/shopDoor.js, plan 26.5): Settings › Apps lists installed apps and the
    // store. Written only once the platform hosts it (config.platformAppsUrl).
    ...(platformAppsUrl ? [`PLATFORM_APPS_URL=${quote(platformAppsUrl)}`] : []),
    "",
  ].join("\n");
}

const ZONE_NAME = /^[A-Za-z_]+\/[A-Za-z0-9_+\-/]{1,60}$/;
/** The clock a shop's day follows: its own time zone, or Eastern time when it has none. */
const zoneOf = (shop) => (ZONE_NAME.test(shop?.timeZone ?? "") ? shop.timeZone : "America/Toronto");

/** The shop's own calendar day (YYYY-MM-DD), the day its link counts sales by (the shop's functions/inventoryLink.js). */
export function shopDay(shop, date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zoneOf(shop), year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/**
 * Every shop with both apps turns its stockroom link on during setup (plan 17.12): the press's sales go to its stockroom
 * from today, and an order whose book isn't linked yet is counted as unlinked on the shop's side, never dropped.
 */
export const needsStockroomLink = (shop) => appsOf(shop).includes("shop") && appsOf(shop).includes("stockroom");

/** The shop's link state (apps/shop/functions/inventoryLinkJobs.js STATE_DOC), read and written by the shop's server. */
export const LINK_DOC = "systemStatus/inventoryLink";
/** The link is doing something: sending sales, matching books, or connected (the shop's server's `linkActive`). */
export const linkActive = (state) => Boolean(state) && (
  (typeof state.startDay === "string" && state.startDay !== "") || Object.keys(state.links ?? {}).length > 0 || state.connection?.ok === true);

/** Only the platform's test shop gets the starter catalogue and its linked stockroom books (docs/test-shop.md check 4). */
export const needsTestCatalogue = (shop) => shop.testShop === true && needsStockroomLink(shop);

/** Steps 7–16. */
export function laterSteps({ deploy, envFiles, google, shopData, providers, email, siteCheck, inventoryLink, stockroom, registry, profileFiles, presses = null, stagedFiles = null, config, now = () => new Date() }) {
  // A short fingerprint of the profile file the pages are built with (step 6 writes it).
  const profileStamp = async (shopId) => createHash("sha256").update((await profileFiles.read(shopId)) ?? "").digest("hex").slice(0, 16);
  // Deploys each app's pages that are missing or were built from an older profile, and notes the profile they now carry.
  const deployPages = async (shop) => {
    const stamp = await profileStamp(shop.shopId);
    const given = { ...((await registry.getShop(shop.shopId))?.pagesProfile ?? {}) };
    let changed = false;
    for (const app of appsOf(shop)) {
      if (given[app] === stamp && (await deploy.deployed(shop.shopId, `pages:${app}`))) continue;
      await deploy.pages(shop.shopId, { version, app });
      given[app] = stamp;
      changed = true;
    }
    if (changed) await registry.updateShop(shop.shopId, { pagesProfile: given });
  };
  // The press's own web addresses (services/domains), so writing the server settings again never drops one.
  // The press's own addresses and its main one, from the registry row (services/domains writes both).
  const addressesOf = async (shop) => {
    const row = await registry.getShop(shop.shopId);
    return { extraOrigins: domainOrigins(row?.domains), siteUrl: siteUrlOf({ shopId: shop.shopId, ...row }) };
  };
  const release = config?.release;
  if (typeof release?.version !== "string" || !release.version) throw new Error("config.release.version must name the release being set up");
  if (typeof release.starterContent !== "function") throw new Error("config.release.starterContent must list the starter documents");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(config.senderEmail ?? "")) throw new Error("config.senderEmail must be the platform's sending address");
  if (!/^https:\/\/[^/\s"]+(\/[^\s"]*)?$/.test(config.paymentsServiceUrl ?? "")) throw new Error("config.paymentsServiceUrl must be the payment service's https:// address");
  const region = config.region ?? REGION;
  const { version } = release;

  // Is this part of the shop on the release being set up? Not deployed: no. Another release: a person decides, since
  // putting an older release over a newer one (or the reverse) mid-setup could break the shop.
  const isCurrent = (deployed, what) => {
    if (!deployed) return false;
    if (deployed.version !== version) throw new Error(`${what} from release ${deployed.version} is live, not ${version}; a person decides which release this shop gets`);
    return true;
  };
  const sameApps = (a = [], b = []) => [...a].sort().join() === [...b].sort().join();
  // The test shop also gets its starter catalogue (test-catalogue.js); its stockroom side and links are below.
  const starterDocs = (shop) => [
    { path: `members/${shop.ownerEmail.toLowerCase()}`, data: { role: "owner", addedBy: "setup" } },
    // Overview › Choose your look and Set up your shop (plans 6.3, 6.9): the sign-up answers shape the theme suggestions
    // and the steps. Written once; the owner's ticks and choice stay.
    ...(appsOf(shop).includes("shop")
      ? [{ path: "firstWeek/start", data: { sellingToday: sellingToday(shop), publishes: publishes(shop), country: countryOf(shop), plan: shop.plan, ...(alsoSells(shop).length ? { alsoSells: alsoSells(shop) } : {}), ...(productGroups(shop).length ? { productGroups: productGroups(shop) } : {}), ...(sellsProductsToo(shop) ? { sellsProducts: true } : {}), ...offerAnswer(shop, now().toISOString()) } }]
      : []),
    // A services shop (a salon, a studio, a tutor) is built around Bookings, so it starts with Bookings on
    // (control-room/bookingsBeta.js FEATURES_DOC). Written once: turning it off in the control room later stays off.
    ...(appsOf(shop).includes("shop") && sellsServices(publishes(shop)) ? [{ path: FEATURES_PATH, data: { bookings: true, bookingsChangedBy: "setup" } }] : []),
    ...privateStart(shop, release.starterContent(shop)),
    ...(needsTestCatalogue(shop) ? testCatalogue(shop).shopDocs : []),
    // A test shop is never billed, so its Settings › Plan and Billing behave like a new shop (services/billing/
    // sampleBilling.js) through these plan and status copies. Only once the platform's address is known (config.platformUrl).
    ...(shop.testShop === true && config.platformUrl
      ? (() => {
          const plan = testShopPlanDocument(shop, { platformUrl: config.platformUrl, now: now() });
          return [
            { path: SAMPLE_PLAN_DOC, data: plan },
            { path: SAMPLE_STATUS_DOC, data: testShopStatusDocument(plan) },
          ];
        })()
      : []),
  ];
  const pageUrls = async (shop) => {
    const urls = {};
    for (const app of appsOf(shop)) urls[app] = (await deploy.deployed(shop.shopId, `pages:${app}`))?.url;
    return urls;
  };

  return [
    {
      number: 7,
      name: "Deploy the security rules and indexes",
      async check({ shop }) {
        const deployed = await deploy.deployed(shop.shopId, "rules");
        return isCurrent(deployed, "The rules") && sameApps(deployed.apps, appsOf(shop));
      },
      act: ({ shop }) => deploy.rules(shop.shopId, { version, apps: appsOf(shop) }),
    },
    {
      number: 8,
      name: `Write the server details and deploy the server code in ${region}`,
      async check({ shop }) {
        if (!appsOf(shop).includes("shop")) return true; // the stockroom alone has no server code
        const deployed = await deploy.deployed(shop.shopId, "functions");
        // Functions in the wrong region can't be moved, and removing them is a person's call.
        if (deployed && deployed.region !== region) throw new Error(`the server code is in ${deployed.region}, not ${region}; a person decides how to move it`);
        return isCurrent(deployed, "The server code") && (await envFiles.read(shop.shopId)) === envFileText(shop, { ...config, region, ...(await addressesOf(shop)) })
          && (await hasServiceKey({ google, registry }, shop.shopId));
      },
      async act({ shop }) {
        const envFile = envFileText(shop, { ...config, region, ...(await addressesOf(shop)) });
        if ((await envFiles.read(shop.shopId)) !== envFile) await envFiles.write(shop.shopId, envFile);
        // The shop's key for the platform's payment and email services (serviceKey.js), before the deploy pins it. Never
        // rotated once the shop has one.
        const serviceKey = await ensureServiceKey({ google, registry }, shop.shopId);
        await deploy.functions(shop.shopId, { version, region, envFile });
        // Logged with the step's entry in the registry and the shop's audit log (never the key itself).
        return { detail: { serviceKey } };
      },
    },
    {
      number: 9,
      name: "Deploy the pages",
      // Each app's pages carry the shop's profile (/shop-profile.js), so pages built from an older profile (an app
      // added or dropped since) are deployed again. The registry row keeps which profile each app's pages were given.
      async check({ shop }) {
        const stamp = await profileStamp(shop.shopId);
        const given = (await registry.getShop(shop.shopId))?.pagesProfile ?? {};
        for (const app of appsOf(shop)) {
          if (!isCurrent(await deploy.deployed(shop.shopId, `pages:${app}`), `The ${app} pages`)) return false;
          if (given[app] !== stamp) return false;
        }
        return true;
      },
      act: ({ shop }) => deployPages(shop),
    },
    {
      number: 10,
      name: "Allow the nightly backup and make the first one",
      check: async ({ shop }) => Boolean((await google.backups.hasPermission(shop.shopId)) && (await google.backups.latest(shop.shopId))),
      async act({ shop }) {
        if (!(await google.backups.hasPermission(shop.shopId))) await google.backups.grantPermission(shop.shopId);
        if (!(await google.backups.latest(shop.shopId))) await google.backups.run(shop.shopId);
      },
    },
    {
      number: 11,
      name: "Check the shop's stored files are private",
      async check({ shop }) {
        if (!(await google.storageProbe.hasTestFile(shop.shopId))) return false;
        const { status } = await google.storageProbe.readUnsigned(shop.shopId);
        if (status === 401 || status === 403) return true;
        if (status >= 200 && status < 300) throw new Error("anyone can read the shop's stored files; the storage rules must be fixed before the shop opens");
        throw new Error(`reading the test file without signing in gave ${status}, not a refusal; a person checks the storage rules`);
      },
      act: ({ shop }) => google.storageProbe.writeTestFile(shop.shopId),
    },
    {
      number: 12,
      name: "Write the starter content and the owner's admin place",
      async check({ shop }) {
        // A document that is there counts, whatever it holds now: the press may already have changed it.
        for (const { path } of starterDocs(shop)) if (!(await shopData.get(shop.shopId, path))) return false;
        if (!needsTestCatalogue(shop)) return true;
        // The test shop's catalogue: its stockroom books are there and each printed book is linked to one.
        const { stockroomBooks, links } = testCatalogue(shop);
        const have = (await stockroom.books(shop.shopId)) ?? {};
        if (stockroomBooks.some((book) => !have[book.id])) return false;
        const saved = (await inventoryLink.state(shop.shopId))?.links ?? {};
        if (!links.every((link) => linkProblem(saved, link) === "linked")) return false;
        // The sample records (test-sample-data.js): a past order and the second item's stockroom history stand for them.
        const [, second] = stockedIds(testShopKind(shop));
        return Boolean((await shopData.get(shop.shopId, "orders/PAST-test-01")) && (await stockroom.get(shop.shopId, `books/${second}/data/hist`)));
      },
      async act({ shop }) {
        const created = [];
        for (const { path, data } of starterDocs(shop)) {
          if (!(await shopData.get(shop.shopId, path))) {
            await shopData.create(shop.shopId, path, { ...data, createdAt: now().toISOString() });
            created.push(path);
          }
        }
        // The registry says which shops have Bookings, so lists needn't read every shop.
        if (created.includes(FEATURES_PATH)) await registry.updateShop(shop.shopId, { bookingsBeta: true });
        if (!needsTestCatalogue(shop)) return { detail: { created } };

        const { stockroomBooks, links } = testCatalogue(shop);
        const have = (await stockroom.books(shop.shopId)) ?? {};
        const missing = stockroomBooks.filter((book) => !have[book.id]);
        if (missing.length) await stockroom.addBooks(shop.shopId, missing);

        const saved = (await inventoryLink.state(shop.shopId))?.links ?? {};
        const toLink = [];
        for (const link of links) {
          const state = linkProblem(saved, link);
          if (state === "linked") continue;
          if (state !== "free") throw new Error(state);
          toLink.push(link);
        }
        if (toLink.length) {
          // The shop checks every link against both catalogues, so it must reach the stockroom first.
          const { ok, problem } = await inventoryLink.check(shop.shopId);
          if (!ok) throw new Error(`the shop can't reach its stockroom${problem ? ` (${problem})` : ""}, so its books can't be linked; a person checks the link`);
          // The whole map is saved: the links already there are sent back unchanged.
          const map = structuredClone(saved);
          for (const { shopBookId, stockroomBookId } of toLink) map[shopBookId] = { ...(map[shopBookId] ?? {}), _: stockroomBookId };
          const { errors = [] } = await inventoryLink.saveLinks(shop.shopId, map);
          if (errors.length) throw new Error(`the shop refused the test books' links: ${errors.map((e) => `${e.bookId}: ${e.reason}`).join("; ")}`);
        }
        // Then the sample records, only those missing: a record changed while trying the shop stays.
        const samples = await writeTestSamples({ shop: shopData, stockroom }, shop.shopId, testShopKind(shop), { now: now(), pressName: shop.pressName, currency: shop.currency });
        return { detail: { created, stockroomBooks: missing.map((book) => book.id), linked: toLink.map((link) => link.shopBookId), samples } };
      },
    },
    shopOnly(connectPaymentsStep({ number: 13, registry, providers, profileFiles, config })),
    {
      number: 14,
      name: "Email the owner their sign-in link",
      // The registry row keeps which apps the owner has been sent a link to (`welcomedApps`). An app added later (a plan
      // change) gets its own email; a shop made before this list existed counts as welcomed for what it had.
      async check({ shop }) {
        if (!(await email.wasSent(shop.shopId, OWNER_WELCOME))) return false;
        const welcomed = (await registry.getShop(shop.shopId))?.welcomedApps;
        if (!welcomed) return true;
        const apps = appsOf(shop);
        return apps.length === welcomed.length && apps.every((app) => welcomed.includes(app));
      },
      async act({ shop }) {
        const row = await registry.getShop(shop.shopId);
        const first = !(await email.wasSent(shop.shopId, OWNER_WELCOME));
        const apps = appsOf(shop);
        const toSend = first ? apps : apps.filter((app) => !(row?.welcomedApps ?? apps).includes(app));
        if (toSend.length) {
          const urls = await pageUrls(shop);
          const links = {};
          if (toSend.includes("shop") && urls.shop) links.shopAdmin = `${urls.shop}/admin`;
          if (toSend.includes("stockroom") && urls.stockroom) links.stockroom = urls.stockroom;
          if (Object.keys(links).length !== toSend.length) throw new Error("a page address is missing, so the email would have a broken link");
          // The key lets the email service send it once even if this step is retried after a lost answer; an app
          // added again after it was dropped is a new email (the count of earlier welcomes is in the key).
          const idempotencyKey = first ? `${shop.shopId}-${OWNER_WELCOME}` : `${shop.shopId}-${APP_ADDED}-${toSend.join("+")}-${row?.welcomes ?? 1}`;
          await email.send(shop.shopId, { kind: first ? OWNER_WELCOME : APP_ADDED, to: shop.ownerEmail, pressName: shop.pressName, links, idempotencyKey });
        }
        await registry.updateShop(shop.shopId, { welcomedApps: apps, ...(toSend.length ? { welcomes: (row?.welcomes ?? (first ? 0 : 1)) + 1 } : {}) });
      },
    },
    {
      number: 15,
      name: "Check the shop works and mark it live",
      async check({ shop }) {
        const row = await registry.getShop(shop.shopId);
        if (row?.status === "abandoned") throw new Error(`${shop.shopId} is marked abandoned in the registry; a person decides before it goes live`);
        return row?.status === "live";
      },
      async act({ shop }) {
        // Step 13 may have added the payments to the profile after step 9 deployed the pages: they go out again first.
        await deployPages(shop);
        const urls = await pageUrls(shop);
        const failures = appsOf(shop).filter((app) => !urls[app]).map((app) => `the ${app} pages have no address`);
        const pages = [];
        if (urls.shop) pages.push(urls.shop, `${urls.shop}/admin`, `${urls.shop}/shop-profile.js`);
        if (urls.stockroom) pages.push(urls.stockroom);
        for (const url of pages) {
          const { status, problems = [] } = await siteCheck.get(url);
          if (status !== 200 || problems.length) failures.push(`${url} answered ${status}${problems.length ? ` (${problems.join("; ")})` : ""}`);
        }
        if (failures.length) throw new Error(`the shop check failed: ${failures.join("; ")}`);
        await registry.updateShop(shop.shopId, { status: "live", liveAt: now().toISOString() });
      },
    },
    {
      number: 16,
      name: "Turn on the stockroom link",
      // A shop without both apps (for example, the stockroom alone): nothing to do. A shop whose plan dropped the
      // stockroom: the link is turned off, so its server stops sending sales and no book's stock is counted there.
      async check({ shop }) {
        if (!needsStockroomLink(shop)) return !appsOf(shop).includes("shop") || !linkActive(await shopData.get(shop.shopId, LINK_DOC));
        const startDay = (await inventoryLink.state(shop.shopId))?.startDay;
        return typeof startDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(startDay);
      },
      async act({ shop }) {
        if (!needsStockroomLink(shop)) {
          if (!appsOf(shop).includes("shop")) return;
          const state = (await shopData.get(shop.shopId, LINK_DOC)) ?? {};
          // The matches are kept beside it, so a person can put them back if the stockroom is added again.
          const stockroomClosed = { at: now().toISOString(), links: state.links ?? {}, startDay: state.startDay ?? null };
          await shopData.set(shop.shopId, LINK_DOC, { links: {}, startDay: null, connection: null, stockroomClosed }, { fields: ["links", "startDay", "connection", "stockroomClosed"] });
          return { detail: { linkOff: true, links: Object.keys(stockroomClosed.links).length } };
        }
        // The shop refuses to start sending sales before its own check reaches the stockroom.
        const { ok, problem } = await inventoryLink.check(shop.shopId);
        if (!ok) throw new Error(`the shop can't reach its stockroom${problem ? ` (${problem})` : ""}; a person checks the link`);
        // Sales count from today (the shop's own day), so the test purchases after setup are sent and earlier days are not.
        await inventoryLink.startSales(shop.shopId, { startDay: shopDay(shop, now()) });
      },
    },
    // Plan 15.16: one scheduled job and a build cleanup rule (setup/upkeep.js). Last, so an existing shop gets it on a re-run.
    upkeepStep({ number: 17, google, config }),
    // Plan 15.17: a spend alert and a spend cap per shop (setup/spend.js); nothing until the platform's side is set up.
    spendGuardsStep({ number: 18, google, registry, config }),
    // Plan 22.6: authenticator codes allowed on the shop admin's own sign-in (setup/twoStep.js).
    twoStepSignInStep({ number: 19, google }),
    // Plan 15.18: a longer bot check token lifetime, to stay inside the free assessments (setup/botCheck.js).
    botCheckStep({ number: 20, google, config }),
    // Plan 18.9: the look and the product file a press chose in setup mode, for the shop's admin to apply (setup/handover.js).
    handoverStep({ number: 21, presses, stagedFiles, shopData, now }),
  ];
}

// Whether one test-catalogue link is in the shop's saved links: "linked", "free" (nothing there yet) or, when the shop
// book is linked elsewhere, the problem in words. Another link is the press's or a person's choice, never overwritten.
function linkProblem(saved, { shopBookId, stockroomBookId }) {
  const entry = saved?.[shopBookId];
  if (!entry || !Object.values(entry).some(Boolean)) return "free";
  if (entry._ === stockroomBookId) return "linked";
  return `the shop book ${shopBookId} is already linked to another stockroom book; a person decides which link stays`;
}

// The stockroom alone takes no payments, so the payments step has nothing to do for it.
function shopOnly(step) {
  return {
    ...step,
    check: async (ctx) => !appsOf(ctx.shop).includes("shop") || step.check(ctx),
    act: async (ctx) => (appsOf(ctx.shop).includes("shop") ? step.act(ctx) : undefined),
  };
}

/** All twenty-one steps, in order. One `config` holds the platform settings both halves read (see each for its keys). */
export function shopSteps({ config, ...clients }) {
  return [...firstSteps({ ...clients, config }), ...laterSteps({ ...clients, config })];
}
