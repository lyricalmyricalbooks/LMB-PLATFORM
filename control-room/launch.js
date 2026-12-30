// The control room's Launch page: what the platform still needs before presses sign up, and the walk through the whole
// sign-up as a press. Pure, so every word and every "needs" is tested without a browser; app.js draws it.

/** Where the walkthrough's ticks are kept, on this computer only. */
// Fixed launch cohorts, independent of the product/service selection on the signup form.
export const JOURNEYS = ["books", "retail", "services"].flatMap(kind =>
  ["CA", "US"].flatMap(country => ["en", "fr-CA"].map(language => ({
    id: [kind, country, language].join("-"), kind, country, language,
  }))));

export function journeyReport(launch) {
  const rows = JOURNEYS.map(row => ({ ...row, evidence: launch.journeys?.[row.id] ?? null }));
  const passed = rows.filter(row => row.evidence).length;
  const totals = rows.reduce((sum, { evidence }) => {
    for (const key of Object.keys(sum)) sum[key] += evidence?.[key] ?? 0;
    return sum;
  }, { testers: 0, independent: 0, withinHour: 0 });
  const ready = passed === rows.length && totals.testers >= 12 &&
    totals.independent * 10 >= totals.testers * 9 && totals.withinHour * 5 >= totals.testers * 4;
  return { rows, passed, ready, ...totals };
}

export const WALK_STORE = "cr-launch-walk";

/**
 * The things to have in place, from GET /control/launch and GET /control/test-shop, each ready or not. `testShops` is
 * the list of test shops (or one, as before): ready when there is at least one and every one is live.
 */
export function launchChecks(launch, testShops) {
  const checks = launch.keys.filter(key => !key.optional).map(key => ({
    id: key.id, group: "Internal setup", label: key.label, ready: key.ready === true,
    action: "Complete the setup step below.",
  }));
  const tests = (Array.isArray(testShops) ? testShops : [testShops]).filter(Boolean);
  const add = (group, id, label, ready, action) => checks.push({ group, id, label, ready: ready === true, action });
  add("Internal setup", "test-shop", "Test shops", tests.length > 0 && tests.every(s => s.status === "live"), "Bring every test shop online.");
  const blocked = tests.filter(shop => shop.checkout?.ready !== true);
  const versions = new Set(tests.map(shop => shop.checkout?.version));
  const checkoutReady = tests.length > 0 && !blocked.length && versions.size === 1;
  const message = blocked.map(shop => (shop.pressName || shop.shopId || "Test shop") + " — " +
    (shop.checkout?.action || "Run the purchase and refund checks.")).join(" ");
  add("Internal setup", "test-purchase", "Test purchases and refunds", checkoutReady, message || (versions.size > 1 ? "Bring all test shops to the same version and repeat checkout." : "Run the checkout checks on all test shops."));
  if (checkoutReady) checks.at(-1).proof = tests.map(shop => [shop.shopId, shop.checkout.version, shop.checkout.verifiedAt].filter(Boolean).join(" · ")).join(" / ");
  add("Internal setup", "shop-making", "Automatic shop creation", launch.shopMaking, "Connect the shared shop project and address.");
  add("Production payments", "live", "Live checkout and billing", launch.mode === "live" && launch.livePayments, "Verify the approved live deployment. Its server settings need GMAIL_SENDING: \"on\", even once email is switched on here.");
  add("Public registration", "services", "Services registration", launch.servicesOpen, "Enable services in Settings after booking tests pass.");
  add("Public registration", "markets", "Canada and the US", ["CA", "US"].every(c => launch.countries?.includes(c)), "Configure both launch countries.");
  for (const [id, label, action] of [
    ["transactions", "CAD and USD transactions", "Verify subscriptions, sales, refunds and receipts in both currencies."],
    ["journeys", "Launch journeys", "Verify all 12 journeys, automated checks and first-time user sessions."],
    ["recovery", "Recovery drills", "Verify isolation, backups, restore and rollback."],
    ["reviews", "Independent reviews", "Confirm privacy, repository access, tax, legal and security sign-off."],
    ["monitoring", "Seven stable days", "Record a full week of monitoring with no critical incidents."],
    ["owner", "Owner approval", "Record approval for this release."],
  ]) add(id === "transactions" ? "Production payments" : "Public registration", id, label, Boolean(launch.reviews?.[id]), action);
  const coverage = journeyReport(launch);
  add("Public registration", "coverage", "First-time testers across all 12 journeys", coverage.ready,
    "Verify each business, country and language. At least 90% must reach the dashboard independently and 80% must finish a test sale or booking within an hour.");
  checks.at(-1).proof = coverage.independent + " of " + coverage.testers + " independent · " + coverage.withinHour + " within one hour";
  add("Public registration", "signup", "Public signup", launch.signupOpen, "Open registration only after all other checks pass.");
  return checks;
}

