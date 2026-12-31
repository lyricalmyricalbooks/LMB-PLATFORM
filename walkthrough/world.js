// The whole platform put together on pretend data: sign-up, the shop maker with its setup steps against a pretend
// Google, billing against a pretend Stripe, the account and billing doors, and the control room. Nothing here reaches
// the network or a real project. `road.test.js` (root) walks a press along it, and `walkthrough/server.js` serves the
// platform's pages on top of it for a person to click through (`npm run walkthrough`).
//
// This is also where the pieces that have no hosted home yet are joined: sign-up starts its trial through billing, the
// shop maker hands the new shop its plan (`billing.publishPlan`, plan 6.14), and one web door carries the sign-up,
// account, billing and control-room routes.
import { freeAddressTaken } from "../services/domains/freeAddress.js";
import { accountRoutes, deletionRoutes } from "../accounts/routes.js";
import { createAccountDeletion } from "../accounts/deleteAccount.js";
import { billingPublicRoutes, billingRoutes } from "../accounts/billingRoutes.js";
import { createAccounts, inviteEmail, teamLog } from "../accounts/accounts.js";
import { fakeAccountStores, fakeAuthUsers, fakeDeviceStore } from "../accounts/fakes.js";
import { controlRoutes } from "../control-room/routes.js";
import { controlRoomAdmins, createControlRoom, profilePublisher } from "../control-room/controlRoom.js";
import { fakeActivity, fakeAutopilotStore, fakeBreachStore, fakeInviteStore, fakePlatformState, fakeRepairStore, fakeShopAccess, fakeWaitlist } from "../control-room/fakes.js";
import { createPlatformControls, platformRoutes } from "../control-room/platformControls.js";
import { createBackupAccess, emergencyRoutes } from "../control-room/backupPerson.js";
import { createBreachRegister } from "../control-room/breaches.js";
import { runBook } from "../control-room/runbook.js";
import { controlRoomPeople } from "../control-room/people.js";
import { createInvites, inviteId } from "../waitlist/invites.js";
import { googleReadinessFromEnv } from "../google/readiness.js";
import { taxWatch as watchTaxLines } from "../services/billing/taxWatch.js";
import { createSupportInbox } from "../services/support/inbox.js";
import { supportRoutes } from "../services/support/routes.js";
import { fakeSupportStore } from "../services/support/fakes.js";
import { createAppMakers } from "../services/apps/makers.js";
import { createAppInstalls } from "../services/apps/installs.js";
import { createOwnAi, ownAiRoutes } from "../services/helper/ownAi.js";
import { createWebsiteBlocks } from "../services/apps/websiteBlocks.js";
import { createChitChatsApp } from "../services/chitchats/app.js";
import { chitChatsPublicRoutes, chitChatsRoutes } from "../services/chitchats/routes.js";
import { connectorPublicRoutes, createConnectors } from "../services/connectors/connectors.js";
import { appInstallPublicRoutes, appInstallRoutes, appMakerRoutes, appShopDoorRoutes, appStorePublicRoutes } from "../services/apps/routes.js";
import { createAppShopDoor } from "../services/apps/shopDoor.js";
import { createConnectionStates } from "../services/connectors/states.js";
import { createReceiptMail, receiptShopDoorRoutes } from "../services/receipts/index.js";
import { fakeReceiptGmail } from "../services/receipts/fakes.js";
import { bankFeedShopDoorRoutes, createBankFeed } from "../services/bankfeed/index.js";
import { fakePlaid } from "../services/bankfeed/fakes.js";
import { fakeAppAlertStores, fakeAppInstallStores, fakeAppStore, fakeChitChatsStores, fakeConnectorStores } from "../services/apps/fakes.js";
import { createAccountMove } from "../accounts/moveAccount.js";
import { moveInvites } from "../accounts/moveInvites.js";
import { createRecovery } from "../accounts/recovery.js";
import { recoveryRoutes } from "../accounts/recoveryRoutes.js";
import { fakeRecoveryStore } from "../accounts/fakes.js";
import { createRepairQueue } from "../control-room/repairs.js";
import { createApi } from "../signup/api.js";
import { fakeAuth, fakeFrontDoorStores, fakeInvites, fakeSignupStores, fakeStagedFiles, fakeVerifyIdToken } from "../signup/fakes.js";
import { createFrontDoor, frontDoorPublicRoutes, frontDoorRoutes } from "../signup/frontDoor.js";
import { createShopLook, shopLookPublicRoutes } from "../signup/shopLook.js";
import { readOldShop } from "../services/moving/oldShop.js";
import { practiceShopReads } from "./practiceShop.js";
import { createShopMaker } from "../signup/shopMaker.js";
import { createSignup } from "../signup/signup.js";
import { runSteps } from "../setup/runner.js";
import { shopSteps } from "../setup/later-steps.js";
import { fakeAuditLog, fakeGoogle, fakeProfileFiles, fakeRegistry, fakeServices } from "../setup/fakes.js";
import { TEST_CONFIG } from "../setup/test-shop.js";
import { createBilling } from "../services/billing/billing.js";
import { BILLING_SECRETS } from "../services/billing/index.js";
import { EMAIL_SETTING } from "../services/email/index.js";
import { PAYMENTS_SECRETS } from "../services/payments/index.js";
import { createPaymentWay } from "../services/billing/paymentWay.js";
import { fakeBillingStores, fakeBillingStripe } from "../services/billing/fakes.js";
import { practicePlatformEmail } from "./practiceEmail.js";
import { memoryWaiting } from "../services/email/waiting.js";
import { createEmailSwitch } from "../services/email/switch.js";
import { DMARC_LINE } from "../services/email/setupCheck.js";
import { createEmailSetup, emailSetupRoutes } from "../control-room/emailSetup.js";
import { createPeopleDesk, peopleRoutes, personId } from "../control-room/peopleDesk.js";
import { createBlockList } from "../signup/blockList.js";
import { TEAM_RECORD, createHelpers, helperRoutes } from "../control-room/helpers.js";
import { fakeStockroomData } from "../services/billing/closingFakes.js";
import { createClosingSweep } from "../services/billing/closing.js";
import { closedShopsRoutes, createClosedShops } from "../control-room/closedShops.js";
import { shopPlanCopies } from "../services/billing/shopPlan.js";
import { fakeFeeLedgerStore } from "../services/payments/feeLedgerFakes.js";
import { signatureHeader } from "../services/payments/stripeSignature.js";
import { createStripeApi } from "../services/payments/stripeApi.js";
import { liveSettings, platformSettings } from "../services/settings.js";
import { DEFAULT_LIMITS, createLimits } from "../signup/limits.js";
import { fakeThrottle } from "../signup/fakes.js";
import { createAccessRequests } from "../control-room/accessRequests.js";
import { fakeAccessRequestStore } from "../control-room/fakes.js";
import { accessRequestRoutes } from "../accounts/accessRequestRoutes.js";
import { businessRoutes, createBusinessRoom } from "../control-room/business.js";
import { fakeIncomeHistory } from "../control-room/fakes.js";
import { runBusinessNightly } from "../control-room/nightly.js";
import { createLive, liveRoutes } from "../control-room/live.js";
import { createGrowth, goOf } from "../control-room/growth.js";
import { createSiteLine, siteLinePublicRoutes, siteLineRoutes } from "../control-room/siteLine.js";
import { createMarketing, marketingPublicRoutes, marketingRoutes } from "../control-room/marketing.js";
import { fakeLiveSales, fakeSiteVisits } from "../control-room/liveFakes.js";
import { createVisits, visitPublicRoutes } from "../signup/visits.js";
import { createSitePictures, sitePictureRoutes } from "../control-room/sitePictures.js";
import { createTimeline, timelineRoutes } from "../control-room/timeline.js";
import { createMoneyMonth, moneyMonthRoutes } from "../control-room/moneyMonth.js";
import { createDisputes, disputeRoutes } from "../control-room/disputes.js";
import { createReports, reportPublicRoutes, reportRoutes } from "../control-room/reports.js";
import { createTakeDowns, takeDownRoutes } from "../control-room/takeDowns.js";
import { createPrivacyDesk, privacyRoutes, stopNewsFor } from "../control-room/privacyDesk.js";
import { createEverything } from "../control-room/everythingAbout.js";
import { createForget } from "../control-room/forgetPerson.js";
import { forgetStories } from "../control-room/storyOwner.js";
import { createShopBasics, shopBasicsRoutes } from "../control-room/shopBasics.js";
import { shopSalesRoutes } from "../control-room/salesMonths.js";
import { bookRoutes, createBooks } from "../control-room/books.js";
import { createIdeas, ideaRoutes } from "../control-room/ideas.js";
import { createStaying, stayingRoutes } from "../control-room/staying.js";
import { createHelpPages, helpPageRoutes } from "../control-room/helpPages.js";
import { createPlannedWork, plannedWorkRoutes } from "../control-room/plannedWork.js";
import { aheadRoutes, createAhead } from "../control-room/ahead.js";
import { billCareRoutes, createBillCare } from "../control-room/billCare.js";
import { createLaunchDesk, launchDeskRoutes } from "../control-room/launchDesk.js";
import { createReferralDesk, referralDeskRoutes } from "../control-room/referralDesk.js";
import { pretendAnswer } from "./pretendHelper.js";
import { askRoutes, createAsk } from "../control-room/ask.js";
import { createDraftAnswers, draftAnswerRoutes } from "../control-room/draftAnswers.js";
import { createFindOrders, findOrderRoutes } from "../control-room/findOrders.js";
import { createReminders, reminderRoutes } from "../control-room/reminders.js";
import { createSendUpdate, sendUpdateRoutes } from "../control-room/sendUpdate.js";
import { createPlatformRuns, platformRunRoutes } from "../control-room/platformRuns.js";
import { createErrorBook } from "../services/errors/errorBook.js";
import { BY_ITSELF } from "../control-room/controlRoom.js";
import { createMorningNote } from "../control-room/morningNote.js";
import { autopilotRoutes, createAutopilot } from "../control-room/autopilot.js";
import { autopilotJobs } from "../control-room/autopilotJobs.js";
import { createErrorsDesk, errorsRoutes } from "../control-room/errorsDesk.js";
import { fakeErrorStore } from "../control-room/fakes.js";
import { pretendGithub } from "./pretendGithub.js";
import { createThirtyDays, thirtyDaysRoutes } from "../control-room/thirtyDays.js";
import { createNeighbours, neighbourRoutes } from "../control-room/neighbours.js";
import { createPhoneAlerts, phoneAlertRoutes } from "../control-room/phoneAlerts.js";
import { createOwnerAlerts } from "../services/ownerAlerts/index.js";
import { createSharedSystemDesk, sharedSystemRoutes } from "../control-room/sharedSystem.js";
import { askForDrill } from "../services/health/drillRequest.js";
import { createJobsPage, jobsRoutes } from "../control-room/jobs.js";
import { weeklySummary } from "../control-room/weeklySummary.js";
import { createShopNotes, notesRoutes } from "../control-room/notes.js";
import { createSetupDesk, setupRoutes } from "../control-room/setupPresses.js";
import { createSignInSafety, signInSafetyRoutes } from "../control-room/signInSafety.js";
import { broughtOverRoutes, createBroughtOver } from "../control-room/broughtOver.js";
import { createTookData, tookDataRoutes } from "../control-room/tookData.js";
import { createSalesChannels, salesChannelsRoutes } from "../control-room/salesChannels.js";
import { createShopFeatures, shopFeaturesRoutes } from "../control-room/shopFeatures.js";
import { bookingsBetaRoutes, createBookingsBeta } from "../control-room/bookingsBeta.js";
import { createProductApproval, productApprovalRoutes } from "../control-room/productApproval.js";
import { createWaysBeta, waysBetaRoutes } from "../control-room/waysBeta.js";
import { createFlagDesk, flagRoutes } from "../control-room/featureFlags.js";
import { createFeatureUse, featureUseRoutes } from "../control-room/featureUse.js";
import { createRollout } from "../services/featureRollout.js";
import { createShopTypes, shopTypesRoutes } from "../control-room/shopTypes.js";
import { createShopLooks, shopLooksRoutes } from "../control-room/shopLooks.js";
import { createSignupFunnel, signupFunnelRoutes } from "../control-room/signupFunnel.js";
import { createGettingStarted, gettingStartedRoutes } from "../control-room/gettingStarted.js";
import { createShopStories, shopStoryRoutes } from "../control-room/shopStory.js";
import { createStarterSites, starterSitesPublicRoutes, starterSitesRoutes } from "../control-room/starterSites.js";
import { createEmailsDesk, emailsDeskRoutes } from "../control-room/emailsDesk.js";
import { createStarterScores, starterScoresRoutes } from "../control-room/starterScores.js";
import { createSearchWatch, searchWatchRoutes } from "../control-room/searchWatch.js";
import { createMorning, morningRoutes } from "../control-room/morning.js";
import { createPhoneSpeed, phoneSpeedRoutes } from "../control-room/phoneSpeed.js";
import { createShopEmails, shopEmailsRoutes } from "../control-room/shopEmails.js";
import { appUseRoutes, createAppUse } from "../control-room/appUse.js";
import { createMarketplacesService } from "../services/marketplaces/marketplaces.js";
import { readMarketplacesConfig } from "../services/marketplaces/config.js";
import { createShopSocial, shopSocialRoutes } from "../control-room/shopSocial.js";
import { createAdsService } from "../services/ads/ads.js";
import { connectionsRoutes, createConnectionsDesk } from "../control-room/connectionsDesk.js";
import { connectionsPageRoutes, createConnections } from "../control-room/connections.js";
import { createShopApps, shopAppsRoutes } from "../control-room/shopApps.js";
import { chitChatsDeskRoutes, createChitChatsDesk } from "../control-room/chitChats.js";
import { createOwnAppsDesk, ownAppsDeskRoutes } from "../control-room/ownApps.js";
import { createOwnApps } from "../services/apps/ownApps.js";
import { createQuickBooksDesk, quickbooksDeskRoutes } from "../control-room/quickbooks.js";
import { fakeConnections as fakeAccountingConnections } from "../services/accounting/fakes.js";
import { createSellReady, sellReadyRoutes } from "../control-room/sellReady.js";
import { createNotSelling, notSellingRoutes } from "../control-room/notSelling.js";
import { createSocialService } from "../services/social/social.js";
import { readSocialConfig } from "../services/social/config.js";
import { fakeConnections, fakeSent, fakeStates } from "../services/social/fakes.js";
import { createDriftDesk, createDriftWatch, driftRoutes } from "../control-room/driftWatch.js";
import { deliveryReader } from "../control-room/delivery.js";
import { fakeDeliveryStats, fakeShopNotes } from "../control-room/visibilityFakes.js";
import { createJobs, jobSwitches } from "../services/jobs/index.js";
import { fakeJobRuns } from "../services/jobs/fakes.js";
import { createLetters, letterPublicRoutes, letterRoutes } from "../control-room/letters.js";
import { fakeLetterPhotos, fakeLetters } from "../control-room/lettersFakes.js";
import { cardPictureRoutes, createPressMessages, messageRoutes } from "../control-room/messages.js";
import { createWeek, weekRoutes } from "../control-room/week.js";
import { fakePressMessages } from "../control-room/messagesFakes.js";
import { costRoutes, createCostsDesk } from "../control-room/costs.js";
import { createCostReader } from "../services/costs/costs.js";
import { createDataExports, exportRoutes } from "../services/export/export.js";
import { createSloDesk, sloRoutes } from "../control-room/slo.js";
import { createSecretsDesk, secretsRoutes } from "../control-room/secrets.js";
import { createMetrics } from "../server/metrics.js";
import { fakeExportStorage, fakeExportStore } from "../services/export/fakes.js";
import { fakeDomainConnectSeller, fakeSellers } from "../services/domains/fakes.js";

