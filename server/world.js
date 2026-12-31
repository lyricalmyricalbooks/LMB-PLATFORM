// The platform put together for real: the same pieces and the same web door as walkthrough/world.js, route for route,
// with the platform project's Firestore, Google's sign-in check, Stripe in the configured billing mode and Gmail in place of the
// pretend ones. `server/world.test.js` fails when a route of the practice door is missing here, so the two can't drift.
//
//   const world = hostedWorld({ env: process.env, fetch, token });
//   world.handle(request) -> answer            every address the server answers (server/http.js shapes)
//   world.door                                  the web door alone (signup/api.js createApi)
//   world.routes                                the door's signed-in routes, by "METHOD /path"
//   world.jobs                                  the jobs runner and run log (services/jobs)
//
// Nothing reaches the network while it is built: every client calls out only when asked. Built from:
//
//   PLATFORM_PROJECT            the platform's Google project (default lmb-platform-prod)
//   PLATFORM_ADMIN_EMAILS       who may open the control room (controlRoom.js); PLATFORM_ADMIN_EMAIL,
//                               PLATFORM_BACKUP_PERSON, PLATFORM_PRIVACY_CONTACT as control-room/people.js reads them
//   HEALTH_ALERT_TO             where a late job or a failed health check is emailed
//   GMAIL_SENDING               "on": email goes through Google as the platform's Workspace mailbox (services/email)
//   the keys                    the platform's Stripe test key and the two Stripe events addresses' signing secrets:
//                               each read only by its own service (services/payments, services/billing), which also
//                               names it for the deploy
//   TRIAL_TIPS_SECRET, CHECKUP_SECRET   signing phrases for the emails' "turn off" links (16+ characters each)
//   LIMIT_PROXY_HOPS            how many of our own proxies add to x-forwarded-for (signup/limits.js proxyHops)
//   BILLING_MODE                Defaults to test. Live requires an approved deployment and preflight.
//   and the platform settings services/settings.js reads (PLATFORM_URL, SIGNUP_OPEN, prices…).
//
// Besides the door it answers the addresses that aren't signed-in calls:
//
//   POST /api/billing/events     Stripe's events for the platform's own account (billing.handleEvent; raw body)
//   *    /api/payments/...       the payment service's doors (services/payments/http.js: /shop, /stripe/events, Square)
//   POST /api/email/shop         a shop sending an email through the platform (services/email/http.js)
//   *    /api/domains/...        a shop's web addresses (services/domains/http.js: POST /shop, GET /allowed), in the shared system
//   *    /api/google/...         Connect Google (google/hosted.js: POST /shop from a shop, GET /oauth from Google)
//   *    /api/social/...         social channels (services/social/hosted.js: POST /shop, GET /<network>/oauth)
//   *    /api/accounting/...     the QuickBooks link (services/accounting/hosted.js: POST /shop, GET /quickbooks/oauth and /reconnect)
//   GET  /tips/off, /checkup/off the emails' "turn off" pages
//   GET  /from/<shopId>       a shop's invite link, on to sign-up (signup/inviteDoor.js)
//
// What can't be real yet answers plainly that it isn't switched on (server/notConnected.js; listed in README.md).
import { jobsNudge } from "./jobsNudge.js";
import { shopSignIn } from "../accounts/shopSignIn.js";
import { freeAddressTaken } from "../services/domains/freeAddress.js";
import { accountRoutes, deletionRoutes } from "../accounts/routes.js";
import { createAccountDeletion } from "../accounts/deleteAccount.js";
import { identityClient, platformAuthUsers } from "../clients/identity.js";
import { sharedSupportAccess, testShopOwnerAccess } from "../control-room/supportAccess.js";
import { billingPublicRoutes, billingRoutes } from "../accounts/billingRoutes.js";
import { createShopBillingDoor, SHOP_BILLING_PREFIX } from "../accounts/shopBillingDoor.js";
import { createAccounts, inviteEmail, teamLog } from "../accounts/accounts.js";
import { controlRoutes } from "../control-room/routes.js";
import { controlRoomAdmins, createControlRoom, profilePublisher, sharedPublisher, zoneWriter } from "../control-room/controlRoom.js";
import { readFeeSettings } from "../services/payments/fees.js";
import { createPlatformControls, platformRoutes } from "../control-room/platformControls.js";
import { createBackupAccess, emergencyRoutes } from "../control-room/backupPerson.js";
import { createBreachRegister } from "../control-room/breaches.js";
import { republishStatus } from "../status/publish.js";
import { runBook } from "../control-room/runbook.js";
import { controlRoomPeople } from "../control-room/people.js";
import { createInvites, inviteId } from "../waitlist/invites.js";
import { googleReadinessFromEnv } from "../google/readiness.js";
import { hostedGoogleLink } from "../google/hosted.js";
import { accountingEnv, accountingStores, hostedAccounting } from "../services/accounting/hosted.js";
import { readAccountingConfig } from "../services/accounting/config.js";
import { hostedSocial } from "../services/social/hosted.js";
import { NETWORKS } from "../services/social/endpoints.js";
import { hostedAds } from "../services/ads/hosted.js";
import { hostedMarketplaces } from "../services/marketplaces/hosted.js";
import { createSupportInbox } from "../services/support/inbox.js";
import { supportRoutes } from "../services/support/routes.js";
import { createAppMakers } from "../services/apps/makers.js";
import { createOwnApps } from "../services/apps/ownApps.js";
import { createAppInstalls } from "../services/apps/installs.js";
import { createWebsiteBlocks } from "../services/apps/websiteBlocks.js";
import { createChitChatsApp } from "../services/chitchats/app.js";
import { chitChatsPublicRoutes, chitChatsRoutes } from "../services/chitchats/routes.js";
import { connectorPublicRoutes, createConnectors } from "../services/connectors/connectors.js";
import { sealingKey } from "../services/payments/tokenSeal.js";
import { createAppConnection } from "../services/apps/connection.js";
import { createAppAlerts } from "../services/apps/alerts.js";
import { appInstallPublicRoutes, appInstallRoutes, appMakerRoutes, appShopDoorRoutes, appStorePublicRoutes } from "../services/apps/routes.js";
import { createAppShopDoor } from "../services/apps/shopDoor.js";
import { createConnectionStates } from "../services/connectors/states.js";
import { createSignIns, firestoreSignIns, signInClients } from "../services/connectors/signIn.js";
import { createShippoLink, firestoreShippoStates, shippoLinkConfig } from "../services/shippo/link.js";
import { createReceiptMail, receiptShopDoorRoutes } from "../services/receipts/index.js";
import { bankFeedShopDoorRoutes, createBankFeed } from "../services/bankfeed/index.js";
import { createTexts, textShopDoorRoutes } from "../services/texts/index.js";
import { createWallet, walletShopDoorRoutes } from "../services/wallet/index.js";
import { createHelper, firestoreHelperStore, googleModel, helperShopDoorRoutes } from "../services/helper/index.js";
import { createOwnAi, firestoreOwnAi, OWN_AI_PATHS, ownAiRoutes } from "../services/helper/ownAi.js";
import { createAccountMove } from "../accounts/moveAccount.js";
import { moveInvites } from "../accounts/moveInvites.js";
import { createRecovery } from "../accounts/recovery.js";
import { recoveryRoutes } from "../accounts/recoveryRoutes.js";
import { deviceWatch } from "../accounts/devices.js";
import { sharedShopChecks } from "../control-room/selfChecks.js";
import { createRepairQueue } from "../control-room/repairs.js";
import { createApi } from "../signup/api.js";
import { createShopMaker } from "../signup/shopMaker.js";
import { createTermsNotice } from "../terms/notice.js";
import { SHARED_STEP_PLAN, sharedShopRun } from "../setup/real.js";
import { sharedBuckets, shopStores } from "../clients/shared.js";
import { firestoreUsageMeters, runUsageMeters } from "../services/usage/meters.js";
import { databaseUsage, monitoringUsage, storageUsage, usageSources } from "../services/usage/sources.js";
import { createSignup } from "../signup/signup.js";
import { createBillingFromEnv, readBillingConfig } from "../services/billing/index.js";
import { createPaymentWay } from "../services/billing/paymentWay.js";
import { shopPlanCopies } from "../services/billing/shopPlan.js";
import { createClosingSweep } from "../services/billing/closing.js";
import { createShopEraser } from "../services/billing/eraser.js";
import { closedShopsRoutes, createClosedShops } from "../control-room/closedShops.js";
import { shopFiles } from "../clients/shopFiles.js";
import { googleClients } from "../clients/google.js";
import { hostedDrawing } from "../services/release-runner/drawing.js";
import { REGION } from "./schedules.js";
import { platformTestAccount } from "../services/payments/config.js";
import { createPaymentsFromEnv, handlePayments, liveKeysMissing, platformBillingStripe, refuseLiveKeys, setupClient } from "../services/payments/index.js";
import { createEmailService, mailAccount } from "../services/email/index.js";
import { createEmailSwitch } from "../services/email/switch.js";
import { firestoreWaiting } from "../services/email/waiting.js";
import { checkSending } from "../services/email/setupCheck.js";
import { createEmailSetup, emailSetupRoutes } from "../control-room/emailSetup.js";
import { createPeopleDesk, peopleRoutes, personId } from "../control-room/peopleDesk.js";
import { createBlockList } from "../signup/blockList.js";
import { TEAM_RECORD, createHelpers, helperRoutes } from "../control-room/helpers.js";
import { handleShopEmail } from "../services/email/http.js";
import { liveSettings, platformSettings } from "../services/settings.js";
import { createLimits } from "../signup/limits.js";
import { createAccessRequests } from "../control-room/accessRequests.js";
import { accessRequestRoutes } from "../accounts/accessRequestRoutes.js";
import { businessRoutes, createBusinessRoom } from "../control-room/business.js";
import { createLive, liveRoutes } from "../control-room/live.js";
import { createGrowth, goOf } from "../control-room/growth.js";
import { createSiteLine, siteLinePublicRoutes, siteLineRoutes } from "../control-room/siteLine.js";
import { createMarketing, goPath, marketingPublicRoutes, marketingRoutes } from "../control-room/marketing.js";
import { createVisits, visitPublicRoutes } from "../signup/visits.js";
import { createSitePictures, sitePictureRoutes } from "../control-room/sitePictures.js";
import { createTimeline, timelineRoutes } from "../control-room/timeline.js";
import { createSharedSystemDesk, sharedSystemRoutes } from "../control-room/sharedSystem.js";
import { createJobsPage, jobsRoutes } from "../control-room/jobs.js";
import { createSloDesk, sloRoutes } from "../control-room/slo.js";
import { createSecretsDesk, secretsRoutes } from "../control-room/secrets.js";
import { runnerFor, waitingJobs } from "./jobs.js";
import { createShopNotes, notesRoutes } from "../control-room/notes.js";
import { createSetupDesk, setupRoutes } from "../control-room/setupPresses.js";
import { createSetupClock } from "../signup/setupClock.js";
import { createDriftDesk, createDriftWatch, driftRoutes } from "../control-room/driftWatch.js";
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
import { askRoutes, createAsk } from "../control-room/ask.js";
import { createDraftAnswers, draftAnswerRoutes } from "../control-room/draftAnswers.js";
import { createFindOrders, findOrderRoutes } from "../control-room/findOrders.js";
import { createReminders, reminderRoutes } from "../control-room/reminders.js";
import { DRILL_WORKFLOW, askForDrill, startAskedDrill } from "../services/health/drillRequest.js";
import { createSendUpdate, sendUpdateRoutes } from "../control-room/sendUpdate.js";
import { createErrorBook } from "../services/errors/errorBook.js";
import { BY_ITSELF } from "../control-room/controlRoom.js";
import { createMorningNote } from "../control-room/morningNote.js";
import { autopilotRoutes, createAutopilot } from "../control-room/autopilot.js";
import { autopilotJobs } from "../control-room/autopilotJobs.js";
import { createErrorsDesk, errorsRoutes, shopErrorsReader } from "../control-room/errorsDesk.js";
import { createPlatformRuns, platformRunRoutes } from "../control-room/platformRuns.js";
import { githubRuns } from "../services/release-runner/githubRuns.js";
import { SEND_WORKFLOW, startAskedUpdate } from "../services/release-runner/run-send-request.js";
import { createThirtyDays, thirtyDaysRoutes } from "../control-room/thirtyDays.js";
import { createNeighbours, neighbourRoutes } from "../control-room/neighbours.js";
import { createPhoneAlerts, phoneAlertRoutes } from "../control-room/phoneAlerts.js";
import { createOwnerAlerts } from "../services/ownerAlerts/index.js";
import { createShopStories, shopStoryRoutes } from "../control-room/shopStory.js";
import { createShopEmails, shopEmailsRoutes } from "../control-room/shopEmails.js";
import { appUseRoutes, createAppUse } from "../control-room/appUse.js";
import { createShopSocial, shopSocialRoutes } from "../control-room/shopSocial.js";
import { connectionsRoutes, createConnectionsDesk, stoppedConnections } from "../control-room/connectionsDesk.js";
import { connectionsPageRoutes, createConnections } from "../control-room/connections.js";
import { createShopApps, shopAppsRoutes } from "../control-room/shopApps.js";
import { chitChatsDeskRoutes, createChitChatsDesk } from "../control-room/chitChats.js";
import { createOwnAppsDesk, ownAppsDeskRoutes } from "../control-room/ownApps.js";
import { createQuickBooksDesk, quickbooksDeskRoutes } from "../control-room/quickbooks.js";
import { chitChatsNote } from "../control-room/chitChatsNote.js";
import { switchNote } from "../control-room/switchNote.js";
import { createSellReady, sellReadyRoutes } from "../control-room/sellReady.js";
import { rateFilesStatus } from "../control-room/taxReturns.js";
import { createNotSelling, notSellingRoutes } from "../control-room/notSelling.js";
import { deliveryReader } from "../control-room/delivery.js";
import { createJobs, jobSwitches } from "../services/jobs/index.js";
import { createLetters, letterPublicRoutes, letterRoutes } from "../control-room/letters.js";
import { cardPictureRoutes, createPressMessages, messageRoutes } from "../control-room/messages.js";
import { createWeek, weekRoutes } from "../control-room/week.js";
import { createStarterSites, starterSitesPublicRoutes, starterSitesRoutes } from "../control-room/starterSites.js";
import { createEmailsDesk, emailsDeskRoutes } from "../control-room/emailsDesk.js";
import { createStarterScores, starterScoresRoutes } from "../control-room/starterScores.js";
import { createSearchWatch, searchWatchRoutes } from "../control-room/searchWatch.js";
import { createMorning, morningRoutes } from "../control-room/morning.js";
import { createPhoneSpeed, phoneSpeedRoutes } from "../control-room/phoneSpeed.js";
import { costRoutes, createCostsDesk } from "../control-room/costs.js";
import { timingSafeEqual } from "node:crypto";
import { createCostReader } from "../services/costs/costs.js";
import { createBigQueryCostFetcher } from "../clients/bigqueryCosts.js";
import { createGcsImports } from "../clients/gcsImports.js";
import { createGcsExportStorage } from "../clients/gcsExport.js";
import { recordBudgetNotice } from "../services/health/spending.js";
import { createDataExports, exportRoutes } from "../services/export/export.js";
import { createTrialTips } from "../services/trial-tips/index.js";
import { createCheckups, makeInspector } from "../services/checkup/index.js";
import { firestoreClient } from "../clients/firestore.js";
import { firestoreAuditLog, firestoreRegistry } from "../clients/registry.js";
import { registryFiles, shopDataClient, stockroomDataClient } from "../clients/shop.js";
import {
  firestoreAccounts, firestoreActivity, firestoreBreaches, firestoreDeliveryStats, firestoreLiveSales, firestoreSiteVisits, firestoreDevices, firestoreIncomeHistory, firestoreInvites,
  firestoreJobRuns, firestorePlatformState, firestoreRecoveries, firestoreRepairs, firestoreSentLog, firestorePersonNotes, firestoreShopNotes, firestoreTextLog, firestoreTextReplies, firestoreSupport, firestoreWaitlist,
  firestoreApps, firestoreAppCodes, firestoreAppInstalls, firestoreAppAlerts, firestoreAppAlertState, firestoreChitChats, firestoreConnectors,
} from "../clients/stores.js";
import {
  firestoreAccessRequests, firestoreAccountStores, firestoreBillingStores, firestoreDataExports, firestoreFeeLedger, firestoreLetterPhotos, firestoreLetters, firestoreMarketing, firestorePrivacyRequests, firestoreShopReports, firestoreTakeDowns, firestoreHelpPages, firestoreBankDisputes, firestoreShopIdeas, firestoreOwnCosts, firestorePressMessages,
  firestoreAutopilot, firestoreErrors, firestoreFrontDoorStores, firestoreShopRecords, firestoreSignupStores, firestoreThrottle,
} from "../clients/platformStores.js";
import { createFrontDoor, frontDoorPublicRoutes, frontDoorRoutes } from "../signup/frontDoor.js";
import { inviteDoor } from "../signup/inviteDoor.js";
import { createShopLook, shopLookPublicRoutes } from "../signup/shopLook.js";
import { signInLinks } from "../clients/signInLinks.js";
import { createIdTokenVerifier } from "./verifyIdToken.js";
import { NOT_CONNECTED, notConnectedClient, notConnectedFn, notConnectedPage } from "./notConnected.js";
import { resolveMx, resolveNs, resolveTxt } from "node:dns/promises";
import { sellerLookupClient } from "../services/domains/sellers.js";
import { sharedDomainService } from "../services/domains/hosted.js";
import { readDomainConnectConfig } from "../services/domains/config.js";
import { handleDomains } from "../services/domains/http.js";