/** "3 of 6 ready", and how many still need you, for the page and its menu badge. */
export function launchSummary(launch, testShops) {
  const checks = launchChecks(launch, testShops);
  const ready = checks.filter((c) => c.ready).length;
  return { ready, total: checks.length, missing: checks.length - ready };
}

const REPO = "https://github.com/lyricalmyricalbooks/LMB-PLATFORM";
/** Where the server's plain settings live (deploy.yml reads the repository variable SERVER_SETTINGS). */
export const SETTINGS_PAGE = `${REPO}/settings/variables/actions/SERVER_SETTINGS`;
export const SHARED_SYSTEM_PAGE = `${REPO}/actions/workflows/shared-system.yml`;
export const DEPLOY_PAGE = `${REPO}/actions/workflows/deploy.yml`;
export const TEST_SHOP_PAGE = `${REPO}/actions/workflows/test-shop.yml`;
/** How a key gets in, from having it to it being on (also the Connections page). */
export const secretsPageOf = (project) => `https://console.cloud.google.com/security/secret-manager${project ? `?project=${encodeURIComponent(project)}` : ""}`;
const REPO_NAME = REPO.split("/").at(-1);
export const DEPLOY_STEP = { text: "Back here, press Run Deploy the platform and wait for it to finish (about 5 minutes).", href: DEPLOY_PAGE, linkWords: "Run Deploy the platform" };