export const DAY = 86_400_000;
const generousLimits = () => Object.fromEntries(Object.entries(DEFAULT_LIMITS).map(([kind, limit]) => [kind, { ...limit, max: limit.max * 100 }]));
const WEBHOOK_SECRET = "whsec_pretend_billing";

/** The platform admin the control room lets in (signed in with Google, as the real one asks). */
export const ADMIN_EMAIL = "admin@example.com";
export const adminClaims = (clock) => ({
  uid: "uid-admin", email: ADMIN_EMAIL, email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock.ms() / 1000),
});

/** A person signed in with a confirmed email: the pretend token is the JSON of these claims (signup/fakes.js). */
export const person = (uid, email, name = "") => ({ uid, email, email_verified: true, ...(name ? { name } : {}) });

/** A pretend clock the whole platform shares: `ms()` for billing, `date()` for the rest, `tick` moves it on. */
export function fakeClock(start = "2026-10-28T12:00:00Z") {
  let at = Date.parse(start);
  return { ms: () => at, date: () => new Date(at), tick: (ms) => void (at += ms), days: (n) => void (at += n * DAY) };
}

/**
 * Builds the platform. Options: `start` (the pretend time) or `clock` (any object shaped like fakeClock's, for a clock
 * that follows real time), `env` (platform settings on top of "sign-up is open"), `invited` (waitlist emails with an
 * invite), `waitlisted` (people on the waitlist the control room lists), `google` (a pretend Google, to make a step fail), `suffix` (the five characters of a new shop's id).
 */