export const DEFAULT_PROJECT = "lmb-platform-prod";

/** Live-mode pre-flight gate: checks all required production settings before allowing BILLING_MODE=live. */
export function liveModePreflight(env = {}) {
  const missing = [];
  if (String(env.LIVE_MODE_APPROVED ?? "").trim().toLowerCase() !== "true") missing.push("LIVE_MODE_APPROVED=true");
  missing.push(...liveKeysMissing(env));
  if (env.PLATFORM_ROLE !== "jobs" && !readBillingConfig(env).webhookSecrets.length) missing.push("STRIPE_BILLING_WEBHOOK_SECRET");
  if (!String(env.SHARED_SHOPS_DOMAIN ?? "").trim()) missing.push("SHARED_SHOPS_DOMAIN");
  if (String(env.GMAIL_SENDING ?? "").trim().toLowerCase() !== "on") missing.push("GMAIL_SENDING=on");
  if (!/^https:\/\/\S+/.test(String(env.PLATFORM_URL ?? "").trim())) missing.push("PLATFORM_URL (https)");
  if (!String(env.SHARED_SHOPS_PROJECT ?? "").trim()) missing.push("SHARED_SHOPS_PROJECT");
  return { ok: missing.length === 0, missing };
}

/** The test-mode-only rule, unless LIVE_MODE_APPROVED=true and all live-mode preflight checks pass. */
export function assertTestMode(env) {
  const { mode } = readBillingConfig(env);
  if (mode === "live") {
    const check = liveModePreflight(env);
    if (!check.ok) {
      throw new Error(`The hosted server bills in Stripe's test mode only until Julian's go (code plan 15.6). Missing for live: ${check.missing.join(", ")}`);
    }
    return;
  }
  if (mode !== "test") throw new Error("The hosted server bills in Stripe's test mode only until Julian's go (code plan 15.6). Set BILLING_MODE=test.");
  refuseLiveKeys(env);
}

/** LIMIT_PROXY_HOPS as a small whole number (0 when unset). */
export function proxyHopsOf(env) {
  const text = String(env.LIMIT_PROXY_HOPS ?? "").trim();
  if (!text) return 0;
  if (!/^\d$/.test(text)) throw new Error("LIMIT_PROXY_HOPS must be a whole number from 0 to 9");
  return Number(text);
}

/** Where Colophon's Zapier app lives, from server/env.yaml; null until both addresses are on zapier.com. */
/** Whether the QuickBooks link is on, for the control room: "broken" when its settings don't go together. */
function quickbooksSwitch(env, accounting) {
  if (!accounting) return "broken";
  try {
    const config = readAccountingConfig(accountingEnv(env));
    if (!config.enabled) return "off";
    return config.apps.live || config.apps.test ? "on" : "no-keys";
  } catch {
    return "broken";
  }
}

function zapierPlace(env) {
  const onZapier = (value) => /^https:\/\/zapier\.com\/\S+$/.test(String(value ?? "").trim());
  return onZapier(env.ZAPIER_INVITE_URL) && onZapier(env.ZAPIER_RETURN_ADDRESS)
    ? { inviteUrl: String(env.ZAPIER_INVITE_URL).trim(), returnAddress: String(env.ZAPIER_RETURN_ADDRESS).trim() }
    : null;
}