// Stripe's events each endpoint must send: the ones services/payments and services/billing handle.
// Memberships (M1) added the four subscription and invoice events; the shop re-reads members anyway, so a missed one
// only makes it slower.
export const CONNECT_EVENTS = Object.freeze(["account.updated", "account.application.deauthorized", "checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.expired", "payment_intent.succeeded", "payment_intent.canceled", "charge.refunded", "charge.dispute.created", "charge.dispute.updated", "charge.dispute.closed", "customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed"]);
export const BILLING_EVENTS = Object.freeze(["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "customer.subscription.paused", "customer.subscription.resumed", "customer.subscription.trial_will_end", "invoice.paid", "invoice.payment_failed", "invoice.payment_action_required", "payment_method.automatically_updated"]);

/**
 * Each launch piece as a to-do in plain words: a title that says what to do, one line on why, the how-to in short
 * numbered steps (a step may carry `copy`, the exact words to paste), one main button, and `details` (the technical
 * names) for the page to keep folded away.
 */
const KEY_STEPS = {
  stripe: (key, ctx) => ({
    title: "Add your Stripe test key",
    why: "Lets shops start plans, save cards and connect their own Stripe.",
    action: { href: key.getIt, words: "Open Stripe" },
    how: [
      { text: "In Stripe, reveal the Secret key and copy it." },
      secretStep(key, ctx),
      DEPLOY_STEP,
    ],
  }),
  "connect-events": (key, ctx) => ({
    title: "Let Stripe tell Colophon about shops' sales",
    why: "Keeps each shop's orders, refunds and payouts up to date.",
    action: { href: "https://dashboard.stripe.com/test/webhooks", words: "Open Stripe" },
    how: [
      { text: "In Stripe, add a destination for events from connected accounts, at this address:", copy: key.events },
      { text: "Tick these events:", list: CONNECT_EVENTS },
      { text: "Save it, then copy its signing secret." },
      secretStep(key, ctx),
      DEPLOY_STEP,
    ],
  }),
  "billing-events": (key, ctx) => ({
    title: "Let Stripe tell Colophon about plan payments",
    why: "Marks each shop's plan as paid, failed or ended.",
    action: { href: "https://dashboard.stripe.com/test/webhooks", words: "Open Stripe" },
    how: [
      { text: "In Stripe, add a destination for events from your own account, at this address:", copy: key.events },
      { text: "Tick these events:", list: BILLING_EVENTS },
      { text: "Save it, then copy its signing secret." },
      secretStep(key, ctx),
      DEPLOY_STEP,
    ],
  }),
  email: (key) => ({
    title: "Send email from your Google Workspace",
    why: "Sign-in codes, receipts and every email to shops go out from your notifications mailbox.",
    action: { href: "#email-setup", words: "Set up email" },
    how: [],
  }),
  "receipt-mail": (key) => ({
    title: "Turn on receipts by email",
    why: "Shops forward receipts to their own address and check them in Bookkeeping.",
    action: { href: key.getIt, words: "Open Google Admin" },
    how: [{ text: "In Google Admin, allow the platform's mail account to read the receipts mailbox." }, settingStep(key), DEPLOY_STEP],
  }),
  "open-shops": (key) => ({
    title: "Open a shop’s admin from here",
    why: "You can look inside a shop to help, for 30 minutes, and change it once its owner says yes. Every visit is written down where they see it.",
    action: { href: SHARED_SYSTEM_PAGE, words: "Open GitHub" },
    how: [
      { text: "In GitHub, press Run workflow, pick ready-project, and put this in the project box:", copy: key.project },
      { text: "Put this in the “only” box, so nothing else runs:", copy: "13" },
      { text: "Tick apply, then press Run workflow. It takes about two minutes. This step goes green when you come back to it." },
    ],
  }),
  "start-now": (key, ctx) => ({
    title: "Start updates at once",
    why: "The buttons on Updates start in seconds. Without this, GitHub picks them up a few times a day.",
    action: { href: key.getIt, words: "Open GitHub" },
    how: [
      { text: "In GitHub, make a new token. Give it a year, and only this one repository:", copy: REPO_NAME },
      { text: "Under Repository permissions, set Actions to Read and write. Leave everything else alone." },
      { text: "Press Generate token and copy it." },
      secretStep(key, ctx),
      DEPLOY_STEP,
    ],
  }),
  "bank-feed": (key) => ({
    title: "Turn on the bank feed add-on",
    why: "Shops connect their bank through Plaid and add the feed to their plan.",
    action: { href: key.getIt, words: "Open Plaid" },
    how: [{ text: "In Plaid, copy your keys and add them in Google Cloud's secret store." }, settingStep(key), DEPLOY_STEP],
  }),
  texts: (key) => ({
    title: "Turn on text-message reminders",
    why: "Services shops send booking reminders by text; each shop pays for its own texts at cost on its bill.",
    action: { href: key.getIt, words: "Open Twilio" },
    how: [
      { text: "In Twilio, buy one toll-free number and ask Twilio to verify it (a form about what the texts are for)." },
      { text: "Copy the account SID and auth token into Google Cloud's secret store as twilio-account-sid and twilio-auth-token." },
      { text: "In GitHub, add the number to the server settings:", copy: "TWILIO_FROM=+1…", href: SETTINGS_PAGE, linkWords: "Open the server settings" },
      settingStep(key), DEPLOY_STEP,
    ],
  }),
  "google-wallet": (key) => ({
    title: "Turn on shop cards in Google Wallet",
    why: "Customers add a shop's card to the wallet on their Android phone. One sign-up covers every shop.",
    action: { href: key.getIt, words: "Open Google's wallet page" },
    how: [
      { text: "Sign up as Colophon and open Google Wallet API. Copy the issuer number at the top." },
      { text: "Under Users, invite this account as a Developer:", copy: "platform-wallet@lmb-platform-prod.iam.gserviceaccount.com" },
      { text: "In Google Cloud, turn on the Google Wallet API.", href: "https://console.cloud.google.com/apis/library/walletobjects.googleapis.com?project=lmb-platform-prod", linkWords: "Open it" },
      { text: "In GitHub, add the issuer number to the server settings:", copy: "GOOGLE_WALLET_ISSUER=…", href: SETTINGS_PAGE, linkWords: "Open the server settings" },
      settingStep(key), DEPLOY_STEP,
      { text: "Until Google approves Colophon, only people you add as testers can add a card, and it says TEST ONLY. Ask for approval on the same page." },
    ],
  }),
};

function secretStep(key, { secretsPage }) {
  return { text: "In Google Cloud's secret store, make a new secret with this name and paste it as the value:", copy: key.secret, href: secretsPage, linkWords: "Open the secret store" };
}
function settingStep(key) {
  return { text: "In GitHub, add this line to the server settings:", copy: key.setting, href: SETTINGS_PAGE, linkWords: "Open the server settings" };
}

/**
 * The Launch page's to-do list, in order. `required` steps count towards "ready to open"; `extras` never hold the
 * launch back. Each step: { id, title, why, done, how, action, details }.
 */
export function launchSteps(launch, testShops) {
  const secretsPage = secretsPageOf(launch.project);
  const ctx = { secretsPage };
  const keyStep = (key) => ({
    id: key.id, done: key.ready, optional: Boolean(key.optional),
    ...(KEY_STEPS[key.id] ?? (() => ({ title: key.label, why: key.gives, how: [], action: key.getIt ? { href: key.getIt, words: "Open" } : null })))(key, ctx),
    details: [key.secret ? `Secret: ${key.secret}` : null, key.setting ? `Setting: ${key.setting}` : null, key.events ? `Events address: ${key.events}` : null].filter(Boolean),
  });
  const tests = (Array.isArray(testShops) ? testShops : [testShops]).filter(Boolean);
  const testsLive = tests.length > 0 && tests.every((shop) => shop.status === "live");
  const required = [
    ...launch.keys.filter((key) => !key.optional).map(keyStep),
    ...(launch.shopMaking ? [] : [{
      id: "shop-making", done: false, title: "Let the platform make shops' stores",
      why: "A new shop's store waits on Setting up until this is on.",
      how: [{ text: "In GitHub, add the shared shops project and its web address to the server settings.", href: SETTINGS_PAGE, linkWords: "Open the server settings" }, DEPLOY_STEP],
      action: { href: SETTINGS_PAGE, words: "Open the server settings" }, details: ["Settings: SHARED_SHOPS_PROJECT, SHARED_SHOPS_DOMAIN"],
    }]),
    {
      id: "test-shop", done: testsLive, title: "Make your test shops",
      why: "A book shop and a general shop to try every change on before shops see it.",
      how: [{ text: "In GitHub, press Run workflow on Make the test shop and wait for it to finish." }, { text: "Come back here: each test shop shows Live." }],
      action: { href: TEST_SHOP_PAGE, words: "Open Make the test shop" }, details: [],
    },
    {
      id: "signup", done: launch.signupOpen === true, title: "Choose who can sign up",
      why: launch.signupOpen ? "Anyone with the address can start a shop." : "Public signup is closed. Invitations do not count as a public launch.",
      how: [], action: null, details: [], signup: true,
    },
  ];
  const extras = launch.keys.filter((key) => key.optional).map(keyStep);
  return { required, extras, next: required.find((step) => !step.done) ?? null };
}

/**
 * "Connect Google" as a to-do: each thing outside the code, from GET /control/google-ready (google/readiness.js), with
 * where to do it. Done when every item is.
 */
export function googleSteps(ready) {
  const items = Array.isArray(ready?.items) ? ready.items : [];
  return items.map((item) => ({
    id: `google-${item.id}`, done: Boolean(item.done), title: item.title, why: item.words,
    how: item.setting ? [{ text: "When it's done, add this line to the server settings:", copy: item.setting, href: SETTINGS_PAGE, linkWords: "Open the server settings" }, DEPLOY_STEP] : [],
    action: item.href ? { href: item.href, words: item.hrefWords ?? "Open" } : null,
    details: item.setting ? [`Setting: ${item.setting}`] : [],
  }));
}

/**
 * The walk, in a press's order. Each step: what to open, what to try, and `needs`, the things on this page it waits
 * for (empty when it can be tried now).
 */
export function walkSteps(launch) {
  const base = launch.platformUrl;
  const missing = (...ids) => ids.map((id) => launch.keys.find((k) => k.id === id)).filter((k) => k && !k.ready)
    .map((k) => (KEY_STEPS[k.id] ? KEY_STEPS[k.id](k, { secretsPage: "" }).title : k.label));
  const signUp = launch.signupOpen ? [] : launch.invites ? ["an invite for your test address (Sign-ups)"] : ["sign-up open to anyone"];
  // Since 10 November 2026 sign-up makes the store and stockroom at once, on a trial of both apps (#470).
  return [
    { id: "front", title: "The front page", href: `${base}/`, try: "What a new shop owner sees first. Press Start your free trial.", needs: [] },
    {
      id: "join", title: "Start a shop", href: `${base}/join/`,
      try: "Use an address you read with +test added (you+test1@…), so each try is a new shop. The code comes by email, then one screen of questions and Start my free trial. The store and stockroom are made while you wait.",
      needs: [...missing("email"), ...signUp, ...(launch.shopMaking ? [] : ["the platform's Google access, so it can make a store"])],
    },
    {
      id: "cards", title: "Set up the store", href: null,
      try: "Press Go to my store. Choose a look, then Settings › Payments: connect Stripe with its test details.",
      needs: missing("stripe", "connect-events"),
    },
    {
      id: "billing", title: "Plan and billing", href: `${base}/account/`,
      try: "The trial covers both apps. Change the plan, or add a card: 4242 4242 4242 4242, any future date, any three digits. 4000 0025 0000 3155 asks the bank to confirm first.",
      needs: missing("stripe", "billing-events"),
    },
    { id: "open", title: "Open my shop", href: null, try: "The final check on the store's Home, then Open my shop. Buy something with the test card.", needs: [] },
    { id: "see", title: "See it here", href: "#setting-up", try: "The shop shows in Setting up as Not open yet, then Open to shoppers. Its emails are in its record.", needs: [] },
  ];
}

/** The ticked steps, read safely: a blocked or empty store reads as none ticked. */
export function readTicks(storage) {
  try {
    const list = JSON.parse(storage?.getItem(WALK_STORE) ?? "[]");
    return new Set(Array.isArray(list) ? list.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

/** Saves the ticks; a store that refuses is ignored (the ticks then last until the page closes). */
export function saveTicks(storage, ticks) {
  try {
    storage?.setItem(WALK_STORE, JSON.stringify([...ticks]));
  } catch {
    // Private window or blocked storage: nothing to keep.
  }
}