export function platformWorld({ start, clock = fakeClock(start), env = {}, invited = [], waitlisted = [], google = fakeGoogle(), suffix = null } = {}) {
  // Shops' free addresses go under a made-up shop domain, so setup shows the address a shop will get.
  const settingsEnv = { SIGNUP_OPEN: "true", SERVICES_SHOPS: "true", SHOP_ADDRESS_DOMAIN: "shops.example", ...env };
  const settings = platformSettings(settingsEnv);
  // As on the hosted server (server/world.js): the environment with the control room's saved changes on top, so a
  // setting changed in the control room reaches sign-up, billing and the invite email here too.
  const live = () => liveSettings({ env: settingsEnv, store: platformState });

  const registry = fakeRegistry();
  const services = fakeServices();
  const profileFiles = fakeProfileFiles();
  // A shop's database exists once its first documents are written (setup step 6 on); before that nothing can be
  // written into it, which is the gap between a trial starting at sign-up and the shop existing.
  const databaseReady = (shopId) => [...services.world.docs.keys()].some((key) => key.startsWith(`${shopId} `));
  const auditLog = fakeAuditLog({ isReady: databaseReady });
  const shopData = { ...services.shopData, remove: async (projectId, path) => void services.world.docs.delete(`${projectId} ${path}`) };
  const stockroomData = fakeStockroomData({ isReady: databaseReady });

  // Billing, on a pretend Stripe.
  const stripe = fakeBillingStripe({ clock: () => Math.floor(clock.ms() / 1000) });
  // The platform's emails, written from their real templates into a practice inbox (practiceEmail.js), with the owner's
  // own words from the Emails page (made further down).
  let ownWordsOf = null;
  const waitingEmails = memoryWaiting();
  const email = practicePlatformEmail({ env: settingsEnv, registry, waiting: waitingEmails, ownWords: (kind) => ownWordsOf?.(kind) ?? null, now: clock.date });
  // Receipts by email (services/receipts), on a pretend mailbox.
  const receiptMail = createReceiptMail({ env: { ...settingsEnv, RECEIPT_MAIL: "on", GMAIL_ACCOUNT: "platform-mail@lmb-platform-prod.iam.gserviceaccount.com" }, fetch: fakeReceiptGmail().fetch, token: async () => "practice", registry, auditLog, now: clock.date });
  // The bank feed add-on (services/bankfeed), on a pretend Plaid.
  const bankFeed = createBankFeed({ env: { ...settingsEnv, BANK_FEED: "on", PLAID_CLIENT_ID: "plaid-client", PLAID_SECRET: "plaid-sandbox-secret", BANK_FEED_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64") }, fetch: fakePlaid().fetch, registry, auditLog, now: clock.date });
  const closed = [];
  const billingDeps = {
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings, ...fakeBillingStores(), registry, auditLog, email, now: clock.ms,
  };
  const billing = createBilling({
    ...billingDeps, webhookSecrets: [WEBHOOK_SECRET], shopPlan: shopPlanCopies({ shopData, stockroomData, registry }),
    live, presses: { listByInvite: (shopId) => frontDoorStores.presses.listByInvite(shopId) },
    closeApp: async (entry) => void closed.push(entry),
    // Pretend: a closed app's records "deleted" once its 90 days are over (nothing real to delete here).
    deleteApp: async (entry) => void closed.push({ ...entry, deleted: true }),
  });
  const paymentWay = createPaymentWay({ ...billingDeps, billing, feeLedger: fakeFeeLedgerStore(), live });
  /** A signed event from Stripe, handled by billing; returns the door's answer. */
  const stripeEvent = (type, object, id = `evt_${Math.random().toString(36).slice(2)}`) => {
    const rawBody = JSON.stringify({ id, type, livemode: false, data: { object } });
    return billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(WEBHOOK_SECRET, rawBody, Math.floor(clock.ms() / 1000)) }, rawBody });
  };

  // Sign-up and the shop maker.
  const stores = fakeSignupStores();
  const invites = fakeInvites(invited);
  const platformState = fakePlatformState();
  const blockList = createBlockList({ state: platformState, supportEmail: settings.supportEmail, now: clock.date });
  const personNotes = { ...fakePlatformState(), remove: async (id) => personNotes.set(id, { notes: [] }) };
  const signup = createSignup({
    blockList, ...stores, registry, billing, email, auth: fakeAuth(), settings, invites, live, now: clock.date, ...(suffix ? { suffix } : {}),
  });
  // The front door (18.4): the six-digit code and each press's setup record, before any shop exists.
  const frontDoorStores = fakeFrontDoorStores();
  // Kept product files (18.7): the walkthrough's server takes the upload at /walkthrough/uploads/<token>.
  const stagedFiles = fakeStagedFiles({ uploadBase: "/walkthrough/uploads", now: clock.date });
  // "Your web address": a made-up domain bought at a seller with the Allow window, and one with none (the guide).
  const domainLookup = fakeSellers({
    "mothpress.example": { registrar: { name: "GoDaddy.com, LLC" }, domainConnect: fakeDomainConnectSeller() },
    "inkpress.example": { registrar: { name: "Hover" } },
  });
  const frontDoor = createFrontDoor({ blockList, ...frontDoorStores, email, auth: fakeAuth(), settings, stagedFiles, signup, making: (shopId) => shopMaker.progress(shopId), now: clock.date, readOldShop: (address) => readOldShop(address, { readProducts: practiceShopReads.readProducts }), domainLookup, freeNameTaken: freeAddressTaken(registry), live, trialOf: (go, when) => marketing.trialOf(go, when), ...(suffix ? { suffix } : {}),
    // Open my shop starts the making at once, as the hosted server does (sign-up plan, move 3); the sweep is the safety net.
    startMaking: (shopId) => { shopMaker.make(shopId).catch(() => {}); } });
  const repairStore = fakeRepairStore();
  const repairs = createRepairQueue({ store: repairStore, registry, auditLog, now: clock.date });
  const steps = () => shopSteps({ ...services, google, registry, profileFiles, presses: frontDoorStores.presses, stagedFiles, config: TEST_CONFIG });
  const run = (shop, options = {}) => runSteps({ shop, registry, auditLog, now: clock.date, steps: steps(), ...options });
  const shopMaker = createShopMaker({ signups: stores.signups, run, registry, repairs, line: signup, billing, now: clock.date });

  // Accounts, and the control room.
  const accountStores = fakeAccountStores();
  const authUsers = fakeAuthUsers();
  const deviceStore = fakeDeviceStore();
  const accounts = createAccounts({ accounts: stores.accounts, ...accountStores, registry, shopData, auditLog, email, settings, now: clock.date });
  const deletion = createAccountDeletion({
    accounts: stores.accounts, memberships: accountStores.memberships, registry, shopData, auditLog, signups: stores.signups,
    devices: deviceStore, authUsers, email, now: clock.date, forget: async (address) => { await personNotes.remove(personId(address)); await forgetStories({ stories: marketingStores.stories, registry }, address); },
  });
  // The control room and what it sits on: the platform's own settings, the waitlist and its invites, the activity log,
  // the breach register, the support inbox, account recovery and the backup person's run book (all pretend).
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL });
  const people = controlRoomPeople({ PLATFORM_ADMIN_EMAIL: ADMIN_EMAIL });
  const activity = fakeActivity();
  // What Stripe, Google and GitHub say about themselves (control-room/neighbours.js): Stripe has a slow evening.
  const neighbourPages = async (url) => ({ ok: true, json: async () => (url.includes("google") ? [] : {
    components: [{ name: "Stripe API", status: "operational" }],
    incidents: url.includes("stripe") ? [{ name: "Slow card payments in North America", status: "investigating", impact: "minor", started_at: new Date(clock.ms() - 48 * 60_000).toISOString(), components: [{ name: "Global payments" }] }] : [],
  }) });
  const platformRuns = createPlatformRuns({ admins, registry, state: platformState, activity, github: pretendGithub(clock.date), now: clock.date });
  // What went wrong, on the platform and in shops (seedRoom.js fills it): shopErrors is shopId -> [{ app, rows }].
  const errorStore = fakeErrorStore();
  const errorBook = createErrorBook({ store: errorStore, now: clock.date });
  const shopErrors = new Map();
  const errorsDesk = createErrorsDesk({ admins, store: errorStore, registry, readShop: async (shopId) => shopErrors.get(shopId) ?? [], activity, now: clock.date });
  const supportStore = fakeSupportStore();
  const recoveryStore = fakeRecoveryStore();
  const waitlist = fakeWaitlist(waitlisted);
  // "Make changes" asks the press first (19.6): the requests, answered on the account page.
  const accessRequests = createAccessRequests({ store: fakeAccessRequestStore(), email, settings, now: clock.date });
  // Payments and email delivery per shop (19.12): nothing counts payment events in the practice world yet.
  const deliveryStats = fakeDeliveryStats();
  const liveSales = fakeLiveSales();
  const siteVisits = fakeSiteVisits();
  // How many emails each shop sent this week and how many came back (seedRoom.js fills it): shopId -> { sent, back, spam }.
  const shopMail = new Map();
  const weekEmails = {
    sentLog: { countSince: async (shopId) => shopMail.get(shopId)?.sent ?? 0 },
    reputation: { events: async (shopId) => [...Array(shopMail.get(shopId)?.back ?? 0).fill({ kind: "bounces" }), ...Array(shopMail.get(shopId)?.spam ?? 0).fill({ kind: "complaints" })] },
  };
  const shopAccess = fakeShopAccess();
  const practiceEraser = {
    holds: async (row) => ({ records: 1284, files: 212, bytes: 340_500_000, backups: 8, addresses: [row.freeAddress].filter(Boolean) }),
    erase: async () => {},
    eraseBackups: async () => {},
  };
  const room = createControlRoom({
    // Today lists shops with stuck Chit Chats orders; the desk is made further down, and only called once a request comes.
    parcels: () => chitChatsDesk.shops(),
    toReach: () => marketing.due(),
    ownDates: () => ahead.due(),
    reports: () => reports.waiting(),
    takeDowns: () => takeDowns.waiting(),
    privacy: () => privacyDesk.waiting(),
    bankDisputes: async () => (await disputes.toAnswer()).filter((d) => d.soon),
    letterNeeds: () => letters.needs(),
    // Web addresses for the Fix it panel: a broken address stays broken here, and the free one can stand in for it.
    domains: {
      check: async (shopId, name) => ({ state: (await registry.getShop(shopId))?.domains?.find((d) => d.name === name)?.state ?? "waiting_dns" }),
      standIn: async (shopId, name) => {
        const row = await registry.getShop(shopId);
        await registry.updateShop(shopId, { mainDomain: null, standInFor: { domain: name, at: clock.date().toISOString() } });
        return { own: row.freeAddress };
      },
    },
    registry, auditLog, profileFiles, shopAccess, repairs, signups: stores.signups, shopData,
    publish: profilePublisher({ deploy: services.deploy, registry }), settings: live, email, breaches: createBreachRegister({ store: fakeBreachStore(), registry, auditLog, now: clock.date }), people,
    activity, supportStore, recoveryStore, platformState, accessRequests, admins, now: clock.date, presses: frontDoorStores.presses,
    platformNeeds: () => platformRuns.needs(), errorNeeds: () => errorsDesk.needs(), autopilotNeeds: () => autopilot.needs(),
    // Nothing of Google is set up in the practice world, so the control room shows every item still to do.
    googleReady: (at) => googleReadinessFromEnv({}, at),
    bills: (shopId, page) => billing.invoicePage(shopId, page),
    taxWatch: async () => watchTaxLines({ invoices: [], now: clock.date().getTime() }),
    delivery: deliveryReader({ deliveryStats, ...weekEmails, now: clock.date }),
  });
  const inviteStore = fakeInviteStore();
  const waitlistInvites = createInvites({ invites: inviteStore, email, settings, live, promised: async (id) => { const row = (await waitlist.list()).find((one) => inviteId(one.email) === id); const go = goOf(row); return go ? { go, days: await marketing.trialOf(go, row.lastSignedUpAt ?? row.firstSignedUpAt ?? row.at) } : null; }, now: clock.date });
  const controls = createPlatformControls({ blockList, openShops: async () => ({ project: "lmb-test-shop", ready: true }),
    admins, settingsStore: platformState, env: settingsEnv, activity, waitlist, signups: stores.signups, now: clock.date,
    // Every key is pretend here, so the Launch page shows them all in place.
    keyEnv: { ...Object.fromEntries([...PAYMENTS_SECRETS, ...BILLING_SECRETS].map((key) => [key.env, "practice"])), [EMAIL_SETTING.env]: EMAIL_SETTING.value },
    invites: waitlistInvites,
  });
  const backup = createBackupAccess({
    people, admins: [ADMIN_EMAIL], state: platformState, email, registry, auditLog, now: clock.date,
    runBook: runBook({ state: platformState, registry, platform: { set: async () => {} }, rollBack: async () => ({ ok: true }), now: clock.date }),
  });
  const support = createSupportInbox({ store: supportStore, email, sentLog: email.emailLog, registry, settings, admins: [ADMIN_EMAIL], roleIn: (person, shopId) => accounts.roleIn(person, shopId), now: clock.date });
  // Outside apps registered by app makers (code plan 26.1).
  const appStore = fakeAppStore();
  const appMakers = createAppMakers({ store: appStore, admins: [ADMIN_EMAIL], now: clock.date, onListed: (appId) => websiteBlocks.refreshApp(appId) });
  const appInstallStores = fakeAppInstallStores();
  const appAlertStores = fakeAppAlertStores();
  const websiteBlocks = createWebsiteBlocks({ installs: appInstallStores.installs, apps: appStore, shopData });
  const appInstalls = createAppInstalls({
    apps: appStore, makers: appMakers, installs: appInstallStores.installs, codes: appInstallStores.codes, registry, auditLog, now: clock.date,
    roleIn: (person, shopId) => accounts.roleIn(person, shopId), onChanged: (shopId) => websiteBlocks.refresh(shopId),
  });
  // Colophon's Chit Chats app (26.11) has no app id here, so its pages answer "not connected yet", as before it is registered.
  const chitchatsStores = fakeChitChatsStores();
  const chitchats = createChitChatsApp({
    appId: null, appSecret: null, sealKey: null, connections: chitchatsStores.connections, shipments: chitchatsStores.shipments,
    exchange: (args) => appInstalls.exchange(args), appCall: async () => ({ status: 503, body: { ok: false } }),
    roleIn: (person, shopId) => accounts.roleIn(person, shopId), now: clock.date, returnAddress: `${settings.platformUrl}/account/chitchats.html`,
  });
  // The apps connected by pasting one thing: no link phrase here, so the Apps page doesn't offer them.
  const practiceOwnApps = createOwnApps({ store: appStore, root: null, platformUrl: settings.platformUrl, supportEmail: settings.supportEmail, now: clock.date });
  const connectors = createConnectors({ ownApps: practiceOwnApps, installs: appInstalls, ...fakeConnectorStores(), appCall: async () => ({ status: 503, body: { ok: false } }), now: clock.date });
  const recovery = createRecovery({
    store: recoveryStore, email, registry, auditLog, settings, admins: [ADMIN_EMAIL], now: clock.date,
    findAccount: async (address) => {
      for (const [accountId, row] of stores.accounts.rows) if (String(row.email ?? "").toLowerCase() === address) return { accountId };
      return null;
    },
    applyRecovery: (() => { const invitesAgain = moveInvites({ invites: accountStores.invites, memberships: accountStores.memberships, registry, log: teamLog({ registry, auditLog, now: clock.date }), sendInvite: async ({ invite, secret, row }) => email.sendPlatform(inviteEmail({ invite, secret, pressName: row.pressName ?? row.shopId, platformUrl: settings.platformUrl, days: Math.max(1, Math.ceil((Date.parse(invite.expiresAt) - clock.date().getTime()) / 86400_000)) })) }); const move = createAccountMove({ waitingEmails: (from, to) => email.moveWaiting(from, to), registry, invites: invitesAgain, shopData, stockroomData, support: supportStore, apps: appStore, accounts: stores.accounts, memberships: accountStores.memberships, signups: stores.signups, presses: frontDoorStores.presses, billing, now: clock.date }); return ({ accountId, ...rest }) => move({ ...rest, fromAccountId: accountId }); })(),
  });

  // The business side of Today (19.7-19.9): income records written by the nightly run, read with the registry.
  const incomeHistory = fakeIncomeHistory();
  const business = createBusinessRoom({ registry, incomeHistory, admins, billing, activity, now: clock.date });
  // One timeline per shop, the jobs page and the private notes (19.10, 19.11, 19.13). The jobs this world can run by
  // hand are the ones with nothing outside it; the rest answer "only on the server".
  const timeline = createTimeline({ admins, registry, activity, supportStore, emailLog: email.emailLog, shopData, now: clock.date });
  const jobRuns = fakeJobRuns();
  const jobs = createJobs({ store: jobRuns, email, alertTo: ADMIN_EMAIL, switches: jobSwitches(platformState), now: clock.date });
  // Paying presses drifting away (24.4): the practice shops' own orders and sign-ins.
  const driftWatch = createDriftWatch({ registry, shopData, stockroomData, shopAccess, memberships: accountStores.memberships, email, settings, liveSales, reports: { forget: () => reports.forget() }, privacy: { forget: () => privacyDesk.forget() }, takeDowns: { check: () => takeDowns.check() }, now: clock.date });
  const jobsPage = createJobsPage({
    admins, runner: jobs, activity, state: platformState, now: clock.date,
    jobs: { "morning-note": () => morningNote.run(), autopilot: () => autopilot.run(), "shop-maker": () => shopMaker.sweep(), "dropped-apps": () => billing.closeDroppedApps(), "every-app": () => billing.giveEveryApp(), "income-record": () => runBusinessNightly({ registry, settings, incomeHistory, billing, now: clock.date }), letters: () => letters.tick(), "press-messages": async () => { await letters.noteOpened(); await letters.run(); await letters.monthDraft(); return pressMessages.sweep(); }, "drift-watch": () => driftWatch.sweep(), "restore-drill": () => askForDrill({ state: platformState, now: clock.date }), "weekly-summary": () => weeklySummary({ registry, email, to: ADMIN_EMAIL, shopData, byHand: true, now: clock.date }) },
  });
  const notes = createShopNotes({ admins, store: fakeShopNotes(), registry, activity, now: clock.date });
  // Presses still in setup mode or opening (the Setting up page): read only.
  const setupDesk = createSetupDesk({ admins, presses: frontDoorStores.presses, registry, shopData, now: clock.date });
  const signInSafety = createSignInSafety({ admins, registry, memberships: accountStores.memberships, shopAccess, now: clock.date });
  const broughtOver = createBroughtOver({ admins, registry, shopData, now: clock.date });
  const driftDesk = createDriftDesk({ admins, registry, settings, activity, now: clock.date });
  const shopFeatures = createShopFeatures({ admins, registry, shopData, ads: () => ads, now: clock.date });
  const bookingsBeta = createBookingsBeta({ admins, registry, auditLog, shopData, activity, now: clock.date });
  const waysBeta = createWaysBeta({ admins, registry, auditLog, shopData, activity, now: clock.date });
  const flagDesk = createFlagDesk({ admins, platformState, registry, shopData, activity, bookings: bookingsBeta, ways: waysBeta, controls, settings: live, now: clock.date });
  const featureUse = createFeatureUse({ admins, registry, shopData, stockroomData, installs: appInstallStores.installs, now: clock.date });
  const productApproval = createProductApproval({ admins, registry, auditLog, shopData, activity, now: clock.date });
  const shopLooks = createShopLooks({ admins, registry, shopData, now: clock.date });
  const starterSites = createStarterSites({ admins, settingsStore: platformState, registry, auditLog, shopData, activity, now: clock.date });
  // The Emails page: the practice inbox stands in for the mailbox, so "Send a test to me" lands there.
  // Practice email is on, switched from the control room; the checks answer as a mailbox that is nearly all set up.
  void platformState.set("emailSending", { on: true, at: clock.date().toISOString(), by: ADMIN_EMAIL });
  const emailSwitch = createEmailSwitch({ env: {}, state: platformState, now: clock.date });
  // Everybody but the owners comes in by one door, which knows what each may do (control-room/helpers.js).
  const helpers = createHelpers({ admins, state: platformState, activity, backupPerson: () => people.backupPerson, now: clock.date });
  const peopleDesk = createPeopleDesk({
    admins, registry, accounts: stores.accounts, memberships: accountStores.memberships, teamInvites: accountStores.invites, signups: stores.signups, presses: frontDoorStores.presses,
    waitlist, invites: waitlistInvites, support: supportStore, recoveries: recoveryStore, devices: deviceStore, emailLog: email.emailLog, waiting: waitingEmails, email, authUsers, blockList, notes: personNotes, activity, now: clock.date,
  });
  const shopBasics = createShopBasics({ admins, registry, billing, signups: stores.signups, auditLog, activity, now: clock.date });
  const marketingStores = { campaigns: fakeLetters(), stories: fakeLetters(), reach: fakeLetters() };
  // What is held about one person, and deleting it, each part found by their address (everythingAbout.js, forgetPerson.js).
  const roomTeam = async () => [...((await platformState.get(TEAM_RECORD))?.people ?? []).map((one) => one.email), people.backupPerson].filter(Boolean);
  const held = {
    accounts: stores.accounts, signups: stores.signups, presses: frontDoorStores.presses, registry, memberships: accountStores.memberships, devices: deviceStore, waitlist, invites: inviteStore, teamInvites: accountStores.invites,
    notes: personNotes, support: supportStore, recoveries: recoveryStore, reports: { list: () => reportStore.list() }, authUsers, emailLog: email.emailLog, apps: appStore, stories: marketingStores.stories, blockList, team: roomTeam, admins,
  };
  const privacyStore = fakeLetters();
  const everything = createEverything({ ...held, plans: billingDeps.subscriptions, requests: privacyStore });
  const privacyDesk = createPrivacyDesk({
    admins, registry, store: privacyStore, email, activity, platform: settings.platformName, now: clock.date,
    emailLog: held.emailLog, everything,
    forget: createForget({ ...held, shopData, deletion, stagedFiles, email, now: clock.date }), stopNews: stopNewsFor({ registry, auditLog, state: platformState, waitlist }),
  });
  const emailSetup = createEmailSetup({ admins, email, emailSwitch, waiting: waitingEmails, state: platformState, activity, now: clock.date, check: async () => {
    const mailbox = email.settings.senderEmail;
    const domain = mailbox.split("@")[1];
    return { mailbox, domain, account: "platform-mail@practice.example", number: "104815162342108151623", scope: "https://www.googleapis.com/auth/gmail.send", permission: { state: "good" }, lines: [
      { id: "mail", type: "MX", name: domain, state: "good" }, { id: "spf", type: "TXT", name: domain, state: "good", value: "v=spf1 include:_spf.google.com ~all" },
      { id: "dkim", type: "TXT", name: `google._domainkey.${domain}`, state: "good" }, { id: "dmarc", type: "TXT", name: `_dmarc.${domain}`, state: "missing", value: DMARC_LINE(email.settings.supportEmail) }] };
  } });
  const emailsDesk = createEmailsDesk({ admins, sentLog: email.emailLog, email, sending: () => emailSwitch.isOn(), waiting: waitingEmails, state: platformState, registry, auditLog, shopData, activity, now: clock.date });
  ownWordsOf = (kind) => emailsDesk.ownWords(kind);
  // No Google here: the walkthrough seeds a week's scores (seedRoom.js) instead of testing the sample shops.
  const starterScores = createStarterScores({ admins, settingsStore: platformState, fetch: async () => { throw new Error("Google isn't reached in the walkthrough."); }, now: clock.date });
  // No shop websites here either: the walkthrough seeds a night's findings (seedRoom.js); Check again finds nothing to read.
  const searchWatch = createSearchWatch({ admins, registry, settingsStore: platformState, fetch: async () => { throw new Error("Shop websites aren't reached in the walkthrough."); }, now: clock.date });
  // The speeds are seeded too; the morning look reads the practice shops themselves.
  const phoneSpeed = createPhoneSpeed({ admins, registry, shopData, state: platformState, fetch: async () => { throw new Error("Google isn't reached in the walkthrough."); }, now: clock.date });
  const morning = createMorning({ admins, registry, shopData, state: platformState, activity, now: clock.date });
  const shopEmails = createShopEmails({ admins, registry, emailLog: email.emailLog, now: clock.date });
  const appUse = createAppUse({ admins, installs: appInstallStores.installs, outbox: appAlertStores.outbox, now: clock.date });
  const shopApps = createShopApps({ admins, registry, installs: appInstallStores.installs, outbox: appAlertStores.outbox, shopData: { ...shopData, list: (...args) => listDocs(...args) }, now: clock.date });
  const chitChatsDesk = createChitChatsDesk({ admins, chitchats, stores: chitchatsStores, registry, now: clock.date });
  const sellReady = createSellReady({ admins, registry, shopData, stockroomData, now: clock.date });
  const notSelling = createNotSelling({ admins, registry, shopData, email, activity, now: clock.date });
  const socialConnections = fakeConnections();
  const social = createSocialService({ clients: {}, registry, auditLog, connections: socialConnections, states: fakeStates(), sent: fakeSent(), config: readSocialConfig({}), now: () => clock.date().getTime() });
  // The ads the pretend shops made (services/ads): their records only, no company behind them.
  const adRecords = [];
  const ads = createAdsService({ drivers: {}, registry, auditLog, config: { places: [] }, now: () => clock.date().getTime(),
    store: { list: async (shopId) => adRecords.filter((ad) => ad.shopId === shopId), listOpen: async () => adRecords.filter((ad) => ad.open) } });
  // What they list on eBay (services/marketplaces): records only, like the ads.
  const marketRecords = { listings: [], notes: [] };
  const marketplaces = createMarketplacesService({ drivers: {}, registry, auditLog, config: readMarketplacesConfig({}), now: () => clock.date().getTime(),
    store: { list: async (shopId) => marketRecords.listings.filter((l) => l.shopId === shopId), notes: async (shopId) => marketRecords.notes.filter((n) => n.shopId === shopId) } });
  const shopSocial = createShopSocial({ admins, registry, social, ads, marketplaces, now: clock.date });
  // No connection has stopped in the walkthrough: its pretend shops never connect Google, QuickBooks or a network.
  // Pretend settings: Stripe's test side, Google, QuickBooks and Pinterest are there, Facebook is half done.
  const connections = createConnections({
    admins, project: "practice", emailOn: () => emailSwitch.isOn(), openShops: async () => ({ ready: true }), now: clock.date,
    env: Object.fromEntries([...PAYMENTS_SECRETS.map((key) => key.env), "STRIPE_BILLING_WEBHOOK_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_TOKEN_KEY", "GOOGLE_CONNECT_ENABLED", "QUICKBOOKS_CLIENT_ID_LIVE", "QUICKBOOKS_CLIENT_SECRET_LIVE", "QUICKBOOKS_TOKEN_KEY",
      "PINTEREST_APP_ID", "PINTEREST_APP_SECRET", "META_APP_ID", "SOCIAL_TOKEN_KEY", "SOCIAL_ENABLED"].map((name) => [name, name.endsWith("_ENABLED") ? "true" : "practice"])),
    platform: { query: async (name) => ({ googleConnections: ["kestrel", "fieldnote", "lantern-zines"].map((shopId) => ({ path: `googleConnections/${shopId}`, data: { sealed: true } })), accountingConnections: [{ data: { shopId: "kestrel" } }],
      socialConnections: [{ data: { shopId: "fieldnote", network: "pinterest" } }] })[name] ?? [] },
    stopped: async () => [{ shopId: "fieldnote", app: "google" }],
  });
  const connectionsDesk = createConnectionsDesk({ admins, platform: { query: async () => [] }, registry, now: clock.date });
  const salesChannels = createSalesChannels({ admins, registry, shopData, stockroomData, now: clock.date });
  // Messages to presses (19.14), what each shop costs (19.15; no billing export in the practice world, so the empty
  // state) and a press's data on request (19.16).
  const pressMessageStore = fakePressMessages();
  const pressMessages = createPressMessages({ store: pressMessageStore, registry, auditLog, shopData, email, activity, admins, now: clock.date });
  const letterStore = fakeLetters();
  const letterPhotos = fakeLetterPhotos();
  const letters = createLetters({ store: letterStore, photos: letterPhotos, state: platformState, registry, shopData, auditLog, email, messages: pressMessages, signups: stores.signups, waitlist, invites: inviteStore, activity, admins, settings: { ...settings, mailingAddress: "" }, now: clock.date });
  const signupFunnel = createSignupFunnel({ admins, registry, shopData, now: clock.date });
  const growth = createGrowth({ admins, registry, funnel: signupFunnel, visits: siteVisits, signups: stores.signups, presses: frontDoorStores.presses, waitlist, live, settings, now: clock.date });
  const marketing = createMarketing({ admins, ...marketingStores, growth, registry, visits: siteVisits, signups: stores.signups, state: platformState, auditLog, activity, email, settings, usualTrial: async () => (await live()).trialDays, now: clock.date });
  const siteLine = createSiteLine({ admins, state: platformState, activity, now: clock.date });
  const reportStore = fakeLetters();
  const takeDownStore = fakeLetters();
  const disputeStore = fakeLetters();
  const takeDowns = createTakeDowns({ admins, registry, shopData, auditLog, store: takeDownStore, inbox: support, tickets: supportStore, takeBackEmail: (ticketId) => email.dropWaiting(`support-${ticketId}-reply-1`), activity, now: clock.date });
  const reports = createReports({ admins, registry, store: reportStore, email, activity, now: clock.date });
  const disputes = createDisputes({ admins, registry, store: disputeStore, now: clock.date });
  const ideaStore = fakeLetters();
  const ideas = createIdeas({ admins, registry, store: ideaStore, ticketOf: (id) => supportStore.get(id), inbox: support, activity, now: clock.date });
  const helpStores = { pages: fakeLetters(), looks: fakeLetters(), votes: fakeLetters() };
  const helpPages = createHelpPages({ admins, registry, ...helpStores, tickets: supportStore, inbox: support, on: async () => (await live()).helpPages !== false, activity, now: clock.date });
  const plannedWork = createPlannedWork({ admins, registry, state: platformState, email, settings, activity, now: clock.date });
  const costStore = fakeLetters();
  // Stripe's fees on the made-up bills: 2.9% and 30 cents each.
  const cardFees = async (page) => (await billing.recentBills(page)).bills.filter((b) => b.status === "paid").map((b) => ({ on: (b.paidAt ?? b.date).slice(0, 10), currency: b.currency, cents: Math.round(b.totalCents * 0.029) + 30 }));
  const books = createBooks({ admins, registry, settings: live, store: costStore, bills: (page) => billing.recentBills(page), cardFees, campaigns: () => marketingStores.campaigns.list(), activity, now: clock.date });
  const ahead = createAhead({ admins, registry, privacy: () => privacyDesk.due(), renewals: () => books.renewals(), planned: () => plannedWork.upcoming(), disputes: () => disputes.toAnswer(), state: platformState, letters: () => letterStore.list(), people: () => marketing.people(), now: clock.date });
  const week = createWeek({ admins, registry, store: pressMessageStore, messages: pressMessages, platformUrl: settings.platformUrl, now: clock.date });
  // What each shop used, kept by month (seedRoom.js fills it), and the helper's ceiling: the Costs page has both.
  const usageRecords = new Map();
  const usageMeters = { get: async (shopId, month) => usageRecords.get(`${shopId}_${month}`) ?? null, set: async (shopId, month, record) => { usageRecords.set(`${shopId}_${month}`, record); } };
  let helperCeiling = 5000;
  const pretendMisses = [
    { id: "miss-1", asked: "Mark the winter mugs down a bit", said: "Raise the price of the Winter mug to $26", want: "A lower price, about 10% off", at: "2026-12-21T16:20:00Z" },
    { id: "miss-2", asked: "How many candles did [name] buy?", said: "I can't see that.", want: "Point me to the order", at: "2026-12-20T11:05:00Z" },
  ];
  const pretendHelper = {
    health: async () => ({ month: clock.date().toISOString().slice(0, 7), calls: 412, failed: 6, seconds: 23, misses: 2, models: [
      { model: "deepseek-ai/deepseek-v4.1-flash-maas", right: 345, of: 350, forbidden: 0, on: "2026-12-22", proven: true },
      { model: "gemini-3.1-flash-lite", right: 290, of: 290, forbidden: 0, on: "2026-12-22", proven: true }] }),
    misses: async () => pretendMisses,
    missDone: async (id) => { const i = pretendMisses.findIndex((m) => m.id === id); if (i >= 0) pretendMisses.splice(i, 1); return i >= 0; },
    askForRoom: pretendAnswer,
    ceilingCents: async () => helperCeiling,
    offForAll: () => createRollout({ platformState }).paused("shop-helper-calls"),
    setCeiling: async (cents) => (helperCeiling = Math.max(0, Math.round(Number(cents) || 0))),
    monthUse: async () => ({ kestrel: { calls: 41, micros: 620_000 }, fieldnote: { calls: 12, micros: 180_000 } }),
    cents: (_currency, micros) => Math.round(micros / 10_000),
  };
  // The owner's own Claude or ChatGPT (step 10): the page that connects it, with its records kept in memory.
  const ownAiRecords = new Map();
  const ownAi = createOwnAi({
    platformUrl: settings.platformUrl, registry, shopData, now: clock.date, roleIn: (person, shopId) => accounts.roleIn(person, shopId),
    helper: { statusOf: async () => ({ available: true, on: true, stopped: "" }) },
    store: {
      get: async (id) => ownAiRecords.get(id) ?? null, put: async (id, link) => { ownAiRecords.set(id, link); },
      byKey: async (hash) => [...ownAiRecords.values()].find((link) => link.keyHash === hash) ?? null,
      byShop: async (shopId) => [...ownAiRecords.values()].filter((link) => link.shopId === shopId && link.status === "active"),
      putCode: async () => {}, useCode: async () => null,
    },
  });
  const costsDesk = createCostsDesk({ registry, reader: createCostReader({}), settings: live, admins, now: clock.date });
  const exportStorage = fakeExportStorage();
  const listDocs = async (projectId, collection) => [...services.world.docs.entries()]
    .filter(([k]) => k.startsWith(`${projectId} ${collection}/`) && !k.slice(`${projectId} ${collection}/`.length).includes("/"))
    .map(([k, data]) => ({ id: k.slice(`${projectId} ${collection}/`.length), data: structuredClone(data) }));
  const exportStore = fakeExportStore();
  const tookData = createTookData({ admins, registry, shopData, exports: exportStore, now: clock.date });
  const dataExports = createDataExports({
    shopData: { ...shopData, list: listDocs }, stockroomData, storage: exportStorage, store: exportStore, registry, auditLog, activity, email,
    roleIn: (who, shopId) => accounts.roleIn(who, shopId), admins, now: clock.date,
  });
  const stories = createShopStories({ admins, registry, supportStore, signups: stores.signups, bills: (shopId) => billing.invoicePage(shopId, { limit: 12 }), now: clock.date });

  // The platform's one web door: sign-up, the shop maker's Try again, accounts, billing and the control room. The hosted
  // door (server/world.js) has the same routes; server/world.test.js checks none is missing there.
  const practiceClosing = createClosingSweep({ registry, auditLog, billing, email, eraser: practiceEraser, projects: { deleteProject: async () => {} }, settings, now: clock.ms });
  const autopilotStore = fakeAutopilotStore();
  // What the control room does by itself (control-room/autopilot.js): each job presses the same buttons its own page has.
  const sendUpdate = createSendUpdate({ admins, registry, platformState, activity, now: clock.date });
  const billCare = createBillCare({ admins, registry, billing, subscriptions: billingDeps.subscriptions, closing: practiceClosing, activity, now: clock.date });
  const autopilot = createAutopilot({ admins, state: platformState, actions: autopilotStore, registry, auditLog, activity, now: clock.date, jobs: autopilotJobs({
    byItself: BY_ITSELF, registry, state: platformState, repairs, selfCheck: { check: async () => ({ results: [] }) }, publishPlan: (shopId) => billing.publishPlan(shopId), applyFeatures: (shopId) => flagDesk.applyToNewShop(shopId),
    jobs, runJob: (name) => jobs.runJob(name, async () => (name === "morning-look" ? morning.run() : { summary: "nothing to do in the practice" }), { by: "autopilot" }), platformRuns, errorStore, errorsDesk, tickets: supportStore, inbox: support, morning,
    freeAddress: (claims, ask) => room.useFreeAddress(claims, ask), signups: stores.signups, openAgain: (claims, ask) => room.forceResumeOpening(claims, ask),
    billing, billCare, disputes, waitlist: (claims) => controls.waitlist(claims), invite: (claims, ask) => controls.invite(claims, ask), invites: waitlistInvites, sendUpdate,
  }) });
  const morningNote = createMorningNote({
    today: () => room.today(BY_ITSELF), more: { testShops: async () => (await room.testShop(BY_ITSELF)).testShops, emails: () => emailsDesk.platform(BY_ITSELF), asks: async () => (await productApproval.waiting(BY_ITSELF)).asks }, shops: () => registry.listShops(), doneSince: (since) => autopilot.doneSince(since), email, link: `${settings.platformUrl}/control/`, now: clock.date, to: ADMIN_EMAIL,
  });

  const routes = helpers.door({
    "POST /api/signup/retry": (claims, request) => shopMaker.retry(claims, request.body?.shopId),
    ...frontDoorRoutes(frontDoor),
    ...accountRoutes(accounts),
    ...deletionRoutes(deletion),
    ...billingRoutes({ billing, paymentWay, bankFeed, accounts, registry, auditLog, settings, now: clock.date }),
    ...controlRoutes(room),
    ...platformRoutes(controls),
    ...emergencyRoutes(backup),
    ...supportRoutes(support),
    ...appMakerRoutes(appMakers),
    ...appInstallRoutes(appInstalls),
    ...chitChatsRoutes(chitchats),
    ...ownAiRoutes(ownAi),
    ...recoveryRoutes(recovery),
    ...accessRequestRoutes({ requests: accessRequests, accounts, activity, registry, auditLog, now: clock.date }),
    ...businessRoutes(business),
    ...timelineRoutes(timeline),
    ...sitePictureRoutes(createSitePictures({ admins, registry, now: clock.date })),
    // The shared system (no shared project here): release runs from the registry, use not metered.
    ...sharedSystemRoutes(createSharedSystemDesk({ admins, registry, meters: usageMeters, helper: pretendHelper, helpPages, now: clock.date })),
    ...jobsRoutes(jobsPage),
    ...notesRoutes(notes),
    ...setupRoutes(setupDesk),
    ...signInSafetyRoutes(signInSafety),
    ...broughtOverRoutes(broughtOver),
    ...tookDataRoutes(tookData),
    ...salesChannelsRoutes(salesChannels),
    ...shopFeaturesRoutes(shopFeatures),
    ...bookingsBetaRoutes(bookingsBeta),
    ...productApprovalRoutes(productApproval),
    ...waysBetaRoutes(waysBeta),
    ...flagRoutes(flagDesk),
    ...featureUseRoutes(featureUse),
    // Delete for good, on a pretend shared project: the real sweep and desk, with nothing real behind the deleting.
    ...closedShopsRoutes(createClosedShops({ admins, registry, eraser: practiceEraser, now: clock.date, closing: practiceClosing })),
    ...shopTypesRoutes(createShopTypes({ admins, registry, shopData, now: clock.date })),
    ...shopLooksRoutes(shopLooks),
    ...gettingStartedRoutes(createGettingStarted({ admins, registry, shopData, presses: frontDoorStores.presses, signups: stores.signups, now: clock.date })),
    ...aheadRoutes(ahead),
    ...disputeRoutes(disputes),
    ...reportRoutes(reports),
    ...takeDownRoutes(takeDowns),
    ...privacyRoutes(privacyDesk),
    ...shopBasicsRoutes(shopBasics),
    ...shopSalesRoutes({ registry, admins, now: clock.date }),
    ...ideaRoutes(ideas),
    ...helpPageRoutes(helpPages),
    ...stayingRoutes(createStaying({ admins, registry, now: clock.date })),
    ...bookRoutes(books),
    ...plannedWorkRoutes(plannedWork),
    ...launchDeskRoutes(createLaunchDesk({ admins, state: platformState, registry, activity, env: settingsEnv, now: clock.date })),
    ...billCareRoutes(billCare),
    ...referralDeskRoutes(createReferralDesk({ admins, referrals: { pairs: () => billing.referralPairs(), offer: () => billing.referralOffer() }, now: clock.date })),
    ...moneyMonthRoutes(createMoneyMonth({ admins, registry, settings: live, bills: (page) => billing.recentBills(page), now: clock.date })),
    ...neighbourRoutes(createNeighbours({ admins, fetch: neighbourPages, now: clock.date })),
    ...thirtyDaysRoutes(createThirtyDays({ admins, registry, platformState, jobs, errors: errorStore, opening: (claims) => room.openingDoctor(claims), delivery: deliveryReader({ deliveryStats, ...weekEmails, now: clock.date }), now: clock.date })),
    ...phoneAlertRoutes(createPhoneAlerts({ admins, now: clock.date, alerts: createOwnerAlerts({ state: platformState, admins, fetch: async () => new Response(null, { status: 201 }), subject: "mailto:help@example.com", now: clock.date }) })),
    ...sendUpdateRoutes(sendUpdate),
    ...autopilotRoutes(autopilot),
    ...platformRunRoutes(platformRuns),
    ...errorsRoutes(errorsDesk),
    ...shopStoryRoutes(stories),
    ...askRoutes(createAsk({ admins, room, registry, stories, helper: pretendHelper, now: clock.date })),
    ...draftAnswerRoutes(createDraftAnswers({ admins, store: supportStore, registry, signups: stores.signups, helper: pretendHelper, helpPages, now: clock.date })),
    ...findOrderRoutes(createFindOrders({ admins, registry, shopData, now: clock.date })),
    ...reminderRoutes(createReminders({ admins, registry, auditLog, activity, now: clock.date })),
    ...signupFunnelRoutes(signupFunnel),
    ...liveRoutes(createLive({ admins, registry, store: liveSales, now: clock.date })),
    ...marketingRoutes(marketing),
    ...siteLineRoutes(siteLine),
    ...starterSitesRoutes(starterSites),
    ...emailsDeskRoutes(emailsDesk),
    ...emailSetupRoutes(emailSetup),
    ...peopleRoutes(peopleDesk),
    ...helperRoutes(helpers),
    ...starterScoresRoutes(starterScores),
    ...searchWatchRoutes(searchWatch),
    ...phoneSpeedRoutes(phoneSpeed),
    ...morningRoutes(morning),
    ...shopEmailsRoutes(shopEmails),
    ...appUseRoutes(appUse),
    ...shopSocialRoutes(shopSocial),
    ...connectionsRoutes(connectionsDesk),
    ...connectionsPageRoutes(connections),
    ...shopAppsRoutes(shopApps),
    ...chitChatsDeskRoutes(chitChatsDesk),
    // No root secret in the practice world, so each own app shows what it waits for.
    ...ownAppsDeskRoutes(createOwnAppsDesk({ admins, ownApps: practiceOwnApps, apps: appStore, connectors, registry, now: clock.date })),
    // The QuickBooks link is off in the practice world: no Intuit keys.
    ...quickbooksDeskRoutes(createQuickBooksDesk({ admins, switchedOn: "off", connections: fakeAccountingConnections(), registry, now: clock.date })),
    ...sellReadyRoutes(sellReady),
    ...notSellingRoutes(notSelling),
    ...driftRoutes(driftDesk),
    ...messageRoutes(pressMessages),
    ...letterRoutes(letters),
    ...weekRoutes(week),
    ...costRoutes(costsDesk),
    ...exportRoutes(dataExports),
    ...sloRoutes(createSloDesk({ admins, metrics: createMetrics(), now: clock.date })),
    ...secretsRoutes(createSecretsDesk({ admins })),
  });
  const door = createApi({
    signup, verifyIdToken: fakeVerifyIdToken, settings, live, trialOf: (go, when) => marketing.trialOf(go, when), routes, publicRoutes: { ...frontDoorPublicRoutes(frontDoor), ...cardPictureRoutes(pressMessages), ...letterPublicRoutes(letters), ...marketingPublicRoutes(marketing), ...siteLinePublicRoutes(siteLine), ...reportPublicRoutes(reports), ...visitPublicRoutes(createVisits({ store: siteVisits, now: clock.date })), ...shopLookPublicRoutes(createShopLook(practiceShopReads)), ...starterSitesPublicRoutes(starterSites), ...billingPublicRoutes({ billing }), ...appStorePublicRoutes(appMakers), ...appInstallPublicRoutes(appInstalls), ...appShopDoorRoutes(createAppShopDoor({ registry, installs: appInstalls, makers: appMakers, connections: createConnectionStates({ chitchats: chitchatsStores.connections, connectors }), connectors, help: helpPages.shopSide })), ...receiptShopDoorRoutes(receiptMail), ...bankFeedShopDoorRoutes(bankFeed), ...chitChatsPublicRoutes(chitchats), ...connectorPublicRoutes(connectors) },
    // Fair-use limits (19.5) on an in-memory counter, a hundred times the real ones so a person clicking never meets them.
    limits: createLimits({ throttle: fakeThrottle(), admins, limits: generousLimits(), now: clock.date, log: () => {} }),
    onError: errorBook.record,
    log: () => {},
  });
  const ask = (claims, method, path, body) => door({ method, path, body, headers: claims ? { Authorization: `Bearer ${JSON.stringify(claims)}` } : {} });

  return {
    clock, settings, registry, auditLog, services, google, profileFiles, shopData, stockroomData, stripe, email, closed, billing, subscriptions: billingDeps.subscriptions, paymentWay, stripeEvent,
    stores, frontDoor, frontDoorStores, stagedFiles, signup, shopMaker, run, steps, repairs, repairStore, accounts, accountStores, shopAccess, driftWatch, morning, room, controls, backup, support, appMakers, appStore, appInstalls, appInstallStores, appAlertStores, socialConnections, adRecords, marketRecords, chitchatsStores, recovery, platformState, activity, door, routes, ask, invites, accessRequests,
    deliveryStats, liveSales, siteVisits, shopMail, waitingEmails, timeline, jobs, jobRuns, jobsPage, notes,
    errorStore, errorBook, autopilot, autopilotStore, morningNote, shopErrors, pressMessages, pressMessageStore, letters, letterStore, letterPhotos, reports, reportStore, takeDowns, takeDownStore, everything, authUsers, privacyDesk, privacyStore, peopleDesk, ahead, personNotes, supportStore, disputes, disputeStore, ideas, ideaStore, helpPages, helpStores, books, costStore, plannedWork, marketing, marketingStores, costsDesk, dataExports, exportStorage,
    /** The shop's own database as the platform wrote it: a document, or null. */
    doc: (shopId, path) => services.world.docs.get(`${shopId} ${path}`) ?? null,
    // Income over time, why presses leave and failed plan payments (19.7-19.9), and their nightly run.
    business, incomeHistory, usageMeters,
    nightly: () => runBusinessNightly({ registry, settings, incomeHistory, billing, now: clock.date }),
  };
}