/** Several closing hook lists as one, in the order given: ads stop while the sign-ins they need still work. */
const joinHooks = (...lists) => lists.filter(Boolean).reduce((all, hooks) => { for (const [name, list] of Object.entries(hooks)) all[name] = [...(all[name] ?? []), ...list]; return all; }, {});
const secretOf = (env, name) => (String(env[name] ?? "").length >= 16 ? String(env[name]) : null);

export function hostedWorld({ env = process.env, fetch = globalThis.fetch, token, now = () => new Date(), log = console.error, metrics = null } = {}) {
  if (typeof token !== "function") throw new Error("the hosted server needs a token() (server/metadata.js)");
  assertTestMode(env);
  const projectId = String(env.PLATFORM_PROJECT ?? "").trim() || DEFAULT_PROJECT;
  const nowMs = () => now().getTime();
  const settings = platformSettings(env);

  // The platform project's database, and each shop's (its folder in the shared project once SHARED_SHOPS_PROJECT is set,
  // clients/shared.js shopStores; else its own project's default database and its stockroom's named one).
  const platform = firestoreClient({ fetch, token, projectId });
  const registry = firestoreRegistry(platform, { now });
  // A shop whose registry row places it in a shared project (the test shops, in the shared test project) is reached there.
  const { shared, shopDb, stockroomDb, recordsFor, storesOf } = shopStores({ env, fetch, token, rowOf: (shopId) => registry.getShop(shopId) });
  const platformState = firestorePlatformState(platform);
  const live = () => liveSettings({ env, store: platformState });
  // What goes wrong, kept for the control room's Errors page (services/errors/errorBook.js).
  const errorStore = firestoreErrors(platform);
  const errorBook = createErrorBook({ store: errorStore, now, log });
  // The control room's Features & flags (services/featureRollout.js): each reader below asks it, one read a minute.
  const rollout = createRollout({ platformState });
  const offeredBy = (id) => (row) => rollout.offered(id, row);
  // Made further down, once the Bookings and Ways desks exist; the shop maker calls it only after a shop is made.
  let flagDesk = null;

  const auditLog = firestoreAuditLog(shopDb);
  const profileFiles = registryFiles(platform, "shop-profile.js");
  const shopData = shopDataClient(shopDb);
  const stockroomData = stockroomDataClient(stockroomDb);
  const deploy = notConnectedClient(NOT_CONNECTED.deploys, ["deployed", "pages", "rules", "functions", "hosting"]);

  // The platform's emails, through Google (the platform's Workspace mailbox), from their real templates.
  const sentLog = firestoreSentLog(platform);
  // shopStart: the shop's own Settings answer to "What do you sell?", so platform emails follow a later change (plan 12.18).
  // paused: the control room's Emails page pauses friendly extras only (tips, check-ins, weekly summary); emailsDesk is made below.
  let emailsDesk = null;
  // Emails to shops from the control room, made below; the mailing address typed there signs the platform's news.
  let letters = null;
  // Emails that couldn't go out wait here, and the control room's own switch says whether any go (Behind the scenes › Email).
  const waitingEmails = firestoreWaiting(platform);
  const emailSwitch = createEmailSwitch({ env, state: platformState, now });
  const email = createEmailService({ env, fetch, token, registry, sentLog, outbox: waitingEmails, sending: () => emailSwitch.isOn(), bulkPaused: () => rollout.paused("bulk-email"), paused: (kind) => emailsDesk?.isPaused(kind) ?? false, ownWords: (kind) => emailsDesk?.ownWords(kind) ?? null, shopStart: (shopId) => shopData.get(shopId, "firstWeek/start"), mailingAddress: () => letters?.mailingAddress() ?? "", now });

  // Receipts by email (beta): each shop's own receipts address on the platform mailbox (services/receipts).
  const receiptMail = createReceiptMail({ env, fetch, token, registry, auditLog, offered: offeredBy("receipt-mail"), now });
  // Bank feed (beta, a paid add-on): each shop's banks through Plaid, read-only (services/bankfeed).
  const bankFeed = createBankFeed({ env, fetch, registry, auditLog, plusTax: readBillingConfig(env).tax, offered: offeredBy("bank-feed"), pullsPaused: () => rollout.paused("plaid-sync"), now });
  // Text-message reminders: shops' booking reminders by text, billed at cost (services/texts).
  // Replies by text (Y, C, M) come back to POST /api/texts/inbound, the address Twilio's number is set to post to.
  const texts = createTexts({ env, fetch, registry, log: firestoreTextLog(platform), replies: firestoreTextReplies(platform), inboundUrl: `${settings.platformUrl}/api/texts/inbound`, offered: offeredBy("sms-reminders"), now });
  // Shop cards in Google Wallet: one issuer for every shop, signed as the platform's own wallet account (services/wallet).
  const wallet = createWallet({ env, fetch, token, registry, log: (entry) => log(`wallet: ${entry.op} for ${entry.shopId}: ${entry.error}`), now: nowMs });

  // Billing in the approved deployment mode (services/payments alone reads the key).
  const billingStores = firestoreBillingStores(platform);
  const billing = createBillingFromEnv({
    env, fetch, ...billingStores, registry, auditLog, email, now: nowMs,
    shopPlan: shopPlanCopies({ shopData, stockroomData, registry }),
    live,
    // Each shop's use, for the estimate in the trial email: made further down, once the shared system is known.
    meters: { get: async (shopId, month) => (usageMeters ? usageMeters.get(shopId, month) : null) },
    // Who opened a shop's invite and is still answering the questions (Refer a shop).
    presses: firestoreFrontDoorStores(platform).presses,
    // Taking a dropped app's pages down needs the deploy tool; the registry's `closedApps` is written either way.
    // Deleting a closed app's records once its 90 days are over needs server access to the shop's project: until then
    // each try is kept on the app's entry (the control room's Apps closing list shows it) and nothing is deleted.
    deleteApp: notConnectedFn(NOT_CONNECTED.appDeletion),
  });
  // The shop helper: every Colophon shop's AI, switched on by its owner and billed at cost (services/helper). The model
  // is asked in the platform's own project, so it never lands in the bill all shops share.
  const helperStore = firestoreHelperStore(platform);
  const helper = createHelper({
    env, registry, store: helperStore, ask: googleModel({ fetch, token, projectId }), platformState,
    offered: offeredBy("shop-helper"), paused: () => rollout.paused("shop-helper-calls"), warn: (note) => billing.helperLimitNear(note), ownAi: () => ownAi, now,
  });
  // The owner's own Claude or ChatGPT, connected to their shop: it looks and prepares, they say yes in the shop (step 10).
  const ownAi = createOwnAi({
    store: firestoreOwnAi(platform), helper, registry, shopData, platformUrl: settings.platformUrl, now, roleIn: (person, shopId) => accounts.roleIn(person, shopId),
  });
  const feeLedger = firestoreFeeLedger(platform);
  const paymentWay = createPaymentWay({
    // The same Stripe mode as billing itself, from the one place that reads it.
    stripe: platformBillingStripe({ env, fetch }), mode: readBillingConfig(env).mode, settings, customers: billingStores.customers, subscriptions: billingStores.subscriptions,
    registry, auditLog, email, now: nowMs, billing, feeLedger, live,
  });
  // Each Stripe event is counted per shop, for the control room's delivery counts and health (control-room/delivery.js).
  const deliveryStats = firestoreDeliveryStats(platform);
  // Each card payment as one line, for the control room's Live page (control-room/live.js).
  const liveSales = firestoreLiveSales(platform);
  const disputeStore = firestoreBankDisputes(platform);
  const payments = createPaymentsFromEnv({ env, fetch, registry, auditLog, accounts: firestoreAccounts(platform), email, feeLedger, deliveryStats, liveSales, bankDisputes: disputeStore, cardsNews: async (row) => (await rollout.offered("cardsmail", row)) && (await shopData.get(row.shopId, "firstWeek/start").catch(() => null))?.finalCheck?.opened !== true, now: nowMs });

  // Sign-up and the shop maker. Making the shop itself waits for the Google organization (15.5): a queued shop stays
  // queued, and the shop-maker job answers that it isn't switched on.
  const stores = firestoreSignupStores(platform);
  const inviteStore = firestoreInvites(platform);
  const invites = createInvites({ invites: inviteStore, email, settings, live, promised: async (id) => { const row = (await waitlist.list()).find((one) => inviteId(one.email) === id); const go = goOf(row); return go ? { go, days: await marketing.trialOf(go, row.lastSignedUpAt ?? row.firstSignedUpAt ?? row.at) } : null; }, now });
  const signInLinkMaker = signInLinks({ fetch, token, projectId });
  // Who can't start a shop (control room › People).
  const blockList = createBlockList({ state: platformState, supportEmail: settings.supportEmail, now });
  const personNotes = firestorePersonNotes(platform);
  const signup = createSignup({
    blockList, ...stores, registry, billing, email, auth: signInLinkMaker, settings, invites, admins: controlRoomAdmins(env), live, now,
  });
  // The front door (18.4): the six-digit code and each press's setup record, before any shop exists.
  const importBucket = String(env.IMPORT_BUCKET ?? "").trim();
  const importSigner = String(env.IMPORT_SIGNER_ACCOUNT ?? "").trim();
  const stagedFiles = importBucket && importSigner
    ? createGcsImports({ bucket: importBucket, serviceAccount: importSigner, fetch, token, now })
    : notConnectedClient(NOT_CONNECTED.stagedImports, ["uploadUrl", "stat", "read", "remove"]);
  // "Your web address" in setup names where a press bought its domain from the public lookup (nothing is connected
  // until the shop is made). Whether that seller has Colophon's Allow window waits for the Domain Connect settings.
  const domainLookup = sellerLookupClient({ fetch, resolveTxt, resolveNs, config: readDomainConnectConfig(env) });
  let lastNudge = null;
  const nudge = env.K_SERVICE ? jobsNudge({ fetch, log }) : null;
  const startMaking = nudge ? async () => {
    lastNudge = await nudge("shop-maker");
    return lastNudge;
  } : null;
  const frontDoor = createFrontDoor({ blockList, ...firestoreFrontDoorStores(platform), email, auth: signInLinkMaker, settings, now, signup, stagedFiles, making: (shopId) => shopMaker.progress(shopId), domainLookup, freeNameTaken: freeAddressTaken(registry), live, trialOf: (go, when) => marketing.trialOf(go, when),
    // On Cloud Run (K_SERVICE is set there), Open my shop runs the shop maker now instead of at the next minute (move 3).
    ...(startMaking ? { startMaking } : {}),
    // Whether anything makes shops here: read when asked, since the shared run is built below.
    makingOn: () => Boolean(sharedRun) });
  // The clock for a press that hasn't opened (18.11): two warnings, then its setup is cleared.
  const setupClock = createSetupClock({ presses: firestoreFrontDoorStores(platform).presses, stagedFiles, email, settings, now });
  const repairStore = firestoreRepairs(platform);
  const repairs = createRepairQueue({ store: repairStore, registry, auditLog, now });
  // Once making shops is connected, pass `presses` here and to the domain service, and the domain service as `domains`, so a domain brought in
  // setup is connected when its shop is ready (shopMaker.js connectAddresses; the free address too, with freeAddress and platformZone on the domain service).
  // The shared system (docs/shared-system.md, step 6): with SHARED_SHOPS_PROJECT and SHARED_SHOPS_DOMAIN set, a shop is a
  // few writes in the shared project, made in seconds; without them, making shops stays not switched on.
  // Web addresses (services/domains/hosted.js): on with the shared system, where nothing is deployed per shop. The shop
  // maker puts a new shop's free address on the shared site (step 9) and connects the domain it brought in setup once
  // it is ready (shopMaker.js connectAddresses).
  const presses = firestoreFrontDoorStores(platform).presses;
  // A press's own domain works for every shop in a shared project, the test shops' and the live one: each shop's
  // address goes in the address book of the project it lives in (`storesOf`). Only free addresses wait for the settings.
  const domains = sharedDomainService({ env, fetch, token, shared: storesOf, registry, auditLog, payments, email, presses, sellers: domainLookup, settings, ownDomainsOffered: offeredBy("custom-domains"), now });
  const sharedRun = sharedShopRun({ env, fetch, token, stagedFiles, payments: setupClient(payments), email, settings, registryFirestore: platform, addresses: domains });
  const shopMaker = sharedRun
    ? createShopMaker({ signups: stores.signups, run: sharedRun, registry, repairs, line: signup, billing, steps: SHARED_STEP_PLAN, presses, domains, paused: () => rollout.paused("shop-provisioning"), afterMade: (shopId) => flagDesk?.applyToNewShop(shopId) ?? null, now })
    : createShopMaker({ signups: stores.signups, run: notConnectedFn(NOT_CONNECTED.shopMaking), registry, repairs, line: signup, billing, paused: () => rollout.paused("shop-provisioning"), now });

  // Accounts, and the control room.
  const accountStores = firestoreAccountStores(platform);
  // The switcher and the front door's way in open the admin already signed in, once the platform may sign for the shops'
  // project (accounts/shopSignIn.js); until then the plain admin address, as before.
  const accounts = createAccounts({ accounts: stores.accounts, ...accountStores, registry, shopData, auditLog, email, settings, now,
    signedInUrl: shopSignIn({ identity: identityClient({ fetch, token, signRetries: 0 }), registry, log }) });
  const deletion = createAccountDeletion({
    accounts: stores.accounts, memberships: accountStores.memberships, registry, shopData, auditLog, signups: stores.signups,
    devices: firestoreDevices(platform), authUsers: platformAuthUsers({ fetch, token, projectId }), email, now, forget: async (address) => { await personNotes.remove(personId(address)); await forgetStories({ stories: marketingStores.stories, registry }, address); },
  });
  const admins = controlRoomAdmins(env);
  // The runs that keep the platform going, started from the control room (services/release-runner/githubRuns.js).
  const github = githubRuns({ fetch, key: env.GITHUB_START_KEY, now: nowMs });
  const people = controlRoomPeople(env);
  const activity = firestoreActivity(platform);
  const platformRuns = createPlatformRuns({ admins, state: platformState, github, registry, activity, now });
  const errorsDesk = createErrorsDesk({ admins, store: errorStore, registry, readShop: shopErrorsReader({ shopDb, stockroomDb }), activity, now });
  const supportStore = firestoreSupport(platform);
  const recoveryStore = firestoreRecoveries(platform);
  const waitlist = firestoreWaitlist(platform);
  const accessRequests = createAccessRequests({ store: firestoreAccessRequests(platform), email, settings, now });
  // Opening a shop's admin to help, two-step off for somebody locked out, and who has a second step: on each shop's own
  // sign-in list in the shared project (control-room/supportAccess.js). No waiting on IAM: a refusal shows at once.
  const shopVisits = shared ? sharedSupportAccess({ identity: identityClient({ fetch, token, signRetries: 0 }), registry, recordsFor, shopData, now }) : null;
  const shopAccess = { ...(shopVisits ?? { ...notConnectedClient(NOT_CONNECTED.supportSignIn, ["supportSignIn"]), ...notConnectedClient(NOT_CONNECTED.twoStepReset, ["removeTwoStep"]), ...notConnectedClient(NOT_CONNECTED.signInSafety, ["signInSafety"]) }),
    // The platform's own test shops open signed in as their owner (the platform's admin). No waiting on IAM: a refusal
    // shows at once with what to run (control-room/supportAccess.js).
    ...testShopOwnerAccess({ identity: identityClient({ fetch, token, signRetries: 0 }), registry }) };
  const selfCheck = sharedRun ? sharedShopChecks({ registry, recordsFor, storesOf, repairs, now }) : null;
  const room = createControlRoom({
    selfCheck,
    env, lastNudgeOk: () => lastNudge,
    // Today lists shops with stuck Chit Chats orders; the desk is made further down, and only called once a request comes.
    parcels: () => chitChatsDesk.shops(),
    toReach: () => marketing.due(),
    ownDates: () => ahead.due(),
    platformNeeds: () => platformRuns.needs(),
    errorNeeds: () => errorsDesk.needs(),
    autopilotNeeds: () => autopilot.needs(),
    letterNeeds: () => letters.needs(),
    reports: () => reports.waiting(),
    takeDowns: () => takeDowns.waiting(),
    privacy: () => privacyDesk.waiting(),
    bankDisputes: async () => (await disputes.toAnswer()).filter((d) => d.soon),
    registry, recordsFor, auditLog, profileFiles, shopAccess, repairs, signups: stores.signups, shopData, stockroomData, domains,
    // A shared-system shop's profile is served from its record, so nothing is deployed; a shop with a project of its own
    // deploys its pages again. The shop record shows the fee the payment service charges.
    publish: sharedPublisher({ recordsFor, fallback: profilePublisher({ deploy, registry }) }), writeZone: zoneWriter({ recordsFor }), feeDefaults: readFeeSettings(env), settings: live, email, breaches: createBreachRegister({ store: firestoreBreaches(platform), registry, auditLog, now }), people,
    activity, supportStore, recoveryStore, platformState, accessRequests, admins, now, presses: firestoreFrontDoorStores(platform).presses,
    googleReady: (at) => googleReadinessFromEnv(env, at),
    taxWatch: () => billing.taxWatch(),
    bills: (shopId, page) => billing.invoicePage(shopId, page),
    // Bounces and spam reports come from the newsletter guard's store (services/email/reputation.js), not hosted yet.
    delivery: deliveryReader({ deliveryStats, sentLog, now }),
    // Opening or fixing a problem puts it on the public status page at once (status/publish.js).
    statusPublisher: () => republishStatus({ registry, platform, state: platformState, now }),
  });
  // The Launch page (control room): shopMaking is on once the shared system makes shops here (shopMaker above).
  const canOpenShops = shopVisits ? async () => { const at = String(env.SHARED_SHOPS_PROJECT).trim(); return { project: at, ready: await shopVisits.canOpen(at) }; } : null;
  const controls = createPlatformControls({ blockList, admins, testShops: async (claims) => (await room.testShop(claims)).testShops, settingsStore: platformState, env, activity, waitlist, signups: stores.signups, now, invites, project: projectId, emailOn: () => emailSwitch.isOn(), openShops: canOpenShops, shopMaking: Boolean(sharedRun) });
  const backup = createBackupAccess({
    people, admins, state: platformState, email, registry, auditLog, now,
    runBook: runBook({ state: platformState, registry, platform, rollBack: notConnectedFn(NOT_CONNECTED.rollBack), now }),
  });
  const support = createSupportInbox({ store: supportStore, email, sentLog, registry, settings, admins, roleIn: (who, shopId) => accounts.roleIn(who, shopId), now });
  // Outside apps registered by app makers (code plan 26.1).
  const appStore = firestoreApps(platform);
  // Colophon's own apps (Chit Chats...) list themselves, with secrets made from the link phrase the server already has.
  const ownApps = createOwnApps({
    store: appStore, root: secretOf(env, "OWN_APPS_SECRET") ?? secretOf(env, "CHECKUP_SECRET"),
    platformUrl: settings.platformUrl, supportEmail: settings.supportEmail, now,
    // Zapier lists itself once Colophon's app is on Zapier: its invite link and Zapier's return address (server/env.yaml).
    available: { zapier: zapierPlace(env) !== null },
    zapier: zapierPlace(env) ?? {},
  });
  const appMakers = createAppMakers({ store: appStore, admins, now, ensureOwnApps: () => ownApps.ensure(), onListed: (appId) => websiteBlocks.refreshApp(appId) });
  // Installing them on a shop with its owner's permission (26.2).
  const appInstallStore = firestoreAppInstalls(platform);
  const appAlertOutbox = firestoreAppAlerts(platform);
  // Alerts to apps when orders, products or stock change, and when an app is removed (26.4; the app-alerts job).
  const appAlerts = createAppAlerts({
    apps: appStore, installs: appInstallStore, outbox: appAlertOutbox, state: firestoreAppAlertState(platform), shopData, fetch, now,
  });
  // Blocks apps offer for presses' websites follow installs and approvals (plan phase 4.5).
  const websiteBlocks = createWebsiteBlocks({ installs: appInstallStore, apps: appStore, shopData, log: (line) => console.warn(line) });
  const appInstalls = createAppInstalls({
    apps: appStore, makers: appMakers, installs: appInstallStore, codes: firestoreAppCodes(platform), registry, auditLog, now,
    roleIn: (who, shopId) => accounts.roleIn(who, shopId), onRemoved: (install) => appAlerts.removed(install),
    onChanged: (shopId) => websiteBlocks.refresh(shopId),
  });
  // The app connection: installed apps read their shop through the platform, with their key (26.3).
  const appConnection = createAppConnection({ installs: appInstalls, shopData, registry, outbox: appAlertOutbox, now });
  // Colophon's own Chit Chats app (26.11): paid orders become Chit Chats shipments, tracking comes back. Its app id,
  // secret and sealing key come from ownApps (CHITCHATS_APP_ID / _APP_SECRET / _SEAL_KEY still win when set).
  const chitchatsStores = firestoreChitChats(platform);
  const chitchatsOwn = ownApps.appOf("chitchats");
  const chitchats = createChitChatsApp({
    appId: String(env.CHITCHATS_APP_ID ?? "").trim() || chitchatsOwn?.appId || null,
    appSecret: String(env.CHITCHATS_APP_SECRET ?? "").trim() || chitchatsOwn?.appSecret || null,
    sealKey: env.CHITCHATS_SEAL_KEY ? sealingKey(env.CHITCHATS_SEAL_KEY, "CHITCHATS_SEAL_KEY") : ownApps.sealKeyOf("chitchats"),
    connections: chitchatsStores.connections, shipments: chitchatsStores.shipments,
    exchange: (args) => appInstalls.exchange(args), appCall: (request) => appConnection(request),
    roleIn: (who, shopId) => accounts.roleIn(who, shopId), fetch, now, returnAddress: `${settings.platformUrl}/account/chitchats.html`,
  });
  // Klaviyo, MailerLite, Mailchimp, Discord, Slack, Make, Zapier, Another app and Stallion: connected in the shop's own admin (services/connectors).
  // Klaviyo, Mailchimp, Discord and Slack also by the company's own sign-in, once Colophon is registered there (services/connectors/signIn.js).
  const connectorSignIns = createSignIns({ clients: signInClients(env), platformUrl: settings.platformUrl, states: firestoreSignIns(platform), fetch, now });
  const connectors = createConnectors({ ownApps, installs: appInstalls, ...firestoreConnectors(platform), signIns: connectorSignIns, appCall: (request) => appConnection(request), fetch, now });
  // Connect Shippo (services/shippo/link.js): each shop signs in to its own Shippo account for live carrier prices and
  // labels. "Opens soon" in every shop until SHIPPO_CLIENT_ID and SHIPPO_CLIENT_SECRET are in the server's settings.
  const shippoLink = createShippoLink({ ...shippoLinkConfig(env, settings.platformUrl), states: firestoreShippoStates(platform), registry, auditLog, fetch, now: nowMs });
  // The QuickBooks link (services/accounting, plan 7.15): a shop's Settings › Bookkeeping connects the press's own
  // QuickBooks company, and the shop's nightly run sends its sales there. Hidden in every shop until Intuit's keys and
  // ACCOUNTING_ENABLED are in (docs/accounting.md, Turning it on).
  const accounting = hostedAccounting({ env, fetch, platform, registry, auditLog, email, shopStart: (shopId) => shopData.get(shopId, "firstWeek/start"), now: nowMs, log });
  const recovery = createRecovery({
    store: recoveryStore, email, registry, auditLog, settings, admins, now,
    findAccount: async (address) => {
      const row = await stores.accounts.findByEmail(address);
      return row ? { accountId: row.accountId } : null;
    },
    applyRecovery: (() => { const invitesAgain = moveInvites({ invites: accountStores.invites, memberships: accountStores.memberships, registry, log: teamLog({ registry, auditLog, now }), sendInvite: async ({ invite, secret, row }) => email.sendPlatform(inviteEmail({ invite, secret, pressName: row.pressName ?? row.shopId, platformUrl: settings.platformUrl, days: Math.max(1, Math.ceil((Date.parse(invite.expiresAt) - now().getTime()) / 86400_000)) })) }); const calendars = { forgetAccount: async (shopId, address) => googleLink?.link?.service.forgetAccount(shopId, address) }; const move = createAccountMove({ waitingEmails: (from, to) => email.moveWaiting(from, to), registry, invites: invitesAgain, calendars, shopData, stockroomData, support: supportStore, apps: appStore, accounts: stores.accounts, memberships: accountStores.memberships, signups: stores.signups, presses, billing, storesOf, needsRecord: true, now }); return ({ accountId, ...rest }) => move({ ...rest, fromAccountId: accountId }); })(),
  });

  // The business side, the timeline, the jobs page, notes, messages to presses, costs and a press's data.
  const incomeHistory = firestoreIncomeHistory(platform);
  const business = createBusinessRoom({ registry, incomeHistory, admins, billing, activity, now });
  const timeline = createTimeline({ admins, registry, activity, supportStore, emailLog: sentLog, shopData, now });
  const jobRuns = firestoreJobRuns(platform);
  const whole = {};
  const jobs = createJobs({ store: jobRuns, email, alertTo: String(env.HEALTH_ALERT_TO ?? "").trim() || null, waiting: waitingJobs(env), switches: jobSwitches(platformState), now });
  const pressMessageStore = firestorePressMessages(platform);
  const pressMessages = createPressMessages({ store: pressMessageStore, registry, auditLog, shopData, email, activity, admins, now });
  const letterRows = firestoreLetters(platform);
  letters = createLetters({ store: letterRows, photos: firestoreLetterPhotos(platform), state: platformState, registry, shopData, auditLog, email, messages: pressMessages, signups: stores.signups, waitlist, invites: inviteStore, activity, admins, settings, now });
  const week = createWeek({ admins, registry, store: pressMessageStore, messages: pressMessages, platformUrl: settings.platformUrl, now });
  const notes = createShopNotes({ admins, store: firestoreShopNotes(platform), registry, activity, now });
  // Presses still in setup mode or opening (the Setting up page): read only.
  const setupDesk = createSetupDesk({ admins, presses: firestoreFrontDoorStores(platform).presses, registry, shopData, now });
  const signInSafety = createSignInSafety({ admins, registry, memberships: accountStores.memberships, shopAccess, now });
  const driftWatch = createDriftWatch({ registry, shopData, stockroomData, shopAccess, memberships: accountStores.memberships, email, settings, liveSales, reports: { forget: () => reports.forget() }, privacy: { forget: () => privacyDesk.forget() }, takeDowns: { check: () => takeDowns.check() }, now });
  const siteVisits = firestoreSiteVisits(platform);
  const signupFunnel = createSignupFunnel({ admins, registry, shopData, now });
  const growth = createGrowth({ admins, registry, funnel: signupFunnel, visits: siteVisits, signups: stores.signups, presses: firestoreFrontDoorStores(platform).presses, waitlist, live, settings, now });
  const marketingStores = firestoreMarketing(platform);
  const marketing = createMarketing({ admins, ...marketingStores, growth, registry, visits: siteVisits, signups: stores.signups, state: platformState, auditLog, activity, email, settings, usualTrial: async () => (await live()).trialDays, now });
  const siteLine = createSiteLine({ admins, state: platformState, activity, now: now });
  const reportStore = firestoreShopReports(platform);
  const takeDownStore = firestoreTakeDowns(platform);
  const takeDowns = createTakeDowns({ admins, registry, shopData, auditLog, store: takeDownStore, inbox: support, tickets: supportStore, takeBackEmail: (ticketId) => email.dropWaiting(`support-${ticketId}-reply-1`), activity, now });
  const reports = createReports({ admins, registry, store: reportStore, email, activity, now });
  const disputes = createDisputes({ admins, registry, store: disputeStore, now });
  const ideas = createIdeas({ admins, registry, store: firestoreShopIdeas(platform), ticketOf: (id) => supportStore.get(id), inbox: support, activity, now: now });
  const helpPages = createHelpPages({ admins, registry, ...firestoreHelpPages(platform), tickets: supportStore, inbox: support, on: async () => (await live()).helpPages !== false, activity, now });
  const plannedWork = createPlannedWork({ admins, registry, state: platformState, email, settings, republish: () => republishStatus({ registry, platform, state: platformState, now }), activity, now: now });
  const books = createBooks({ admins, registry, settings: live, store: firestoreOwnCosts(platform), bills: (page) => billing.recentBills(page), cardFees: (page) => billing.cardFees(page), campaigns: () => marketingStores.campaigns.list(), activity, now });
  const ahead = createAhead({ admins, registry, privacy: () => privacyDesk.due(), renewals: () => books.renewals(), planned: () => plannedWork.upcoming(), disputes: () => disputes.toAnswer(), state: platformState, letters: () => letterRows.list(), people: () => marketing.people(), now });
  const broughtOver = createBroughtOver({ admins, registry, shopData, now });
  const dataExportStore = firestoreDataExports(platform);
  const tookData = createTookData({ admins, registry, shopData, exports: dataExportStore, now });
  const driftDesk = createDriftDesk({ admins, registry, settings, activity, now });
  const shopFeatures = createShopFeatures({ admins, registry, shopData, ads: () => ads?.service ?? null, now });
  const bookingsBeta = createBookingsBeta({ admins, registry, auditLog, shopData, activity, texts, now });
  const waysBeta = createWaysBeta({ admins, registry, auditLog, shopData, activity, now });
  // What shops get › Features: one switch for every feature, told to the shops it covers (and to each new shop).
  flagDesk = createFlagDesk({ admins, platformState, registry, shopData, activity, bookings: bookingsBeta, ways: waysBeta, controls, settings: live, rollout, now });
  const featureUse = createFeatureUse({ admins, registry, shopData, stockroomData, installs: appInstallStore, helperOn: async (shopId) => (await helperStore.getShop(shopId))?.on === true, adsOf: async (shopId) => (await ads?.service.controlRoom(shopId)) ?? [], now });
  const productApproval = createProductApproval({ admins, registry, auditLog, shopData, activity, now });
  const shopLooks = createShopLooks({ admins, registry, shopData, now });
  const starterSites = createStarterSites({ admins, settingsStore: platformState, registry, auditLog, shopData, activity, now });
  emailsDesk = createEmailsDesk({ admins, sentLog, email, sending: () => emailSwitch.isOn(), waiting: waitingEmails, state: platformState, registry, auditLog, shopData, activity, now });
  // Everybody but the owners comes in by one door, which knows what each may do (control-room/helpers.js).
  const helpers = createHelpers({ admins, state: platformState, activity, backupPerson: () => people.backupPerson, now });
  const peopleDesk = createPeopleDesk({
    admins, registry, accounts: stores.accounts, memberships: accountStores.memberships, teamInvites: accountStores.invites, signups: stores.signups, presses: firestoreFrontDoorStores(platform).presses,
    waitlist, invites, support: supportStore, recoveries: recoveryStore, devices: firestoreDevices(platform), emailLog: sentLog, waiting: waitingEmails, email, authUsers: platformAuthUsers({ fetch, token, projectId }),
    blockList, notes: personNotes, platformDomain: settings.senderEmail.split("@")[1] ?? "", activity, now,
  });
  const shopBasics = createShopBasics({ admins, registry, billing, signups: stores.signups, auditLog, activity, now });
  // What is held about one person, and deleting it, each part found by their address (everythingAbout.js, forgetPerson.js).
  const roomTeam = async () => [...((await platformState.get(TEAM_RECORD))?.people ?? []).map((one) => one.email), people.backupPerson].filter(Boolean);
  const held = {
    accounts: stores.accounts, signups: stores.signups, presses: firestoreFrontDoorStores(platform).presses, registry, memberships: accountStores.memberships, devices: firestoreDevices(platform), waitlist, invites: inviteStore, teamInvites: accountStores.invites,
    notes: personNotes, support: supportStore, recoveries: recoveryStore, reports: { list: () => reportStore.list() }, authUsers: platformAuthUsers({ fetch, token, projectId }), emailLog: sentLog, apps: appStore, stories: marketingStores.stories, blockList, team: roomTeam, admins,
  };
  const privacyStore = firestorePrivacyRequests(platform);
  const privacyDesk = createPrivacyDesk({
    admins, registry, store: privacyStore, email, activity, platform: settings.platformName, now,
    emailLog: held.emailLog, everything: createEverything({ ...held, plans: billingStores.subscriptions, requests: privacyStore }),
    forget: createForget({ ...held, shopData, deletion, stagedFiles, email, now }), stopNews: stopNewsFor({ registry, auditLog, state: platformState, waitlist }),
  });
  const emailSetup = createEmailSetup({
    admins, email, emailSwitch, waiting: waitingEmails, state: platformState, activity, now,
    check: () => checkSending({ fetch, token, account: mailAccount(env), mailbox: settings.senderEmail, resolver: { resolveMx, resolveTxt }, reports: settings.supportEmail, audience: settings.platformUrl }),
  });
  const starterScores = createStarterScores({ admins, settingsStore: platformState, fetch, env, now });
  // Search Console is read with each shop's own Google grant; `googleLink` is set up further down, and is only asked at run time.
  const phoneSpeed = createPhoneSpeed({ admins, registry, shopData, state: platformState, fetch, env, now });
  const morning = createMorning({ admins, registry, shopData, state: platformState, activity, now });
  const searchWatch = createSearchWatch({ admins, registry, settingsStore: platformState, fetch, env, now,
    googleTokens: { fresh: async (shopId) => (googleLink?.link?.tokens ? googleLink.link.tokens.fresh(shopId) : null) } });
  const shopEmails = createShopEmails({ admins, registry, emailLog: sentLog, now });
  const appUse = createAppUse({ admins, installs: appInstallStore, outbox: appAlertOutbox, now });
  const shopApps = createShopApps({ admins, registry, installs: appInstallStore, outbox: appAlertOutbox, shopData, now });
  const chitChatsDesk = createChitChatsDesk({ admins, chitchats, stores: chitchatsStores, registry, now: now });
  const sellReady = createSellReady({ admins, registry, shopData, stockroomData, rateFiles: rateFilesStatus({ fetch, now }), now: now });
  const notSelling = createNotSelling({ admins, registry, shopData, email, activity, now: now });
  // Social channels (plan 27): a shop's Sales channels connects the press's Facebook & Instagram, Pinterest and TikTok
  // (services/social/hosted.js). Off in every shop until the networks' keys and SOCIAL_ENABLED are in (docs/social.md).
  let ads = null; // made below, once the Google link is: it needs both sign-ins, and both ask it before letting go
  let marketplaces = null; // the same: it sells through the shop's own eBay or Amazon sign-in
  const letGo = async (shopId, place) => {
    if (!place) return;
    if (marketplaces?.service.offered(place)) await marketplaces.service.beforeDisconnect(shopId, place);
    else await ads?.service.beforeDisconnect(shopId, place);
  };
  const social = hostedSocial({ env, fetch, platform, registry, auditLog, beforeDisconnect: letGo, now: nowMs, log });
  const shopSocial = createShopSocial({
    admins, registry, social: social?.service ?? null, ads: { controlRoom: async (shopId) => ads?.service.controlRoom(shopId) ?? [] },
    marketplaces: { controlRoom: async (shopId) => marketplaces?.service.controlRoom(shopId) ?? [] }, now,
  });
  // Every Google, QuickBooks and social connection that stopped working, on the Shops page (control-room/connectionsDesk.js).
  const connectionsDesk = createConnectionsDesk({ admins, platform, registry, now });
  const connections = createConnections({ admins, env, project: projectId, platform, stopped: () => stoppedConnections({ platform, registry }), emailOn: () => emailSwitch.isOn(), openShops: canOpenShops, now });
  const salesChannels = createSalesChannels({ admins, registry, shopData, stockroomData, now });
  // The billing export to BigQuery isn't on yet (19.15): the Costs page shows its "not on yet" state.
  const billingExportTable = String(env.BILLING_EXPORT_TABLE ?? "").trim();
  const costReader = billingExportTable
    ? createCostReader({ fetchRows: createBigQueryCostFetcher({ projectId, table: billingExportTable, fetch, token }) })
    : createCostReader({});
  const costsDesk = createCostsDesk({ registry, reader: costReader, settings: live, admins, now });
  // Each shop's use in the shared system (services/usage): the daily usage-meters job writes it, running costs bill by it.
  const sharedProject = String(env.SHARED_SHOPS_PROJECT ?? "").trim();
  const usageMeters = sharedRun ? firestoreUsageMeters(platform) : null;
  const usage = sharedRun ? {
    run: () => runUsageMeters({
      registry, meters: usageMeters, costs: costReader, sharedProject, now,
      sources: usageSources({ monitoring: monitoringUsage({ fetch, token, projectId: sharedProject }), storage: storageUsage({ fetch, token, buckets: sharedBuckets(env) }), sentLog, database: databaseUsage({ fetch, token, projectId: sharedProject }) }),
    }),
  } : null;
  const exportBucket = String(env.EXPORT_BUCKET ?? "").trim();
  const exportSigner = String(env.EXPORT_SIGNER_ACCOUNT ?? "").trim() || mailAccount(env);
  const exportStorage = exportBucket && exportSigner
    ? createGcsExportStorage({ bucket: exportBucket, serviceAccount: exportSigner, fetch, token, now })
    : notConnectedClient(NOT_CONNECTED.exportFiles, ["write", "signedUrl"]);
  const dataExports = createDataExports({
    shopData, stockroomData, storage: exportStorage, store: dataExportStore, registry, auditLog, activity, email,
    roleIn: (who, shopId) => accounts.roleIn(who, shopId), admins, now,
  });

  // The emails with a "turn off" link: only with their signing phrases.
  const tipsSecret = secretOf(env, "TRIAL_TIPS_SECRET");
  const trialTips = tipsSecret
    ? createTrialTips({ registry, auditLog, guide: { read: (shopId) => shopData.get(shopId, "firstWeek/start") }, email, store: firestoreShopRecords(platform, "trialTips"), settings, live, secret: tipsSecret, now })
    : null;
  const checkupSecret = secretOf(env, "CHECKUP_SECRET");
  const checkups = checkupSecret
    ? createCheckups({ registry, auditLog, email, store: firestoreShopRecords(platform, "checkups"), inspect: makeInspector({ shopData }), settings, secret: checkupSecret, now })
    : null;
  // Connect Google (google/hosted.js): on once the Google sign-in keys are in Secret Manager. Without them every shop's
  // Google page says "coming soon" (a status of `enabled: false`), and nothing else is answered.
  const googleLink = hostedGoogleLink({ env, fetch, token, platform, registry, domains, beforeAdsStop: async (shopId) => ads?.service.beforeDisconnect(shopId, "google"), now: nowMs, log });
  // Ads a shop makes in its own ad accounts (services/ads). Off until ADS_PLACES names a place.
  ads = hostedAds({ env, platform, registry, auditLog, googleLink, social: social?.service ?? null, fetch, now: nowMs, log });
  // Products a shop sells on eBay and Amazon (services/marketplaces). Off until MARKETPLACE_PLACES names a place.
  marketplaces = hostedMarketplaces({ env, platform, registry, auditLog, social: social?.service ?? null, now: nowMs, log });
  // Delete for good (services/billing/eraser.js): a closed shop's own pieces in the shared project, and the platform's
  // records that hold its access to other companies. Off until there is a shared project for real shops.
  const eraseIn = String(env.SHARED_SHOPS_PROJECT ?? "").trim();
  const eraser = eraseIn ? createShopEraser({
    storesOf, sharedProject: eraseIn, tenants: googleClients({ fetch, token }).tenants,
    files: shopFiles({ fetch, token, buckets: sharedBuckets(env) }), domains,
    connections: {
      chitchats: (shopId) => firestoreChitChats(platform).connections.remove(shopId),
      connectors: (shopId) => connectors.forgetShop(shopId),
      alerts: (shopId) => platform.remove(`appAlertState/${shopId}`),
      notes: (shopId) => platform.remove(`shopNotes/${shopId}`),
      social: async (shopId) => { for (const network of NETWORKS) await platform.remove(`socialConnections/${shopId}~${network}`); },
      ads: (shopId) => ads?.forget(shopId),
      marketplaces: (shopId) => marketplaces?.forget(shopId),
    },
  }) : null;
  // A closing shop's Google link is undone with it, and at deletion its own address comes off (google/hosted.js closingHooks).
  const closing = createClosingSweep({ eraser, registry, auditLog, billing, email, projects: notConnectedClient(NOT_CONNECTED.projectDeletion, ["deleteProject"]), hooks: joinHooks(ads?.closingHooks, marketplaces?.closingHooks, googleLink?.closingHooks), settings, now: nowMs });

  // The terms promise 30 days' email before new words apply (terms/notice.js).
  const termsNotice = createTermsNotice({ signups: stores.signups, email, settings: live, now });

  // Changed shops' pages drawn again within minutes, on Google (services/release-runner/drawing.js).
  const drawing = hostedDrawing({ env, fetch, token, project: projectId, region: REGION, registry, storesOf, siteFiles: googleClients({ fetch, token }).siteFiles, now: nowMs });

  // What the jobs can run (server/jobs.js reads these); the jobs page's "Run now" runs the ones that need nothing more.
  const parts = { platformState, drawing, selfCheck, bankFeed, texts, helper, sharedShops: Boolean(sharedRun), accounting, social, googleLink, ads, domains, usage, usageMeters, costReader, ownApps, chitchats, chitchatsStores, connectors, env, fetch, token, projectId, now, settings, live, platform, registry, auditLog, shopData, email, billing, closing, shopMaker, pressMessages, incomeHistory, trialTips, checkups, termsNotice };
  // What the control room does by itself (control-room/autopilot.js): each job presses the same buttons its own page has.
  const sendUpdate = createSendUpdate({ admins, registry, platformState, activity, hasShops: Boolean(String(env.SHARED_SHOPS_PROJECT ?? "").trim()), now,
    atOnce: () => github.canStart,
    startNow: () => startAskedUpdate({ state: platformState, releases: () => registry.listReleases(), dispatch: (inputs) => github.start(SEND_WORKFLOW, inputs), now }) });
  const billCare = createBillCare({ admins, registry, billing, subscriptions: billingStores.subscriptions, closing, activity, now });
  const autopilot = createAutopilot({ admins, state: platformState, actions: firestoreAutopilot(platform), registry, auditLog, activity, now: now, log, jobs: autopilotJobs({
    byItself: BY_ITSELF, registry, state: platformState, repairs, selfCheck, publishPlan: (shopId) => billing.publishPlan(shopId), applyFeatures: (shopId) => flagDesk.applyToNewShop(shopId),
    jobs, runJob: async (name) => {
      // The web door has a minute for each press and the jobs server half an hour, so a press here is handed over to it.
      if (String(env.PLATFORM_ROLE ?? "").trim() !== "jobs" && nudge) return { started: await nudge(name) };
      return jobs.runJob(name, runnerFor(whole, name), { by: "autopilot" });
    }, platformRuns, errorStore, errorsDesk, tickets: supportStore, inbox: support, morning,
    freeAddress: domains ? (claims, ask) => room.useFreeAddress(claims, ask)  : null, signups: stores.signups, openAgain: (claims, ask) => room.forceResumeOpening(claims, ask),
    billing, billCare, disputes, waitlist: (claims) => controls.waitlist(claims), invite: (claims, ask) => controls.invite(claims, ask), invites, sendUpdate,
  }) });
  const morningNote = createMorningNote({
    today: () => room.today(BY_ITSELF), more: { testShops: async () => (await room.testShop(BY_ITSELF)).testShops, emails: () => emailsDesk.platform(BY_ITSELF), asks: async () => (await productApproval.waiting(BY_ITSELF)).asks }, shops: () => registry.listShops(), doneSince: (since) => autopilot.doneSince(since), email, link: `${settings.platformUrl}/control/`, now,
    to: people.adminEmail ?? (String(env.HEALTH_ALERT_TO ?? "").trim() || null),
  });

  const runNow = {
    "shop-pages": () => drawing.run(),
    "dropped-apps": () => billing.closeDroppedApps(),
    "every-app": () => billing.giveEveryApp(),
    "terms-notice": () => termsNotice.sweep(),
    letters: async () => ({ waited: await email.drainOutbox(), letters: await letters.tick() }), "press-messages": async () => ({ opened: await letters.noteOpened() && true, letters: await letters.run(), month: await letters.monthDraft(), messages: await pressMessages.sweep(), starters: await starterSites.sweep() }),
    "starter-scores": () => starterScores.run(),
    "search-watch": () => searchWatch.run(),
    "phone-speed": () => phoneSpeed.run(),
    "morning-look": () => morning.run(),
    autopilot: () => autopilot.run(),
    "morning-note": () => morningNote.run(),
    "setup-clock": () => setupClock.sweep(),
    "drift-watch": () => driftWatch.sweep(),
    "restore-drill": async () => {
      const asked = await askForDrill({ state: platformState, now });
      if (github.canStart) await startAskedDrill({ state: platformState, dispatch: (inputs) => github.start(DRILL_WORKFLOW, inputs), now }).catch(() => {});
      return asked;
    },
    "chitchats-tracking": () => chitchats.sweep(),
    connectors: () => connectors.sweep(),
    ...(ads ? { ads: () => ads.service.sweep() } : {}),
    "switch-note": () => switchNote({ registry, email, to: people.adminEmail ?? (String(env.HEALTH_ALERT_TO ?? "").trim() || null), now }),
    "chitchats-note": () => chitChatsNote({ stores: chitchatsStores, registry, email, to: people.adminEmail ?? (String(env.HEALTH_ALERT_TO ?? "").trim() || null), now }),
    ...(trialTips ? { "trial-tips": () => trialTips.run() } : {}),
    ...(checkups ? { "shop-checkup": () => checkups.run() } : {}),
  };
  // The Monday email, sent to the owner now (its own key, so it goes even after this week's one).
  runNow["weekly-summary"] = () => runnerFor({ parts }, "weekly-summary")({ byHand: true });
  const jobsPage = createJobsPage({ admins, runner: jobs, activity, now, state: platformState, jobs: runNow });
  const stories = createShopStories({ admins, registry, supportStore, signups: stores.signups, bills: (shopId) => billing.invoicePage(shopId, { limit: 12 }), now });

  // The platform's one web door, with the same routes as the practice one (walkthrough/world.js).
  const routes = helpers.door({
    // Try again on "Setting up your store": queued again, and the shop maker started now rather than at the next sweep.
    "POST /api/signup/retry": async (claims, request) => {
      const retried = await shopMaker.retry(claims, request.body?.shopId);
      if (retried?.status === "queued" && startMaking) { try { await startMaking(retried.shopId); } catch { /* the sweep makes it */ } }
      return retried;
    },
    ...frontDoorRoutes(frontDoor),
    ...accountRoutes(accounts, { exportAvailable: async () => Boolean(exportBucket && exportSigner && (await emailSwitch.isOn())) }),
    ...deletionRoutes(deletion),
    ...billingRoutes({ billing, paymentWay, bankFeed, texts, meters: usageMeters, closing, shopData, stockroomData, accounts, registry, auditLog, settings, now }),
    ...controlRoutes(room),
    ...platformRoutes(controls),
    ...emergencyRoutes(backup),
    ...supportRoutes(support),
    ...appMakerRoutes(appMakers),
    ...appInstallRoutes(appInstalls),
    ...chitChatsRoutes(chitchats),
    ...recoveryRoutes(recovery),
    ...accessRequestRoutes({ requests: accessRequests, accounts, activity, registry, auditLog, now }),
    ...businessRoutes(business),
    ...timelineRoutes(timeline),
    ...sitePictureRoutes(createSitePictures({ admins, registry, now })),
    ...sharedSystemRoutes(createSharedSystemDesk({ admins, registry, meters: usageMeters, texts, helper, helpPages, now })),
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
    ...closedShopsRoutes(createClosedShops({ admins, registry, closing, eraser, now })),
    ...ownAiRoutes(ownAi),
    ...shopTypesRoutes(createShopTypes({ admins, registry, shopData, now })),
    ...shopLooksRoutes(shopLooks),
    ...gettingStartedRoutes(createGettingStarted({ admins, registry, shopData, presses: firestoreFrontDoorStores(platform).presses, signups: stores.signups, now })),
    ...aheadRoutes(ahead),
    ...disputeRoutes(disputes),
    ...reportRoutes(reports),
    ...takeDownRoutes(takeDowns),
    ...privacyRoutes(privacyDesk),
    ...shopBasicsRoutes(shopBasics),
    ...shopSalesRoutes({ registry, admins, now }),
    ...ideaRoutes(ideas),
    ...helpPageRoutes(helpPages),
    ...stayingRoutes(createStaying({ admins, registry, now })),
    ...bookRoutes(books),
    ...plannedWorkRoutes(plannedWork),
    ...launchDeskRoutes(createLaunchDesk({ admins, state: platformState, registry, recordsFor, activity, env, testAccount: platformTestAccount(env), project: projectId, now })),
    ...billCareRoutes(billCare),
    ...referralDeskRoutes(createReferralDesk({ admins, referrals: { pairs: () => billing.referralPairs(), offer: () => billing.referralOffer() }, now })),
    ...moneyMonthRoutes(createMoneyMonth({ admins, registry, settings: live, bills: (page) => billing.recentBills(page), now })),
    ...neighbourRoutes(createNeighbours({ admins, fetch, now })),
    ...thirtyDaysRoutes(createThirtyDays({ admins, registry, platformState, jobs, errors: errorStore, opening: (claims) => room.openingDoctor(claims), delivery: deliveryReader({ deliveryStats, sentLog, now }), sending: () => emailSwitch.isOn(), now })),
    ...phoneAlertRoutes(createPhoneAlerts({ admins, now, alerts: createOwnerAlerts({ state: platformState, admins, fetch, subject: `mailto:${settings.supportEmail}`, now, print: log }) })),
    ...sendUpdateRoutes(sendUpdate),
    ...autopilotRoutes(autopilot),
    ...platformRunRoutes(platformRuns),
    ...errorsRoutes(errorsDesk),
    ...shopStoryRoutes(stories),
    ...askRoutes(createAsk({ admins, room, registry, stories, helper, now })),
    ...draftAnswerRoutes(createDraftAnswers({ admins, store: supportStore, registry, signups: stores.signups, helper, helpPages, now })),
    ...findOrderRoutes(createFindOrders({ admins, registry, shopData, now })),
    ...reminderRoutes(createReminders({ admins, registry, auditLog, activity, now })),
    ...signupFunnelRoutes(signupFunnel),
    ...liveRoutes(createLive({ admins, registry, store: liveSales, now })),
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
    ...ownAppsDeskRoutes(createOwnAppsDesk({ admins, ownApps, apps: appStore, connectors, registry, now })),
    ...quickbooksDeskRoutes(createQuickBooksDesk({ admins, switchedOn: quickbooksSwitch(env, accounting), connections: accountingStores(platform).connections, registry, now })),
    ...sellReadyRoutes(sellReady),
    ...notSellingRoutes(notSelling),
    ...driftRoutes(driftDesk),
    ...messageRoutes(pressMessages),
    ...letterRoutes(letters),
    ...weekRoutes(week),
    ...costRoutes(costsDesk),
    ...exportRoutes(dataExports),
    ...sloRoutes(createSloDesk({ admins, metrics, now })),
    ...secretsRoutes(createSecretsDesk({ admins, metadataStore: { get: () => platformState.get("secretMetadata") }, now })),
  });
  const apiLimits = createLimits({ throttle: firestoreThrottle(platform), admins, isHelper: helpers.isHelper, proxyHops: proxyHopsOf(env), now, log });

  const door = createApi({
    openingAvailable: Boolean(sharedRun),
    newStart: async () => (await rollout.scope("newstart")) === "all",
    signup, verifyIdToken: createIdTokenVerifier({ projectId, fetch, now: nowMs }), settings, live, trialOf: (go, when) => marketing.trialOf(go, when), plusTax: readBillingConfig(env).tax, routes, publicRoutes: { ...frontDoorPublicRoutes(frontDoor), ...cardPictureRoutes(pressMessages), ...letterPublicRoutes(letters), ...marketingPublicRoutes(marketing), ...siteLinePublicRoutes(siteLine), ...reportPublicRoutes(reports), ...visitPublicRoutes(createVisits({ store: siteVisits, now, log })), ...shopLookPublicRoutes(createShopLook()), ...starterSitesPublicRoutes(starterSites), ...billingPublicRoutes({ billing }), ...appStorePublicRoutes(appMakers), ...appInstallPublicRoutes(appInstalls), ...appShopDoorRoutes(createAppShopDoor({ registry, installs: appInstalls, makers: appMakers, connections: createConnectionStates({ chitchats: chitchatsStores.connections, connectors }), connectors, shippo: shippoLink, help: helpPages.shopSide })), ...receiptShopDoorRoutes(receiptMail), ...bankFeedShopDoorRoutes(bankFeed), ...textShopDoorRoutes(texts), ...walletShopDoorRoutes(wallet), ...helperShopDoorRoutes(helper), ...chitChatsPublicRoutes(chitchats), ...connectorPublicRoutes(connectors) },
    onSignedIn: deviceWatch({ devices: firestoreDevices(platform), email, now }),
    limits: apiLimits,
    onError: errorBook.record,
    log,
  });

  // The billing hub inside each shop's admin (22.3): signed in to the shop's own project, one sign-in check per project.
  const shopVerifiers = new Map();
  const shopBilling = createShopBillingDoor({
    billing, paymentWay, exports: dataExports, bankFeed, texts, meters: usageMeters, closing, shopData, stockroomData, accounts, registry, auditLog, settings, now, log, onError: errorBook.record,
    signups: stores.signups, proxyHops: proxyHopsOf(env),
    // A product shop changing its type to services turns Bookings on, while "Services shops can sign up" is on (read live).
    openBookings: async (shopId, by) => bookingsBeta.ownerOpen({ shopId, by, stopped: (await rollout.scope("bookings")) === "off", open: (await Promise.resolve().then(live).catch(() => null))?.servicesShops === true }),
    limits: createLimits({ throttle: firestoreThrottle(platform), admins, proxyHops: proxyHopsOf(env), now, log }),
    verifierFor: (shopProject) => {
      if (!shopVerifiers.has(shopProject)) shopVerifiers.set(shopProject, createIdTokenVerifier({ projectId: shopProject, fetch, now: nowMs }));
      return shopVerifiers.get(shopProject);
    },
  });

  const googleDoor = (request) => {
    if (googleLink) return googleLink.handle(request);
    if (request.path === "/shop" && request.method === "POST" && request.body?.op === "google.status") return { status: 200, body: { enabled: false } };
    return { status: 409, body: { error: { code: "google_off", message: "Connect Google isn't turned on yet." } } };
  };

  const offPage = (sender, piece, request) => {
    const query = new URLSearchParams(request.query ?? {}).toString();
    return sender ? sender.handleOff(`${request.path}${query ? `?${query}` : ""}`) : notConnectedPage(piece, settings.platformName);
  };

  /** Every address the API server answers. */
  async function handle(request) {
    const path = String(request?.path ?? "").replace(/\/+$/, "") || "/";
    const limitRoute = async (kind, scope) => {
      try {
        await apiLimits.network(kind, scope, request);
        return null;
      } catch (err) {
        if (err?.status === 429) return { status: 429, headers: err.retryAfter ? { "Retry-After": String(err.retryAfter) } : {}, body: { ok: false, message: err.message } };
        throw err;
      }
    };
    if (path === "/api/internal/budget-notice") {
      if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
      const expected = secretOf(env, "BUDGET_NOTICE_SECRET");
      if (!expected) return { status: 503, body: { ok: false, message: "Budget notices are not configured yet." } };
      const auth = String(request.headers?.authorization ?? "");
      const given = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      const a = Buffer.from(given, "utf8");
      const b = Buffer.from(expected, "utf8");
      if (a.length !== b.length || !timingSafeEqual(a, b)) return { status: 401, body: { ok: false, message: "Unauthorized." } };
      const result = await recordBudgetNotice(request.body ?? {}, {
        registry,
        notify: email,
        config: { alertTo: String(env.HEALTH_ALERT_TO ?? "").trim() || settings.supportEmail },
        shopDb: shopData,
        now,
      });
      return { status: 200, body: { ok: true, result } };
    }
    if (path === "/api/internal/csp-report") {
      if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
      return (await limitRoute("apiProxy", path)) ?? (() => {
        const report = request.body?.["csp-report"] ?? request.body ?? {};
        log(`csp-report: ${String(report["violated-directive"] ?? report.effectiveDirective ?? "unknown")} blocked=${String(report["blocked-uri"] ?? report.blockedURL ?? "").slice(0, 200)}`);
        return { status: 204, body: {} };
      })();
    }
    if (path === "/api/billing/events") {
      if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
      return (await limitRoute("webhook", path)) ?? billing.handleEvent({ headers: request.headers, rawBody: request.rawBody ?? "" });
    }
    if (path === "/api/texts/inbound") {
      if (request.method !== "POST") return { status: 405, body: { ok: false, message: "Send a POST." } };
      return (await limitRoute("webhook", path)) ?? texts.inbound(request);
    }
    if (path.startsWith(SHOP_BILLING_PREFIX)) return shopBilling(request);
    if (path === "/api/payments" || path.startsWith("/api/payments/")) return (await limitRoute("apiProxy", "/api/payments")) ?? handlePayments({ ...request, path: path.slice("/api/payments".length) || "/" }, { service: payments });
    if (path === "/api/apps/v1" || path.startsWith("/api/apps/v1/")) return (await limitRoute("apiProxy", "/api/apps/v1")) ?? appConnection(request);
    if (OWN_AI_PATHS.test(path)) return (await limitRoute("ownAi", "/api/ai")) ?? (await ownAi.handle(request)) ?? door(request);
    if (path === "/api/email/shop") return (await limitRoute("apiProxy", path)) ?? handleShopEmail(request, { service: email, registry, sentLog });
    if (path === "/api/domains" || path.startsWith("/api/domains/")) {
      const limited = await limitRoute("apiProxy", "/api/domains");
      if (limited) return limited;
      if (!domains) return { status: 503, body: { error: { code: "not_connected", message: NOT_CONNECTED.domains.words } } };
      return handleDomains({ ...request, path: path.slice("/api/domains".length) || "/" }, { service: domains });
    }
    if (path === "/api/social" || path.startsWith("/api/social/")) {
      const limited = await limitRoute("apiProxy", "/api/social");
      if (limited) return limited;
      if (!social) return { status: 503, body: { error: { code: "not_connected", message: NOT_CONNECTED.social.words } } };
      return social.handle({ ...request, path: path.slice("/api/social".length) || "/" });
    }
    if (path === "/api/ads" || path.startsWith("/api/ads/")) {
      const limited = await limitRoute("apiProxy", "/api/ads");
      if (limited) return limited;
      if (!ads) return { status: 503, body: { error: { code: "not_connected", message: NOT_CONNECTED.ads.words } } };
      return ads.handle({ ...request, path: path.slice("/api/ads".length) || "/" });
    }
    if (path === "/api/marketplaces" || path.startsWith("/api/marketplaces/")) {
      const limited = await limitRoute("apiProxy", "/api/marketplaces");
      if (limited) return limited;
      if (!marketplaces) return { status: 503, body: { error: { code: "not_connected", message: NOT_CONNECTED.marketplaces.words } } };
      return marketplaces.handle({ ...request, path: path.slice("/api/marketplaces".length) || "/" });
    }
    if (path === "/api/accounting" || path.startsWith("/api/accounting/")) {
      const limited = await limitRoute("apiProxy", "/api/accounting");
      if (limited) return limited;
      if (!accounting) return { status: 503, body: { error: { code: "not_connected", message: NOT_CONNECTED.bookkeeping.words } } };
      return accounting.handle({ ...request, path: path.slice("/api/accounting".length) || "/" });
    }
    const signedIn = /^\/api\/connect\/([a-z]{2,20})\/signed-in$/.exec(path);
    if (signedIn) {
      if (request.method !== "GET") return { status: 405, body: { ok: false, message: "Start from your shop's admin." } };
      return (await limitRoute("apiProxy", "/api/connect/signed-in")) ?? connectorSignIns.callback(signedIn[1], request.query ?? {});
    }
    if (path === "/api/shippo/oauth") {
      if (request.method !== "GET") return { status: 405, body: { ok: false, message: "Open the link from Shippo." } };
      return (await limitRoute("apiProxy", path)) ?? shippoLink.oauthCallback(request.query ?? {});
    }
    if (path === "/api/google" || path.startsWith("/api/google/")) return googleDoor({ ...request, path: path.slice("/api/google".length) || "/" });
    // A shop's invite link (Refer a shop): on to sign-up, which says who invited them.
    if (path === "/from" || path.startsWith("/from/")) return inviteDoor(request);
    // A campaign's own link: the page for that kind of shop (control-room/marketing.js).
    if (path === "/go" || path.startsWith("/go/")) return door(goPath(request, path));
    if (path === "/tips/off" || path === "/checkup/off") {
      if (request.method !== "GET") return { status: 405, body: { ok: false, message: "Open the link from the email." } };
      return path === "/tips/off" ? offPage(trialTips, NOT_CONNECTED.trialTips, request) : offPage(checkups, NOT_CONNECTED.checkups, request);
    }
    return door(request);
  }

  // The jobs autopilot does again need the whole world, so it is filled in last.
  return Object.assign(whole, {
    projectId, errorBook, settings, live, platform, registry, auditLog, shopData, stockroomData, email, billing, paymentWay, payments, signup, frontDoor, shopMaker, accounts, room, controls,
    appAlerts, chitchats, accounting, social, ads, backup, support, recovery, business, timeline, jobs, autopilot, morningNote, jobRuns, jobsPage, notes, pressMessages, letters, marketing, starterSites, starterScores, searchWatch, phoneSpeed, morning, costsDesk, dataExports, trialTips, checkups, closing, setupClock, driftWatch,
    routes, door, shopBilling, handle, parts, termsNotice, googleLink,
  });
}
