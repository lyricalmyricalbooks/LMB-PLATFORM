/**
 * Firebase Cloud Functions for the shop
 *
 *   1. createStripeCheckoutSession (HTTP) -> Secure session creation
 *   2. stripeWebhook (HTTP)               -> Secure payment webhook
 *   3. downloadDigitalAsset (HTTP)        -> Secure digital ebook downloads
 *   4. onOrderPaid (Firestore update)     -> Email customer + admin on payment success
 *   5. onOrderShipped (Firestore update)  -> Email customer with tracking
 *   6. abandonedCartSweep (scheduled)     -> Send recovery email after 1h
 */

const { httpStatus, refundRefused } = require("./refundRefusal");
const { isFirstRealSale, firstSaleWords } = require("./firstOrder");
const { shopHas, withoutFeatureEmails } = require("./featureGate");
const { featureOn } = require("./shared/featureSwitches");
const { registerReferralCode, friendOffer, friendsOf, rewardSharer, cardsMadeBy, boughtBefore } = require("./tellFriend");
const { referralProgram } = require("./shared/referrals");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { onSchedule: onScheduleReal } = require("firebase-functions/v2/scheduler");
// Code plan 15.16: sweeps register with the tick (tick.js) instead of each owning a Cloud Scheduler job.
const { SHOP_ZONE, TICK_EVERY_MINUTES, TICK_TIMEOUT_SECONDS, createTickRegistry, runTick } = require("./tick");
const tickRegistry = createTickRegistry();
const onSchedule = tickRegistry.register;
const { setGlobalOptions } = require("firebase-functions/v2/options");
const { defineSecret } = require("firebase-functions/params");
// The shared system (LMB-PLATFORM docs/shared-system.md): one copy of this code runs every shop, each in its own folder
// shops/<shopId>. `admin` is the Admin SDK as the current shop sees it (shopScope.js): its database, files and sign-ins
// only. Every way in finds its shop first (shopEntry.js): triggers from the document path, web requests from ?shop=,
// the tick once per shop. `sdk` (the whole database) is used only to read shop records.
const sdk = require("./adminSdk")(require("firebase-admin"));
const { scopedAdmin, perShop, currentShop } = require("./shopScope");
const admin = scopedAdmin(sdk);
const shopEntry = require("./shopEntry").shopEntries({ rootDb: () => sdk.firestore() });
const firestoreTriggers = require("firebase-functions/v2/firestore");
const onDocumentUpdated = shopEntry.trigger(firestoreTriggers.onDocumentUpdated);
const onDocumentCreated = shopEntry.trigger(firestoreTriggers.onDocumentCreated);
const onDocumentWritten = shopEntry.trigger(firestoreTriggers.onDocumentWritten);
const onRequest = shopEntry.request(require("firebase-functions/v2/https").onRequest);
const crypto = require("crypto");
const { browserRequestHandler } = require("./appCheck");
const { risoButton, risoLayout, risoLines, risoLine, risoTotal, risoCode, placeItemsTable } = require("./emailTheme");
// Stripe, nodemailer and Resend load on first use, so the many functions that never pay or mail start faster.
// `new Stripe(key)` / `new Resend(key)` work unchanged (a constructor that returns an object hands that object back).
// The platform's walkthrough (LMB-PLATFORM demo/practicePay.js) runs the shop on the emulators with a practice card
// service: there, and only there, every Stripe call goes to it instead of Stripe. Never set outside the emulators.
const PRACTICE_STRIPE = process.env.FUNCTIONS_EMULATOR === "true" && process.env.DEMO_STRIPE_URL ? new URL(process.env.DEMO_STRIPE_URL) : null;
function Stripe(...args) {
  if (PRACTICE_STRIPE) args = [args[0], { ...args[1], protocol: "http", host: PRACTICE_STRIPE.hostname, port: Number(PRACTICE_STRIPE.port) }];
  return new (require("stripe"))(...args);
}
function Resend(...args) { return new (require("resend").Resend)(...args); }
const nodemailer = { createTransport: (...args) => require("nodemailer").createTransport(...args) };
const { calculateShipping } = require("./orderMath");
const { quoteShipping, pickQuote, parseWeightGrams } = require("./shared/shippingEngine");
const { addressKey: guardAddressKey, advancesTracking } = require("./fulfillmentGuard");
const { transactionRefundState, openRefunds, applyRefundChecks } = require("./labelVoid");
const { buildOrderDigest, TRANSIT_DAYS } = require("./orderDigest");
const { checkoutRate, rateAmount } = require("./checkoutRate");
const { liveRateExtra, withLiveRateExtra, cleanLiveRateExtra } = require("./liveRateExtra");
const { FALLBACK_COPY_GRAMS, parcelGrams } = require("./parcelWeight");
const { addressMissing } = require("./shared/addressRules");
const { orderLimitProblem } = require("./shared/orderLimit");
const { earlyAccessOpen, stillComingSoon } = require("./shared/launchDay");
const { pressName } = require("./shared/shopIdentity");
const { clearTestOrders } = require("./testOrders");
const { phoneAlertActions, requestAlertWords, paymentFailedWords, messageAlertWords, bookingAlertWords, stockAlertWords } = require("./phoneAlerts");
const { sellerSection, digitalConsentSection } = require("./sellerDetails");
const emailFrench = require("./emailFrench");
const { claimWebhookEvent, completeWebhookEvent, releaseWebhookEvent } = require("./webhookClaim");
const { createGuestOrderActions } = require("./guestOrders");
const { emailDefaultsFor, goodsDownloadNote, productBase, sellsBooks, withShopEmailWords, wordsFor } = require("./shared/shopSells");
const { discountedPhysicalSubtotal, resolveLocalSelection, isPhysicalItem } = require("./shared/localFulfillment");
const { taxPartsByKind, discountedLineValues, discountByLine, chargesTax, untaxedValue, productTaxGroup } = require("./shared/taxByKind");
const { approvalTypeOf, mayPublish } = require("./shared/typeApproval");
const { takenDownOf } = require("./shared/takenDown");
const { shipLimits, carrierRatesFor, NO_LIMITS } = require("./shared/shippingLimits");
const { productKind } = require("./shared/productOptions");
const { catalogUnitPrice } = require("./catalogPrice");
const { chosenUnitPrice } = require("./shared/payWhatYouWant");
const { amountLine, formatAmount } = require("./shared/soldByAmount");
const { loadStockist, privateWholesale, stockistActions } = require("./stockists");
const { extraOn } = require("./shared/extraFeatures");
const { priceBookFor, unitPrice } = require("./shared/countryPrices");
const { tradePricer, tradeActions } = require("./tradeDesk");
const { orderEditActions } = require("./orderEdits");
const { disputeActions, disputeNews } = require("./disputes");
const { paymentLinkFor, addOnParentClosed, linkProblem, sendLinkEmail, applyLinkPrices, paymentLinkActions, LINK_MESSAGES, reminderDue, sendLinkReminders } = require("./paymentLinks");
const { expandDiscountCategories } = require("./shared/discountCategories");
const { discountableItems, discountAmountFor, pickAutomaticDiscount, emailDomainAllowed } = require("./shared/discountMath");
const { taxLinesFor, taxBookName } = require("./shared/taxBooks");
const { shippingTaxParts, taxWhyLines } = require("./shared/taxShipping");
const { ratesWithLocal } = require("./shared/usLocalTax");
// The full US rate for an address (state, county, city and districts) from the states' own files (usLocalRates.js).
const usLocalRates = require("./usLocalRates").createUsLocalRates();
const { addOnSelection, bundleComponents, bundleAvailable, isGiftCardProduct, giftCardDetails } = require("./shared/promotions");
const { expiryChange } = require("./giftCards");
const { MAX_CARDS_PER_ORDER, GIFT_CARD_MESSAGES, GiftCardError, newGiftCardCode, normalizeGiftCardCode, giftCardId, last4, giftCardProblem, availableMinor, allocateGiftCards, chargedRedemptions, reserveGiftCards, releaseGiftCards, readGiftCards, debitShortfall, writeGiftCardChange, cardsForOrder, withHistory } = require("./giftCards");
const { readBooks, writeStock } = require("./inventory");
const { takeManualStock, restockManualOrder } = require("./manualStock");
const { planExchange } = require("./exchanges");
const { resolveCountry } = require("./shared/shippingZones");
const { digitalCountryAllowed } = require("./shared/digitalFiles");
const { emailIdentity, openClaims, limitReached } = require("./discountClaims");
const { REQUIRED_WEBHOOK_EVENTS, intentAsSession, paidIntentOrderId, webhookEndpointReport, signingSecrets, reversalState, failedRefundId } = require("./stripeRecovery");
const { orderMoneyFmt, chargedTotalFmt, refundAmountText, withoutTrackingLines, withoutCarrierLines, refundEmailFacts, withoutBankRefundSentences, forDigitalOnlyOrder } = require("./emailMoney");
const { pendingRecord, confirmedRecord, confirmationEmail } = require("./newsletter");
const { findByEmail: findByEmailData, neverPaid, redactedOrderFields, redactedOperationsFields, giftCardsFor, reviewErasure, GIFT_CARD_PERSONAL } = require("./privacyData");
const { optOutId, unsubscribeToken, tokenMatches, purposeToken, purposeTokenMatches, footerAddress, normEmail: normMarketingEmail } = require("./marketingOptOut");
const { runReviewRequests, REVIEW_REQUEST_TEMPLATE } = require("./reviewRequests");
const { reviewPhotoActions } = require("./reviewPhotos");
const { runPriceDrops, priceDropActions, PRICE_DROP_TEMPLATE } = require("./priceDrop");
const launches = require("./launches");
const earlyAccess = require("./earlyAccess");
const { LAUNCH_EARLY_TEMPLATE } = earlyAccess;
const { LAUNCH_JOINED_TEMPLATE, LAUNCH_OUT_TEMPLATE } = launches;
const { runStillThinking, stillThinkingActions, readerProof, STILL_THINKING_TEMPLATE } = require("./stillThinking");
const cartReminderWords = require("./shared/cartReminders");
const { noteCartBought } = require("./cartReminderJobs");
const { sendWelcome, noteWelcomeUsed, welcomeOfferActions } = require("./welcomeOfferJobs");
const { WELCOME_OFFER_WORDS, bodyWithoutLastDay } = require("./shared/welcomeOffer");
const { runBirthdayTreats } = require("./birthdayTreatJobs");
const { BIRTHDAY_WORDS } = require("./shared/birthdayTreat");
const { runBringBack, noteCameBack, bringBackActions, FIRST_HELLO_TEMPLATE, MISSED_YOU_TEMPLATE } = require("./bringBack");
const { platformRefusedRefund, checkoutCurrencyOf: checkoutCurrencyIn, paidAmountCheck, toMinor, discountDateState, purchaseProblem, paypalCreateRequestId, lateFailureMayMarkFailed, refundProviderOf, paypalReversalCaptureId, checkoutRefusal, manualPaidRefusal, stripeIntentKey, cancelRefusal, mismatchResolved, stripePaymentTaken, previousAttemptPaid, paypalRefundedTotalMinor, sameOrderLines, shopDate } = require("./paymentGuards");
const { canViewOrder, publicOrderView } = require("./orderAccess");
const { encodeAcquisition } = require("./acquisition");
const { checkReturnReview, returnTransition, publicReturn, returnRestockItems } = require("./returns");
const { refundRetrySuffix, refundPlan, refundedSoFar, restockLinesFor, withoutRestocked, partialRefundKey } = require("./partialRefund");
const { leftTheShop, restockRefundedOrder } = require("./refundRestock");
const { orderRequestProblem, orderRequestRecord, privacyRequestRecord } = require("./customerRequests");
const { hitLimit, LIMITS, clientIpOf, serverGeoCountry } = require("./rateLimit");
const { cleanReport, recordClientError } = require("./clientErrors");
const { ADDRESS_ACTIONS, addressKeyProblem, handleAddressLookup } = require("./addressLookup");
const { adminReportActions } = require("./adminReports");
const { photoSearchActions } = require("./photoSearch");
const { socialEmailSection } = require("./emailSocial");
const { checkoutAdminActions } = require("./checkoutAdmin");
const { customDomainActions } = require("./customDomains");
const { googleConnectActions } = require("./googleConnect");
const { appsLinkActions } = require("./appsLink");
const { tellWebsiteLiveRates } = require("./liveRateHint");
const { shippoLinkActions, shippoAuthHeaders } = require("./shippoLink");
const { bookkeepingActions, dayFromOrders } = require("./quickbooksLink");
const { socialActions } = require("./socialLink");
const { adsActions } = require("./adsLink");
const { marketplaceActions } = require("./marketplaceLink");
const { isMarketplaceOrder } = require("./shared/marketplaceSale");
const { practiceCheckoutActions } = require("./practiceCheckout");
const { checkoutPaymentActions } = require("./checkoutPayment");
const { createPayments, providerName } = require("./payments");
const { isPaymentId, isCheckoutId } = require("./payments/ids");
const { createEmail } = require("./email");
const { createPlatformSender } = require("./email/platformSender");
const { tellPlatformTeamChanged } = require("./teamNotice");
const twoStepBackup = require("./twoStepBackup");
const { shippoEndpoints } = require("./shippoEndpoints");
const { scheduledJobs } = require("./scheduledJobs");
const { shopEmails } = require("./shopEmails");
const { digitalDownloadEndpoint } = require("./digitalDownloadEndpoint");
const { privacyActions } = require("./privacyRequests");
const { orderRequestActions } = require("./orderRequests");
const { orderChangeActions } = require("./orderAddress");
const { customerAccountActions } = require("./customerAccount");
const { orderPaperActions } = require("./orderPapers");
const { shippingLabelEndpoints } = require("./shippingLabels");
const { publicErrorMessage } = require("./publicErrors");
const { reserveStock, releaseStock, StockHoldError, holdOwner, holdLimitsFrom } = require("./stockHolds");
const { createPaymentPages, paidAfterHold } = require("./paymentPages");
const { preorderActive, preorderLine, preorderEmailLines, releaseDateOf } = require("./shared/preorder");
const { check: checkBody } = require("./shared/edge");
const { orderActionBody, refundOrderBody } = require("./shared/orderActions");
const { GIFT_CARD_BODIES } = require("./shared/giftCardActions");
const digitalDelivery = require("./digitalDelivery");
const { assignLicenceKeys, licenceKeysEmailSection } = require("./licenceKeys");
const { claimEmailSend, claimEmailSendDetailed, reminderFirstName, nextDailyCount } = require("./emailThrottle");
const { paypalCredentials, paypalWebhookId } = require("./paypalCredentials");
const { shopOrigin, checkoutClosed, planPaused, dailyDigestEnabled, backupStatusRecord, ownCopyDue } = require("./shopSettings");
const { runInBatches, backupFoldersToPrune } = require("./sweepLimits");
const { MAX_ATTEMPTS, LEASE_MS, LOG_RETENTION_DAYS, GAVE_UP_RETENTION_DAYS, cleanRecipients, nextRetryAt, isPermanentEmailError, canSendNow, publicOutboxEntry, staleOrderEmailReason, staleBookingEmailReason, daysAgoIso, withRequiredPlaceholders, blankUnknownPlaceholders } = require("./emailOutbox");

// Cost ceiling for every function (#147): an anonymous flood can scale a public endpoint or a
// Firestore trigger only this far. A function that sets its own maxInstances overrides it.
// Every function runs in the shop's own region (shopConfig.js SHOP_FUNCTIONS_REGION; us-central1 when unset).
// On a shop that uses the platform's services (payments through the platform, its email sender), every function gets
// the shop's platform key (platformKey.js); a function's own `secrets` list adds it again with withPlatformKey.
const { ownSecret, usesPlatformServices, withPlatformKey, platformServiceKey } = require("./platformKey");
setGlobalOptions({ maxInstances: 10, region: require("./shopConfig").shopConfig.region, ...(usesPlatformServices() ? { secrets: withPlatformKey([]) } : {}) });

sdk.initializeApp();
const db = admin.firestore();
// On the platform's test shop (shopConfig.testShop) and for practice orders (plan 7.6), sandbox payments take stock and
// their refunds put it back.
const { createSettlement, sandboxStockTaken, sandboxTakesStock } = require("./settlePayment");
const { recordOrderMoney, recordPayout } = require("./orderMoney");
const { giftCardHold } = require("./orderReview");
const { orderNoteHtml } = require("./orderNoteLine");
const { answersHtml } = require("./checkoutAnswers");
// One per shop: whether sandbox payments take stock is the shop's own setting.
const settlement = perShop(() => createSettlement({ db, increment: n => admin.firestore.FieldValue.increment(n), testShop: require("./shopConfig").shopConfig.testShop }));
const settlePayment = (...args) => settlement.settlePayment(...args);

const IS_EMULATOR = process.env.FUNCTIONS_EMULATOR === "true";

// Server-only bookkeeping documents (webhook events, email claims, send throttles) carry an `expiresAt` that
// Firestore's TTL policy (firestore.indexes.json fieldOverrides) uses to delete them, so they cannot grow forever.
const retainFor = days => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const { OWNER_EMAILS, OWNER_ONLY_MESSAGE, adminRole, booksReader, deskRole, memberId, removeExpiredMembers, stampTeamSignIn, supportOf, syncMemberRole } = require("./roles");
const { inviteKey, teamChange, teamInviteEmail } = require("./teamInvite");
const fairHelperPay = require("./fairHelperPay");
const { shopConfig, functionLink } = require("./shopConfig");
const { shopCurrency, shopSign, shopCountry } = require("./shopMoney");
const { PUBLIC_BOOKING_ACTIONS } = require("./bookings");
const { PUBLIC_EVENT_ACTIONS } = require("./events");
const { linkPageStats, PUBLIC_LINK_PAGE_ACTIONS } = require("./linkPageStats");
const { PUBLIC_RENTAL_ACTIONS } = require("./rentals");
const { PUBLIC_GIVING_ACTIONS } = require("./giving");
const { repeatActions, repeatLine, PUBLIC_REPEAT_ACTIONS } = require("./repeatOrders");
const { repeatUnitPrice } = require("./shared/repeatDeliveries");
const { membershipActions, PUBLIC_MEMBERSHIP_ACTIONS } = require("./memberships");
const { pagePasswordActions, PUBLIC_PAGE_PASSWORD_ACTIONS } = require("./pagePasswords");
const { signInCodeActions, PUBLIC_SIGN_IN_ACTIONS } = require("./signInCodes");
const { memberUnitPrice, memberFreeProduct } = require("./shared/membershipRules");
const { checkoutTipProblem, MIN_TIP_MINOR, MAX_TIP_MINOR } = require("./shared/givingRules");
// The shop's id with the platform's services (X-Shop-Id): its record id in the shared system, else its own project.
const platformShopId = () => shopConfig.shopId || shopConfig.project;

// Who may call the functions from a browser: local dev, this shop's Hosting address and its own domain (shopConfig.js).
// A live list: the current shop's addresses each time it is read.
const ALLOWED_ORIGINS = new Proxy([], { get: (_, prop) => { const list = shopConfig.allowedOrigins; const v = list[prop]; return typeof v === "function" ? v.bind(list) : v; } });

// Returns true when the request was an OPTIONS preflight (already answered).
function applyCors(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "POST");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Firebase-AppCheck, X-Order-Key");
    res.set("Access-Control-Max-Age", "3600");
    res.status(204).send("");
    return true;
  }
  return false;
}

// All browser endpoints share attestation; their existing authorization still runs afterwards.
function onBrowserRequest(...args) {
  const handler = args.pop();
  const protectedHandler = browserRequestHandler(handler, {
    mode: () => process.env.APP_CHECK_MODE || "monitor",
    appId: () => "1:100000000001:web:0000000000000000000001",
    emulator: IS_EMULATOR,
    verifyToken: token => admin.appCheck().verifyToken(token),
    applyCors,
    log: fields => console.info(fields),
  });
  return onRequest(...args, protectedHandler);
}

// Verifies the Firebase ID token in the Authorization header and that it
// belongs to an admin. Sends the error response itself; returns null on failure.
// Checks a request body against its shared schema (src/shared/orderActions.ts): the parsed body, or null after a 400.
function readBody(req, res, schema) {
  const result = checkBody(schema, req.body);
  if (result.ok) return result.value;
  res.status(400).json({ error: `This request is missing or has the wrong ${result.error.path || "body"} (expected ${result.error.expected}).`, code: "bad_request" });
  return null;
}

async function requireAdmin(req, res) {
  const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) {
    res.status(401).json({ error: "Missing Authorization token" });
    return null;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(match[1]);
    if (!adminRole(decoded)) {
      res.status(403).json({ error: "Admin access required" });
      return null;
    }
    return decoded;
  } catch (err) {
    res.status(401).json({ error: "Invalid Authorization token" });
    return null;
  }
}

// The owner's own actions: the payment, Google, web address and app connections. Staff and support visits get a plain
// refusal, so the Team page's promise ("everything except the Team and the connections") holds on the server too.
async function requireOwner(req, res) {
  const decoded = await requireAdmin(req, res);
  if (!decoded) return null;
  if (adminRole(decoded) !== "owner") {
    res.status(403).json({ error: OWNER_ONLY_MESSAGE, code: "owner_only" });
    return null;
  }
  return decoded;
}

// The bookkeeper's reads (roles.js booksReader): the admin, or the Team's bookkeeper role. Only read-only actions use it.
async function requireBooksReader(req, res) {
  const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) {
    res.status(401).json({ error: "Missing Authorization token" });
    return null;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(match[1]);
    if (!booksReader(decoded)) {
      res.status(403).json({ error: "Admin access required" });
      return null;
    }
    return decoded;
  } catch (err) {
    res.status(401).json({ error: "Invalid Authorization token" });
    return null;
  }
}

// The team desk (plan 4, 4.1): the owner and staff, or the Team's front desk and service providers. Answers the role
// ("admin" for the owner, staff and an edit support visit) and the email, or null after a refusal.
async function requireBookingsTeam(req, res) {
  const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) {
    res.status(401).json({ error: "Missing Authorization token" });
    return null;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(match[1]);
    const role = adminRole(decoded) ? "admin" : deskRole(decoded);
    if (!role) {
      res.status(403).json({ error: "Admin access required" });
      return null;
    }
    return { role, email: decoded.email || "" };
  } catch (err) {
    res.status(401).json({ error: "Invalid Authorization token" });
    return null;
  }
}

// The admin calls this right after Google sign-in: someone added before they ever signed in gets their role now.
exports.refreshMyRole = onBrowserRequest(async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  let decoded;
  try {
    decoded = match && await admin.auth().verifyIdToken(match[1]);
  } catch { decoded = null; }
  if (!decoded) {
    res.status(401).json({ error: "Sign in first." });
    return;
  }
  // Platform support (roles.js supportOf) has no Team entry to sync: staff until its time runs out. A "view" visit
  // (plan 9.8) opens the admin to look only: the rules and every admin action refuse its changes.
  const support = supportOf(decoded);
  if (support) {
    res.json({ role: "staff", support: true, viewOnly: support.mode !== "edit", ownerEmail: shopConfig.ownerEmail });
    return;
  }
  if (decoded.email_verified !== true) {
    res.json({ role: null });
    return;
  }
  const result = await syncMemberRole({ auth: admin.auth(), db, email: decoded.email });
  const role = adminRole(decoded) === "owner" ? "owner" : result.role ?? null;
  // The admin learns the owner's address here (shopConfig.js SHOP_OWNER_EMAIL) instead of from a public file: only
  // people who can open the admin get it, to leave the owner's own orders and visits out of the figures.
  // The Team page shows who has signed in and when (members/{email}.lastSignInAt, joinedAt: written only here).
  if (result.role) await stampTeamSignIn(db, decoded.email).catch(err => console.warn("Team sign-in time not saved:", err?.message || err));
  const opensAdmin = role === "owner" || role === "staff";
  res.json({ role, changed: result.status === "updated", ...(opensAdmin ? { ownerEmail: shopConfig.ownerEmail } : {}) });
});

exports.deleteTestOrders = onBrowserRequest(async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  if (!await requireAdmin(req, res)) return;
  try {
    res.json(await clearTestOrders(db, {
      testShop: shopConfig.testShop,
      release: (orderId, items) => releaseStock(db, orderId, items),
    }));
  } catch (err) {
    console.error("Deleting test orders failed:", err);
    res.status(500).json({ error: "Not every test order could be deleted. Try again in a moment." });
  }
});

const RESEND_API_KEY = ownSecret("RESEND_API_KEY", defineSecret);
const STRIPE_SECRET_KEY = ownSecret("STRIPE_SECRET_KEY", defineSecret);
const STRIPE_WEBHOOK_SECRET = ownSecret("STRIPE_WEBHOOK_SECRET", defineSecret);
const STRIPE_WEBHOOK_URL = () => functionLink(shopConfig, "stripeWebhook");
const PAYPAL_CLIENT_ID = ownSecret("PAYPAL_CLIENT_ID", defineSecret);
const PAYPAL_CLIENT_SECRET = ownSecret("PAYPAL_CLIENT_SECRET", defineSecret);
const PAYPAL_WEBHOOK_ID = ownSecret("PAYPAL_WEBHOOK_ID", defineSecret);
const SHIPPO_API_TOKEN = ownSecret("SHIPPO_API_TOKEN", defineSecret);
const SHIPPO_CONFIG_DOC = () => db.collection("private-integrations").doc("shippo");

// Team (functions/roles.js). Adding, changing or removing someone in Settings › Team updates their sign-in pass at once.
// On a platform shop (PLATFORM_ACCOUNTS_URL), the platform is then told, so the person sees the shop in its account
// switcher (teamNotice.js); a failed notice is logged and never undoes the change.
exports.syncMemberRole = onDocumentWritten({ document: "members/{email}", secrets: withPlatformKey([RESEND_API_KEY]) }, async event => {
  await syncMemberRole({ auth: admin.auth(), db, email: event.params.email });
  const before = event.data?.before?.exists ? event.data.before.data() : null;
  const after = event.data?.after?.exists ? event.data.after.data() : null;
  const change = teamChange(before, after);
  // Someone new on the Team (or Send invite again) gets an invitation: what they can do, the address to open and
  // which Google account to use (teamInvite.js). Once per invite; a failed send never undoes the role.
  if (change.invite) {
    // The shop's own name as it is today (Text & labels), not the one it signed up with.
    const website = (await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {};
    const invite = teamInviteEmail({ email: event.params.email, role: after.role, shopName: pressName(website, shopConfig.senderName), siteUrl: shopConfig.siteUrl, invitedBy: after.addedBy });
    if (invite) {
      try {
        await sendOrderEmailOnce(inviteKey(event.params.email, after), "teamInvite", { ...invite, secret: resendSecretValue() });
      } catch (err) {
        // The role is already on the pass; the owner can press Send invite again or pass the address on by hand.
        console.warn("The Team invitation wasn't sent:", err?.message || err);
      }
    }
  }
  // A sign-in stamp or a new name changes nothing the platform shows.
  if (change.teamChanged && shopConfig.platformAccountsUrl) {
    const notice = await tellPlatformTeamChanged({ url: shopConfig.platformAccountsUrl, shopId: platformShopId, serviceKey: platformServiceKey });
    if (!notice.ok) console.warn("The platform wasn't told about the Team change:", notice.reason);
  }
});

async function getShippoToken() {
  const configDoc = await SHIPPO_CONFIG_DOC().get();
  const savedToken = configDoc.exists ? configDoc.data()?.apiToken : null;
  if (typeof savedToken === "string" && savedToken.trim()) {
    const trimmed = savedToken.trim();
    return trimmed !== "dummy_value" && trimmed !== "your_shippo_api_token" ? trimmed : null;
  }

  try {
    const secretToken = SHIPPO_API_TOKEN.value();
    return secretToken && secretToken !== "your_shippo_api_token" && secretToken !== "dummy_value" ? secretToken : null;
  } catch (err) {
    console.warn("SHIPPO_API_TOKEN secret not configured.");
    return null;
  }
}

// Secret keys entered in the admin live in the admin-only adminSecrets/* docs.
// Older saves put them in public settings/*; those are still honoured until the
// admin next opens Settings (which moves them), but adminSecrets wins.
async function readAdminSecret(id) {
  try {
    const snap = await db.collection("adminSecrets").doc(id).get();
    return snap.exists ? snap.data() || {} : {};
  } catch (err) {
    console.warn(`Could not read adminSecrets/${id}:`, err);
    return {};
  }
}

// The shop's card payment provider (Stripe unless its shopConfig names another) is reached only through
// functions/payments (code plans 1.11-1.12; the provider interface is listed there). In platform mode (plan 2.2) every
// call goes through the platform's payment service instead, as this shop (its project id is its registry id).
// One per shop (shopScope.js perShop): each shop has its own provider and mode.
const payments = perShop(() => createPayments({
  provider: shopConfig.paymentProvider, mode: shopConfig.paymentMode, earlier: shopConfig.earlierPaymentProvider,
  service: { url: shopConfig.paymentsServiceUrl, shopId: platformShopId, serviceKey: platformServiceKey },
  db, Stripe, liveSecretKey: STRIPE_SECRET_KEY, readAdminSecret,
}));
const shopTestMode = (...args) => payments.testMode(...args);
// The company that takes this shop's card payments, in every press- and shopper-facing word the server writes (order
// activity, refund and alert messages, admin emails): "Square" on a Square shop, "Stripe" otherwise (code plan 5.2).
const CARD = () => providerName(payments.provider);
// Card orders keep paymentMethod "Stripe" (the rules and the server know cards by that name); shown, it is the provider.
const paymentMethodLabel = (method) => (!method || method === "Stripe" ? CARD() : method);
// Square payment pages close when their stock hold ends, and a payment made after that is refunded in full (code plan
// 5.1, paymentPages.js). The email is the press's own "Order refunded" one (sendLateRefundEmail, below).
const paymentPages = createPaymentPages({ db, payments, releaseStock, sendLateRefundEmail: (...args) => sendLateRefundEmail(...args) });

// Asks the payment provider (test and live accounts, the order's own mode first) for one of the
// order's saved payments. Returns { intent | session, mode } or null when no account knows it.
// Only a payment that names this order counts. `keys` (payments.readKeys) skips the settings reads.
async function retrieveOrderPayment(orderId, order, ids = {}, keys = null) {
  return payments.findOrderPayment(orderId, order, ids, keys);
}

// The current shop's owner, read when it is used (one server runs every shop).
const ADMIN_TO = () => shopConfig.ownerEmail;

function moneyFmt(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

// The items + totals tile of an order email. `money` writes an amount, `total` is the sum as it reads; `pictures` maps a
// product's id to its photo (orderPictures).
function orderLinesTile(order, { money, total, say = text => text, pictures = {} }) {
  const items = order.items || [];
  const withPictures = items.some(i => pictures[i.id]);
  const line = (label, value, options) => risoTotal(label, value, { pictures: withPictures, ...options });
  return risoLines(
    items.map(i => risoLine({
      picture: pictures[i.id], pictures: withPictures,
      words: `${escapeHtml(i.title)}${i.variantName ? ` <span style="color:#888;font-weight:400;">(${escapeHtml(i.variantName)})</span>` : ""}<div style="color:#888;font-size:13px;font-weight:400;">${lineCountHtml(i)}</div>${lineExtrasHtml(i, say)}`,
      amount: money(i.price * i.quantity),
    })).join(""),
    [
      line(say("Subtotal"), money(order.subtotal)),
      line(say("Shipping"), money(order.shipping)),
      order.tax ? line(say("Tax"), money(order.tax)) : "",
      order.tip > 0 ? line(say("Tip"), money(order.tip)) : "",
      order.discount ? line(discountLabel(order, say), `−${money(order.discount)}`, { good: true }) : "",
      order.giftCardAmount ? line(`${say((order.giftCardRedemptions || []).length > 1 ? "Gift cards" : "Gift card")} ${escapeHtml((order.giftCardRedemptions || []).map(r => `••••${r.last4 || ""}`).join(", "))}`, `−${money(order.giftCardAmount)}`) : "",
      line(say("Total"), total, { sum: true }),
    ].join(""),
  );
}

// The customer's items + totals, in the currency they paid.
function customerTotalsTable(order, say, pictures) {
  return orderLinesTile(order, { money: v => orderMoneyFmt(v, order), total: chargedTotalFmt(order), say, pictures });
}

// What the shopper answered to the shop's own checkout questions, in their order's language.
const answersSection = (order, say) => answersHtml(order, { heading: say("What you told us"), language: emailFrench.emailLanguage(order) });

// Each product's first photo, for the lines of an order email. An email never waits on or fails for a picture.
async function orderPictures(order) {
  const ids = [...new Set((order.items || []).map(i => i?.id).filter(id => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id)))].slice(0, 12);
  const found = await Promise.all(ids.map(async id => {
    try {
      const snap = await db.collection("books").doc(id).get();
      return [id, snap.exists ? require("./socialLink").bookPhotos(snap.data())[0] || "" : ""];
    } catch { return [id, ""]; }
  }));
  return Object.fromEntries(found);
}

// "Discount" / "Discount (SPRING)" / the automatic offer's title.
function discountLabel(order, say = text => text) {
  const applied = order.appliedDiscount || {};
  const name = applied.automatic ? applied.title : applied.code;
  return name ? `${say("Discount")} (${escapeHtml(name)})` : say("Discount");
}

// Add-ons, box-set contents, free gift and gift-card recipient under an order line (escaped).
function lineExtrasHtml(i, say = text => text) {
  const notes = [];
  if (i.promoGift) notes.push(say("Free gift"));
  for (const addOn of Array.isArray(i.addOns) ? i.addOns : []) notes.push(`${escapeHtml(addOn.label)}${addOn.text ? `: “${escapeHtml(addOn.text)}”` : ""}`);
  if (Array.isArray(i.components) && i.components.length) notes.push(`${say("Includes")} ${i.components.map(c => `${Number(c.quantity) > 1 ? `${Number(c.quantity)} × ` : ""}${escapeHtml(c.title || "")}${c.variantName ? ` (${escapeHtml(c.variantName)})` : ""}`).join(", ")}`);
  if (i.giftCard && i.giftCardDetails?.recipientEmail) notes.push(`${say("For")} ${escapeHtml(i.giftCardDetails.recipientName || i.giftCardDetails.recipientEmail)}`);
  return notes.length ? `<div style="color:#888;font-size:12px;margin-top:4px;">${notes.join("<br/>")}</div>` : "";
}

// "×2" for copies; "1.5 m" for a line sold by the metre or the gram.
function lineCountHtml(i) {
  return i?.amount?.unit ? escapeHtml(formatAmount(i.amount.unit, Number(i.amount.value) || 0)) : `×${i.quantity}`;
}

// Every email the server sends goes through functions/email (code plan 1.13). `sendEmail` stays index.js's own name for
// it (handler tests swap it out). resendSecretValue is a const further down, so it is read at send time.
// On a platform shop (PLATFORM_EMAIL_URL set), the backup after the press's own Gmail is the platform's shared sender.
// One per shop: the owner's Gmail and the sender name are the shop's own.
const mailer = perShop(() => createEmail({
  db, crypto, Resend, nodemailer, ownerEmail: ADMIN_TO(), senderName: shopConfig.senderName, senderEmail: shopConfig.senderEmail,
  readAdminSecret, resendSecretValue: () => resendSecretValue(), escapeHtml,
  platformSender: shopConfig.platformEmailUrl
    ? createPlatformSender({ url: shopConfig.platformEmailUrl, shopId: platformShopId, serviceKey: platformServiceKey,
      fetch: (url, options) => fetchWithTimeout(url, options, 20000) })
    : null,
}));
const logEmailAttempt = (...args) => mailer.logEmailAttempt(...args);

// One order email of each kind, even when Firestore re-runs the trigger: the send is claimed
// first in the server-only `email-claims` collection (firestore.rules deny every client) and
// the claim is released when the send fails, so a retry can still deliver it.
const emailClaimId = (orderId, kind) => `${orderId}_${kind}`.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 400);
async function sendOrderEmailOnce(orderId, kind, message) {
  const ref = db.collection("email-claims").doc(emailClaimId(orderId, kind));
  let claimed = true;
  try {
    claimed = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (snap.exists) return false;
      tx.set(ref, { orderId, kind, claimedAt: new Date().toISOString(), expiresAt: retainFor(400) });
      return true;
    });
  } catch (err) {
    // Without a claim store we cannot tell; a rare duplicate beats a lost order email.
    console.warn(`Could not claim ${kind} email for ${orderId}; sending anyway:`, err);
  }
  if (!claimed) {
    console.log(`${kind} email for ${orderId} was already sent; skipping duplicate.`);
    return null;
  }
  try {
    return await sendEmail({ queue: kind, ...message, claimId: ref.id, about: { orderId } });
  } catch (err) {
    // Parked in the retry queue: keep the claim so a re-run trigger can't send a second copy.
    if (err?.queued) {
      await ref.set({ queuedAs: err.queued }, { merge: true }).catch(() => {});
      throw err;
    }
    await ref.delete().catch(releaseErr => console.warn(`Could not release ${kind} email claim for ${orderId}:`, releaseErr));
    throw err;
  }
}

// `queue` (a short kind, e.g. "orderConfirmed"): when every sender refuses, park the email in
// the server-only retry queue (emailOutbox) instead of losing it; the thrown error carries
// `.queued` (the queue id). `outboxId` marks a send made by the retry queue itself.
// `attachments` ([{ filename, content: Buffer, contentType }]) go with the email but never into the retry queue (pass no `queue`).
async function sendEmail(message) {
  return mailer.send(message);
}


// A fair helper's card payment by QR (functions/fairHelperPay.js, docs/combined-admin.md › H5). "start" prices the
// helper's sale from the Fair till's menu on the server and opens a half-hour card checkout on the shop's own payment
// account; "status" says whether it's paid; "cancel" closes it. Only a fair helper (or the owner and staff) may call
// it, only for their own payment, and only while the stockroom's plan is open. No shop order is made.
exports.fairHelperPayment = onBrowserRequest({ secrets: withPlatformKey([STRIPE_SECRET_KEY]) }, async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  let decoded = null;
  try { decoded = match && await admin.auth().verifyIdToken(match[1]); } catch { decoded = null; }
  const helper = decoded?.email_verified === true ? String(decoded.email || "").toLowerCase() : "";
  if (!helper || (decoded.role !== "fairHelper" && !adminRole(decoded))) {
    res.status(401).json({ error: "Sign in to the Fair till first." });
    return;
  }
  if (!(await hitLimit(db, "fairHelperPay", req, LIMITS.fairHelperPay))) {
    res.status(429).json({ error: "Too many tries in a row. Wait a few minutes, then try again." });
    return;
  }
  const action = String(req.body?.action || "");
  try {
    const mode = (await shopTestMode()) ? "test" : "live";
    const checkout = await payments.standaloneCheckout(mode);
    if (!checkout) {
      res.status(409).json({ error: "Card payments by QR aren't available for this shop. Use the card reader or cash.", code: "not_available" });
      return;
    }
    if (action === "start") {
      const till = await require("./inventoryLinkStore").readFairTill();
      if (!till.open) {
        res.status(409).json({ error: "The shop's plan is paused, so the till can't take payments.", code: "paused" });
        return;
      }
      const saleId = String(req.body?.saleId || "");
      const plan = fairHelperPay.fairPayPlan(till.menu, { saleId, lines: req.body?.lines });
      if (plan.problem) {
        res.status(400).json({ error: plan.problem, code: "bad_sale" });
        return;
      }
      const params = fairHelperPay.fairCheckoutParams(plan, { saleId, helper, shopName: shopConfig.senderName, returnUrl: siteLink("/"), nowSeconds: Math.floor(Date.now() / 1000) });
      // The same sale and amount always open the same checkout, so a resent tap never makes a second one.
      const session = await checkout.open(params, `fair-${saleId}-${plan.amountMinor}-${plan.currency}`);
      res.json({ url: session.url, sessionId: session.id, amount: plan.amountMinor, currency: plan.currency, test: mode === "test" });
      return;
    }
    const sessionId = String(req.body?.sessionId || "");
    // A Stripe Checkout Session, or a Square payment link (payments/square.js standaloneCheckout).
    if (!/^(cs_[A-Za-z0-9_]{8,200}|sqlink_[A-Za-z0-9_-]{1,192})$/.test(sessionId) || (action !== "status" && action !== "cancel")) {
      res.status(400).json({ error: "Unknown request.", code: "bad_request" });
      return;
    }
    const session = await checkout.read(sessionId);
    const state = fairHelperPay.fairPaymentState(session, helper);
    if (!state) {
      res.status(404).json({ error: "That payment isn't one of yours.", code: "not_found" });
      return;
    }
    if (action === "cancel" && state.open && !state.paid) {
      await checkout.close(sessionId).catch(() => {});
      res.json({ paid: false, open: false });
      return;
    }
    res.json(state);
  } catch (err) {
    // A sale in a currency the shop's Square account can't take: say so, not "couldn't be reached" (payments/square.js).
    if (err?.code === "currency_mismatch") {
      res.status(409).json({ error: err.message, code: "currency_mismatch" });
      return;
    }
    console.error("fairHelperPayment failed:", err?.message || err);
    res.status(502).json({ error: "The card payment couldn't be reached. Try again, or use the card reader or cash.", code: "unreachable" });
  }
});

// Safety emails to the shop's own team come in French when the shop is written in French
// (Studio › Text & labels › Shop language), like the rest of what the team reads there.
const adminEmailLanguage = () => emailFrench.shopLanguage(db);

// Two-step backup codes (functions/twoStepBackup.js, plan 22.9). "status" and "make" are for the signed-in person
// in Settings › Security; "use" comes from the sign-in page, before there is a sign-in, with Google's own token.
exports.twoStepBackup = onBrowserRequest({ secrets: withPlatformKey([RESEND_API_KEY]) }, async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  if (!(await hitLimit(db, "twoStepBackup", req, LIMITS.twoStepBackup))) {
    res.status(429).json({ error: "Too many tries in a row. Wait a few minutes, then try again." });
    return;
  }
  const action = String(req.body?.action || "");
  const nowIso = new Date().toISOString();
  try {
    if (action === "use") {
      const google = { idToken: typeof req.body?.idToken === "string" ? req.body.idToken : "", accessToken: typeof req.body?.accessToken === "string" ? req.body.accessToken : "" };
      // The person and the owner are told by email, so a stolen code can't be used quietly.
      const notify = async ({ email, left }) => {
        const language = await adminEmailLanguage();
        const when = new Intl.DateTimeFormat(language === "fr" ? "fr-CA" : "en-CA", { timeZone: shopTimeZone(), dateStyle: "long", timeStyle: "short" }).format(new Date(nowIso));
        const message = twoStepBackup.backupUsedEmail({ language,  email, ownerEmail: ADMIN_TO(), left, shopName: shopConfig.senderName, when, adminLink: siteLink("/admin#settings/security") });
        if (message.to.length) await sendEmail({ queue: "twoStepBackupUsed", ...message, secret: resendSecretValue() });
      };
      res.json(await twoStepBackup.spendBackup({ db, auth: admin.auth(), google, code: String(req.body?.code || ""), nowIso, notify }));
      return;
    }
    const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
    let decoded = null;
    try { decoded = match && await admin.auth().verifyIdToken(match[1]); } catch { decoded = null; }
    if (!decoded || !adminRole(decoded)) {
      res.status(401).json({ error: "Sign in first." });
      return;
    }
    if (action === "status") {
      res.json(await twoStepBackup.backupStatus(db, decoded.uid));
      return;
    }
    // Code plan 25.4: two-step was turned on or off in Settings › Security; the person and the owner are told.
    if (action === "changed") {
      const notify = async ({ email, on }) => {
        const language = await adminEmailLanguage();
        const when = new Intl.DateTimeFormat(language === "fr" ? "fr-CA" : "en-CA", { timeZone: shopTimeZone(), dateStyle: "long", timeStyle: "short" }).format(new Date(nowIso));
        const message = twoStepBackup.twoStepChangedEmail({ language,  email, ownerEmail: ADMIN_TO(), on, shopName: shopConfig.senderName, when, adminLink: siteLink("/admin#settings/security") });
        if (message.to.length) await sendEmail({ queue: "twoStepChanged", ...message, secret: resendSecretValue() });
      };
      res.json(await twoStepBackup.noteTwoStepChange({ db, auth: admin.auth(), uid: decoded.uid, nowIso, notify }));
      return;
    }
    if (action === "make") {
      const problem = twoStepBackup.makeProblem(decoded, await admin.auth().getUser(decoded.uid), Date.now());
      if (problem) {
        res.status(403).json({ error: problem });
        return;
      }
      res.json(await twoStepBackup.makeBackup({ db, uid: decoded.uid, email: decoded.email, nowIso }));
      return;
    }
    res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    if (err instanceof twoStepBackup.BackupRefused) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error("twoStepBackup failed:", err);
    res.status(500).json({ error: "Something went wrong. Try again in a moment." });
  }
});

// ── Email retry queue (server-only emailOutbox; rules in ./emailOutbox) ──
const resendSecretValue = () => { try { return RESEND_API_KEY.value(); } catch { return ""; } };

// Sends one queued email (due, or `force` for the admin's Retry now). Takes a short lease in a
// transaction first so two runs can never send the same email twice.
async function sendQueuedEmail(id, { force = false } = {}) {
  const ref = db.collection("emailOutbox").doc(id);
  let entry = null;
  const now = Date.now();
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || !canSendNow(snap.data(), now, { force })) return;
    entry = snap.data();
    tx.update(ref, { leaseUntil: new Date(now + LEASE_MS).toISOString() });
  });
  if (!entry) return { status: "skipped" };
  const toText = Array.isArray(entry.to) ? entry.to.join(", ") : String(entry.to || "");
  // Hours may have passed: an order confirmation must not arrive after the refund email.
  const stale = await queuedEmailStale(entry).catch(err => { console.warn(`Could not re-check queued email ${id}:`, err.message); return ""; });
  if (stale) {
    await ref.delete().catch(err => console.warn(`Could not drop queued email ${id}:`, err.message));
    await logEmailAttempt({ to: toText, subject: entry.subject, kind: entry.kind || "", outboxId: id, status: "cancelled", error: `Not sent: ${stale}.` });
    return { status: "cancelled", reason: stale };
  }
  const attempt = (Number(entry.attempts) || 1) + 1;
  try {
    await sendEmail({ to: entry.to, subject: entry.subject, html: entry.html, secret: resendSecretValue(), queue: entry.kind || "retry", outboxId: id, attempt, about: { orderId: entry.orderId || "" } });
  } catch (err) {
    const message = String(err?.message || err).slice(0, 1000);
    const at = new Date().toISOString();
    const retryAt = err?.permanent || isPermanentEmailError(message) ? null : nextRetryAt(attempt, Date.now());
    await ref.update({ attempts: attempt, lastError: message, lastAttemptAt: at, nextAttemptAt: retryAt, status: retryAt ? "pending" : "failed", leaseUntil: null, ...(retryAt ? {} : { gaveUpAt: at }) })
      .catch(updateErr => console.warn(`Could not update queued email ${id}:`, updateErr.message));
    await logEmailAttempt({ to: toText, subject: entry.subject, kind: entry.kind || "", outboxId: id, attempt,
      status: retryAt ? "queued" : "failed", retryAt,
      error: retryAt ? `Try ${attempt} of ${MAX_ATTEMPTS} failed: ${message} Trying again automatically.` : `Gave up after ${attempt} tries: ${message}` });
    return { status: retryAt ? "queued" : "failed", error: message, retryAt };
  }
  // Delivered. Nothing below may send it again: mark it done before removing it, and never fall
  // back into the retry branch if a bookkeeping write fails.
  const at = new Date().toISOString();
  await ref.update({ status: "sent", nextAttemptAt: null, leaseUntil: null, sentAt: at })
    .catch(err => console.warn(`Could not mark queued email ${id} sent:`, err.message));
  await ref.delete().catch(err => console.warn(`Could not remove sent email ${id} from the queue:`, err.message));
  if (entry.claimId) await db.collection("email-claims").doc(entry.claimId).set({ sentAt: at, queuedAs: null }, { merge: true }).catch(() => {});
  if (entry.giftCardId) {
    // Gift cards › Last emailed, as for a first-time send (emailGiftCard).
    try {
      const cardRef = db.collection("giftCards").doc(entry.giftCardId);
      const card = await cardRef.get();
      if (card.exists) await cardRef.update({ emailedAt: at, history: withHistory(card.data(), { type: "emailed", minor: 0, to: toText, at }), updatedAt: at });
    } catch (err) { console.warn(`Could not record gift card ${entry.giftCardId} as emailed:`, err.message); }
  }
  return { status: "sent" };
}

// "" when a queued email still fits, else why it no longer does.
async function queuedEmailStale(entry) {
  if (entry.orderId) {
    const order = await db.collection("orders").doc(entry.orderId).get();
    const reason = staleOrderEmailReason(entry.kind, order.exists ? order.data() : null);
    if (reason) return reason;
  }
  if (entry.giftCardId) {
    const card = await db.collection("giftCards").doc(entry.giftCardId).get();
    if (!card.exists) return "the gift card no longer exists";
    if (card.data().enabled === false) return "the gift card was disabled since";
  }
  if (entry.bookingId) {
    const booking = await db.collection("bookings").doc(entry.bookingId).get();
    return staleBookingEmailReason(entry.bookingStart, booking.exists ? booking.data() : null, Date.now());
  }
  return "";
}

// Every 15 minutes (from unpaidPaymentSweep): send due queued emails, then drop old delivery
// rows and given-up queue entries so personal data isn't kept forever.
// `budgetMs` caps the sending so a backlog can never run the sweep out of time; the rest wait.
async function runEmailOutbox(now = Date.now(), { budgetMs = 30000 } = {}) {
  const started = Date.now();
  const due = await db.collection("emailOutbox").where("nextAttemptAt", "<=", new Date(now).toISOString())
    .orderBy("nextAttemptAt").limit(25).get();
  let sent = 0;
  for (const doc of due.docs) {
    if (Date.now() - started > budgetMs) break;
    const result = await sendQueuedEmail(doc.id).catch(err => ({ status: "error", error: err.message }));
    if (result.status === "sent") sent += 1;
  }
  const prune = async (collection, field, before, max) => {
    const old = await db.collection(collection).where(field, "<", before).limit(max).get();
    await Promise.all(old.docs.map(d => d.ref.delete()));
    return old.docs.length;
  };
  const prunedLog = await prune("emailLog", "at", daysAgoIso(LOG_RETENTION_DAYS, now), 300).catch(err => { console.warn("emailLog prune failed:", err.message); return 0; });
  const prunedOutbox = await prune("emailOutbox", "gaveUpAt", daysAgoIso(GAVE_UP_RETENTION_DAYS, now), 100).catch(err => { console.warn("emailOutbox prune failed:", err.message); return 0; });
  // Newsletter signups nobody confirmed within 30 days are strangers' addresses: drop them.
  // Only rows already past the cutoff are read (index: newsletter status + requestedAt), not every pending row each run.
  const prunedPending = await db.collection("newsletter").where("status", "==", "pending")
    .where("requestedAt", "<", daysAgoIso(30, now)).limit(300).get()
    .then(async snap => {
      await Promise.all(snap.docs.map(d => d.ref.delete()));
      return snap.docs.length;
    }).catch(err => { console.warn("pending newsletter prune failed:", err.message); return 0; });
  return { tried: due.docs.length, sent, prunedLog, prunedOutbox, prunedPending };
}

// ──────────────────────────────────────────────────────────────
// Shippo API Normalizers & Helpers
// ──────────────────────────────────────────────────────────────
const US_STATES = {
  "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA", "colorado": "CO", "connecticut": "CT", "delaware": "DE", "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY", "louisiana": "LA", "maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS", "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR", "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA", "washington": "WA", "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY"
};

const CA_PROVINCES = {
  "ontario": "ON", "quebec": "QC", "nova scotia": "NS", "new brunswick": "NB", "manitoba": "MB", "british columbia": "BC", "prince edward island": "PE", "saskatchewan": "SK", "alberta": "AB", "newfoundland and labrador": "NL", "newfoundland": "NL", "labrador": "NL", "northwest territories": "NT", "yukon": "YT", "nunavut": "NU"
};

// Country name or code -> ISO code. Unknown names give "" (never a guess: the
// old fallback turned every unrecognised country into "US", so French
// addresses were quoted as American and US-allowlisted live rates leaked abroad).
function getCountryCode(countryName) {
  const resolved = resolveCountry(countryName);
  if (resolved) return resolved.code;
  const clean = String(countryName || "").trim();
  return /^[a-z]{2}$/i.test(clean) ? clean.toUpperCase() : "";
}

function getStateCode(stateName) {
  const clean = (stateName || "").trim().toLowerCase();
  if (clean.length === 2) {
    return clean.toUpperCase();
  }
  return US_STATES[clean] || CA_PROVINCES[clean] || String(stateName || "").toUpperCase();
}

// Shippo "address_from": Settings › General › Location (street, city, province, postal code,
// country, phone). Blank fields stay blank (shopSettings.js), the country defaulting to Canada.
function originAddress(settings) {
  const origin = shopOrigin(settings);
  return { ...origin, state: getStateCode(origin.state), country: getCountryCode(origin.country) || shopCountry() };
}

// fetch() with a hard timeout so a slow/hung third party can never stall a
// request that sits on the checkout critical path. Resolves/rejects like fetch;
// aborts (and throws) after `ms` milliseconds.
async function fetchWithTimeout(url, options = {}, ms = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Timeout: a hung Shippo call must never hold a function open until it is killed. Label purchases
// are the one place an aborted request may still have been processed, so they stay "uncertain".
async function callShippo(endpoint, method, body, token, timeoutMs = 15000) {
  // A pasted key is "ShippoToken <key>"; a Colophon shop's connected account is a bearer token (shippoLink.js).
  const headers = { ...shippoAuthHeaders(token), "Content-Type": "application/json" };
  const res = await fetchWithTimeout(`https://api.goshippo.com/${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  }, timeoutMs);
  if (!res.ok) {
    const errorText = await res.text();
    const error = new Error(`Shippo API error: ${res.status} - ${errorText}`);
    error.shippoStatus = res.status;
    throw error;
  }
  return await res.json();
}

// `calculateShipping` now lives in ./orderMath (pure + unit-tested).

// Region-aware tax matching: prefer a rate whose region matches the
// destination state/province, otherwise fall back to the country-wide rate.
function matchTaxRate(rates, country, state) {
  const normalizeCountry = value => {
    const clean = String(value || '').trim().toLowerCase();
    if (clean === 'ca' || clean === 'canada') return 'ca';
    if (['us', 'usa', 'united states', 'united states of america'].includes(clean)) return 'us';
    return clean;
  };
  const c = normalizeCountry(country);
  const countryRates = (rates || []).filter(
    r => normalizeCountry(r.country) === c
  );
  if (countryRates.length === 0) return null;
  const stateCode = getStateCode(state || "");
  const regional = countryRates.find(r => {
    const region = (r.region || "").trim();
    return region && getStateCode(region) === stateCode;
  });
  return regional || countryRates.find(r => !r.region) || null;
}

// Loads a discount by code and enforces active / expiry / usage limits.
// Throws with a customer-readable message when the code cannot be used.
async function fetchValidDiscount(code) {
  // Pasted/autocorrected codes often carry spaces ("SUMMER25 ").
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) throw new Error("Invalid or expired discount code");
  // Discounts is switched off for this shop in the platform's control room.
  if (!(await shopHas(db, "discounts"))) throw new Error("This shop isn't taking discount codes right now");
  const snap = await db
    .collection("discounts")
    .where("code", "==", clean)
    .limit(10)
    .get();
  if (snap.empty) throw new Error("Invalid or expired discount code");
  // A code re-created for a new campaign can sit beside its expired/used-up predecessor:
  // use whichever copy is usable, and only report a problem when none is.
  let firstProblem = null;
  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    // An automatic offer is never redeemed by typing a code (even one left over from before).
    if (data.method === "automatic") continue;
    const problem = discountProblem(data);
    if (!problem) return { id: docSnap.id, ...data };
    firstProblem = firstProblem || problem;
  }
  throw new Error(firstProblem || "Invalid or expired discount code");
}

function discountProblem(data) {
  const isActive = data.isActive ?? data.active ?? true;
  if (!isActive) return "This code is not currently active";
  const dateState = discountDateState(data);
  if (dateState === "not_started") return "This code is not active yet";
  if (dateState === "expired") return "This code has expired";
  if (data.usageLimit && (data.usageCount || 0) >= data.usageLimit) return "This code has reached its usage limit";
  return null;
}

// "One use per customer" and the code's usage limit, on the trusted server path. A customer is the
// mailbox behind the address (name+2@gmail.com and n.ame@gmail.com are name@gmail.com), and a use is
// held from the moment an order that used the code is paid, waiting for a manual payment, or has a
// card/PayPal payment under way (functions/discountClaims.js) — so two tabs, or a crowd checking out at
// once, cannot all get a "first 50 customers" price before the first of them has paid.
async function assertDiscountNotUsedByCustomer(discount, email, orderId = "") {
  // The welcome offer is for a first order (welcomeOfferJobs.js): one bought since the code was sent ends it.
  if (discount.madeFor === "welcome" && await boughtBefore(db, email, orderId)) throw new Error("This code is for a first order.");
  const limited = Number(discount.usageLimit) > 0;
  if (!discount.onePerCustomer && !limited) return;
  const normalized = String(email || "").trim().toLowerCase();
  if (discount.onePerCustomer && !normalized) throw new Error("Enter your email address to use this code.");
  const identity = emailIdentity(normalized);
  const snap = await db.collection("orders")
    .where("appliedDiscount.id", "==", discount.id)
    .where("paymentStatus", "in", ["paid", "pending", "unpaid"])
    .limit(1000)
    .get();
  const rows = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  if (discount.onePerCustomer) {
    const mine = rows.filter(row => row.id !== orderId && emailIdentity(row.customer?.email) === identity);
    if (mine.some(row => row.paymentStatus === "paid" || openClaims([row], { orderId }).some(claim => claim.paymentStatus === "pending"))) {
      throw new Error("You have already used this code.");
    }
  }
  if (limited && limitReached(discount, openClaims(rows, { orderId }), identity)) throw new Error("This code has reached its usage limit");
}

// Enforce customer targeting on the trusted server path. Client validation is
// only an early UX hint and must never authorize a restricted promotion.
function validateDiscountCustomer(discount, email) {
  const normalized = String(email || "").trim().toLowerCase();
  const emails = String(discount.allowedCustomerEmails || "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
  const domainsListed = String(discount.allowedEmailDomains || "").split(",").some(v => v.trim().replace(/^[@.]+/, ""));
  if ((emails.length || domainsListed) && !normalized) throw new Error("Enter your email address to use this code.");
  if (emails.length && !emails.includes(normalized)) throw new Error("This code is restricted to selected customers.");
  // The same rule checkout shows before paying (shared/discountMath emailDomainAllowed).
  if (!emailDomainAllowed(normalized, discount.allowedEmailDomains)) throw new Error("This code is restricted to selected email domains.");
}

// Exchange rates (functions/exchangeRates.js): checkout charges the saved daily copy in settings/exchangeRates,
// the same numbers the storefront shows. The scheduled job below refreshes it.
// Every rate is from the shop's own currency (shopConfig.currency: CAD, or USD for a shop that sells in US dollars).
const { chargeRate, fallbackRatesFor, createRateReader, refreshStoredRates } = require("./exchangeRates");
const getExchangeRates = createRateReader({ db, base: () => shopConfig.currency });
// What a live carrier quote is priced in (checkoutRate.js rateAmount): the shop's currency and the day's rates from it.
// A failed rate read leaves the rates out, so a quote already in the shop's currency still prices.
async function liveQuoteMoney() {
  return { currency: shopConfig.currency, rates: await getExchangeRates().catch(() => null) };
}
// The fixed last-resort rates, read for the shop the code is running for (never kept: one server runs every shop).
const FALLBACK_RATES = Object.freeze({
  get cad() { return fallbackRatesFor(shopConfig.currency).cad; },
  get usd() { return fallbackRatesFor(shopConfig.currency).usd; },
  get eur() { return fallbackRatesFor(shopConfig.currency).eur; },
  get gbp() { return fallbackRatesFor(shopConfig.currency).gbp; },
  get aud() { return fallbackRatesFor(shopConfig.currency).aud; },
});
// The currency a checkout is paid in: the one the shopper picked, else the shop's own.
function checkoutCurrencyOf(value) { return checkoutCurrencyIn(value, shopConfig.currency); }

exports.refreshExchangeRates = onSchedule({ schedule: "every 3 hours", name: "refreshExchangeRates", timeoutSeconds: 60 }, async () => {
  const saved = await refreshStoredRates({ db, base: shopConfig.currency });
  if (saved) console.log(`Exchange rates saved: 1 ${saved.base} = ${["cad", "usd", "eur", "gbp", "aud"].filter(code => saved[code] != null).map(code => `${saved[code]} ${code.toUpperCase()}`).join(", ")} (feed updated ${saved.providerUpdatedAt || "unknown"}).`);
  else console.warn("Exchange-rate refresh failed: the shop keeps its last saved rates.");
});

// ──────────────────────────────────────────────────────────────
// PayPal Orders API helpers
// ──────────────────────────────────────────────────────────────
function paypalBaseUrl(testMode) {
  return testMode ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
}

async function getPayPalConfig() {
  const settingsDoc = await db.collection("settings").doc("website").get();
  const settings = settingsDoc.data() || {};
  return {
    settings,
    testMode: Boolean(settings.payments?.testMode),
    // The Functions secrets stay the live fallback; Settings › Payments › PayPal (client ids) and the private
    // adminSecrets/paypal (client secrets) are read when the token is requested, once the order's mode is known.
    clientId: PAYPAL_CLIENT_ID.value(),
    clientSecret: PAYPAL_CLIENT_SECRET.value(),
    settingsPaypal: settings.payments?.paypal || {},
    privateSecrets: await readAdminSecret("paypal"),
  };
}

async function getPayPalAccessToken(config) {
  const creds = paypalCredentials({
    testMode: config.testMode, settingsPaypal: config.settingsPaypal, privateSecrets: config.privateSecrets,
    fallback: { clientId: config.clientId, clientSecret: config.clientSecret },
  });
  if (!creds.ok) throw new Error(creds.error);
  const response = await fetch(`${paypalBaseUrl(config.testMode)}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || "PayPal authentication failed.");
  return data.access_token;
}

async function paypalRequest(config, path, options = {}) {
  const accessToken = await getPayPalAccessToken(config);
  const response = await fetch(`${paypalBaseUrl(config.testMode)}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.details?.[0]?.description || data.message || "PayPal request failed.";
    throw new Error(detail);
  }
  return data;
}

// What the customer is told to expect, saved on the order for the thank-you page,
// tracking page and emails. `days` is a carrier number or a profile range ("3-7").
function shippingEstimateOf(days, terms) {
  const cleanDays = days === undefined || days === null || days === "" ? "" : String(days).trim().slice(0, 20);
  const cleanTerms = String(terms || "").trim().slice(0, 200);
  return cleanDays || cleanTerms ? { days: cleanDays, terms: cleanTerms } : null;
}

// Server-authoritative shipping: quotes every configured rate for the cart and
// charges the one the customer selected (order.shippingMethod), else the
// cheapest. Profiles without zones keep the legacy flat calculation. Returns
// { cost, method } or throws when the destination can't be served.
// A bag with a perishable product (baked goods, plants) can't go by post (shared/shippingLimits).
const PERISHABLE_MESSAGE = "Some items in your bag are fresh, so they can't go by post. Choose pickup or local delivery.";

async function resolveShipping(items, order, profiles, freeShipping, settings, discountedPhysical, orderId = "", limits = NO_LIMITS) {
  const address = order.customer && order.customer.address;
  const selection = order.fulfillmentSelection;
  const physicalItems = items.filter(isPhysicalItem);
  if (selection && selection.method !== 'shipping') {
    const local = resolveLocalSelection(settings.localFulfillment, selection, address, discountedPhysical, physicalItems, freeShipping);
    // Pickup times (Bookings › Hours & rules › Pickup times): the chosen time is checked against the shop's hours and
    // what is taken, and kept on the order's fulfillment. A shop that doesn't ask for times gets nothing added.
    if (selection.method === 'pickup' && local.fulfillment) {
      const time = await bookingDesk.pickupCheck(selection, orderId);
      if (time.pickupAt) local.fulfillment = { ...local.fulfillment, pickupAt: time.pickupAt };
    }
    return local;
  }
  if (!physicalItems.length) {
    if (selection && selection.method !== 'shipping') throw new Error('That fulfillment option is unavailable for digital orders.');
    return { cost: 0, method: null, fulfillment: null };
  }
  if (selection && (selection.method !== 'shipping' || /^(pickup|local_delivery):/.test(String(selection.optionId || '')))) throw new Error('Choose an available fulfillment option.');
  if (limits.perishable) throw Object.assign(new Error(PERISHABLE_MESSAGE), { code: "perishable" });
  let liveRatesTried = false;
  if (address) {
    const configDoc = await SHIPPO_CONFIG_DOC().get();
    const config = configDoc.exists ? configDoc.data() || {} : {};
    const destinationCountry = getCountryCode(address.country);
    const enabledCountries = Array.isArray(config.dynamicRateCountries) ? config.dynamicRateCountries : [];
    if (config.dynamicRatesEnabled === true && enabledCountries.includes(destinationCountry)) {
      // A free-shipping code covers whichever live carrier rate the shopper picked;
      // the profile rates below never contain carrier names, so they can't match it.
      if (freeShipping) return { cost: 0, method: String(selection?.optionId || order.shippingMethod || '').slice(0, 200) || null };
      liveRatesTried = true;
      const shippoToken = await getShippoToken();
      // No usable live rates (no token, Shippo down, no carrier quotes, or the shopper
      // was shown profile rates instead): fall through to the profile/zone rates below,
      // exactly as checkout does in the browser. The charge is still priced here.
      const liveQuote = shippoToken ? await (async () => {
      const settingsDoc = await db.collection("settings").doc("website").get();
      const settings = settingsDoc.data() || {};
      const totalWeightG = physicalItems.reduce((sum, item) => {
        const grams = Number(item.weightGrams);
        return sum + ((Number.isFinite(grams) && grams > 0 ? grams : FALLBACK_COPY_GRAMS) * (item.quantity || 1));
      }, 0);
      const shipment = await callShippo("shipments/", "POST", {
        address_from: originAddress(settings),
        address_to: {
          name: order.customer?.name || "Customer",
          street1: address.street,
        street2: address.unit || "",
          city: address.city,
          state: getStateCode(address.state),
          zip: address.zip,
          country: destinationCountry,
        },
        parcels: [{ length: "10", width: "8", height: "2", distance_unit: "in", weight: parcelGrams(totalWeightG), mass_unit: "g" }],
        async: false,
      }, shippoToken);
      const quoteMoney = await liveQuoteMoney();
      // Ground-only products (perfume, batteries) never take a service that flies (shared/shippingLimits).
      const carrierQuotes = carrierRatesFor((shipment.rates || []).filter(Boolean).map(rate => ({
        name: `${rate.provider || ""} ${rate.servicelevel?.name || rate.servicelevel?.token || "Shipping"}`.trim(),
        // Same extra the shopper was shown (getShippoRates), so the charge matches the quote.
        price: withLiveRateExtra(rateAmount(rate, quoteMoney), liveRateExtra(config)),
        estimate: shippingEstimateOf(rate.estimated_days, rate.duration_terms),
      })), limits).filter(rate => Number.isFinite(rate.price)).sort((a, b) => a.price - b.price);
      if (!carrierQuotes.length) return null;
      const selectedCarrier = selection?.optionId || order.shippingMethod;
      const pickedCarrier = selection ? carrierQuotes.find(quote => quote.name === selectedCarrier) : pickQuote(carrierQuotes, selectedCarrier);
      if (!pickedCarrier) throw Object.assign(new Error("That live carrier rate is no longer available. Please review the shipping options and try again."), { code: "shipping_rates_changed" });
      // Older checkouts send only a service name. The displayed price is a comparison
      // only, never the source of the charge.
      if (selection?.livePriceCents !== undefined && selection.livePriceCents !== Math.round(pickedCarrier.price * 100)) {
        throw Object.assign(new Error("The carrier changed the shipping price. Please review the shipping options and try again."), { code: "shipping_rates_changed" });
      }
      return { cost: pickedCarrier.price, method: pickedCarrier.name, estimate: pickedCarrier.estimate };
      })().catch(err => {
        if (err.code === "shipping_rates_changed") throw err;
        console.warn("Live carrier rates unavailable, using profile rates:", err.message);
        return null;
      }) : null;
      if (liveQuote) return liveQuote;
    }
  }
  const hasZones = profiles.some((p) => Array.isArray(p.zones) && p.zones.length);
  // The shopper picked a carrier rate but the carrier couldn't be reached (or returned nothing): say so,
  // instead of claiming the shop doesn't ship there.
  const carrierUnavailable = () => new Error("Live carrier shipping rates are temporarily unavailable. Please try again in a few minutes.");
  // A profile sharing the carrier's name cannot replace an explicitly quoted live service.
  if (selection?.livePriceCents !== undefined) throw Object.assign(carrierUnavailable(), { code: "shipping_rates_changed" });
  if (!hasZones) {
    if (selection) {
      const choices = quoteShipping(physicalItems, address, profiles, { freeAll: !!freeShipping }).filter(quote => quote.type !== 'pickup');
      const chosen = choices.find(quote => quote.id === selection.optionId || quote.name === selection.optionId);
      if (!chosen && liveRatesTried) throw carrierUnavailable();
      if (!chosen) throw new Error('That shipping rate is no longer available. Please review the options and try again.');
      return { cost: chosen.price, method: chosen.name, estimate: shippingEstimateOf(chosen.deliveryDays) };
    }
    return { cost: freeShipping ? 0 : calculateShipping(physicalItems, address, profiles), method: order.shippingMethod || null };
  }
  const quotes = quoteShipping(physicalItems, address, profiles, { freeAll: !!freeShipping }).filter(quote => quote.type !== 'pickup');
  const selectedRate = selection?.optionId || order.shippingMethod;
  const picked = selection ? quotes.find(quote => quote.id === selectedRate || quote.name === selectedRate) : pickQuote(quotes, selectedRate);
  if (!picked && selection && liveRatesTried) throw carrierUnavailable();
  if (!picked) {
    throw new Error(`We don't currently ship these items to ${(address && address.country) || "that destination"}. Please contact us for a custom quote.`);
  }
  return { cost: picked.price, method: picked.name, estimate: shippingEstimateOf(picked.deliveryDays) };
}

// Mirrors taxCollectionOn in src/app/features/site/taxRate.ts (missing = on).
function taxCollectionOn(settings) {
  return settings?.taxes?.collect !== false;
}

// The shop's settings with a US state's rate made up to the full rate where the order is taxed (the buyer's street
// address, the pickup place, or the shop's own address in a state that taxes at the seller's): the books' lines and the
// returns by state stay the same. Unchanged outside the US, when collecting is off and when no source covers the place.
async function withLocalTax(settings, order, fulfillment) {
  if (!taxCollectionOn(settings) || !(settings.taxes?.rates || []).some(rate => rate?.auto)) return settings;
  const given = order.customer?.address || {};
  const buyer = fulfillment?.method === "pickup" && fulfillment.address ? fulfillment.address : (Object.keys(given).length ? given : order.customer?.billingAddress || {});
  const local = await usLocalRates.rateFor(buyer, settings.location || null);
  if (!local) return settings;
  return { ...settings, taxes: { ...settings.taxes, rates: ratesWithLocal(settings.taxes.rates, usLocalRates.usStateCode(buyer.state), local) } };
}

async function handleLocalTaxRate(req, res) {
  // Checkout's tax for a US address: the full rate (state, county, city, districts) the server will charge, so the
  // total shown is the total paid. Only the place and the rate go back; nothing is stored.
  if (!(await hitLimit(db, "localtax", req, LIMITS.localTax))) {
    res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
    return;
  }
  const pick = (value) => String(value ?? "").slice(0, 120);
  const address = req.body?.address || {};
  const buyer = { street: pick(address.street || address.line1), city: pick(address.city), state: pick(address.state), zip: pick(address.zip || address.postalCode), country: pick(address.country) };
  try {
    const settings = (await db.collection("settings").doc("website").get()).data() || {};
    const local = taxCollectionOn(settings) ? await usLocalRates.rateFor(buyer, settings.location || null) : null;
    res.status(200).json({ local: local ? { rate: local.rate, parts: local.parts, how: local.how } : null });
  } catch (err) {
    console.error("localTaxRate failed:", err);
    res.status(200).json({ local: null });
  }
}

// Returns the tax charged and its split by each rate's name in the books (`taxLines`, cents; src/shared/taxBooks.ts), plus
// the "Why this tax?" lines (`taxWhy`, src/shared/taxShipping.ts). `shipping` is the order's shipping charge: a shop that
// answered the Sales tax questions taxes it where the place's rule says so (plan step 2).
function authoritativeTax(items, discountAmount, discount, booksById, settings, order, fulfillment, shipping = 0) {
  // Settings › Sales tax answered "Not yet" (or the old "Collect sales tax" off): no tax on any order.
  if (!taxCollectionOn(settings)) return { tax: 0, taxLines: [], taxWhy: [] };
  const rates = settings.taxes?.rates || [];
  const discountedPhysical = discountedPhysicalSubtotal(items, discountAmount, discount, booksById);
  const taxableTotal = Math.max(0, items.reduce((sum, item) => sum + item.price * item.quantity, 0) - discountAmount);
  const address = order.customer?.address || {};
  const charged = (parts, shipParts = []) => ({
    tax: [...parts, ...shipParts].reduce((sum, part) => sum + part.amount, 0),
    taxLines: taxLinesFor([...parts, ...shipParts]),
    taxWhy: taxWhyLines(parts, shipParts, taxBookName),
  });
  // Each line's share after the discount comes off the lines it covers (a books-only code lowers only the books' tax).
  const afterDiscount = discountedLineValues(items, discountAmount, discount, id => booksById[id]);
  // Books › edit › Charge sales tax off: that product's share (after the discount) is taken out of the taxed amount.
  const taxed = item => chargesTax(booksById[item.id]);
  const lineKinds = lines => lines.map(item => ({ kind: productKind(booksById[item.id]), group: productTaxGroup(booksById[item.id]), value: taxed(item) ? afterDiscount[items.indexOf(item)] : 0 }));
  const untaxedOf = lines => untaxedValue(lines, items, afterDiscount, taxed);
  if (fulfillment?.method === 'pickup') {
    const pickup = fulfillment.address;
    // Pickup limited to an area collects the shopper's address instead of a separate billing location.
    const given = order.customer?.billingAddress;
    const billing = given?.country && given?.state ? given : order.customer?.address;
    if (!billing || !billing.country || !billing.state) throw new Error('Billing country and province or state are required for pickup.');
    // Plan 12.2: a rate listing product kinds taxes only those; with none listed this is the plain pair of rates.
    return charged([
      ...taxPartsByKind(lineKinds(items.filter(isPhysicalItem)), Math.max(0, discountedPhysical - untaxedOf(items.filter(isPhysicalItem))), rates, set => matchTaxRate(set, pickup.country, pickup.state)),
      ...taxPartsByKind(lineKinds(items.filter(item => !isPhysicalItem(item))), Math.max(0, taxableTotal - discountedPhysical - untaxedOf(items.filter(item => !isPhysicalItem(item)))), rates, set => matchTaxRate(set, billing.country, billing.state)),
    ]);
  }
  const basis = Object.keys(address).length ? address : order.customer?.billingAddress || {};
  if (!basis.country) throw new Error('Destination country is required for tax.');
  const parts = taxPartsByKind(lineKinds(items), Math.max(0, taxableTotal - untaxedOf(items)), rates, set => matchTaxRate(set, basis.country, basis.state));
  // Not silent: a country with rates but none for this province is flagged in Ready to sell.
  if (parts.some(part => !part.rate) && taxableTotal > 0 && rates.length) console.warn(`No tax rate matches ${basis.country}/${basis.state || "-"}; charging no tax.`);
  return charged(parts, shippingTaxParts(parts, Number(shipping) || 0, settings.taxes?.setup, basis.country, basis.state));
}

function itemWeightGrams(book, variant) {
  return parseWeightGrams(variant && variant.weight) ?? parseWeightGrams(book.weight);
}
function catalogFormat(book, variant) {
  if (variant?.format) return variant.format;
  if (/digital|ebook|e-book|epub|pdf|audiobook|paperback|hardcover|hardback|softcover/i.test(String(variant?.name || ''))) return variant.name;
  return book.format || '';
}
function catalogDigital(book, variant) {
  // A gift card is emailed, never shipped.
  if (isGiftCardProduct(book)) return true;
  return variant?.digital === true || variant?.isDigital === true || (!variant && (book.digital === true || book.isDigital === true));
}

// One line's pre-order state from several catalog books (a box set and its parts): on pre-order
// when any is; the release date is the latest, and "date to be announced" when any has none.
function combinedPreorder(books) {
  const lines = books.filter(Boolean).map(b => preorderLine(b)).filter(line => line.preorder);
  if (!lines.length) return { preorder: false, releaseDate: null };
  if (lines.some(line => !line.releaseDate)) return { preorder: true, releaseDate: null };
  return { preorder: true, releaseDate: lines.map(line => line.releaseDate).sort().at(-1) };
}

// A checkout refusal the shopper can act on (sold out, discount refused…): answered with 400.
class PricingError extends Error {
  constructor(message, code) {
    super(message);
    this.status = 400;
    if (code) this.code = code;
  }
}

// Active automatic discounts (Discounts › Automatic): no code, applied by checkout itself.
async function loadAutomaticDiscounts() {
  if (!(await shopHas(db, "discounts"))) return [];
  const setsOn = await shopHas(db, "pickthree");
  const snap = await db.collection("discounts").where("method", "==", "automatic").limit(50).get();
  return snap.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() })).filter(discount => !discountProblem(discount) && (setsOn || discount.type !== "set"));
}

// The public "automaticDiscounts" answer only: shared by every caller of one shop on this instance for 30 s (kept
// per shop, so a shop never answers with another shop's offers). Pricing an order always calls
// loadAutomaticDiscounts() fresh.
const automaticDiscountsCache = perShop(() => ({ at: 0, promise: null }));
function cachedAutomaticDiscounts(now = Date.now()) {
  const cache = automaticDiscountsCache;
  if (!cache.promise || now - cache.at > 30_000) {
    const promise = loadAutomaticDiscounts();
    const forget = () => { if (cache.promise === promise) { cache.at = 0; cache.promise = null; } };
    cache.at = now;
    cache.promise = promise;
    // The catch runs in the same shop as this call (shopScope keeps the shop across awaits).
    promise.catch(forget);
  }
  return cache.promise;
}

// Prices an order from the live catalog for every checkout path (card, PayPal, manual, free).
// Nothing the browser sends decides a price: books, editions, add-ons, box-set parts, the
// discount (a code, else the best automatic offer, including a free gift), shipping, tax and
// gift-card amounts are all worked out here. Throws PricingError for a shopper-fixable problem.
// An order the owner made with a payment link (paymentLinks.js, plan 21.1) pays the agreed prices and shipping instead,
// with no discount on top; `paymentLink` is the draft record while the link is being made.
/** Where the buyer of downloads is, read the way the tax reads it (authoritativeTax). */
function digitalBuyerCountry(order) {
  const billing = order.customer?.billingAddress?.country;
  const delivery = order.customer?.address?.country;
  return order.fulfillmentSelection?.method === "pickup" ? (billing || delivery) : (delivery || billing);
}

// A tip asked for at checkout (Donations & tips, giving.js), in cents of the shop's currency: nothing, or whole cents in
// bounds while the shop takes tips. Never on a payment link or a trade invoice. Never taxed or discounted.
async function checkoutTipFor(order, { link }) {
  const asked = order.tipMinor;
  if (asked === undefined || asked === null || asked === 0) return 0;
  // A payment link is an order the shop made: its total is the owner's, so nothing is added to it.
  if (link) throw new PricingError("A tip can't be added to this order. Please remove it and try again.", "tip_rejected");
  const problem = checkoutTipProblem(asked);
  if (problem === "tipTooSmall") throw new PricingError(`The lowest tip is ${shopSign()}${(MIN_TIP_MINOR / 100).toFixed(2)}.`, "tip_rejected");
  if (problem === "tipTooBig") throw new PricingError(`The highest tip is ${shopSign()}${(MAX_TIP_MINOR / 100).toFixed(2)}.`, "tip_rejected");
  if (problem) throw new PricingError("Check the tip amount and try again.", "tip_rejected");
  if (!(await givingDesk.tipsTaken())) throw new PricingError("This shop isn't taking tips right now. Please remove the tip and try again.", "tip_rejected");
  return asked;
}

/** Sold out while the shopper was paying: say what to do next rather than "only 0 left". */
const soldOut = name => `${name} has just sold out. Take it out of your bag to carry on.`;

async function priceOrder(order, { orderId = "", settings: knownSettings = null, paymentLink: draftLink = null, repeatOk = false, currency = "" } = {}) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(order.customer?.email || "").trim())) {
    throw new PricingError("Check the email address: it doesn't look complete.");
  }
  // Prices by country (shared/countryPrices): a shopper paying in a currency the owner priced for is charged those
  // prices. Every product is read through `getBook`, so the switch is looked up once, before the first one.
  let countryRate = 0, countrySettings = null;
  const loadCountryPrices = async () => {
    if (!currency || currency === shopConfig.currency.toLowerCase()) return;
    const found = knownSettings || (await db.collection("settings").doc("website").get()).data() || {};
    if (!extraOn(found, "countries")) return;
    countrySettings = found;
    countryRate = chargeRate(await getExchangeRates(), FALLBACK_RATES, currency);
  };
  const booksById = {};
  const getBook = async id => {
    if (typeof id !== "string" || !id || id.includes("/")) return null;
    if (!(id in booksById)) {
      const snap = await db.collection("books").doc(id).get();
      booksById[id] = snap.exists ? (countrySettings ? priceBookFor(snap.data(), id, countrySettings, currency, countryRate, shopConfig.currency) : snap.data()) : null;
    }
    return booksById[id];
  };
  const items = [];
  const link = draftLink || await paymentLinkFor(db, orderId, order);
  if (link && linkProblem(link)) throw new PricingError(LINK_MESSAGES[linkProblem(link)], "payment_link_closed");
  // A payment link is the owner's own deal at the prices on it.
  if (!link) await loadCountryPrices();
  // Items added to a paid order (plan 24.6) can't be paid for once that order is cancelled or refunded.
  if (link && !draftLink && order.shipsWith) {
    const parent = typeof order.shipsWith === "string" && order.shipsWith && !order.shipsWith.includes("/") ? await db.collection("orders").doc(order.shipsWith).get() : null;
    if (addOnParentClosed(parent?.exists ? parent.data() : null)) throw new PricingError(LINK_MESSAGES.parentClosed, "payment_link_closed");
  }
  // An order claimed by an approved stockist (stockists.js) pays the wholesale price where a product has one. The registry
  // is read again on every pricing, so a stockist who is paused after claiming pays the shop's price.
  const stockist = link ? null : await loadStockist(db, order.stockistId);
  const wholesaleCache = new Map();
  // The shop-wide trade saving, the quantity steps and the smallest order (tradeDesk.js, shared/tradeRules).
  const trade = stockist ? await tradePricer(db, stockist, order, orderId, id => privateWholesale(db, id, wholesaleCache)) : null;
  // An order claimed by a member (Memberships M2a, handleMembershipPricing) pays the plan's member price on each product
  // at the shop's price. The membership and its plan are read again here every time, so it counts only while it lasts.
  const member = link || !order.memberId ? null : await membershipDesk.priceFor(order.memberId, await shopTestMode());
  // Types that need a check (alcohol, supplements, CBD; shared/typeApproval): read the control room's answers once, only
  // when the bag holds one, and refuse a product whose type this shop isn't cleared to sell.
  let approvals;
  const approvalsNow = async () => (approvals ??= (await db.collection("platform").doc("approvals").get()).data() || {});
  let takenDown;
  const takenDownNow = async () => (takenDown ??= (await db.collection("platform").doc("takenDown").get()).data() || {});
  // Limit per order (products round two, step 14): the most of a product, or of one size, in a single order. Lines for
  // the same product add up. Payment links the owner makes and stockist orders are the owner's own call.
  if (!link && !stockist) {
    const lines = (order.items || []).filter(i => i && i.promoGift !== true && typeof i.id === "string")
      .map(i => ({ id: i.id, variantId: i.variantId || null, quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))) }));
    for (const line of lines) await getBook(line.id);
    const hit = orderLimitProblem(lines, id => booksById[id]);
    if (hit) {
      const book = booksById[hit.id] || {};
      const variant = hit.variantId ? (book.variants || []).find(v => v.id === hit.variantId) : null;
      throw new PricingError(`You can buy up to ${hit.limit} of "${book.title || "this product"}${variant?.name ? ` (${variant.name})` : ""}" in one order. Please lower the number in your bag.`, "order_limit");
    }
  }
  let shopExtras = null;
  for (const requested of order.items || []) {
    // A free gift is never taken from the browser: it is re-added below when the order earns it.
    if (!requested || requested.promoGift === true) continue;
    const label = requested.title || requested.id;
    const book = await getBook(requested.id);
    if (!book) throw new PricingError(`Book ${label} not found in library catalog.`);
    // Early access (earlyAccess.js): a guest may buy a product that is still Coming soon, on this line alone.
    let earlyGuest = "";
    if (!link && requested.earlyPass && stillComingSoon(book)) {
      const pieces = (order.items || []).filter(i => i && i.id === requested.id).reduce((n, i) => n + Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))), 0);
      const early = await earlyAccess.checkLine(db, { key: marketingUnsubscribeKey, bookId: requested.id, book, pass: requested.earlyPass, email: order.customer.email, pieces, optOutId });
      if (early?.message) throw new PricingError(early.message, early.code);
      earlyGuest = early?.guest || "";
    }
    const problem = purchaseProblem(earlyGuest ? { ...book, comingSoon: false } : book, requested.variantId);
    if (problem === "choose_edition") throw new PricingError(`Choose an edition of "${book.title || label}" before checking out.`);
    if (problem) throw new PricingError(`"${book.title || label}" is not available to buy right now. Please remove it from your bag.`);
    if (approvalTypeOf(book) && !mayPublish(book, await approvalsNow())) throw new PricingError(`"${book.title || label}" is not available to buy right now. Please remove it from your bag.`, "not_approved");
    const quantity = Math.max(1, Math.min(99, Math.floor(Number(requested.quantity) || 1)));
    // Sold by the metre or the gram: the quantity counts steps, and a line under the smallest amount is refused.
    const amountCheck = amountLine(book, quantity);
    if (!amountCheck.ok) throw new PricingError(amountCheck.message, "amount_too_small");
    const variant = requested.variantId ? (book.variants || []).find(v => v.id === requested.variantId) || null : null;
    if (requested.variantId && !variant) throw new PricingError(`Selected edition for "${book.title || label}" is no longer available.`);
    const parts = bundleComponents(book);
    const components = [];
    if (parts.length) {
      for (const part of parts) {
        // A set holding a product Colophon took down can't be sold either (an archived part alone is the owner's choice).
        if (takenDownOf(part.id, await takenDownNow())) throw new PricingError(`"${book.title || label}" is not available to buy right now. Please remove it from your bag.`);
        const partBook = await getBook(part.id);
        const partVariant = part.variantId ? (partBook?.variants || []).find(v => v.id === part.variantId) || null : null;
        if (!partBook || (part.variantId && !partVariant)) throw new PricingError(`"${book.title || label}" is not available to buy right now. Please remove it from your bag.`);
        components.push({ id: part.id, variantId: part.variantId, quantity: part.quantity, title: partBook.title || "", ...(partVariant?.name ? { variantName: partVariant.name } : {}) });
      }
      const sets = bundleAvailable(book, id => booksById[id] || undefined);
      if (sets < quantity) throw new PricingError(sets < 1 ? soldOut(book.title || label) : `Insufficient stock for ${book.title || label}. Only ${sets} left.`);
    } else if (book.trackInventory && !book.allowBackorder) {
      const available = variant ? Number(variant.stockLevel ?? variant.stock ?? 0) || 0 : Number(book.stockLevel || 0);
      if (available < quantity) throw new PricingError(available < 1 ? soldOut(`${book.title || label}${variant?.name ? ` (${variant.name})` : ""}`) : `Insufficient stock for ${book.title || label}${variant?.name ? ` (${variant.name})` : ""}. Only ${available} left.`);
    }
    const listPrice = catalogUnitPrice(book, variant);
    if (!Number.isFinite(listPrice) || listPrice < 0) throw new PricingError(`"${book.title || label}" is temporarily unavailable for purchase (pricing error).`);
    // Pay what you want (Digital D2): the buyer's own amount, at least the product's price and at most the highest.
    const basePrice = chosenUnitPrice(book, variant, listPrice, requested.chosenPrice);
    if (basePrice === null) throw new PricingError(`Choose an amount of at least ${listPrice.toFixed(2)} for "${book.title || label}".`, "pay_what_you_want");
    let picked;
    try {
      picked = addOnSelection(book, requested.addOns);
    } catch (err) {
      throw new PricingError(err.message);
    }
    const giftCard = isGiftCardProduct(book);
    let unitBase = basePrice;
    let wholesaleLine = false;
    let memberLine = false;
    if (stockist && !giftCard) {
      const wholesale = await trade.price({ id: requested.id, book, variant, basePrice });
      if (wholesale != null) { unitBase = wholesale; wholesaleLine = wholesale < basePrice; }
    }
    // The lower of the trade and member price wins; a price the shopper chose (pay what you want) stays theirs.
    if (member && !giftCard && basePrice === listPrice) {
      const memberPrice = memberUnitPrice(basePrice, member.percent);
      if (memberPrice < unitBase) { unitBase = memberPrice; wholesaleLine = false; memberLine = true; }
      // Free for members (Memberships M2b): a download the owner gives to members costs them nothing.
      if (memberFreeProduct(book, variant) && unitBase > 0) { unitBase = 0; wholesaleLine = false; memberLine = true; }
    }
    // Repeat deliveries (repeatOrders.js): the asked rhythm is checked against the product, and its saving is taken off
    // when that is the lowest price. Only the card form can keep a card for the next ones, so other ways to pay say so.
    let repeat = null;
    if (!link && requested.repeat) {
      // Repeat deliveries is an extra feature the owner switches on (shared/extraFeatures).
      shopExtras ??= (knownSettings || (await db.collection("settings").doc("website").get()).data() || {});
      const asked = repeatLine(requested.repeat, extraOn(shopExtras, "repeats") ? book : { title: book.title }, catalogDigital(book, variant));
      if (asked?.problem) throw new PricingError(asked.problem, "repeat_gone");
      if (stockist) throw new PricingError(`Trade orders can't be sent on repeat. Choose "Just this once" for "${book.title || label}".`, "repeat_gone");
      if (!repeatOk) throw new PricingError("Repeat deliveries are paid by card, so we can charge the next ones. Please pay by card, without a gift card for the whole order.", "repeat_needs_card");
      const repeatPrice = repeatUnitPrice(basePrice, asked.percentOff);
      if (repeatPrice < unitBase) { unitBase = repeatPrice; memberLine = false; }
      repeat = { every: asked.every, listPrice: Math.round((basePrice + picked.price) * 100) / 100 };
    }
    if (giftCard && !(basePrice > 0)) throw new PricingError(`"${book.title || label}" is not available to buy right now. Please remove it from your bag.`);
    let giftCardInfo = null;
    if (giftCard) {
      try {
        giftCardInfo = giftCardDetails(requested.giftCardDetails);
      } catch (err) {
        throw new PricingError(err.message);
      }
    }
    // Only fields the browser may describe are kept; everything that prices or ships comes from the catalog.
    const { components: _c, promoGift: _p, giftCard: _g, giftCardDetails: _d, addOns: _a, bundle: _b, basePrice: _bp, wholesale: _w, memberPrice: _mp, chosenPrice: _cp, amount: _am, earlyGuest: _eg, repeat: _r, discountCents: _dc, ...rest } = requested;
    // Each part weighs what its chosen edition weighs (falling back to the book).
    const partWeights = components.map(part => {
      const partBook = booksById[part.id] || {};
      const partVariant = part.variantId ? (partBook.variants || []).find(v => v.id === part.variantId) || null : null;
      return itemWeightGrams(partBook, partVariant) ?? null;
    });
    const bundleWeight = components.length && partWeights.every(w => w != null) ? partWeights.reduce((sum, w, i) => sum + w * components[i].quantity, 0) : null;
    items.push({
      ...rest,
      // Names come from the catalog, never from the browser (they go into emails).
      title: book.title || requested.title || "",
      variantName: variant ? (variant.name || null) : null,
      quantity,
      price: unitPrice(unitBase + picked.price, book),
      ...(wholesaleLine ? { wholesale: true } : {}),
      ...(memberLine ? { memberPrice: true } : {}),
      ...(repeat ? { repeat } : {}),
      ...(earlyGuest ? { earlyGuest } : {}),
      ...(basePrice !== listPrice ? { chosenPrice: basePrice } : {}),
      ...(picked.addOns.length ? { basePrice: unitBase, addOns: picked.addOns } : {}),
      ...(components.length ? { bundle: true, components } : {}),
      ...(giftCard ? { giftCard: true, giftCardDetails: giftCardInfo } : {}),
      ...(amountCheck.amount ? { amount: amountCheck.amount } : {}),
      format: giftCard ? "Gift card" : catalogFormat(book, variant),
      digital: catalogDigital(book, variant),
      isDigital: catalogDigital(book, variant),
      shippingProfileId: book.shippingProfileId || null,
      weightGrams: itemWeightGrams(book, variant) ?? bundleWeight,
      // Pre-order state comes from the catalog at checkout (never from the browser). A box set
      // waits for the latest pre-order book inside it.
      ...combinedPreorder([book, ...components.map(part => booksById[part.id])]),
    });
  }
  if (!items.length) throw new PricingError("Order has no items.");
  const tradeShortfall = trade ? await trade.minimum(items.reduce((sum, i) => sum + (i.giftCard === true ? 0 : i.price * i.quantity), 0)) : null;
  if (tradeShortfall) throw new PricingError(`Trade orders start at ${shopSign()}${tradeShortfall.minimum.toFixed(2)}. Add ${shopSign()}${tradeShortfall.short.toFixed(2)} more to order.`, "trade_minimum");
  if (link && (items.some(item => item.giftCard === true) || !applyLinkPrices(items, link))) throw new PricingError(LINK_MESSAGES.changed, "payment_link_closed");

  // The plan is paused or closed (plan 6.7): every checkout path is priced here, so this stops them all, practice
  // orders too (their settings don't carry the plan).
  if (planPaused((await db.collection("platform").doc("status").get()).data())) {
    throw new PricingError("This shop is taking a short break, so it can't take orders right now. Please check back soon.", "shop_paused");
  }
  const settings = knownSettings || (await db.collection("settings").doc("website").get()).data() || {};
  // Settings › General › Store status › Maintenance: every checkout path is priced here, so this stops them all.
  if (checkoutClosed(settings)) throw new PricingError("The shop is paused for maintenance, so checkout is closed for now. Please try again soon.", "store_closed");
  // Gift cards is switched off for this shop: none are sold, and every card already bought is spent below as always.
  if (!link && items.some(item => item.giftCard === true) && !featureOn(settings, "giftcards")) {
    throw new PricingError("This shop isn't selling gift cards right now. Please remove it from your bag to check out.");
  }
  // Digital D1: downloads are sold only to buyers in the shop's chosen countries (Settings › General › Digital
  // downloads; Canada and the US to start), read where the tax reads it (authoritativeTax): the delivery address, else
  // the billing one (a download-only bag); for pickup, the billing one. A payment link is the owner's own deal.
  if (!link && items.some(item => item.giftCard !== true && !isPhysicalItem(item))
    && !digitalCountryAllowed(settings, resolveCountry(digitalBuyerCountry(order))?.code)) {
    throw new PricingError("Downloads from this shop can't be bought from your country yet. Please remove them from your bag to check out.", "digital_country");
  }
  const testMode = settings.payments?.testMode === true;
  const email = order.customer?.email;
  const discountable = discountableItems(items);

  // Discount: a code the shopper entered, else the best automatic offer. One per order.
  let discount = 0;
  let appliedDiscount = null;
  let verifiedDiscount = null;
  let freeShipping = false;
  const giftPrices = {};
  const giftLineFor = async offer => {
    const giftBook = await getBook(offer.giftBookId);
    const giftVariant = offer.giftVariantId ? (giftBook?.variants || []).find(v => v.id === offer.giftVariantId) || null : null;
    if (!giftBook || purchaseProblem(giftBook, offer.giftVariantId || null) || (offer.giftVariantId && !giftVariant)) return null;
    if (isGiftCardProduct(giftBook) || bundleComponents(giftBook).length) return null;
    if (giftBook.trackInventory && !giftBook.allowBackorder) {
      const inBag = items.filter(i => i.id === offer.giftBookId && (i.variantId || null) === (offer.giftVariantId || null)).reduce((sum, i) => sum + i.quantity, 0);
      const stock = giftVariant ? Number(giftVariant.stockLevel ?? giftVariant.stock ?? 0) || 0 : Number(giftBook.stockLevel || 0);
      if (stock < inBag + 1) return null;
    }
    const price = catalogUnitPrice(giftBook, giftVariant);
    if (!Number.isFinite(price) || price < 0) return null;
    return {
      id: offer.giftBookId, variantId: offer.giftVariantId || null, title: giftBook.title || "", variantName: giftVariant?.name || null,
      quantity: 1, price, promoGift: true, photoUrl: giftVariant?.photoUrl || giftBook.photos?.[0]?.url || "",
      format: catalogFormat(giftBook, giftVariant), digital: catalogDigital(giftBook, giftVariant), isDigital: catalogDigital(giftBook, giftVariant),
      shippingProfileId: giftBook.shippingProfileId || null, weightGrams: itemWeightGrams(giftBook, giftVariant), ...preorderLine(giftBook),
    };
  };
  const giftLines = {};
  const priceGift = async offer => {
    if (!(offer.id in giftLines)) giftLines[offer.id] = await giftLineFor(offer);
    giftPrices[offer.id] = giftLines[offer.id] ? giftLines[offer.id].price : NaN;
  };
  if (link) {
    // The agreed prices are the whole deal: no code or automatic offer on top.
  } else if (order.appliedDiscount?.code) {
    // Same "Discount code error:" prefix on every path, so checkout can drop the code and explain.
    try {
      const verified = expandDiscountCategories(await fetchValidDiscount(order.appliedDiscount.code), settings.design?.categories);
      verifiedDiscount = verified;
      validateDiscountCustomer(verified, email);
      await assertDiscountNotUsedByCustomer(verified, email, orderId);
      if (verified.type === "gift") await priceGift(verified);
      discount = discountAmountFor(verified, discountable, booksById, { giftPrice: giftPrices[verified.id] });
      freeShipping = verified.type === "freeship";
      appliedDiscount = { id: verified.id, code: verified.code, type: verified.type, value: verified.value ?? null };
    } catch (discountErr) {
      throw new PricingError(`Discount code error: ${discountErr.message}`, "discount_rejected");
    }
  } else {
    const offers = [];
    for (const rawOffer of await loadAutomaticDiscounts()) {
      // Category offers cover the storefront's category membership (aliases, sub-categories).
      const offer = expandDiscountCategories(rawOffer, settings.design?.categories);
      try {
        validateDiscountCustomer(offer, email);
        await assertDiscountNotUsedByCustomer(offer, email, orderId);
      } catch {
        continue;
      }
      if (offer.type === "gift") await priceGift(offer);
      offers.push(offer);
    }
    // Tell a friend (tellFriend.js): a new customer who came through a shared link gets the shop's saving.
    if (!link && !stockist && order.referralCode) {
      const friend = await friendOffer({ db, settings, code: order.referralCode, email, orderId, locale: order.locale });
      if (friend) offers.push(friend);
    }
    const best = pickAutomaticDiscount(offers, discountable, booksById, offer => giftPrices[offer.id]);
    if (best) {
      verifiedDiscount = best.discount;
      discount = best.amount;
      freeShipping = best.freeShipping;
      appliedDiscount = { id: best.discount.id, code: null, automatic: true, title: String(best.discount.title || "").slice(0, 120), type: best.discount.type, value: best.discount.value ?? null };
    }
  }
  if (verifiedDiscount?.type === "gift" && giftLines[verifiedDiscount.id]) items.push(giftLines[verifiedDiscount.id]);
  discount = Math.round(discount * 100) / 100;

  // Gift cards are paid at face value: no tax and no discount on them.
  const taxable = items.filter(item => item.giftCard !== true);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const profilesSnap = await db.collection("shipping-profiles").get();
  const profiles = profilesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  const discountedPhysical = discountedPhysicalSubtotal(taxable, discount, verifiedDiscount, booksById);
  let shipResult;
  try {
    // A payment link ships for the amount the owner set, or nothing when there is nothing to ship.
    shipResult = link
      ? { cost: link.shipping != null && items.some(isPhysicalItem) ? Math.round(Number(link.shipping) * 100) / 100 : 0, method: link.shipping != null && items.some(isPhysicalItem) ? "Shipping" : null, fulfillment: link.fulfillment || null }
      : await resolveShipping(items, order, profiles, freeShipping, settings, discountedPhysical, orderId, shipLimits(items.filter(isPhysicalItem).map(item => booksById[item.id])));
  } catch (err) {
    throw new PricingError(err.message, err.code === "shipping_rates_changed" || err.code === "perishable" || err.pickupTime ? err.code : undefined);
  }
  const shipping = shipResult.cost;
  let tax, taxLines, taxWhy;
  try {
    const taxSettings = await withLocalTax(settings, order, shipResult.fulfillment);
    ({ tax, taxLines, taxWhy } = authoritativeTax(taxable, discount, verifiedDiscount, booksById, taxSettings, order, shipResult.fulfillment, shipping));
  } catch (err) {
    throw new PricingError(err.message);
  }
  const tipMinor = await checkoutTipFor(order, { link });
  const tip = tipMinor / 100;
  const beforeGiftCards = subtotal - discount + shipping + tax + tip;
  // Each line keeps what the discount took off it (orderEdits.js worthOf): a code for some products lowers only theirs.
  if (discount > 0) discountByLine(taxable, discount, verifiedDiscount, id => booksById[id]).forEach((cents, index) => { if (cents > 0) taxable[index].discountCents = cents; });

  // Gift cards (checkout's "Gift card" box) pay what is left, except other gift cards in the bag.
  const giftCardLines = items.filter(item => item.giftCard === true).reduce((sum, item) => sum + item.price * item.quantity, 0);
  const coverableMinor = Math.max(0, Math.round((beforeGiftCards - giftCardLines) * 100));
  const codes = [...new Set((Array.isArray(order.giftCards) ? order.giftCards : []).map(card => normalizeGiftCardCode(card && card.code)).filter(Boolean))];
  if (codes.length > MAX_CARDS_PER_ORDER) throw new PricingError(`Use up to ${MAX_CARDS_PER_ORDER} gift cards on one order.`, "gift_card_rejected");
  const cardsAvailable = [];
  const nowMs = Date.now();
  const owner = holdOwner(order);
  let testCardUsed = false;
  for (const code of codes) {
    const id = giftCardId(code);
    const snap = await db.collection("giftCards").doc(id).get();
    const card = snap.exists ? snap.data() : null;
    const problem = giftCardProblem(card, { testMode });
    if (problem) throw new PricingError(`Gift card error: ${GIFT_CARD_MESSAGES[problem]}`, "gift_card_rejected");
    if (card.isTest === true) testCardUsed = true;
    cardsAvailable.push({ id, last4: last4(code), availableMinor: availableMinor(card, orderId, nowMs, owner) });
  }
  const redemptions = allocateGiftCards(cardsAvailable, coverableMinor).map(r => ({ ...r, last4: cardsAvailable.find(c => c.id === r.id).last4 }));
  const giftCardAmount = redemptions.reduce((sum, r) => sum + r.minor, 0) / 100;
  const total = Math.round((beforeGiftCards - giftCardAmount) * 100) / 100;
  return {
    items, booksById, settings, testMode, subtotal: countrySettings ? Math.round(subtotal * 100) / 100 : subtotal, discount, appliedDiscount, verifiedDiscount,
    shipping, shippingMethod: shipResult.method || null, shippingEstimate: shipResult.estimate || null, fulfillment: shipResult.fulfillment || null,
    tax, taxLines, taxWhy, tip, giftCardAmount, giftCardRedemptions: redemptions, total, testCardUsed,
    // Before rounding to the shop's own cent, so a price set for another country converts back to exactly itself.
    exactTotal: countrySettings ? beforeGiftCards - giftCardAmount : total,
  };
}

async function recalculateOrder(orderRef, order, checkoutCurrency, orderId = "") {
  const priced = await priceOrder(order, { orderId, currency: checkoutCurrency });
  const { items, subtotal, discount, appliedDiscount, shipping, tax, total, settings } = priced;
  const exchangeRate = chargeRate(await getExchangeRates(), FALLBACK_RATES, checkoutCurrency);
  const convertedTotal = Math.round(priced.exactTotal * exchangeRate * 100) / 100;
  const update = {
    items: items.map(({ shippingProfileId, ...item }) => item), subtotal, discount, appliedDiscount,
    shipping, tax, taxLines: priced.taxLines, taxWhy: priced.taxWhy || [], tip: priced.tip, total, checkoutCurrency: checkoutCurrency.toUpperCase(), exchangeRate,
    giftCardAmount: priced.giftCardAmount, giftCardRedemptions: priced.giftCardRedemptions,
    ...(priced.shippingMethod ? { shippingMethod: priced.shippingMethod } : {}),
    shippingEstimate: priced.shippingEstimate,
    fulfillment: priced.fulfillment,
    updatedAt: new Date().toISOString(),
  };
  await orderRef.update(update);
  return { ...update, convertedTotal, settings, testMode: priced.testMode, testCardUsed: priced.testCardUsed };
}

// A shopper who retries (switches card ↔ PayPal ↔ e-Transfer, or edits the bag) gets a new
// order; their own earlier unpaid attempt must not keep the last copy held against them for
// 30 minutes. The browser names that earlier order; it is released only when it is still
// unpaid and belongs to the same customer email.
// Returns { paidOrderId } when that earlier attempt already took (or is taking) the shopper's
// money: the caller refuses the new attempt (refusePreviousAttemptPaid) so nobody pays twice.
async function releaseSupersededAttempt(req, email, currentOrderId, currentItems = null) {
  const prevId = req.body?.previousOrderId;
  if (typeof prevId !== "string" || !prevId || prevId.includes("/") || prevId === currentOrderId) return {};
  try {
    const snap = await db.collection("orders").doc(prevId).get();
    if (!snap.exists) return {};
    const prev = snap.data();
    const same = String(prev.customer?.email || "").trim().toLowerCase() === String(email || "").trim().toLowerCase();
    if (!same) return {};
    // Paid, or a payment that may have gone through (webhook not here yet): keep its hold and
    // stop this retry, so the shopper isn't charged twice and the last copy isn't sold twice.
    // Only a repeat of the same purchase is a duplicate: a different bag is a new order, and the
    // earlier paid order's holds are left exactly as they are.
    const sameBag = currentItems == null || sameOrderLines(prev.items, currentItems);
    if (previousAttemptPaid(prev, null, null)) return sameBag ? { paidOrderId: prevId } : {};
    if (prev.paymentStatus !== "unpaid" || checkoutRefusal(prev)) return {};
    const intentId = String(prev.stripePaymentIntentId || ""), sessionId = String(prev.stripeCheckoutSessionId || "");
    if (isPaymentId(intentId) || isCheckoutId(sessionId)) {
      const account = await payments.clientForMode(prev.stripeMode === "test" ? "test" : "live", prev.stripeAccountId || null);
      const found = await payments.readAttempt(account, { intentId, sessionId });
      const intent = found.intent || null, session = found.session || null;
      if (previousAttemptPaid(prev, intent, session)) return sameBag ? { paidOrderId: prevId } : {};
      if (intent && !["requires_payment_method", "canceled"].includes(intent.status)) return {};
    }
    await releaseStock(db, prevId, prev.items || []);
    await releaseGiftCards(db, prevId, [...chargedRedemptions(prev), ...(prev.giftCardRedemptions || [])]);
  } catch (err) {
    console.warn(`Could not release superseded attempt ${prevId}:`, err.message);
  }
  return {};
}

// 409 for a retry whose earlier attempt already has the shopper's money. The browser opens that
// order's confirmation (Text & labels › Checkout › coPreviousPaid) instead of charging again.
function refusePreviousAttemptPaid(res, superseded) {
  if (!superseded?.paidOrderId) return false;
  res.status(409).json({ error: "Your earlier payment for this order already went through.", code: "previous_attempt_paid", previousOrderId: superseded.paidOrderId });
  return true;
}

// Holds the order's tracked stock, then its gift-card amounts, for the payment window.
// A gift card that can no longer cover its part gives the stock back and throws GiftCardError.
// A shopper starting checkout is held to the per-shopper caps (stockHolds HOLD_LIMITS, keyed by
// email and, with `req`, the connecting address); HoldLimitError is a StockHoldError ("hold_limit").
// The per-shopper caps the owner set in Settings › General › Checkout stock holds (defaults when unset).
async function loadHoldLimits() {
  try {
    return holdLimitsFrom((await db.collection("settings").doc("website").get()).data() || {});
  } catch (err) {
    console.warn("Could not read the stock-hold limits; using the defaults:", err.message);
    return holdLimitsFrom({});
  }
}

async function reserveCheckout(orderId, items, order, giftCardRedemptions, testMode, req = null) {
  // A payment link's quantities were set by the owner (plan 21.1), and an approved stockist (read again here) orders
  // wholesale quantities: the per-shopper hold caps apply to neither. Stock must still be there.
  // So were a repeat delivery's, on the shopper's first order.
  const agreed = ["payment_link", "repeat_delivery"].includes(order?.source);
  const trade = order?.stockistId && !agreed ? await loadStockist(db, order.stockistId) : null;
  await reserveStock(db, orderId, items, Date.now(), holdOwner(order), { limits: !agreed && !trade, ip: req ? clientIpOf(req) : "", holdLimits: await loadHoldLimits(), early: true });
  if (!(giftCardRedemptions || []).length) return;
  try {
    await reserveGiftCards(db, orderId, giftCardRedemptions, { testMode, owner: holdOwner(order) });
  } catch (err) {
    await releaseStock(db, orderId, items);
    throw err;
  }
}

async function reserveForConfirmedPayment(orderId, provider, paymentId) {
  const ref = db.collection("orders").doc(orderId);
  const snap = await ref.get();
  if (!snap.exists) return true;
  const order = snap.data();
  // A sandbox payment takes no stock, so it needs none, except on the platform's test shop (shopConfig.testShop) and for
  // a practice order (sandboxTakesStock), where it takes stock like a live one and so is checked like one: sold out
  // after its hold lapsed = not marked paid.
  const sandbox = order.paypalMode === "test" || order.stripeMode === "test";
  if (order.paymentStatus === "paid" || order.status === "cancelled" || order.isTest === true || (sandbox && !sandboxTakesStock(order, shopConfig.testShop))) return true;
  try {
    await reserveStock(db, orderId, order.items || [], Date.now(), holdOwner(order));
    return true;
  } catch (err) {
    if (!(err instanceof StockHoldError)) throw err;
    const at = new Date().toISOString();
    await ref.update({
      inventoryConflict: { provider, paymentId: paymentId || null, reason: err.code, at },
      activity: [...(order.activity || []), { type: "event", message: `${provider} confirmed payment, but stock was no longer available. The order was not marked paid or fulfilled; reconcile the captured payment and contact the customer.`, createdAt: at }],
      updatedAt: at,
    });
    return false;
  }
}

async function markOrderPaidFromPayPal(orderId, paypalData) {
  const initialOrder = await db.collection("orders").doc(orderId).get();
  if (initialOrder.exists && (initialOrder.data().paypalMode !== "test" || shopConfig.testShop)
      && !await reserveForConfirmedPayment(orderId, "PayPal", paypalData.captureId)) return false;
  const result = await settlePayment(orderId, {
    provider: "PayPal",
    message: "Payment completed (verified PayPal capture)",
    // PayPal sandbox capture: a rehearsal — test order, no stock, discount or revenue.
    sandbox: order => order.paypalMode === "test",
    receipt: {
      paypalCaptureId: paypalData.captureId || null,
      paypalPayerId: paypalData.payerId || null,
      paypalTransactionId: paypalData.transactionId || paypalData.captureId || null,
      paypalCaptureStatus: paypalData.captureStatus || "COMPLETED",
      paypalCapture: paypalData.capture || null,
    },
    verify: (order, at) => {
      if (order.paymentStatus === "paid") return { reason: "already-paid" };
      if (order.paypalOrderId !== paypalData.paypalOrderId) throw new Error("PayPal order does not match checkout order.");
      if (order.status === "cancelled") {
        if (order.paymentMismatch?.paidAfterCancel) return { reason: "cancelled" };
        return { reason: "cancelled", update: {
          paypalCaptureId: paypalData.captureId || null,
          paymentMismatch: { paidAfterCancel: true, provider: "paypal", captureId: paypalData.captureId || null, at },
          activity: [...(order.activity || []), { type: "event", message: "PayPal payment arrived after this order was cancelled. Not marked paid — refund it in PayPal.", createdAt: at }],
          updatedAt: at,
        } };
      }
      const amountCheck = paidAmountCheck(order, toMinor(paypalData.capture?.amount?.value), paypalData.capture?.amount?.currency_code);
      if (!amountCheck.ok) {
        console.error(`PayPal amount mismatch on order ${orderId}`, amountCheck);
        return { reason: "amount-mismatch", update: {
          paymentMismatch: { ...amountCheck, provider: "paypal", captureId: paypalData.captureId || null, at },
          activity: [...(order.activity || []), { type: "event", message: `PayPal capture did not match the order total (expected ${amountCheck.expected.minor} ${amountCheck.expected.currency}, got ${amountCheck.paid.minor} ${amountCheck.paid.currency}). Not marked paid — review in PayPal.`, createdAt: at }],
          updatedAt: at,
        } };
      }
      return null;
    },
  });
  if (result.reason === "missing") throw new Error("Order not found.");
  return result.paid || result.reason === "already-paid";
}

exports.createPayPalOrder = onBrowserRequest(
  // SHIPPO_API_TOKEN: live carrier rates are re-priced here; an undeclared secret reads as empty.
  { secrets: withPlatformKey([PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, SHIPPO_API_TOKEN, STRIPE_SECRET_KEY]) },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    if (!(await hitLimit(db, "paypal", req, LIMITS.paypal))) return res.status(429).json({ error: "Too many tries. Please wait a few minutes and try again." });
    try {
      const { orderId, currency: requestedCurrency, returnUrl } = req.body || {};
      if (!orderId) return res.status(400).json({ error: "Missing orderId" });
      const currency = checkoutCurrencyOf(requestedCurrency);
      if (!currency) return res.status(400).json({ error: "Unsupported currency." });
      const orderRef = db.collection("orders").doc(orderId);
      const orderDoc = await orderRef.get();
      if (!orderDoc.exists) return res.status(404).json({ error: "Order not found" });
      const order = orderDoc.data();
      if (!canViewOrder(order, { key: orderRequestKey(req), identity: await orderRequestIdentity(req) })) return res.status(403).json({ error: "access_required" });
      const refusal = checkoutRefusal(order);
      if (refusal === "paid") return res.status(409).json({ error: "Order is already paid" });
      if (refusal) return res.status(409).json({ error: "This order was cancelled. Please start a new order from your bag.", code: "order_closed" });
      // Before anything is re-priced or held: the shopper's earlier attempt may already be paid.
      if (refusePreviousAttemptPaid(res, await releaseSupersededAttempt(req, order.customer?.email, orderId, order.items))) return;
      let priced;
      try {
        priced = await recalculateOrder(orderRef, order, currency, orderId);
      } catch (pricingErr) {
        return res.status(400).json({ error: pricingErr.message, ...(pricingErr.code ? { code: pricingErr.code } : {}) });
      }
      if (!(priced.convertedTotal > 0)) return res.status(400).json({ error: "Your gift card covers this order. Review your bag and place the order again.", code: "nothing_to_charge" });
      const config = await getPayPalConfig();
      // Settings › Payments › PayPal checkout off: no new PayPal payment, even from a direct call (the page already hides
      // the button). Capture still works, so a shopper already on PayPal's page isn't stranded.
      if (config.settingsPaypal.connected !== true) return res.status(409).json({ error: "PayPal isn't available at this shop right now. Please choose another way to pay.", code: "paypal_off" });
      if (!config.testMode) {
        try {
          // Priced lines (with box-set parts), not the browser's lines.
          await reserveCheckout(orderId, priced.items, order, priced.giftCardRedemptions, config.testMode, req);
        } catch (holdErr) {
          if (holdErr instanceof StockHoldError) return res.status(409).json({ error: holdErr.message, code: holdErr.code });
          if (holdErr instanceof GiftCardError) return res.status(409).json({ error: holdErr.message, code: "gift_card_rejected" });
          throw holdErr;
        }
      }
      let checkoutBase = `${req.headers.origin || "http://localhost:5173"}/checkout`;
      if (typeof returnUrl === "string" && ALLOWED_ORIGINS.some(origin => returnUrl === origin || returnUrl.startsWith(`${origin}/`))) checkoutBase = returnUrl;
      const joiner = checkoutBase.includes("?") ? "&" : "?";
      const paypalOrder = await paypalRequest(config, "/v2/checkout/orders", {
        method: "POST",
        // The request id includes the amount: a retry with a new total must not get the old PayPal order back.
        headers: { "PayPal-Request-Id": paypalCreateRequestId(orderId, currency, priced.convertedTotal) },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [{
            reference_id: orderId,
            custom_id: orderId,
            invoice_id: orderId,
            amount: { currency_code: currency.toUpperCase(), value: priced.convertedTotal.toFixed(2) },
          }],
          payment_source: { paypal: { experience_context: {
            user_action: "PAY_NOW",
            return_url: `${checkoutBase}${joiner}paypal_return=true&order_id=${encodeURIComponent(orderId)}`,
            cancel_url: `${checkoutBase}${joiner}canceled=true&order_id=${encodeURIComponent(orderId)}`,
          } } },
        }),
      });
      const approvalUrl = paypalOrder.links?.find(link => link.rel === "payer-action" || link.rel === "approve")?.href;
      await orderRef.update({
        paymentMethod: "PayPal", paypalOrderId: paypalOrder.id, paypalOrderStatus: paypalOrder.status,
        paypalCurrency: currency.toUpperCase(),
        paypalMode: config.testMode ? "test" : "live",
        // Capture marks the order paid only for exactly this amount and currency.
        expectedAmountMinor: toMinor(priced.convertedTotal.toFixed(2)), expectedCurrency: currency,
        chargedGiftCards: priced.giftCardRedemptions,
        updatedAt: new Date().toISOString(),
      });
      // The amount PayPal will ask for, so checkout can show a changed total before sending the shopper there.
      res.json({ orderToken: paypalOrder.id, approvalUrl, amount: toMinor(priced.convertedTotal.toFixed(2)), currency: String(currency).toLowerCase() });
    } catch (err) {
      console.error("PayPal order creation failed:", err);
      res.status(500).json({ error: publicErrorMessage(err, "Something went wrong. Please try again.") });
    }
  }
);

exports.capturePayPalOrder = onBrowserRequest(
  { secrets: withPlatformKey([PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET]) },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    if (!(await hitLimit(db, "paypal", req, LIMITS.paypal))) return res.status(429).json({ error: "Too many tries. Please wait a few minutes and try again." });
    try {
      const { orderId, paypalOrderId } = req.body || {};
      if (!orderId || !paypalOrderId) return res.status(400).json({ error: "Missing order identifiers" });
      const orderDoc = await db.collection("orders").doc(orderId).get();
      if (!orderDoc.exists || orderDoc.data().paypalOrderId !== paypalOrderId) return res.status(400).json({ error: "PayPal order mismatch" });
      // The PayPal order id (checked above) is the proof here: it only reaches a browser through
      // PayPal's own approval redirect, which may land in a new tab without this tab's order key.
      // Capturing can only complete the shop's own order; it reveals nothing about it.
      if (orderDoc.data().paymentStatus === "paid") return res.json({ paid: true });
      // A cancelled or refunded order must not take the shopper's money.
      if (checkoutRefusal(orderDoc.data()) === "closed") return res.status(409).json({ error: "This order was cancelled. Your payment was not taken.", code: "order_closed" });
      if (!await reserveForConfirmedPayment(orderId, "PayPal", paypalOrderId)) return res.status(409).json({ error: "Stock is no longer available. Your payment was not taken.", code: "stock_unavailable" });
      const config = await getPayPalConfig();
      // Capture in the PayPal account the order was created in, even if the shop switched
      // sandbox/live while the shopper was approving (same rule as refunds).
      if (orderDoc.data().paypalMode === "test") config.testMode = true;
      else if (orderDoc.data().paypalMode === "live") config.testMode = false;
      const captured = await paypalRequest(config, `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
        // One id per PayPal order: a new PayPal order (new total, new attempt) gets its own capture.
        method: "POST", headers: { "PayPal-Request-Id": `capture-${orderId}-${paypalOrderId}` }, body: "{}",
      });
      const capture = captured.purchase_units?.[0]?.payments?.captures?.[0];
      if (captured.status !== "COMPLETED" || capture?.status !== "COMPLETED") throw new Error("PayPal capture has not completed.");
      const markedPaid = await markOrderPaidFromPayPal(orderId, {
        paypalOrderId, captureId: capture.id, transactionId: capture.id,
        payerId: captured.payer?.payer_id || null, captureStatus: capture.status, capture,
      });
      res.json({ paid: markedPaid === true, paymentReview: markedPaid !== true });
    } catch (err) {
      console.error("PayPal capture failed:", err);
      res.status(500).json({ error: publicErrorMessage(err, "Something went wrong. Please try again.") });
    }
  }
);

exports.paypalWebhook = onRequest(
  { secrets: withPlatformKey([PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID]) },
  async (req, res) => {
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    // Set only once this delivery holds the claim: a failure gives it back, so PayPal's next try is worked on.
    let claimedRef = null;
    try {
      const config = await getPayPalConfig();
      const webhookId = paypalWebhookId({ testMode: config.testMode, settingsPaypal: config.settingsPaypal, fallback: PAYPAL_WEBHOOK_ID.value() });
      if (!webhookId) return res.status(400).send("PayPal notices aren't set up for this shop");
      const verification = await paypalRequest(config, "/v1/notifications/verify-webhook-signature", {
        method: "POST",
        body: JSON.stringify({
          auth_algo: req.headers["paypal-auth-algo"], cert_url: req.headers["paypal-cert-url"],
          transmission_id: req.headers["paypal-transmission-id"], transmission_sig: req.headers["paypal-transmission-sig"],
          transmission_time: req.headers["paypal-transmission-time"], webhook_id: webhookId,
          webhook_event: req.body,
        }),
      });
      if (verification.verification_status !== "SUCCESS") return res.status(400).send("Invalid PayPal webhook signature");
      const eventRef = db.collection("payment-webhook-events").doc(`paypal-${req.body.id}`);
      const { claimed } = await claimWebhookEvent(eventRef, { eventType: req.body.event_type, paypalEventId: req.body.id });
      if (!claimed) return res.json({ received: true, duplicate: true });
      claimedRef = eventRef;
      if (req.body.event_type === "PAYMENT.CAPTURE.COMPLETED") {
        const capture = req.body.resource;
        const orderId = capture.custom_id || capture.invoice_id;
        const paypalOrderId = capture.supplementary_data?.related_ids?.order_id;
        if (orderId && paypalOrderId) await markOrderPaidFromPayPal(orderId, {
          paypalOrderId, captureId: capture.id, transactionId: capture.id,
          payerId: capture.supplementary_data?.related_ids?.payer_id || null,
          captureStatus: capture.status, capture,
        });
      }
      const reversedCaptureId = paypalReversalCaptureId(req.body);
      if (reversedCaptureId) {
        const match = await db.collection("orders").where("paypalCaptureId", "==", reversedCaptureId).limit(1).get();
        if (!match.empty) {
          const refund = req.body.resource || {};
          const fullAmount = req.body.event_type !== "PAYMENT.CAPTURE.REFUNDED";
          const order = match.docs[0].data();
          // Running total across every PayPal refund of this capture, not just this one.
          const refundedMinor = fullAmount ? (refund.amount?.value != null ? toMinor(refund.amount.value) : null) : paypalRefundedTotalMinor(order, refund);
          const orderMinor = Number(order.expectedAmountMinor) || null;
          if (fullAmount || refundedMinor == null || orderMinor == null || reachesAll(order, refundedMinor, orderMinor)) {
            await applyOrderRefund(match.docs[0].id, {
              provider: "paypal", refundId: refund.id || null, amountMinor: refundedMinor, currency: refund.amount?.currency_code || null,
              status: "succeeded", actor: "paypal", note: req.body.event_type === "PAYMENT.CAPTURE.REFUNDED" ? "refunded in PayPal" : "payment reversed by PayPal",
            });
          } else {
            const now = new Date().toISOString();
            await match.docs[0].ref.update({
              refundedAmountMinor: refundedMinor, partiallyRefunded: true, updatedAt: now,
              ...(refund.id ? { paypalRefundIds: admin.firestore.FieldValue.arrayUnion(refund.id) } : {}),
              activity: admin.firestore.FieldValue.arrayUnion({ type: "event", message: `Partial refund in PayPal: ${(refundedMinor / 100).toFixed(2)} ${refund.amount?.currency_code || ""} refunded so far. Order stays paid — adjust what you ship.`, createdAt: now }),
            });
          }
        }
      }
      await completeWebhookEvent(eventRef, { eventType: req.body.event_type, paypalEventId: req.body.id, processedAt: new Date().toISOString(), expiresAt: retainFor(90) });
      res.json({ received: true });
    } catch (err) {
      console.error("PayPal webhook failed:", err);
      if (claimedRef) await releaseWebhookEvent(claimedRef);
      res.status(500).send("Webhook processing failed.");
    }
  }
);

const { handleVerifyStripeKeys, handleInventoryLinkAdmin, handleGiftCardAdmin, handleWebhookHealth, handleRegisterPaymentDomain, handlePlatformPayments } = checkoutAdminActions({
  db, payments, STRIPE_WEBHOOK_SECRET, STRIPE_WEBHOOK_URL, ALLOWED_ORIGINS, GIFT_CARD_BODIES, REQUIRED_WEBHOOK_EVENTS, webhookEndpointReport, emailGiftCard, expiryChange, giftCardId, last4, newGiftCardCode, withHistory, readAdminSecret, readBody, requireAdmin, requireOwner, requireBooksReader, inventoryLinkDeps,
});

// The press's own web address, through the platform's domain service (customDomains.js, plan 2.9).
const { handleCustomDomains } = customDomainActions({ url: shopConfig.platformDomainsUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, requireOwner });

// Connect Google: one sign-in, through the platform's Google link (googleConnect.js, plan 6.17).
const { handleGoogleConnect } = googleConnectActions({ url: shopConfig.platformGoogleUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, requireOwner,
  readStock: () => require("./inventoryLinkStore").readCatalog() });

// Settings › Apps: installed apps, the store and Remove, through the platform's app store door (appsLink.js, plan 26.5).
const { handleApps } = appsLinkActions({ url: shopConfig.platformAppsUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, requireOwner, logOn: () => shopHas(db, "applog") });

// Settings › Shipping › Live rates and labels on a Colophon shop: Connect Shippo, the press's own account, through the
// same app store door (shippoLink.js). The token lands in this shop's own Shippo record, read by getShippoToken.
const { handleShippoLink } = shippoLinkActions({ url: shopConfig.platformAppsUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, requireOwner,
  configDoc: () => SHIPPO_CONFIG_DOC(), onLiveRatesOff: () => tellWebsiteLiveRates(db, {}), callShippo: (...args) => callShippo(...args) });

// Bookkeeping › Transactions › Bank feed (beta, a paid add-on, bankFeed.js): the shop's bank transactions through the
// platform's bank door (Plaid, read-only). The bookkeeper may look; connecting and deciding are the admin's.
const bankFeed = require("./bankFeed").bankFeedActions({ url: shopConfig.platformBankFeedUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, requireBooksReader, db });

// The shop helper (shopHelper.js): a Colophon shop's one way to an AI, through the platform. Null on a shop of its own.
const shopHelper = shopConfig.platformHelperUrl ? require("./shopHelper").createShopHelper({ url: shopConfig.platformHelperUrl, shopId: platformShopId, serviceKey: platformServiceKey }) : null;

// Settings › Billing › Shop helper: the owner's switch and monthly limit (the platform keeps both).
async function handleShopHelper(req, res) {
  if (!await requireAdmin(req, res)) return;
  if (!shopHelper) return void res.status(200).json({ available: false });
  if (req.body?.op === "set") {
    // Turning it on or raising the limit agrees to charges: the owner only, never staff or a support visit.
    if (!await requireOwner(req, res)) return;
    const answer = await shopHelper.set({ on: req.body.on, limitCents: req.body.limitCents });
    return void res.status(answer.error ? 400 : 200).json(answer);
  }
  if (req.body?.op === "links" || req.body?.op === "unlink") {
    // Whose AI may look into the shop is the owner's business alone.
    const owner = await requireOwner(req, res);
    if (!owner) return;
    const answer = req.body.op === "links" ? await shopHelper.links() : await shopHelper.unlink(String(req.body.id || ""), owner.email || "");
    return void res.status(answer.error ? 400 : 200).json(answer);
  }
  res.status(200).json(await shopHelper.status());
}

// The shop helper's safe actions (shopActions.js): show the change, make it, undo it. Offered only while the helper is
// switched on; looking at the record and undoing stay open after it is switched off.
const shopActions = require("./shopActions").createShopActions({ db, deleted: () => admin.firestore.FieldValue.delete() });
// Jobs of several of those changes, each on its day (shopJobs.js). unpaidPaymentSweep makes the due steps.
const shopJobs = require("./shopJobs").createShopJobs({ db, actions: shopActions });
const shopRules = require("./shopRules").createShopRules({ db });
// Its weekly look at Google (searchLook.js), and the words it may write on its own once the owner lets it.
const searchLook = require("./searchLook").createSearchLook({
  db, figures: require("./adminReports").searchFigures({ admin, readAdminSecret }),
  // The same spending limit as the admin's own writing buttons.
  write: async (body) => ((await require("./spendingGate").allowOne(db, "ai-writing")).allowed
    ? require("./adminReports").aiWriting({ db, admin, readAdminSecret, shopHelper, sellsAnswer: () => shopSellsAnswer() })(body) : { status: 429, body: {} }),
});
const shopRoutines = require("./shopRoutines").createShopRoutines({ db, actions: shopActions, notices: () => require("./shopNotices").createShopNotices({ db }).list(), writers: { "search-look": searchLook.words } });
const shopApprovals = require("./shopApprovals").createShopApprovals({ db });
/** "" while the helper is on; otherwise why not, in plain words. */
const helperClosed = async () => {
  const status = shopHelper && await shopHelper.status();
  if (status?.offForAll) return "The Helper is off for every shop on Colophon right now. Nothing was changed.";
  return status?.available && status.on ? "" : "The Helper is off. Turn it on in the Helper tab first.";
};
async function handleShopActions(req, res) {
  const user = await requireAdmin(req, res);
  if (!user) return;
  const { op, id } = req.body || {};
  const by = user.email || user.uid || "";
  const role = adminRole(user);
  const ownerOnly = () => role !== "owner" && !!res.status(403).json({ error: OWNER_ONLY_MESSAGE, code: "owner_only" });
  try {
    // Who may say yes to what (shopApprovals.js): a plan this person can't approve says so before they try.
    const { metricsOf, metricsOfJob } = require("./shopApprovals");
    const guard = await shopApprovals.guard(role);
    const marked = (plan) => ({ ...plan, needsOwner: guard.needsOwner(plan.kinds, plan.steps ? metricsOfJob(plan) : metricsOf(plan)) });
    const openOne = async (request) => {
      const open = await shopActions.open(request);
      return open.finish ? { ...open, finish: marked(open.finish) } : open;
    };
    if (op === "activity" || op === "waiting") {
      const shopActivity = require("./shopActivity").createShopActivity({ db });
      if (op === "waiting") return void res.status(200).json({ waiting: await shopActivity.waiting() });
      const { activity, more } = await shopActivity.list({ before: req.body.before, filter: req.body.filter, search: req.body.search });
      const items = activity.map(({ kinds, metrics, ...item }) => ({ ...item, needsOwner: guard.needsOwner(kinds, metrics) }));
      return void res.status(200).json({ activity: items, items, more });
    }
    if (op === "approvals") {
      const [approvals, limits] = await Promise.all([shopApprovals.list(), shopApprovals.limits()]);
      return void res.status(200).json({ approvals, limits, owner: role === "owner" });
    }
    if (op === "approvalSet") return void (ownerOnly() || res.status(200).json(await shopApprovals.update(req.body)));
    if (op === "list") return void res.status(200).json({ changes: (await shopActions.list()).map(marked) });
    if (op === "undo") return void res.status(200).json({ change: await shopActions.undo(id, by) });
    if (op === "dismiss") return void res.status(200).json({ change: await shopActions.dismiss(id) });
    if (op === "finishEnd") return void res.status(200).json(await shopActions.finishEnd(req.body, by));
    if (op === "routines") {
      const state = await shopRoutines.list();
      return void res.status(200).json({ routines: state, email: state.email, pausedUntil: state.pausedUntil, lastRun: state.lastRun });
    }
    if (op === "routinePreview") return void res.status(200).json(await shopRoutines.preview());
    // Letting the helper act on its own is a standing yes, so it is the owner's.
    if (op === "routineSet" && ownerOnly()) return;
    if (op === "routineSet") {
      const state = await shopRoutines.set(req.body);
      return void res.status(200).json({ routines: state, email: state.email, pausedUntil: state.pausedUntil, lastRun: state.lastRun });
    }
    if (op === "rules") return void res.status(200).json({ rules: await shopRules.list() });
    if (op === "ruleAdd") return void res.status(200).json({ rules: await shopRules.add(req.body.rules) });
    if (op === "ruleRemove") return void res.status(200).json({ rules: await shopRules.remove(id) });
    if (op === "jobs") return void res.status(200).json({ jobs: (await shopJobs.list()).map(marked) });
    if (op === "jobStop") return void res.status(200).json({ job: await shopJobs.stop(id) });
    if (op === "jobUndo") return void res.status(200).json({ job: await shopJobs.undo(id, by) });
    if (op === "jobDismiss") return void res.status(200).json({ job: await shopJobs.dismiss(id) });
    if (op === "jobStepSkip") return void res.status(200).json({ job: await shopJobs.skipStep(id, req.body.index, by) });
    const shut = await helperClosed();
    if (shut) return void res.status(409).json({ error: shut });
    // What the helper notices (shopNotices.js): rules only, so no AI is asked.
    if (op === "notices" || op === "skip") {
      const shopNotices = require("./shopNotices").createShopNotices({ db });
      if (op === "skip") return void res.status((await shopNotices.skip(id)) ? 200 : 400).json({});
      return void res.status(200).json({ items: await shopRoutines.show(await shopNotices.list()) });
    }
    // "Not right?": the question goes to Colophon with every customer detail taken out (shopMisses.js).
    if (op === "miss") return void res.status(200).json(await require("./shopMisses").createShopMisses({ db, send: shopHelper.miss }).report(req.body));
    // Studio's Helper: the owner's words become edits Studio shows on the page (shopWebsite.js). Nothing is written here.
    if (op === "website") {
      const { decideSite, readBefore, MAX_WORDS } = require("./shopWebsite");
      const words = String(req.body.words || "").trim(), facts = String(req.body.facts || "").trim();
      if (!words || words.length > MAX_WORDS) return void res.status(400).json({ error: words ? "Say it in a few sentences." : "Say what you'd like changed." });
      if (!facts) return void res.status(400).json({ error: "Open a page first." });
      const answer = await decideSite({ ask: shopHelper.ask, words, facts, before: readBefore(req.body.before) });
      if (answer.failed) return void res.status(["limit", "ceiling", "busy"].includes(answer.failed.code) ? 429 : 409).json({ error: answer.failed.message || "The helper couldn't answer just now, so nothing was changed. Try again in a minute." });
      return void res.status(200).json(answer);
    }
    // Ask for something: the owner's words become a plan (shopAsk.js). Nothing changes until "apply".
    if (op === "ask") {
      const { decide, pickParts, shopForAsk, readBefore, MAX_WORDS } = require("./shopAsk");
      const words = String(req.body.words || "").trim();
      if (!words || words.length > MAX_WORDS) return void res.status(400).json({ error: words ? "Say it in a few sentences." : "Say what you'd like changed." });
      const before = readBefore(req.body.before);
      const parts = pickParts({ ask: shopHelper.ask, words, before });
      const answer = await decide({
        words, before, parts, shop: await shopForAsk(db, [words, ...before.map((turn) => turn.asked)].join(" ")), ask: shopHelper.ask,
        look: require("./shopLookups").createShopLookups({ db }).run,
        plan: async (read, origin) => {
          const openAll = (list) => Promise.all(list.map(openOne));
          if (read.rules) return { remember: await shopRules.check(read.rules) };
          if (read.job) {
            const goal = read.job.goal && await require("./shopGoals").createShopGoals({ db }).check(read.job.goal);
            const job = marked(await shopJobs.propose({ ...read.job, goal }, by, origin));
            return { job, ...(read.finish ? { finish: await openAll(read.finish) } : {}) };
          }
          if (read.open) return { open: await openOne(read.open), ...(read.finish?.length ? { finish: await openAll(read.finish) } : {}) };
          const change = marked(await shopActions.propose(read.request, by, { origin }));
          // "Make it 10% instead": the one it corrects no longer waits for a yes.
          return { change, replaced: await shopActions.replace(req.body.waiting, change.id), say: "" };
        },
      });
      if (answer.failed) return void res.status(["limit", "ceiling", "busy"].includes(answer.failed.code) ? 429 : 409).json({ error: answer.failed.message || "The helper couldn't answer just now, so nothing was changed. Try again in a minute." });
      return void res.status(200).json(answer);
    }
    // A receipt dropped in the chat fills in the same card an ask gives, with no AI in between.
    if (op === "open") return void res.status(200).json({ open: await openOne(req.body.request) });
    // Addresses people asked for that lead nowhere (missedPages.js), and one yes to send them on.
    if (op === "missed") return void res.status(200).json({ missed: await require("./missedPagesStore").missedList({ db }) });
    if (op === "forward") {
      const open = await shopActions.open({ action: "address.forward_these", items: req.body.items });
      return void res.status(200).json({ open: { ...open, finish: marked(open.finish) } });
    }
    if (op === "propose") return void res.status(200).json({ change: marked(await shopActions.propose(req.body.request, by, { routine: String(req.body.routine || "").slice(0, 40) })) });
    if (op === "apply") return void res.status(200).json({ change: await shopActions.apply(id, by, guard.check, req.body.picks) });
    // A yes on a card the owner's own page carries out (admin/helper/finish.ts): written down before, and how it went after.
    if (op === "finishStart") return void res.status(200).json(await shopActions.finishStart(req.body, by, guard.check));
    if (op === "jobApply") return void res.status(200).json({ job: await shopJobs.apply(id, by, guard.check) });
    if (op === "jobStepRetry") return void res.status(200).json(await shopJobs.retryStep(id, req.body.index, by, guard.check));
    if (op === "jobStepMove") return void res.status(200).json({ job: await shopJobs.rescheduleStep(id, req.body.index, req.body.on) });
    res.status(400).json({ error: "Unknown request." });
  } catch (error) {
    if (error instanceof require("./shopActions").Refused) return void res.status(400).json({ error: error.message });
    console.error("shopActions failed", error);
    res.status(500).json({ error: "That didn't work. Try again in a minute." });
  }
}

// Bookkeeping › Receipts › Receipts by email (beta, receiptInbox.js): the shop's own receipts address, through the
// platform's receipts door. Each forwarded email is read by the shop's AI (task receiptEmail) and waits for the owner.
const receiptInbox = require("./receiptInbox").receiptInboxActions({
  url: shopConfig.platformReceiptsUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, db,
  readEmail: async (input) => {
    // Past its budget the shop's AI slows down (spendingGate.js): the email then waits unread, for the owner to type in.
    if (!(await require("./spendingGate").allowOne(db, "ai-writing")).allowed) return null;
    const { status, body } = await require("./aiWriter").handleAiWrite({ task: "receiptEmail", input }, {
      readSettings: async () => {
        const saved = await readAdminSecret("ai");
        return { apiKey: saved.geminiKey, openrouterKey: saved.openrouterKey, openrouterModel: saved.openrouterModel, provider: saved.provider, voice: "" };
      },
      allow: async () => true,
      helper: shopHelper,
    });
    return status === 200 ? body.result : null;
  },
});

// Settings › Bookkeeping: the QuickBooks link, through the platform's bookkeeping service (quickbooksLink.js, plan 7.16).
// Send again builds the day from every order with the shared daily bookkeeping rules (dayFromOrders, Toronto days).
const { handleBookkeeping } = bookkeepingActions({
  url: shopConfig.platformAccountingUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin,
  buildDay: async (date) => dayFromOrders((await db.collection("orders").get()).docs.map((d) => ({ id: d.id, ...d.data() })), date),
});
// Sales channels and Social posts: the press's social accounts, through the platform's social service (socialLink.js, plan 27.4).
const social = socialActions({
  url: shopConfig.platformSocialUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, db, siteUrl: () => shopConfig.siteUrl, sellsAnswer: shopSellsAnswer,
  // The post's square picture (socialPicture.js), made in this shop's bucket.
  makeSquare: async (imageUrl, postId) => {
    const sharp = require("sharp");
    sharp.cache(false);
    const bucket = admin.storage().bucket(admin.app().options.storageBucket || `${shopConfig.project}.firebasestorage.app`);
    return require("./socialPicture").squarePicture({ bucket, sharp, imageUrl, postId });
  },
  // A scheduled post a place refused: the owner is emailed unless Settings › Notifications › Shop alerts turns it off.
  onFailed: async (post) => {
    const saved = (await db.collection("settings").doc("notifications").get()).data() || {};
    if (saved.shopAlerts?.socialPostFailed === false) return;
    const { failedPostEmail } = require("./socialLink");
    const message = failedPostEmail({ post, ownerEmail: ADMIN_TO(), shopName: shopConfig.senderName, adminLink: siteLink("/admin#social-posts"), language: await adminEmailLanguage() });
    if (message.to.length && message.failed) await sendEmail({ queue: "socialPostFailed", to: message.to, subject: message.subject, html: message.html, secret: resendSecretValue() });
  },
});
const handleSocial = social.handleSocial;
// Marketing › Ads: the shop's ads in its owner's own ad accounts, through the platform's ads service (adsLink.js).
const { handleAds } = adsActions({ url: shopConfig.platformAdsUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, db, siteUrl: () => shopConfig.siteUrl });
const marketplaces = marketplaceActions({
  url: () => shopConfig.platformMarketplacesUrl, shopId: platformShopId, serviceKey: platformServiceKey, requireAdmin, db, siteUrl: () => shopConfig.siteUrl,
  shopFrom: async () => originAddress((await db.collection("settings").doc("website").get()).data()), shopName: async () => pressName((await db.collection("settings").doc("website").get()).data(), shopConfig.senderName),
  weightOf: itemWeightGrams, formatOf: catalogFormat, rates: () => getExchangeRates(),
});
// Practice orders on a platform shop while it is private, for the owner only (practiceCheckout.js, plan 7.6).
const { handlePracticeCheckout, practiceFor } = practiceCheckoutActions({ db, platform: () => payments.mode === "platform", requireAdmin, orderRequestIdentity });

// Handler tests replace sendEmail after loading index.js; this keeps the moved handlers on the current one.
const lateSendEmail = (...args) => sendEmail(...args);
const phoneAlerts = phoneAlertActions({ db, requireAdmin, ownerEmail: () => ADMIN_TO(), siteLink, money: chargedTotalFmt });
const tillReceipt = require("./tillReceipt").tillReceiptActions({
  db, requireAdmin, hitLimit, limit: LIMITS.tillReceipt, escapeHtml, risoLayout,
  sendEmail: message => sendEmail(message), secret: () => resendSecretValue(), zone: () => shopTimeZone(),
  brand: async () => {
    const settings = await loadNotificationSettings();
    const brand = settings.brand || {};
    return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
  },
});

const { handleCancelOrder, handleResolveMismatch, handleCheckoutStatus, handleTrackingLink, handleTrackOrder, handleOrderRequest } = orderRequestActions({
  orderAdminUrl: id => siteLink(`/admin#orders/${encodeURIComponent(id)}`),
  db, admin, crypto, ADMIN_TO, LIMITS, RESEND_API_KEY, canViewOrder, cancelRefusal, chargedRedemptions,
  checkStripeReversal, claimEmailSend, escapeHtml, hitLimit, intentAsSession,
  normMarketingEmail, orderActionBody, orderRequestIdentity, orderRequestKey, orderRequestProblem,
  orderRequestRecord, payments, publicErrorMessage, publicOrderView, readBody, recordStripeReconciliation,
  releaseGiftCards, releaseStock, requireAdmin, sendEmail: lateSendEmail, siteLink, stripePaymentTaken,
});

// A shopper changes the address on their own order until it is packed, and fetches its receipt and return label.
const { handleOrderAddress } = orderChangeActions({ db, admin, hitLimit, LIMITS, ADMIN_TO: () => ADMIN_TO(), claimEmailSend, sendEmail: lateSendEmail, secret: () => RESEND_API_KEY.value(), escapeHtml, orderRequestIdentity, publicOrderView,
  orderAdminUrl: id => siteLink(`/admin#orders/${encodeURIComponent(id)}`) });
const { handleOrderReceipt, handleReturnLabel } = orderPaperActions({
  db, hitLimit, LIMITS, canViewOrder, orderRequestKey, orderRequestIdentity, shopName: () => shopConfig.senderName, zone: () => shopTimeZone(),
  bucket: () => admin.storage().bucket(admin.app().options.storageBucket || `${shopConfig.project}.firebasestorage.app`),
});

// A signed-in customer's saved products, addresses, gift cards, points and trade account, on every device they use.
const { cardMoney, handleAccountWallet, handleAccountCard, handleAccountHome, handleAccountSaved, handleAccountAddresses, handleAccountBirthday } = customerAccountActions({
  sign: () => shopSign(), wallet: { open: () => walletCards.open(), add: (...args) => walletCards.add(...args) },
  db, hitLimit, LIMITS, orderRequestIdentity, shopTestMode: () => shopTestMode(), today: () => shopDate(new Date()),
});

// The shop card in Google Wallet, through the platform (PLATFORM_WALLET_URL); no button without the door.
const walletCards = require("./walletCards").createWalletCards({
  db, cardMoney: (email) => cardMoney(email), site: () => siteLink("/"), setupName: () => shopConfig.senderName, sign: () => shopSign(), zone: () => shopTimeZone(),
  door: require("./walletCards").walletDoor({ url: shopConfig.platformWalletUrl, shopId: platformShopId, serviceKey: platformServiceKey }),
});
// A card in someone's wallet follows their points and gift cards (its visit: bookingHooksOut; the shop's look: onPoliciesChanged).
exports.walletPoints = onDocumentWritten({ document: "loyalty/{key}", timeoutSeconds: 60, secrets: withPlatformKey([]) }, event => walletCards.pointsMoved(event.params.key, event.data?.before?.data?.(), event.data?.after?.data?.()));
const cardNotes = require("./cardNotes").createCardNotes({ db, wallet: walletCards, setupName: () => shopConfig.senderName });
exports.walletGiftCards = onDocumentWritten({ document: "giftCards/{cardId}", timeoutSeconds: 60, secrets: withPlatformKey([]) }, event => walletCards.freshenFor([event.data?.before?.data?.()?.recipientEmail, event.data?.after?.data?.()?.recipientEmail]));

const { handleStockistPricing, handleStockistStatus } = stockistActions({ db, LIMITS, hitLimit, canViewOrder, orderRequestIdentity, orderRequestKey, priceOrder: (...args) => priceOrder(...args) });
// The trade order page: a shop's own prices, asking to join, and the email that says it is approved (tradeDesk.js).
const { handleTradeSheet, handleTradeAsk, handleTradeWelcome } = tradeActions({
  db, LIMITS, hitLimit, requireAdmin, orderRequestIdentity, siteLink, shopName: () => shopConfig.senderName, sendEmail: message => sendEmail(message),
  claimEmailSend, ownerEmail: () => ADMIN_TO(), emailBrand: (...args) => givingEmailLayout(...args), escapeHtml, risoLayout, risoButton,
});
// Send by email (gap list item 12): read at call time, since sendEmail is reassigned by the handler tests.
const paymentLinkEmailDeps = async () => ({
  settings: await loadNotificationSettings(), compileEmailTemplate, orderTrackUrl, formatTotal: chargedTotalFmt,
  sendEmail: message => sendEmail(message), secret: resendSecretValue(),
});
const { handlePaymentLink, handleCustomerAddOn, makeLinkOrder } = paymentLinkActions({ db, requireAdmin, priceOrder, PricingError, publicErrorMessage, hitLimit, LIMITS, canViewOrder, orderRequestKey, orderRequestIdentity, linkEmailDeps: paymentLinkEmailDeps });
// Answering a customer's bank from the order page (disputes.js).
const { handleAnswerDispute } = disputeActions({ db, requireAdmin, payments, publicErrorMessage, shopCurrency, applyOrderRefund: (...args) => applyOrderRefund(...args) });
// Changing a paid order (orderEdits.js): made of the steps above, each recorded once.
const { handleChangeOrder } = orderEditActions({
  db, requireAdmin, PricingError, publicErrorMessage, shopCurrency, makeLinkOrder, testMode: () => shopTestMode(),
  applyPartialRefund: (...args) => applyPartialRefund(...args), refundPaidOrder: (...args) => refundPaidOrder(...args),
  emailGiftCard: (...args) => emailGiftCard(...args),
  sendLink: async orderId => sendLinkEmail({ db, orderId, now: Date.now(), ...(await paymentLinkEmailDeps()) }),
  // A practice payment stays practice: no revenue and no gift card taken.
  settle: async (orderId, message, sandbox) => {
    if (!sandbox) return completeOrderWithoutCard(orderId, message);
    const result = await settlePayment(orderId, { provider: "Checkout", message, sandbox: () => true });
    return result.paid || result.reason === "already-paid";
  },
  // The tax these items would carry on this order today, in the shop's currency.
  taxOf: async (order, items, discount, shipping) => {
    if (!items.length) return 0;
    const settings = (await db.collection("settings").doc("website").get()).data() || {};
    const books = Object.fromEntries(await Promise.all([...new Set(items.map(item => item.id))].map(async id => [id, (await db.collection("books").doc(id).get()).data() || {}])));
    return authoritativeTax(items, discount, null, books, await withLocalTax(settings, order, order.fulfillment), order, order.fulfillment, shipping).tax;
  },
});
// Card pay links for stockroom invoices and settle-ups (invoicePay.js): no shop order, the admin reads whether they're paid.
const { handleInvoicePay, handleInvoicePayOpen, cardLinks } = require("./invoicePay").invoicePayActions({
  db, requireAdmin, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  invoiceLinksOn: () => require("./featureGate").shopHas(db, "invoicelinks"),
});
// A maker's private page (makerPages.js): their sales, what the shop owes them and what it paid, behind a secret link.
const { handleMakerPages, handleMakerPageView } = require("./makerPages").makerPageActions({
  db, requireOwner, hitLimit, LIMITS, siteLink, currency: () => shopCurrency(),
  shopName: async () => pressName((await db.collection("settings").doc("website").get()).data(), shopConfig.senderName),
  readCatalogue: () => require("./inventoryLinkStore").readMakerCatalogue(), readRecords: ids => require("./inventoryLinkStore").readMakerRecords(ids),
});
// A stockist's own page (stockistPages.js): it counts its shelf, pays by card and asks for more, behind a secret link.
const { stockistPageActions, stockistNews } = require("./stockistPages");
const { handleStockistPages, handleStockistPage } = stockistPageActions({
  db, requireAdmin, hitLimit, LIMITS, siteLink, currency: () => shopCurrency(), cardLinks,
  shopName: async () => pressName((await db.collection("settings").doc("website").get()).data(), shopConfig.senderName),
  readCatalogue: () => require("./inventoryLinkStore").readMakerCatalogue(), readRecords: ids => require("./inventoryLinkStore").readMakerRecords(ids),
  // The count is saved whether or not this email goes; the shop-wide email limit applies.
  tellOwner: async news => {
    try {
      if (!(await claimEmailSend(db, "ownerNotify", `stockist-${news.key}`, { failOpen: true }))) return;
      await sendEmail({ to: ADMIN_TO(), ...stockistNews(news, { link: siteLink("/admin#stockroom/consignment"), money: (amount, code) => chargedTotalFmt({ expectedAmountMinor: Math.round(amount * 100), expectedCurrency: code }) }), secret: resendSecretValue() });
    } catch (err) { console.error("stockist news not emailed:", err?.message || err); }
  },
});
// The shop's tax rates and where the shop is, for what is sold there: a product at the bookings desk. Null when the shop
// collects none.
async function taxAtShop() {
  const settings = (await db.collection("settings").doc("website").get()).data() || {};
  if (!taxCollectionOn(settings)) return null;
  const place = settings.location || {};
  // Sold at the shop, so the shop's own address sets the full rate (US: state, county, city).
  const local = await usLocalRates.rateFor(place, place);
  const rates = local ? ratesWithLocal(settings.taxes?.rates || [], usLocalRates.usStateCode(place.state), local) : settings.taxes?.rates || [];
  return { rates, country: place.country || "", state: place.state || "" };
}
// Sales tax on something done or held at the shop (a service, an event's tickets): the shop's own rate for where it
// is, from Settings › Sales tax. Null when the shop collects none.
async function serviceTax() {
  const at = await taxAtShop();
  if (!at) return null;
  const { rates, country, state } = at;
  const general = rates.filter(rate => !(Array.isArray(rate?.kinds) && rate.kinds.length));
  const rate = matchTaxRate(general, country, state);
  if (!rate || !(Number(rate.rate) > 0)) return null;
  return amountMinor => {
    const taxLines = taxLinesFor([{ rate, amount: (amountMinor / 100) * (Number(rate.rate) / 100) }]);
    return { taxMinor: taxLines.reduce((sum, line) => sum + line.cents, 0), taxLines };
  };
}
// Bookings (beta, bookings.js): customers book a time from /book; off until the platform turns it on for the shop.
const bookingDesk = require("./bookings").bookingActions({
  // Text-message reminders through the platform (PLATFORM_TEXTS_URL), billed to the shop at cost; none without the door.
  texts: shopConfig.platformTextsUrl ? require("./textSender").createTextSender({ url: shopConfig.platformTextsUrl, shopId: platformShopId, serviceKey: platformServiceKey }) : null,
  calendar: require("./googleConnect").googleCalendarSync({ url: shopConfig.platformGoogleUrl, shopId: platformShopId, serviceKey: platformServiceKey }),
  db, requireAdmin, requireBookingsTeam, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  zone: () => shopTimeZone(), currency: () => shopCurrency(), sendEmail: message => sendEmail(message), claimEmailSend, ownerEmail: () => ADMIN_TO(),
  escapeHtml, risoLayout, risoButton,
  // My bookings in the customer account (plan 4, 2.10): the signed-in customer's verified email, as memberships ask.
  identify: async (req) => {
    const who = await orderRequestIdentity(req);
    return who?.email && who.email_verified === true ? { email: String(who.email).trim().toLowerCase() } : null;
  },
  // Discount codes on bookings: checkout's own checks (bookingDiscount.js says which codes and how much).
  findDiscount: async (code, email) => {
    const discount = await fetchValidDiscount(code);
    validateDiscountCustomer(discount, email);
    await assertDiscountNotUsedByCustomer(discount, email);
    return discount;
  },
  // Sales tax on services: the shop's own rate for where it is (a service is done at the shop), from Settings › Taxes.
  // Rates limited to some product kinds are for products, so only the general rates count. Collecting off: none.
  // Rebook reminders are marketing mail: the same opt-out list and one-click unsubscribe as review requests.
  optedOut: async email => (await db.collection("marketing-optout").doc(optOutId(email)).get()).exists,
  unsubscribeUrl: async email => siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(normMarketingEmail(email))}&t=${unsubscribeToken(email, await marketingUnsubscribeKey())}`),
  shopTax: () => serviceTax(),
  productTax: () => taxAtShop(), matchTaxRate,
  emailBrand: async () => {
    const settings = await loadNotificationSettings();
    const brand = settings.brand || {};
    return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
  },
});

// The link page's visits, taps and what they became (linkPageStats.js).
const linkPageDesk = linkPageStats({ db, requireAdmin, hitLimit, LIMITS, zone: () => shopTimeZone(), increment: (n) => admin.firestore.FieldValue.increment(n) });

// Events and tickets (beta, events.js): shoppers buy tickets from /events; on only while the platform allows it for
// the shop and the owner switched it on. Tax on tickets is worked out like tax on a service.
const eventDesk = require("./events").eventActions({
  db, requireAdmin, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  zone: () => shopTimeZone(), currency: () => shopCurrency(), sendEmail: message => sendEmail(message), claimEmailSend, ownerEmail: () => ADMIN_TO(),
  escapeHtml, risoLayout, risoButton, shopTax: () => serviceTax(),
  // Members book first (Memberships M2c). membershipDesk is made further down, so it is looked up when asked.
  membersFirst: {
    on: () => membershipDesk.featureOn(),
    isMember: async (req) => {
      const who = await orderRequestIdentity(req);
      if (!who?.email || who.email_verified !== true) return false;
      return membershipDesk.hasMembership(String(who.email).trim().toLowerCase(), await shopTestMode());
    },
  },
  // Discount codes on tickets: checkout's own checks (eventDiscount.js says which codes and how much).
  findDiscount: async (code, email) => {
    const discount = await fetchValidDiscount(code);
    validateDiscountCustomer(discount, email);
    await assertDiscountNotUsedByCustomer(discount, email);
    return discount;
  },
  emailBrand: async () => {
    const settings = await loadNotificationSettings();
    const brand = settings.brand || {};
    return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
  },
});

// Rentals (beta, rentals.js): things rented by the hour or the day from /rentals; on only while the platform allows it
// for the shop and the owner switched it on. Tax is worked out like tax on a service.
const rentalDesk = require("./rentals").rentalActions({
  db, requireAdmin, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  zone: () => shopTimeZone(), currency: () => shopCurrency(), sendEmail: message => sendEmail(message), ownerEmail: () => ADMIN_TO(),
  escapeHtml, risoLayout, risoButton, shopTax: () => serviceTax(),
  emailBrand: async () => {
    const settings = await loadNotificationSettings();
    const brand = settings.brand || {};
    return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
  },
});

// Donations & tips (beta, giving.js): gifts from the website's Support page; on only while the platform allows it for the
// shop and the owner switched it on. No sales tax on a gift.
// Donations › Fundraiser › Write an update (fundraiserUpdates.js, G2c): queued here, sent a page of gifts at a time by
// the sweep below. Gifts are read by the fundraiser alone (single-field index), only the fields the rules need.
const { runFundraiserUpdates, fundraiserUpdateActions, updateAudience: fundraiserUpdateAudience } = require("./fundraiserUpdates");
const FUNDRAISER_UPDATE_FIELDS = ["customer", "status", "fundraiserId", "locale"];
async function listFundraiserGifts(fundraiserId, afterId, limit) {
  let query = db.collection("gifts").where("fundraiserId", "==", String(fundraiserId)).orderBy("__name__").select(...FUNDRAISER_UPDATE_FIELDS);
  if (afterId) query = query.startAfter(afterId);
  const snap = await query.limit(limit).get();
  return snap.docs.map(d => ({ id: d.id, data: d.data() }));
}
async function givingEmailLayout() {
  const settings = await loadNotificationSettings();
  const brand = settings.brand || {};
  return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
}
// Donations › Tax receipts › yearly summary (givingYearly.js, G3b): each January, one email per giver listing last
// year's receipts. Gifts are read by the receipt's year (single-field index), then one giver's by address.
const { runYearlySummary } = require("./givingYearly");
const { cleanGivingSettings } = require("./shared/givingRules");
const { dayOf: yearlyShopDay } = require("./shared/bookingTimes");
const YEARLY_FIELDS = ["customer", "status", "receipt", "locale", "mode"];
async function listYearlyGifts(year, afterId, limit) {
  let query = db.collection("gifts").where("receipt.year", "==", Number(year)).orderBy("__name__").select(...YEARLY_FIELDS);
  if (afterId) query = query.startAfter(afterId);
  const snap = await query.limit(limit).get();
  return snap.docs.map(d => ({ id: d.id, data: d.data() }));
}
async function yearlyGiverGifts(year, email) {
  const snap = await db.collection("gifts").where("customer.email", "==", String(email)).select(...YEARLY_FIELDS).limit(500).get();
  return snap.docs.map(d => d.data()).filter(g => Number(g.receipt?.year) === Number(year));
}
const fundraiserUpdateDesk = fundraiserUpdateActions({
  db, escapeHtml, risoLayout, risoButton, layout: givingEmailLayout, supportUrl: () => siteLink("/support"),
  unsubscribeLink: () => newsletterUnsubscribeLink(),
  sendEmail: message => sendEmail(message),
  countAudience: async (fundraiserId) => {
    const [gifts, optedOut] = await Promise.all([
      db.collection("gifts").where("fundraiserId", "==", String(fundraiserId)).select(...FUNDRAISER_UPDATE_FIELDS).limit(20000).get(),
      newsletterOptedOutIds(),
    ]);
    return fundraiserUpdateAudience(gifts.docs.map(d => d.data()), fundraiserId, optedOut, optOutId);
  },
});
const givingDesk = require("./giving").givingActions({
  db, requireAdmin, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  currency: () => shopCurrency(), sendEmail: message => sendEmail(message), ownerEmail: () => ADMIN_TO(),
  escapeHtml, risoLayout, risoButton, updates: fundraiserUpdateDesk,
  emailBrand: givingEmailLayout,
});

// Memberships & subscriptions (beta, memberships.js). A member is a signed-in customer with a verified email.
// Password pages (Studio › Pages › Ask for a password): the right password opens the page's words (pagePasswords.js).
const pagePasswordDesk = pagePasswordActions({ db, hitLimit });
// Customers sign in with a six-digit emailed code (signInCodes.js).
const signInDesk = signInCodeActions({
  db, auth: () => admin.auth(), hitLimit, sendEmail: message => sendEmail(message), secret: () => resendSecretValue(), siteLink, escapeHtml, risoLayout,
  isTeamAddress: async email => OWNER_EMAILS.includes(email) || (await db.collection("members").doc(memberId(email)).get()).exists,
  accountsOn: async () => {
    const design = (await db.collection("settings").doc("website").get()).data()?.design || {};
    return (design.storefront?.customerAccounts ?? design.customerAccounts) !== false;
  },
  brand: async () => {
    const settings = await loadNotificationSettings();
    const brand = settings.brand || {};
    return { logoUrl: brand.logoUrl || "", accent: brand.brandColor || "", theme: brand.emailTheme || "light", shopName: String(settings.shopName || shopConfig.senderName || "") };
  },
});
const membershipDesk = membershipActions({
  db, requireAdmin, payments, shopTestMode: () => shopTestMode(), hitLimit, LIMITS, siteLink, shopName: () => shopConfig.senderName,
  currency: () => shopCurrency(), sendEmail: message => sendEmail(message), ownerEmail: () => ADMIN_TO(),
  escapeHtml, risoLayout, risoButton, emailBrand: givingEmailLayout,
  identify: async (req) => {
    const who = await orderRequestIdentity(req);
    if (!who?.email || who.email_verified !== true) return null;
    return { email: String(who.email).trim().toLowerCase(), uid: who.uid || "", name: who.name || "" };
  },
  zone: () => shopTimeZone(), makeBoxOrder: (args) => makeMembershipBoxOrder(args), shopTax: () => serviceTax(),
});

// Repeat deliveries (repeatOrders.js): ordinary orders on the card saved with the first one.
const repeatDesk = repeatActions({
  db, requireAdmin, payments, hitLimit, siteLink, shopName: () => shopConfig.senderName, currency: () => shopCurrency(),
  sendEmail: message => sendEmail(message), escapeHtml, risoLayout, risoButton, emailBrand: givingEmailLayout,
  identify: async (req) => {
    const who = await orderRequestIdentity(req);
    return who?.email && who.email_verified === true ? { email: String(who.email).trim().toLowerCase() } : null;
  },
  zone: () => shopTimeZone(), newKey: () => crypto.randomBytes(32).toString("hex"), languageOf: order => emailFrench.emailLanguage(order),
  priceOrder: (...args) => priceOrder(...args), reserveCheckout: (...args) => reserveCheckout(...args), releaseStock,
});

// A membership's box for one month (Memberships M3b): an ordinary order at a fixed id (`BOX-<membership>-<YYYY-MM>`), so
// it is never made twice. Priced by priceOrder as an owner-made deal (the payment-link path): every line and the shipping
// at nothing, the catalog's names, editions, weights and refusals as usual, so a removed product or a missing edition stops
// it. Then settled like a free order: stock comes off (oversold flagged), and the usual paid-order emails go out. A test
// membership's box is a test order. Safe to call again: an existing order is only settled if it isn't paid yet.
async function makeMembershipBoxOrder({ membershipId, member, plan, month }) {
  const orderId = `BOX-${membershipId}-${month}`;
  const ref = db.collection("orders").doc(orderId);
  const existing = await ref.get();
  if (!existing.exists) {
    const a = member.address || {};
    const address = { street: a.line1 || "", unit: a.line2 || "", city: a.city || "", state: a.state || "", zip: a.postalCode || "", country: a.country || "" };
    const items = (plan.box?.items || []).map((item) => ({ id: item.bookId, ...(item.variantId ? { variantId: item.variantId } : {}), quantity: item.quantity }));
    if (!items.length) throw new Error("The plan's box has no products.");
    const order = {
      customer: { name: a.name || member.customer?.name || "", email: String(member.customer?.email || "").trim().toLowerCase(), phone: "", address, billingAddress: address },
      items,
      trackingKey: crypto.randomBytes(32).toString("hex"),
    };
    const deal = { status: "open", expiresAt: new Date(Date.now() + 86400000).toISOString(), lines: items.map((item) => ({ ...item, price: 0 })), shipping: 0 };
    const priced = await priceOrder(order, { orderId, paymentLink: deal });
    if (priced.total !== 0) throw new Error("The box order didn't come to nothing, so it wasn't made.");
    const createdAt = new Date().toISOString();
    await ref.create({
      ...order,
      items: priced.items.map(({ shippingProfileId, ...item }) => item),
      subtotal: priced.subtotal, discount: 0, appliedDiscount: null, shipping: priced.shipping,
      ...(priced.shippingMethod ? { shippingMethod: priced.shippingMethod } : {}),
      fulfillment: priced.fulfillment, tax: priced.tax, taxLines: priced.taxLines, taxWhy: priced.taxWhy || [], total: 0,
      giftCardAmount: 0, giftCardRedemptions: [],
      orderId, status: "pending_payment", paymentStatus: "unpaid", paymentMethod: "Membership", source: "membership_box",
      membershipBox: { membershipId, month, planId: plan.id || "", plan: String(plan.name || "") },
      referralSource: "membership",
      ...(member.mode === "test" ? { isTest: true } : {}),
      createdAt, updatedAt: createdAt,
      activity: [{ type: "event", message: `${plan.name || "Membership"} box for ${month}, made on the cut-off day.`, createdAt }],
    }).catch((err) => { if (err?.code !== 6 && !/already exists/i.test(String(err?.message))) throw err; });
  }
  const result = await settlePayment(orderId, { provider: "Membership", message: "Paid by the membership.", sandbox: (o) => o.isTest === true });
  if (!result.paid && result.reason !== "already-paid") throw new Error(`The box order couldn't be completed (${result.reason}).`);
  return orderId;
}

// Member prices (Memberships M2a): checkout asks, with the shopper's sign-in, for member prices on the order it is about
// to pay. Same proof of the order as the rest of checkout (its key or the sign-in). The server finds the shopper's
// membership with the best member price and keeps its id on the order; priceOrder checks it again every time it prices.
async function handleMembershipPricing(req, res) {
  const { orderId } = req.body || {};
  if (typeof orderId !== "string" || !orderId || orderId.length > 64 || orderId.includes("/")) return res.status(400).json({ error: "not_found" });
  if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
  try {
    const identity = await orderRequestIdentity(req);
    if (!identity?.email || identity.email_verified !== true) return res.status(401).json({ error: "sign_in" });
    const orderRef = db.collection("orders").doc(orderId);
    const snap = await orderRef.get();
    const order = snap.exists ? snap.data() : null;
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!canViewOrder(order, { key: orderRequestKey(req), identity })) return res.status(403).json({ error: "access_required" });
    if (String(order.paymentStatus || "").toLowerCase() === "paid" || ["cancelled", "completed"].includes(String(order.status || "").toLowerCase())) return res.status(409).json({ error: "closed" });
    if (order.source === "payment_link") return res.status(200).json({ member: false });
    const best = await membershipDesk.bestFor(String(identity.email).trim().toLowerCase(), await shopTestMode());
    if (!best) {
      if (order.memberId) await orderRef.update({ memberId: admin.firestore.FieldValue.delete(), updatedAt: new Date().toISOString() });
      return res.status(200).json({ member: false });
    }
    if (order.memberId !== best.membershipId) await orderRef.update({ memberId: best.membershipId, updatedAt: new Date().toISOString() });
    return res.status(200).json({ member: true, percent: best.percent, plan: best.plan });
  } catch (err) {
    console.error("Member pricing failed:", err);
    return res.status(500).json({ error: "failed" });
  }
}

// Marketing › Newsletter (newsletterSend.js): who is on the list, and sending to them a page at a time from the sweep.
const { runNewsletterIssues, newsletterAdminActions, audienceCount, pastBuyerEmails, recipientRows, mailable } = require("./newsletterSend");
const { newsletterGroups, ORDER_FIELDS: GROUP_ORDER_FIELDS } = require("./newsletterGroups");
async function newsletterOptedOutIds() {
  const snap = await db.collection("marketing-optout").select().limit(50000).get();
  return new Set(snap.docs.map(d => d.id));
}
/** The people still waiting for a launch, as rows to mail: they asked to hear about this one product (launches.js). */
async function launchWaitingRows(group) {
  const found = await launches.waitingFor(db, group?.id);
  return (found?.emails || []).map(email => ({ id: email, data: { email, status: "buyer" } }));
}
async function listNewsletterSubscribers(afterId, limit, to = "list", group = null) {
  // The people who missed an earlier one: walked as that one was, then checked against who opened it (newsletterMissed.js).
  if (to === "unopened") return listNewsletterSubscribers(afterId, limit, group?.of?.to || "list", group?.of?.group || null);
  if (to === "list") {
    let query = db.collection("newsletter").orderBy("__name__");
    if (afterId) query = query.startAfter(afterId);
    const snap = await query.limit(limit).get();
    return snap.docs.map(d => ({ id: d.id, data: d.data() }));
  }
  return (await (to === "launch" ? launchWaitingRows(group) : newsletterRecipients(to))).filter(r => !afterId || r.id > afterId).slice(0, limit);
}
// Past buyers (newsletterSend.js pastBuyerEmails), merged with the list when asked. Read whole: a shop's two years of orders.
const NEWSLETTER_BUYER_FIELDS = ["customer", "paymentStatus", "paidAt", "createdAt", "isTest", "sandboxPayment", "practiceOrder"];
async function newsletterRecipients(to) {
  const [list, orders] = await Promise.all([
    to === "buyers" ? Promise.resolve({ docs: [] }) : db.collection("newsletter").limit(20000).get(),
    db.collection("orders").select(...NEWSLETTER_BUYER_FIELDS).limit(20000).get(),
  ]);
  return recipientRows(list.docs.map(d => ({ id: d.id, data: d.data() })), pastBuyerEmails(orders.docs.map(d => d.data()), Date.now()), to);
}
const customerGroups = newsletterGroups({
  db, optOutId, currency: () => shopCurrency(),
  inPersonSales: async () => {
    const store = require("./inventoryLinkStore");
    try { return await store.readBooksSoldSince(0); } catch (err) { if (store.connectionProblem(err) === "no-stockroom") return []; throw err; }
  },
});
/** Who is in these saved groups of customers now, and how many of them the mailing list lets the shop write to. */
async function newsletterGroupMembers(groups, { list, optedOut, orderDocs } = {}) {
  const [listed, out] = await Promise.all([list || db.collection("newsletter").limit(20000).get().then(s => s.docs), optedOut || newsletterOptedOutIds()]);
  const reachable = new Set(listed.map(d => mailable(d.data(), out, optOutId)).filter(Boolean));
  return customerGroups.membersOf(groups, { mayReach: email => reachable.has(email), optedOut: out, orderDocs });
}
/** Early access to a launch (earlyAccess.js): the same groups, and the same rule about who may be written to. */
const launchDesk = earlyAccess.earlyDesk({
  db, optOutId, groups: customerGroups, optedOut: newsletterOptedOutIds,
  reachable: async () => {
    const [list, out] = await Promise.all([db.collection("newsletter").limit(20000).get(), newsletterOptedOutIds()]);
    return new Set(list.docs.map(d => mailable(d.data(), out, optOutId)).filter(Boolean));
  },
  waiting: async bookId => launches.peopleOf((await db.collection("stockAlerts").where("bookId", "==", bookId).limit(launches.MAX_PEOPLE).get()).docs.map(d => d.data()).filter(d => d.status === "waiting" || d.status === "sending")),
  address: async () => footerAddress(((await db.collection("settings").doc("website").get()).data() || {}).location),
});
const newsletterGroupsNow = async (groups, read) => (groups.length ? await newsletterGroupMembers(groups, read) : []).map(({ emails, people: _people, ...g }) => ({ ...g, audience: emails.size }));
/** Everyone a newsletter could go to, with how many that is: the orders and the list are read once for all of them. */
async function newsletterAudiences() {
  const [list, optedOut, orders, saved] = await Promise.all([
    db.collection("newsletter").limit(20000).get(), newsletterOptedOutIds(),
    db.collection("orders").select(...new Set([...NEWSLETTER_BUYER_FIELDS, ...GROUP_ORDER_FIELDS])).limit(20000).get(), customerGroups.saved(),
  ]);
  const rows = list.docs.map(d => ({ id: d.id, data: d.data() })), bought = pastBuyerEmails(orders.docs.map(d => d.data()), Date.now());
  const count = to => audienceCount(recipientRows(rows, bought, to).map(r => r.data), optedOut, optOutId);
  return { counts: { list: count("list"), buyers: count("buyers"), everyone: count("everyone") }, groups: await newsletterGroupsNow(saved, { list: list.docs, optedOut, orderDocs: orders.docs }) };
}
const newsletterMissedBy = (issueId, emails) => require("./newsletterMissed").missedBy({ db, optOutId }, issueId, emails);
async function newsletterAudience(to = "list", group = null) {
  if (to === "group") return group ? (await newsletterGroupsNow([group]))[0].audience : 0;
  const optedOut = await newsletterOptedOutIds();
  if (to === "unopened") {
    const rows = await listNewsletterSubscribers("", 20000, to, group);
    return (await newsletterMissedBy(group.id, rows.map(r => mailable(r.data, optedOut, optOutId)))).size;
  }
  if (to === "launch") return audienceCount((await launchWaitingRows(group)).map(r => r.data), optedOut, optOutId);
  if (to === "list") {
    const subscribers = await db.collection("newsletter").limit(20000).get();
    return audienceCount(subscribers.docs.map(d => d.data()), optedOut, optOutId);
  }
  return audienceCount((await newsletterRecipients(to)).map(r => r.data), optedOut, optOutId);
}
/** What the "It's cheaper now" emails are sent with, from the product page and from the sweep. */
async function priceDropSendDeps() {
  return {
    compileEmailTemplate, siteLink, escapeHtml, sign: shopSign, language: emailFrench.shopLanguage,
    unsubscribeUrl: await newsletterUnsubscribeLink(), sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
  };
}
async function newsletterUnsubscribeLink() {
  const key = await marketingUnsubscribeKey();
  return email => siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(normMarketingEmail(email))}&t=${unsubscribeToken(email, key)}`);
}
// Marketing › Newsletter › results (newsletterResults.js): signed links and the opened picture, and the figures from them.
const { trackerFor: newsletterTrackerFor, refreshResults: refreshNewsletterResults, newsletterReaderActions } = require("./newsletterResults");
const newsletterTracker = async () => newsletterTrackerFor({
  secret: await marketingUnsubscribeKey(), siteUrl: shopConfig.siteUrl, openLink: params => functionLink(shopConfig, "downloadDigitalAsset", params),
});
const { newsletterClick, newsletterOpen } = newsletterReaderActions({ db, hitLimit, LIMITS, secret: () => marketingUnsubscribeKey() });
async function newsletterItems(ids) {
  const [snaps, settings] = [await db.getAll(...ids.map(id => db.collection("books").doc(id))), await loadNotificationSettings()];
  return snaps.filter(d => d.exists && (d.data().status || "published") === "published").map(d => ({
    id: d.id, title: String(d.data().title || "").slice(0, 200), photo: require("./socialLink").bookPhotos(d.data())[0] || "",
    url: siteLink(`/${productBase(settings.sells)}/${encodeURIComponent(d.data().slug || d.id)}`),
  }));
}
const { handleNewsletterAdmin } = newsletterAdminActions({
  db, requireAdmin, countAudience: newsletterAudience, savedGroups: customerGroups.saved, launchList: id => launches.waitingFor(db, id), groupsNow: newsletterGroupsNow, audiences: newsletterAudiences, compileEmailTemplate, loadNotificationSettings, escapeHtml,
  unsubscribeLink: newsletterUnsubscribeLink, loadItems: newsletterItems, results: ({ id }) => refreshNewsletterResults({ db, id, optOutId }),
  sendEmail: message => lateSendEmail({ ...message, secret: resendSecretValue() }),
});

// Books › edit › Digital product › Tell buyers about a new version (digitalUpdates.js, Digital D2b): one job per product,
// sent a page of orders at a time from the sweep. Orders are read by document id, only the fields the rules need.
const { runDigitalUpdates, digitalUpdateActions, updateAudience } = require("./digitalUpdates");
const DIGITAL_UPDATE_FIELDS = ["items", "customer", "email", "paymentStatus", "status", "disputeStatus", "downloadToken", "isTest", "sandboxPayment", "practiceOrder"];
async function digitalEditionCheck(bookId) {
  const snap = await db.collection("books").doc(String(bookId)).get();
  const book = snap.exists ? snap.data() : null;
  if (!book) return () => false;
  // The order email's own rule: a line downloads unless it is physical; a box set's part goes by the catalog.
  return (variantId, hit) => (hit && !hit.bundle ? !isPhysicalItem(hit.line)
    : catalogDigital(book, variantId ? (book.variants || []).find(v => v && v.id === variantId) || null : null));
}
async function listDigitalUpdateOrders(afterId, limit) {
  let query = db.collection("orders").orderBy("__name__").select(...DIGITAL_UPDATE_FIELDS);
  if (afterId) query = query.startAfter(afterId);
  const snap = await query.limit(limit).get();
  return snap.docs.map(d => ({ id: d.id, data: d.data() }));
}
const digitalUpdateLink = (orderId, order, line) => functionLink(shopConfig, "downloadDigitalAsset", { orderId, itemId: line.itemId, variantId: line.variantId || "", token: order.downloadToken || "" });
const { handleDigitalUpdate } = digitalUpdateActions({
  db, requireAdmin,
  countBuyers: async (bookId) => {
    const snap = await db.collection("orders").select(...DIGITAL_UPDATE_FIELDS).limit(20000).get();
    return updateAudience(snap.docs.map(d => d.data()), bookId, await digitalEditionCheck(bookId));
  },
});

const { handleNewsletterSignup, handleNewsletterConfirm, handlePrivacyRequest, handlePrivacyAdmin, handleMyData } = privacyActions({
  forgetWallet: (key) => walletCards.forget(key),
  db, admin, ADMIN_TO, GIFT_CARD_PERSONAL, LIMITS, RESEND_API_KEY, claimEmailSendDetailed, confirmationEmail,
  confirmedRecord, escapeHtml, findByEmailData, footerAddress, giftCardsFor, hitLimit, marketingUnsubscribeKey,
  neverPaid, normMarketingEmail, optOutId, pendingRecord, privacyRequestRecord, publicOutboxEntry,
  purposeToken, purposeTokenMatches, readAdminSecret, redactedOperationsFields, redactedOrderFields,
  requireAdmin, reviewErasure, sendEmail: lateSendEmail, siteLink, unsubscribeToken,
  // Newsletter › Welcome offer: the code goes out once the address is confirmed.
  sendWelcome: (person) => sendWelcome({
    db, loadNotificationSettings, footerAddress, optOutId, compileEmailTemplate, sendEmail: lateSendEmail, siteLink, sign: shopSign, escapeHtml,
    language: emailFrench.shopLanguage, secret: resendSecretValue(),
  }, person),
});

// The actions createStripeCheckoutSession answers before its checkout rate limit, by body.action. Payment
// creation, manual local orders, unsubscribe and free orders (checkoutPayment.js) run below the limit.
const handleCreateGuestOrder = createGuestOrderActions({ db, planPaused, hitLimit, LIMITS, crypto });

// Sell in person: store credit, gift cards, rewards and points at the counter (tillTabs.js).
const { handleTill } = require("./tillTabs").tillTabs({
  db, requireAdmin, shopTestMode: () => shopTestMode(), today: () => shopDate(), publicErrorMessage,
  givePoints: (...args) => bookingDesk.tillPointsFor(...args), pointsOf: (email) => bookingDesk.tillPointsOf(email),
});

const CHECKOUT_FUNCTION_ACTIONS = {
  shopHelper: handleShopHelper,
  shopActions: handleShopActions,
  create_guest_order: handleCreateGuestOrder,
  myReferralCode: handleMyReferralCode,
  ...stillThinkingActions({ db, hitLimit, LIMITS, loadNotificationSettings, normEmail: normMarketingEmail, optOutId, purposeTokenMatches, readAdminSecret, whoIs: orderRequestIdentity }),
  // "It's cheaper now" (priceDrop.js): the saved list a subscriber's browser sends, and the product page's two questions.
  ...priceDropActions({
    db, requireAdmin, hitLimit, LIMITS, loadNotificationSettings, optOutId, footerAddress: (location) => footerAddress(location),
    provenReader: readerProof({ normEmail: normMarketingEmail, purposeTokenMatches, readAdminSecret, whoIs: orderRequestIdentity }),
    sendDeps: () => priceDropSendDeps(),
  }),
  // Products › Launches (launches.js): what is coming, who is waiting, and past launches.
  ...launches.launchActions({ db, requireAdmin, currency: () => shopCurrency(), early: launchDesk }),
  launchLeave: launches.leaveAction({ db, allowed: req => hitLimit(db, "track", req, LIMITS.track) }),
  // A product page asks whether this visitor is in early (earlyAccess.js): their own link, or their sign-in.
  launchEarly: earlyAccess.earlyAction({ db, key: () => marketingUnsubscribeKey(), identityOf: orderRequestIdentity, allowed: req => hitLimit(db, "track", req, LIMITS.track), optOutId }),
  // Photos in reviews (reviewPhotos.js): the shopper's review with photos, and what the owner decides about it.
  ...reviewPhotoActions({
    db, requireAdmin, hitLimit, LIMITS, remove: () => admin.firestore.FieldValue.delete(),
    bucket: () => admin.storage().bucket(admin.app().options.storageBucket || `${shopConfig.project}.firebasestorage.app`),
  }),
  newsletterClick,
  newsletterSignup: handleNewsletterSignup,
  newsletterConfirm: handleNewsletterConfirm,
  status: handleCheckoutStatus,
  track: handleTrackOrder,
  trackingLink: handleTrackingLink,
  registerPaymentDomain: handleRegisterPaymentDomain,
  platformPayments: handlePlatformPayments,
  customDomains: handleCustomDomains,
  googleConnect: handleGoogleConnect,
  apps: handleApps,
  shippoLink: handleShippoLink,
  receiptInbox: receiptInbox.handleReceiptInbox,
  bankFeed: bankFeed.handleBankFeed,
  bookkeeping: handleBookkeeping,
  social: handleSocial,
  ads: handleAds,
  marketplaces: marketplaces.handleMarketplaces,
  practiceCheckout: handlePracticeCheckout,
  phoneAlerts: phoneAlerts.handlePhoneAlerts,
  tillReceipt: tillReceipt.handleTillReceipt,
  webhookHealth: handleWebhookHealth,
  giftCardAdmin: handleGiftCardAdmin,
  inventoryLink: handleInventoryLinkAdmin,
  backupNow: handleBackupNow,
  restockRefunded: handleRestockRefunded,
  ...adminReportActions({ db, admin, requireAdmin, requireOwner, readAdminSecret, hitLimit, LIMITS, shopHelper, sellsAnswer: shopSellsAnswer }),
  // Studio › Media › Free photos and the photo editor (plan phase 6): public-domain photo search and the shop's own
  // library pictures, admin only.
  ...photoSearchActions({ db, requireAdmin, hitLimit, bucket: () => admin.storage().bucket(admin.app().options.storageBucket || `${shopConfig.project}.firebasestorage.app`) }),
  cancelOrder: handleCancelOrder,
  resolvePaymentMismatch: handleResolveMismatch,
  orderRequest: handleOrderRequest,
  orderAddress: handleOrderAddress,
  accountHome: handleAccountHome,
  accountCard: handleAccountCard,
  accountWallet: handleAccountWallet,
  accountSaved: handleAccountSaved,
  accountAddresses: handleAccountAddresses,
  accountBirthday: handleAccountBirthday,
  orderReceipt: handleOrderReceipt,
  returnLabel: handleReturnLabel,
  stockistPricing: handleStockistPricing,
  membershipPricing: handleMembershipPricing,
  stockistStatus: handleStockistStatus,
  // The trade order page (tradeDesk.js).
  tradeSheet: handleTradeSheet,
  tradeAsk: handleTradeAsk,
  tradeWelcome: handleTradeWelcome,
  paymentLink: handlePaymentLink,
  changeOrder: handleChangeOrder,
  answerDispute: handleAnswerDispute,
  till: handleTill,
  pointsPage: require("./pointsDesk").pointsDesk({ db, requireAdmin, publicErrorMessage, currency: shopCurrency }).handlePointsPage,
  shopCardPage: require("./customerCards").shopCardPage({ db, requireAdmin, publicErrorMessage, today: () => shopDate(), notes: cardNotes }),
  shopCardNote: require("./cardNotes").shopCardNote({ notes: cardNotes, requireAdmin, publicErrorMessage }),
  invoicePay: handleInvoicePay,
  bookingsAdmin: (req, res) => bookingDesk.handleAdmin(req, res),
  bookingsDesk: (req, res) => bookingDesk.handleDesk(req, res),
  eventsAdmin: (req, res) => eventDesk.handleAdmin(req, res),
  linkPageAdmin: (req, res) => linkPageDesk.handleAdmin(req, res),
  rentalsAdmin: (req, res) => rentalDesk.handleAdmin(req, res),
  givingAdmin: (req, res) => givingDesk.handleAdmin(req, res),
  membershipsAdmin: (req, res) => membershipDesk.handleAdmin(req, res),
  repeatsAdmin: (req, res) => repeatDesk.handleAdmin(req, res),
  invoicePayOpen: handleInvoicePayOpen,
  ...bringBackActions({ db, requireAdmin, loadNotificationSettings, optOutId, footerAddress }),
  ...welcomeOfferActions({ db, requireAdmin }),
  makerPages: handleMakerPages,
  makerPageView: handleMakerPageView,
  stockistPages: handleStockistPages,
  stockistPage: handleStockistPage,
  addToOrder: handleCustomerAddOn,
  privacyRequest: handlePrivacyRequest,
  myDataExport: handleMyData,
  myDataErase: handleMyData,
  privacyExport: handlePrivacyAdmin,
  privacyErase: handlePrivacyAdmin,
  newsletterAdmin: handleNewsletterAdmin,
  digitalUpdate: handleDigitalUpdate,
  verifyStripeKeys: handleVerifyStripeKeys,
};

const { handleManualLocalOrder, handleUnsubscribe, handleCompleteFreeOrder, handleStripeCheckout } = checkoutPaymentActions({
  ALLOWED_ORIGINS, canViewOrder, checkoutCurrencyOf, checkoutRefusal, clientIpOf, completeOrderWithoutCard,
  crypto, db, encodeAcquisition, FALLBACK_RATES, getCountryCode, getExchangeRates, GiftCardError, holdOwner,
  loadHoldLimits, normMarketingEmail, optOutId, orderRequestIdentity, orderRequestKey, priceOrder,
  PricingError, publicErrorMessage, readAdminSecret, recalculateOrder, refusePreviousAttemptPaid, releaseStock,
  releaseSupersededAttempt, reserveCheckout, reserveStock, serverGeoCountry, StockHoldError, payments,
  stripeIntentKey, testShop: () => shopConfig.testShop, tokenMatches, practiceFor,
});

// ──────────────────────────────────────────────────────────────
// 1. HTTP Endpoint: Create Stripe Checkout Session (Secure)
// ──────────────────────────────────────────────────────────────
exports.createStripeCheckoutSession = onBrowserRequest(
  // SHIPPO_API_TOKEN: live carrier rates are re-priced here; STRIPE_WEBHOOK_SECRET: webhook health reports it.
  // RESEND_API_KEY: Admin › Gift cards emails codes through this function (Gmail first, Resend fallback).
  { secrets: withPlatformKey([STRIPE_SECRET_KEY, SHIPPO_API_TOKEN, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY]) },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const action = req.body?.action;
    // Own keys only: a body action like "constructor" or ["aiWrite"] must never reach a handler.
    if (typeof action === "string" && Object.hasOwn(CHECKOUT_FUNCTION_ACTIONS, action)) {
      return CHECKOUT_FUNCTION_ACTIONS[action](req, res);
    }
    // Payment creation is limited per visitor so bots can't test stolen cards here.
    if (!(await hitLimit(db, "checkout", req, LIMITS.checkout))) {
      res.status(429).json({ error: "Too many checkout attempts. Please wait a few minutes and try again." });
      return;
    }
    if (req.body?.action === 'createManualLocalOrder') return handleManualLocalOrder(req, res);
    if (req.body?.action === "unsubscribe") return handleUnsubscribe(req, res);
    if (req.body?.action === "completeFreeOrder") return handleCompleteFreeOrder(req, res);
    return handleStripeCheckout(req, res);
  }
);


// Stripe signs every delivery with "t=<timestamp>,v1=<signature>[,…]".
function looksLikeStripeSignature(sig) {
  return typeof sig === "string" && /(^|,)t=\d+/.test(sig) && /(^|,)v1=[0-9a-f]+/.test(sig);
}

// A delivery that verified but failed while updating the order (Stripe will retry):
// shown in Webhook health so "Working" never hides a failing handler.
async function recordWebhookProcessingFailure(event, err) {
  await db.collection("adminSecrets").doc("stripeWebhookStatus").set({
    lastProcessingFailureAt: new Date().toISOString(),
    lastProcessingFailure: `${event?.type || "event"}: ${String(err?.message || err).slice(0, 300)}`,
  }, { merge: true }).catch(() => {});
}
// Inventory › Inventory app link (docs/INVENTORY_LINK.md). Admin only; never a payment path.
function inventoryLinkDeps() {
  const store = require("./inventoryLinkStore");
  return { db, store, now: () => new Date(), adminUrl: siteLink("/admin") };
}

// Marks a Stripe-paid order paid: stock, discount usage, download token and
// analytics, once (idempotent — a repeat sees "paid" and only refreshes the
// Stripe ids). `session` is a Checkout Session, or a PaymentIntent shaped like
// one, that the server itself fetched from Stripe or received in a signed
// webhook — never browser data. The amount and currency must match the payment
// this order was created for.
// The shopper's email for a payment refunded because it arrived after the checkout closed (paymentPages.js): the press's
// own "Order refunded" email (Settings › Notifications) with one plain paragraph saying why. Sent once per payment.
async function sendLateRefundEmail(orderId, order, { amountMinor, currency, paymentIntentId }) {
  const to = order.customer?.email;
  const notificationSettings = await loadNotificationSettings();
  if (!to || notificationSettings.order_refunded?.enabled === false) return;
  const compiled = compileEmailTemplate("order_refunded", notificationSettings, {
    customer_name: order.customer?.name || "there",
    order_id: order.orderId || orderId,
    total_price: refundAmountText({ refund: { amount: Number(amountMinor || 0) / 100, currency: String(currency || "").toUpperCase() } }),
    button_url: await orderTrackUrl(orderId, order),
  }, `<p style="margin-top:20px;font-size:13px;line-height:1.6;">${emailFrench.inWords(emailFrench.emailLanguage(order), {
    fr: "Votre paiement nous est parvenu après la fermeture du paiement : les articles n'étaient plus réservés pour vous et cette commande n'a pas été passée. Nous avons remboursé le montant au complet. N'hésitez pas à commander de nouveau.",
    es: "Tu pago nos llegó cuando el pago ya se había cerrado: los artículos ya no estaban reservados para ti y este pedido no se hizo. Te hemos devuelto el importe completo. Puedes volver a hacer el pedido cuando quieras.",
    de: "Deine Zahlung kam an, als die Kasse schon geschlossen war: Die Artikel waren nicht mehr für dich reserviert und diese Bestellung wurde nicht aufgegeben. Wir haben den vollen Betrag erstattet. Du kannst gern noch einmal bestellen.",
    en: `Your payment reached us after the checkout had closed, so ${sellsBooks(notificationSettings.sells) ? "the books were" : "your items were"} no longer set aside for you and this order wasn't placed. We've refunded the full amount. You're welcome to order again.` })}</p>`, { language: emailFrench.emailLanguage(order) });
  await sendOrderEmailOnce(orderId, `latePaymentRefund_${paymentIntentId}`, {
    to, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
  });
}

const STRIPE_WEBHOOK_AUTHORITY = Symbol("verified Stripe webhook"); // Stripe shops only (an internal name)
async function markStripeOrderPaid(orderId, session, opts = {}) {
    if (opts.authority !== STRIPE_WEBHOOK_AUTHORITY) throw new Error("Stripe orders require a verified webhook."); // Stripe shops only (internal)
    let duplicateAlert = null;
    const initialOrder = await db.collection("orders").doc(orderId).get();
    // A Square payment made after the order's payment page should have closed (its stock hold had ended): never marked
    // paid, no stock taken, refunded in full and the shopper told (paymentPages.js, code plan 5.1).
    if (initialOrder.exists && paidAfterHold(initialOrder.data(), session)) {
      await paymentPages.refundLatePayment(orderId, session);
      return false;
    }
    if (initialOrder.exists) {
      const initial = initialOrder.data();
      const amountCheck = paidAmountCheck(initial, session.amount_total, session.currency);
      // Sandbox payments skip the stock check, except on the test shop and for practice orders (see reserveForConfirmedPayment).
      if (amountCheck.ok && ((session.livemode !== false && initial.stripeMode !== "test") || sandboxTakesStock(initial, shopConfig.testShop))
          && initial.paymentStatus !== "paid" && initial.status !== "cancelled"
          && !await reserveForConfirmedPayment(orderId, CARD(), typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id)) return false;
    }

    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id || null;
    const receipt = at => ({
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      stripeAccountId: opts.account || null,
      stripeMode: session.livemode ? "live" : "test",
      stripeAmountTotal: session.amount_total,
      stripeCurrency: session.currency,
      updatedAt: at,
    });
    const result = await settlePayment(orderId, {
      provider: CARD(),
      message: opts.message,
      receipt: receipt(new Date().toISOString()),
      // A sandbox (test-mode) payment is a rehearsal: flag the order as a test order
      // (kept out of fulfillment, revenue and launch readiness) and never touch
      // real stock or discount usage.
      sandbox: order => session.livemode === false || order.stripeMode === "test",
      verify: (order, now) => {
        duplicateAlert = null; // a retried attempt must not keep the last attempt's value
        if (order.paymentStatus === "paid") {
          const samePayment = !order.stripePaymentIntentId || !paymentIntentId || order.stripePaymentIntentId === paymentIntentId;
          if (samePayment) return { reason: "already-paid", update: receipt(now) };
          // A second, separate Stripe payment for an order that is already paid (two tabs, a retry):
          // keep the original ids so refunds and disputes still find the first charge, and flag it.
          if ((order.duplicatePayments || []).some(p => p.paymentIntentId === paymentIntentId)) return { reason: "duplicate" };
          duplicateAlert = { orderId, paymentIntentId, amount: session.amount_total, currency: session.currency };
          return { reason: "duplicate", update: {
            duplicatePayments: [...(order.duplicatePayments || []), { provider: "stripe", paymentIntentId, sessionId: session.id, amountMinor: session.amount_total, currency: session.currency, at: now }],
            paymentMismatch: { duplicate: true, provider: "stripe", paymentIntentId, at: now },
            updatedAt: now,
            activity: [...(order.activity || []), { type: "event", message: `A second ${CARD()} payment (${paymentIntentId || session.id}) arrived for this already-paid order. Refund it in the ${CARD()} Dashboard.`, createdAt: now }],
          } };
        }
        // Money arrived for an order the shop had already cancelled: don't revive it (stock, emails,
        // fulfillment). Record the payment and leave it in Needs attention so the admin refunds it.
        if (order.status === "cancelled") {
          if (order.paymentMismatch?.paidAfterCancel && order.paymentMismatch.paymentIntentId === paymentIntentId) return { reason: "cancelled" };
          return { reason: "cancelled", update: {
            ...receipt(now),
            paymentMismatch: { paidAfterCancel: true, provider: "stripe", paymentIntentId, at: now },
            activity: [...(order.activity || []), { type: "event", message: `${CARD()} payment ${paymentIntentId || session.id} arrived after this order was cancelled. Not marked paid — refund it in the ${CARD()} Dashboard or reopen the order with the customer.`, createdAt: now }],
          } };
        }
        const amountCheck = paidAmountCheck(order, session.amount_total, session.currency);
        if (!amountCheck.ok) {
          console.error(`Stripe amount mismatch on order ${orderId}`, amountCheck);
          return { reason: "amount-mismatch", update: {
            ...receipt(now),
            paymentMismatch: { ...amountCheck, provider: "stripe", paymentIntentId, at: now },
            activity: [...(order.activity || []), { type: "event", message: `${CARD()} payment did not match the order total (expected ${amountCheck.expected.minor} ${amountCheck.expected.currency}, got ${amountCheck.paid.minor} ${amountCheck.paid.currency}). Not marked paid — refund or review in ${CARD()}.`, createdAt: now }],
          } };
        }
        return null;
      },
    });

    if (duplicateAlert) {
      await sendEmail({
        queue: "paidTwiceAlert",
        secret: RESEND_API_KEY.value(),
        to: ADMIN_TO(),
        subject: `⚠ Order ${duplicateAlert.orderId} was paid twice`,
        html: `<p>${CARD()} took a second payment (${escapeHtml(duplicateAlert.paymentIntentId || "")}, ${(Number(duplicateAlert.amount) / 100).toFixed(2)} ${escapeHtml(String(duplicateAlert.currency || "").toUpperCase())}) for order <strong>${escapeHtml(duplicateAlert.orderId)}</strong>, which was already paid.</p><p>Refund the second payment in the ${CARD()} Dashboard. The order keeps its first payment.</p>`,
      }).catch(err => console.warn("duplicate payment alert failed:", err.message));
    }
  return result.paid;
}

/** Refunded without the card provider moving money: store credit, or money the owner handed back (orderEdits.js). */
const outsideRefunded = order => Math.max(0, Math.floor(Number(order?.refundedOutsideMinor) || 0));
/**
 * Whether a refunded total the provider reports closes the order. A changed order can have given everything back and still
 * be packed, so once part went back outside the card only a refund of the whole order closes it.
 */
const reachesAll = (order, refundedMinor, chargedMinor) => refundedMinor >= chargedMinor
  && (!outsideRefunded(order) || !!(order.refundRequest && !order.refundRequest.partial));

// Records a refund on an order, whoever made it (admin, Stripe/PayPal dashboard, a lost
// dispute): stock back (unless declined), the discount use given back and revenue
// reversed — each at most once. A pending refund does all of that now and only
// flips paymentStatus to "refunded" when it completes.
async function applyOrderRefund(orderId, { provider, refundId = null, amountMinor = null, currency = null, status = "succeeded", restock, reason = "", actor = "system", note = "" }) {
  const orderRef = db.collection("orders").doc(orderId);
  let reversal = null;
  let alreadyRecorded = false;
  await db.runTransaction(async transaction => {
    reversal = null;
    alreadyRecorded = false;
    const snap = await transaction.get(orderRef);
    if (!snap.exists) { alreadyRecorded = true; return; }
    const order = snap.data();
    const now = new Date().toISOString();
    const done = status === "succeeded";
    const label = provider === "stripe" ? CARD() : provider === "paypal" ? "PayPal" : provider === "dispute" ? "Lost dispute" : "Manual";
    const amountText = amountMinor != null ? ` for ${(amountMinor / 100).toFixed(2)} ${String(currency || "").toUpperCase()}` : "";

    if (order.paymentStatus === "refunded") { alreadyRecorded = true; return; }
    if (order.paymentStatus === "refund_pending") {
      // Stock, discount and revenue were handled when the refund started.
      if (!done) { alreadyRecorded = true; return; }
      transaction.update(orderRef, {
        paymentStatus: "refunded",
        ...(provider === "dispute" && order.customerRequest?.status === "open" ? { customerRequest: { ...order.customerRequest, status: "handled" } } : {}),
      ...(order.returnProgress && !["rejected", "closed"].includes(order.returnProgress.state) && provider !== "dispute" ? { returnProgress: { ...order.returnProgress, state: "completed", updatedAt: now }, customerRequest: { ...order.customerRequest, status: "handled" } } : {}),
        ...(order.refund ? { refund: { ...order.refund, status: "succeeded" } } : {}),
        updatedAt: now,
        activity: [...(order.activity || []), { type: "event", message: `${label} refund completed${amountText}${note ? ` — ${note}` : ""}.`, createdAt: now }],
      });
      return;
    }
    if (order.paymentStatus !== "paid") { alreadyRecorded = true; return; }

    const opsSnap = order.returnProgress ? await transaction.get(db.collection("order-operations").doc(orderId)) : null;
    // Copies an earlier partial refund already put back are not restocked a second time.
    const itemList = withoutRestocked(returnRestockItems(order, opsSnap?.data()?.returnCase), order);
    const sandboxPaid = order.sandboxPayment === true;
    // Without an explicit choice (Dashboard/PayPal refunds, sweeps) books that already left the shop
    // are not put back on the shelf; the admin's saved choice or an explicit flag always wins.
    const wantsRestock = restock !== undefined ? restock !== false
      : typeof order.refundRequest?.restock === "boolean" ? order.refundRequest.restock
      : !leftTheShop(order);
    // A sandbox payment took no stock, so there is none to put back, except on the test shop (sandboxStockTaken).
    const shouldRestock = (!sandboxPaid || sandboxStockTaken(order, shopConfig.testShop)) && wantsRestock && itemList.length > 0 && order.inventoryRestockedAt == null;
    const books = shouldRestock ? await readBooks(transaction, db, itemList) : new Map();
    const shouldReverseDiscount = !sandboxPaid && order.appliedDiscount?.id && order.discountUsageReversedAt == null;
    const discountRef = shouldReverseDiscount ? db.collection("discounts").doc(order.appliedDiscount.id) : null;
    const discountDoc = discountRef ? await transaction.get(discountRef) : null;
    // A full refund also gives back what gift cards paid, once.
    const charged = chargedRedemptions(order);
    const shouldRestoreGiftCards = !!order.giftCardsDebitedAt && !order.giftCardsRestoredAt && charged.length > 0;
    const giftCards = shouldRestoreGiftCards ? await readGiftCards(transaction, db, charged) : new Map();
    // Gift cards this order bought stop working once their purchase is refunded.
    const issuedCards = !order.giftCardsVoidedAt ? await readGiftCards(transaction, db, cardsMadeBy(order)) : new Map();

    if (shouldRestock) writeStock(transaction, db, itemList, books, 1, now);
    if (shouldRestoreGiftCards) writeGiftCardChange(transaction, db, orderId, charged, giftCards, 1, now);
    for (const [cardId, card] of issuedCards) {
      if (card.enabled === false) continue;
      transaction.update(db.collection("giftCards").doc(cardId), { enabled: false, history: withHistory(card, { type: "disabled", minor: 0, orderId, reason: "Purchase refunded", at: now }), updatedAt: now });
    }
    if (discountRef && discountDoc?.exists) {
      transaction.update(discountRef, { usageCount: Math.max(0, (Number(discountDoc.data().usageCount) || 0) - 1), updatedAt: now });
    }
    transaction.update(orderRef, {
      paymentStatus: done ? "refunded" : "refund_pending",
      ...(provider === "dispute" && order.customerRequest?.status === "open" ? { customerRequest: { ...order.customerRequest, status: "handled" } } : {}),
      ...(order.returnProgress && !["rejected", "closed"].includes(order.returnProgress.state) && provider !== "dispute" ? { returnProgress: { ...order.returnProgress, state: done ? "completed" : "refund_pending", updatedAt: now }, customerRequest: { ...order.customerRequest, status: "handled" } } : {}),
      status: "cancelled",
      // What the order looked like before the refund, so a refund the bank later rejects can be undone.
      preRefund: { status: order.status || null, returnProgress: order.returnProgress || null, customerRequest: order.customerRequest || null },
      refund: {
        id: refundId,
        provider,
        amount: amountMinor != null ? amountMinor / 100 : Number(order.total) || 0,
        // A manual refund records the order total, which is in the shop's currency; a provider refund is in the currency it reports.
        currency: amountMinor != null ? String(currency || order.checkoutCurrency || shopCurrency()).toUpperCase() : shopCurrency(),
        reason: String(reason || order.refundRequest?.reason || "").slice(0, 500),
        status: done ? "succeeded" : "pending",
        actor,
        createdAt: now,
      },
      refundedAt: now,
      refundedBy: actor,
      ...(amountMinor != null ? { refundedAmountMinor: amountMinor } : {}),
      ...(shouldRestock ? {
        inventoryRestockedAt: now,
        restockedItems: itemList.map(item => ({ id: item.id, variantId: item.variantId || null, quantity: Number(item.quantity) || 0,
          ...(Array.isArray(item.components) && item.components.length ? { components: item.components.map(part => ({ id: part.id, variantId: part.variantId || null, quantity: Number(part.quantity) || 1 })) } : {}) })),
      } : {}),
      ...(discountRef ? { discountUsageReversedAt: now } : {}),
      ...(shouldRestoreGiftCards ? { giftCardsRestoredAt: now } : {}),
      ...(issuedCards.size ? { giftCardsVoidedAt: now } : {}),
      updatedAt: now,
      activity: [...(order.activity || []), {
        type: "event",
        message: `${label} refund ${done ? "completed" : "started"}${amountText}${shouldRestock ? "; inventory restocked" : ""}${shouldRestoreGiftCards ? `; ${charged.reduce((sum, r) => sum + (Number(r.minor) || 0), 0) / 100} ${shopCurrency()} put back on gift cards` : ""}${note ? ` — ${note}` : ""}.`,
        createdAt: now,
        actor,
      }],
    });
    // Revenue was recorded as order.total (base currency) at payment time; reverse that figure.
    reversal = sandboxPaid ? null : { revenue: Number(order.total) || 0, paidDay: typeof order.paidAt === "string" ? order.paidAt.split("T")[0] : null };
  });

  if (reversal) {
    const day = reversal.paidDay || new Date().toISOString().split("T")[0];
    await db.collection("analytics").doc(day).set({
      date: day,
      orders: admin.firestore.FieldValue.increment(-1),
      revenue: admin.firestore.FieldValue.increment(-(reversal.revenue || 0)),
      refunds: admin.firestore.FieldValue.increment(1),
      refundedRevenue: admin.firestore.FieldValue.increment(reversal.revenue || 0),
    }, { merge: true });
  }
  return { alreadyRecorded };
}

// A partial refund the admin made (Order detail › Refund with a smaller amount, or a return where
// only some books came back). The order stays paid with `partiallyRefunded` and a running
// `refundedAmountMinor` — the same state a Stripe Dashboard partial refund leaves — and only the
// lines the owner ticked (or the inspected resellable copies of a return) go back to stock.
// Recorded once per provider refund id; discount use, gift cards and revenue are left alone.
// Changing a paid order (orderEdits.js) records its steps here too: `changeId` names the step (recorded once), `outside`
// money never went through the card provider (store credit, or handed back by the owner), so the provider's own total is
// that much lower; `quiet` leaves out the refund email; `credit` { id, data } is a gift card made in the same step.
async function applyPartialRefund(orderId, { provider, refundId = null, amountMinor, already = 0, currency = null, status = "succeeded", restockLines = [], fromReturn = false, reason = "", actor = "system", claimedAt = null, changeId = null, outside = false, quiet = false, credit = null }) {
  const orderRef = db.collection("orders").doc(orderId);
  let alreadyRecorded = false;
  await db.runTransaction(async transaction => {
    alreadyRecorded = false;
    const snap = await transaction.get(orderRef);
    if (!snap.exists) { alreadyRecorded = true; return; }
    const order = snap.data();
    const records = Array.isArray(order.partialRefunds) ? order.partialRefunds : [];
    if (order.paymentStatus !== "paid" || (refundId && records.some(r => r && r.id === refundId)) || (changeId && records.some(r => r && r.changeId === changeId))) { alreadyRecorded = true; return; }
    const now = new Date().toISOString();
    // Sandbox payments never touch real stock, except on the test shop (sandboxStockTaken).
    const lines = order.sandboxPayment === true && !sandboxStockTaken(order, shopConfig.testShop) ? [] : restockLines;
    const books = lines.length ? await readBooks(transaction, db, lines) : new Map();
    if (lines.length) writeStock(transaction, db, lines, books, 1, now);
    if (credit) transaction.set(db.collection("giftCards").doc(credit.id), credit.data);
    const label = provider === "stripe" ? CARD() : provider === "paypal" ? "PayPal" : provider === "credit" ? "Store credit" : "Manual";
    const cur = String(currency || order.expectedCurrency || shopCurrency()).toUpperCase();
    // Stripe/PayPal may already have reported this refund (webhook first): never count it twice.
    const total = Math.max(refundedSoFar(order), already + amountMinor);
    const finishReturn = fromReturn && order.returnProgress?.state === "inspected";
    transaction.update(orderRef, {
      partiallyRefunded: true,
      refundedAmountMinor: total,
      ...(outside ? { refundedOutsideMinor: outsideRefunded(order) + amountMinor } : {}),
      ...(quiet ? { refundedQuietMinor: (Number(order.refundedQuietMinor) || 0) + amountMinor } : {}),
      partialRefunds: [...records, { id: refundId, provider, amountMinor, currency: cur, status, ...(changeId ? { changeId } : {}), reason: String(reason || "").slice(0, 500), actor, createdAt: now,
        restocked: lines.map(line => ({ index: line.index, quantity: line.quantity })) }],
      ...(lines.length ? { partialRestockedItems: [...(Array.isArray(order.partialRestockedItems) ? order.partialRestockedItems : []),
        ...lines.map(line => ({ index: line.index, id: line.id, variantId: line.variantId || null, quantity: line.quantity, at: now }))] } : {}),
      ...(provider === "paypal" && refundId ? { paypalRefundIds: [...(Array.isArray(order.paypalRefundIds) ? order.paypalRefundIds : []), refundId] } : {}),
      ...(!claimedAt || order.refundRequest?.at === claimedAt ? { refundRequest: null } : {}),
      ...(finishReturn ? { returnProgress: { ...order.returnProgress, state: "completed", updatedAt: now }, customerRequest: { ...order.customerRequest, status: "handled" } } : {}),
      updatedAt: now,
      activity: [...(order.activity || []), {
        type: "event",
        message: `${label} partial refund ${status === "pending" ? "started" : "made"}: ${(amountMinor / 100).toFixed(2)} ${cur} (${(total / 100).toFixed(2)} ${cur} refunded so far)${lines.length ? `; ${lines.reduce((n, l) => n + l.quantity, 0)} cop${lines.reduce((n, l) => n + l.quantity, 0) === 1 ? "y" : "ies"} back in stock` : ""}${reason ? ` — ${String(reason).slice(0, 200)}` : ""}. The order stays paid.`,
        createdAt: now,
        actor,
      }],
    });
  });
  return { alreadyRecorded };
}

// A refund Stripe accepted (order went to refund_pending, stock back, discount use and revenue
// reversed) that then failed at the bank: the customer still paid, so undo exactly what
// applyOrderRefund did, once. Only for a refund_pending order; the "failed" refund is recorded.
// An order put back to paid without a new payment (a refund the bank rejected, maybe weeks later) may
// not be on the refund/dispute safety net's record; this asks the next sweep to re-read every paid order
// (reversalSchedule.js scanPlan) instead of waiting up to 6 hours for the regular re-read.
const reversalRecheckRef = () => db.collection("systemStatus").doc("stripeReversalRecheck");
async function requestReversalRecheck(orderId) {
  await reversalRecheckRef().set({ at: new Date().toISOString(), orderId })
    .catch(err => console.warn(`Could not ask the refund/dispute check to re-read orders (${orderId}):`, err.message));
}

async function revertFailedRefund(orderId, { refundId = null, source = "", chargeUnrefunded = false } = {}) {
  const orderRef = db.collection("orders").doc(orderId);
  let revenue = null;
  let reverted = false;
  await db.runTransaction(async transaction => {
    revenue = null;
    reverted = false;
    const snap = await transaction.get(orderRef);
    if (!snap.exists) return;
    const order = snap.data();
    // A refund Stripe reported as succeeded (card refunds usually do) or one made in the Dashboard can
    // still be rejected by the issuer later. Undo a "refunded" Stripe order only when this is that
    // refund's id, or the caller read the charge and saw nothing was refunded.
    const refundedByStripe = order.paymentStatus === "refunded" && order.refund?.provider === "stripe" && order.refund?.status !== "failed"
      && ((refundId && order.refund.id === refundId) || (chargeUnrefunded === true && (!refundId || !order.refund.id || order.refund.id === refundId)));
    if (order.paymentStatus !== "refund_pending" && !refundedByStripe) return;
    // Another refund on this order failed, not the one it is waiting for.
    if (refundId && order.refund?.id && order.refund.id !== refundId) return;
    const now = new Date().toISOString();
    const sandboxPaid = order.sandboxPayment === true;
    const restocked = order.inventoryRestockedAt != null && Array.isArray(order.restockedItems) ? order.restockedItems : [];
    const books = restocked.length ? await readBooks(transaction, db, restocked) : new Map();
    const discountRef = order.discountUsageReversedAt != null && order.appliedDiscount?.id ? db.collection("discounts").doc(order.appliedDiscount.id) : null;
    const discountDoc = discountRef ? await transaction.get(discountRef) : null;
    const charged = order.giftCardsRestoredAt ? chargedRedemptions(order) : [];
    const cards = charged.length ? await readGiftCards(transaction, db, charged) : new Map();
    const voided = order.giftCardsVoidedAt ? await readGiftCards(transaction, db, cardsMadeBy(order)) : new Map();
    const giftShort = charged.length ? debitShortfall(charged, cards) : null;
    const notes = [];

    if (restocked.length && writeStock(transaction, db, restocked, books, -1, now)) notes.push("some of the restocked copies had already sold, so stock may be oversold");
    if (discountRef && discountDoc?.exists) transaction.update(discountRef, { usageCount: (Number(discountDoc.data().usageCount) || 0) + 1, updatedAt: now });
    if (charged.length && !giftShort) writeGiftCardChange(transaction, db, orderId, charged, cards, -1, now);
    if (giftShort) notes.push("a gift card's balance was spent after the refund, so its part could not be taken back — reconcile it in Gift cards");
    for (const [cardId, card] of voided) {
      const last = Array.isArray(card.history) ? card.history[card.history.length - 1] : null;
      if (card.enabled !== false || !last || last.type !== "disabled" || last.orderId !== orderId) continue;
      transaction.update(db.collection("giftCards").doc(cardId), { enabled: true, history: withHistory(card, { type: "enabled", minor: 0, orderId, reason: "Refund failed", at: now }), updatedAt: now });
    }
    const before = order.preRefund || {};
    transaction.update(orderRef, {
      paymentStatus: "paid",
      status: before.status && before.status !== "cancelled" ? before.status : "processing",
      ...(before.returnProgress ? { returnProgress: before.returnProgress } : {}),
      ...(before.customerRequest ? { customerRequest: before.customerRequest } : {}),
      refund: { ...(order.refund || {}), status: "failed", failedAt: now },
      refundFailedAt: now,
      refundRequest: null,
      refundedAt: null,
      // What went back outside the card (store credit for a changed order) still did.
      refundedAmountMinor: outsideRefunded(order) || null,
      preRefund: null,
      ...(restocked.length ? { inventoryRestockedAt: null, restockedItems: null } : {}),
      ...(discountRef ? { discountUsageReversedAt: null } : {}),
      ...(charged.length && !giftShort ? { giftCardsRestoredAt: null } : {}),
      ...(voided.size ? { giftCardsVoidedAt: null } : {}),
      updatedAt: now,
      activity: [...(order.activity || []), {
        type: "event",
        message: `${CARD()} refund failed${source ? ` (${source})` : ""}: the customer was not refunded. The order is paid again${restocked.length ? "; restocked copies taken back out of stock" : ""}${notes.length ? `; ${notes.join("; ")}` : ""}. Refund again or contact the customer.`,
        createdAt: now,
      }],
    });
    reverted = true;
    revenue = sandboxPaid ? null : { amount: Number(order.total) || 0, paidDay: typeof order.paidAt === "string" ? order.paidAt.split("T")[0] : null };
  });
  // Ask the refund/dispute sweep to re-read every paid order before anything else can
  // throw: a retried webhook finds the order already paid again and can't ask a second time.
  if (reverted) await requestReversalRecheck(orderId);
  if (revenue) {
    const day = revenue.paidDay || new Date().toISOString().split("T")[0];
    await db.collection("analytics").doc(day).set({
      date: day,
      orders: admin.firestore.FieldValue.increment(1),
      revenue: admin.firestore.FieldValue.increment(revenue.amount),
      refunds: admin.firestore.FieldValue.increment(-1),
      refundedRevenue: admin.firestore.FieldValue.increment(-revenue.amount),
    }, { merge: true });
  }
  return { reverted };
}

// Brings a paid order in line with what Stripe says happened to its charge after
// payment: a full refund (order refunded + cancelled, stock back, revenue
// reversed — once), a partial refund (amount recorded, order stays paid), or a
// dispute (status recorded). Used by the charge.refunded webhook AND by the
// direct Stripe checks, so a missed webhook can't leave a refunded order "Paid".
async function syncStripeReversal(orderId, { charge, dispute = null, source }) {
  const r = reversalState(charge, dispute);
  const orderRef = db.collection("orders").doc(orderId);
  let fullRefund = null, outsideMinor = 0;
  await db.runTransaction(async transaction => {
    fullRefund = null;
    const orderDoc = await transaction.get(orderRef);
    if (!orderDoc.exists) return;
    const order = orderDoc.data();
    outsideMinor = outsideRefunded(order);
    const now = new Date().toISOString();
    const notes = [];
    const update = {};

    if (r.disputeStatus && r.disputeStatus !== order.disputeStatus) {
      update.disputeStatus = r.disputeStatus;
      if (dispute?.id) update.disputeId = dispute.id;
      notes.push(`${CARD()} dispute ${r.disputeStatus.replace(/_/g, " ")} (${source}).`);
    }

    // Money taken after the order was cancelled (or for the wrong amount), now fully refunded:
    // the problem is dealt with, so it leaves Needs attention and the alerts.
    if (r.fullyRefunded && order.paymentMismatch && !mismatchResolved(order) && order.paymentStatus !== "paid") {
      update["paymentMismatch.resolvedAt"] = now;
      update["paymentMismatch.resolvedBy"] = "stripe-refund";
      notes.push(`The unexpected ${CARD()} payment was refunded (${source}).`);
    }

    // The card payment for an order whose gift card fell short, now refunded: nothing left to settle.
    if (r.fullyRefunded && order.giftCardConflict && !order.giftCardConflict.resolvedAt && order.paymentStatus !== "paid") {
      update["giftCardConflict.resolvedAt"] = now;
      update["giftCardConflict.resolvedBy"] = "stripe-refund";
      notes.push(`The payment for this order (gift card couldn't cover its part) was refunded (${source}).`);
    }

    if ((r.fullyRefunded || r.disputeStatus === "lost") && ["paid", "refund_pending"].includes(order.paymentStatus)) {
      fullRefund = r.fullyRefunded ? "refund" : "dispute";
    } else if (r.partiallyRefunded && order.paymentStatus === "paid" && reachesAll(order, r.refundedMinor + outsideRefunded(order), r.amountMinor)) {
      fullRefund = "refund";
    } else if (r.partiallyRefunded && order.paymentStatus === "paid" && (order.refundedAmountMinor || 0) !== r.refundedMinor + outsideRefunded(order)) {
      update.refundedAmountMinor = r.refundedMinor + outsideRefunded(order);
      update.partiallyRefunded = true;
      notes.push(`Partial refund in ${CARD()}: ${(r.refundedMinor / 100).toFixed(2)} ${r.currency} of ${(r.amountMinor / 100).toFixed(2)}. Order stays paid — adjust what you ship (${source}).`);
    }

    if (!notes.length) return;
    transaction.update(orderRef, {
      ...update,
      updatedAt: now,
      activity: [...(order.activity || []), ...notes.map(message => ({ type: "event", message, createdAt: now }))],
    });
  });

  if (fullRefund === "refund") {
    // Refunds made in the Stripe Dashboard follow the admin's restock choice when one was saved.
    await applyOrderRefund(orderId, { provider: "stripe", refundId: null, amountMinor: Math.min(r.amountMinor, r.refundedMinor + outsideMinor), currency: r.currency, status: "succeeded", actor: "stripe-dashboard", note: source });
  } else if (fullRefund === "dispute") {
    // A lost chargeback: the money is gone, so the order is reversed like a refund. The books were sent; no restock.
    await applyOrderRefund(orderId, { provider: "dispute", amountMinor: r.amountMinor, currency: r.currency, status: "succeeded", restock: false, actor: "stripe-dispute", note: source });
  }
  return r;
}

// Asks Stripe for a paid order's charge (and any dispute) and syncs refunds/disputes.
// `keys` (payments.readKeys) skips the settings reads. With `onChecked` the caller records the check
// itself (the sweep keeps one schedule record, reversalSchedule.js) and the order is not written just to
// stamp it; onChecked runs after the refund/dispute sync.
async function checkStripeReversal(orderId, order, source, { keys = null, onChecked = null } = {}) {
  return payments.checkReversal(orderId, order, { keys }, async ({ charge, dispute, listRefunds }) => {
    if (!onChecked) await db.collection("orders").doc(orderId).update({ stripeCheckedAt: new Date().toISOString() });
    // A pending refund that moved no money: ask Stripe whether it failed (missed charge.refund.updated).
    if (["refund_pending", "refunded"].includes(order.paymentStatus) && Number(charge.amount_refunded) === 0) {
      const failed = failedRefundId(order, charge, await listRefunds());
      if (failed) await revertFailedRefund(orderId, { refundId: failed === "unknown" ? null : failed, source, chargeUnrefunded: true });
    }
    const synced = await syncStripeReversal(orderId, { charge, dispute, source });
    // Counted as checked only once anything Stripe showed has been applied, so a failed apply is retried.
    if (onChecked) onChecked();
    return synced;
  });
}

// The signed-in customer's own share link for their account page (tellFriend.js). Only for a proven email address.
async function handleMyReferralCode(req, res) {
  if (!(await hitLimit(db, "referralcode", req, LIMITS.autoDiscount))) return res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
  const who = await orderRequestIdentity(req);
  if (!who?.email || who.email_verified !== true) return res.status(401).json({ error: "Please sign in." });
  const website = (await db.collection("settings").doc("website").get()).data() || {};
  if (!featureOn(website, "friend") || !referralProgram(website.referrals).on) return res.status(200).json({ code: "" });
  const code = await registerReferralCode(db, who.email);
  return res.status(200).json({ code, ...(await friendsOf(db, code)) });
}

async function orderRequestIdentity(req) {
  const match = String(req.headers?.authorization || "").match(/^Bearer (.+)$/);
  if (!match) return null;
  try { return await admin.auth().verifyIdToken(match[1]); } catch { return null; }
}
function orderRequestKey(req) {
  return typeof req.body?.key === "string" ? req.body.key : String(req.headers?.["x-order-key"] || "");
}
async function recordStripeReconciliation(orderId, session) {
  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data().paymentStatus === "paid") return;
    tx.update(ref, { reconciliationPending: { provider: "stripe", providerStatus: "paid", paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null, sessionId: session.id || null, checkedAt: new Date().toISOString() } });
  });
}

// ──────────────────────────────────────────────────────────────
// 2. HTTP Endpoint: Stripe Payment Webhook (Secure)
// ──────────────────────────────────────────────────────────────
exports.stripeWebhook = onRequest(
  { secrets: withPlatformKey([STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY]) },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    // The shop's key for its current mode, else the deployed secret (functions/payments).
    const client = await payments.webhookClient();
    const sig = req.headers["stripe-signature"];

    // Test and live endpoints each sign with their own secret: accept the deployed
    // Functions secret and the endpoint secrets saved by Settings › Payments ›
    // "Check & fix webhook". A signature must still verify against one of them.
    const savedSecrets = await readAdminSecret("stripeWebhook");
    let deployedSecret = "";
    try { deployedSecret = STRIPE_WEBHOOK_SECRET.value(); } catch { /* not set */ }
    const secrets = signingSecrets(deployedSecret, savedSecrets.live, savedSecrets.test);
    // Awaited: in platform mode the event is fetched again through the payment service before anything trusts it.
    // After a switch of provider, the platform names which one sent the delivery (X-Platform-Event).
    const { event, lastError } = await payments.verifyWebhookEvent(client, req.rawBody, sig, secrets, { platformEvent: req.headers["x-platform-event"] });
    if (!event) {
      const message = lastError?.message || "No webhook signing secret is configured.";
      console.error("Signature verification failed:", message);
      // Leave a trace the admin can see (Settings › Payments › Webhook health) — but only
      // for requests that look like Stripe's (a signed header), so bots and scanners
      // hitting this public URL can't make a working webhook look broken.
      if (looksLikeStripeSignature(sig)) {
        await db.collection("adminSecrets").doc("stripeWebhookStatus").set({
          lastFailureAt: new Date().toISOString(),
          lastFailure: `Signature check failed: ${String(message).slice(0, 300)}`,
        }, { merge: true }).catch(() => {});
      }
      res.status(400).send(`Webhook Error: ${message}`);
      return;
    }

    // Event-level idempotency: Stripe can deliver the same event more than once.
    // Atomic claim prevents concurrent deliveries from running side effects twice.
    const stripeEventRef = db.collection("payment-webhook-events").doc(`stripe-${event.id}`);
    const { claimed } = await claimWebhookEvent(stripeEventRef, { eventType: event.type, stripeEventId: event.id });
    if (!claimed) {
      res.json({ received: true, duplicate: true });
      return;
    }

    // Stripe-side outcomes that never mark an order paid: record them on the
    // order timeline so the admin can see what happened.
    const noteOnOrder = async (orderId, message, extra = {}) => {
      if (!orderId) return;
      const ref = db.collection("orders").doc(orderId);
      await db.runTransaction(async t => {
        const snap = await t.get(ref);
        if (!snap.exists) return;
        const now = new Date().toISOString();
        const fields = typeof extra === "function" ? extra(snap.data()) : extra;
        t.update(ref, {
          ...fields,
          updatedAt: now,
          activity: [...(snap.data().activity || []), { type: "event", message, createdAt: now }],
        });
      });
    };

    try {
      if (event.type === "checkout.session.expired") {
        await noteOnOrder(event.data.object.client_reference_id, `${CARD()} Checkout session expired without payment.`);
      } else if (event.type === "checkout.session.async_payment_failed") {
        const failedSession = event.data.object;
        // A late failure from an old session must never undo a paid order or one paid through another session.
        await noteOnOrder(failedSession.client_reference_id, `Delayed payment failed (${CARD()}).`, current =>
          lateFailureMayMarkFailed(current, failedSession.id) ? { paymentStatus: "failed" } : {});
      } else if (event.type === "payment_intent.payment_failed" && event.data.object?.metadata?.checkout === "payment_element") {
        const reason = event.data.object.last_payment_error?.message || "unknown reason";
        await noteOnOrder(event.data.object.metadata.order_id, `Card payment attempt failed (${CARD()}): ${reason}`);
      } else if (event.type.startsWith("charge.dispute.")) {
        const dispute = event.data.object;
        const piId = typeof dispute.payment_intent === "string" ? dispute.payment_intent : dispute.payment_intent?.id;
        if (piId) {
          const snap = await db.collection("orders").where("stripePaymentIntentId", "==", piId).limit(1).get();
          if (!snap.empty) {
            await noteOnOrder(snap.docs[0].id,
              event.type === "charge.dispute.created"
                ? `The customer's bank asked about this payment (${(dispute.amount / 100).toFixed(2)} ${(dispute.currency || "").toUpperCase()}, reason: ${String(dispute.reason || "unknown").replace(/_/g, " ")}).`
                : `The customer's bank: ${String(dispute.status || "updated").replace(/^warning_/, "").replace(/_/g, " ")}.`,
              {
                disputeStatus: dispute.status || "needs_response", disputeId: dispute.id,
                // Its last day to be answered, so the helper can say so (shopWaiting.js).
                ...(dispute.evidence_details?.due_by ? { disputeDueAt: new Date(dispute.evidence_details.due_by * 1000).toISOString() } : {}),
              });
            if (event.type === "charge.dispute.closed" && dispute.status === "lost") {
              await applyOrderRefund(snap.docs[0].id, { provider: "dispute", amountMinor: dispute.amount, currency: dispute.currency, status: "succeeded", restock: false, actor: "stripe-dispute", note: "chargeback lost" });
            }
            // The order already says what happened, so an email that fails is only logged.
            const news = disputeNews({ type: event.type, dispute, order: snap.docs[0].data(), orderId: snap.docs[0].id, escapeHtml, link: siteLink(`/admin#orders/${encodeURIComponent(snap.docs[0].id)}`),
              amount: chargedTotalFmt({ expectedAmountMinor: dispute.amount, expectedCurrency: dispute.currency }) });
            if (news) await sendEmail({ to: ADMIN_TO(), kind: "bank-question", ...news, secret: resendSecretValue() }).catch(err => console.error("The bank's news wasn't emailed:", err?.message || err));
          }
        }
      }
    } catch (err) {
      console.error(`Failed to record ${event.type}:`, err);
      await recordWebhookProcessingFailure(event, err);
      await releaseWebhookEvent(stripeEventRef);
          res.status(500).send(`Webhook failure: ${err.message}`);
      return;
    }

    // Any succeeded PaymentIntent that names one of our orders settles it (card form
    // or hosted Checkout — a duplicate of checkout.session.completed is a no-op).
    const isElementPayment = !!paidIntentOrderId(event);
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded" || isElementPayment) {
      // A succeeded intent is shaped into the session fields used below.
      const session = isElementPayment ? intentAsSession(event.data.object) : event.data.object;
      const orderId = session.client_reference_id;
      // completed can fire before delayed methods settle; only paid sessions count.
      const settled = session.payment_status === "paid" || session.payment_status === "no_payment_required";

      if (orderId && settled) {
        try {
          await markStripeOrderPaid(orderId, session, { authority: STRIPE_WEBHOOK_AUTHORITY, account: event.account || null, message: isElementPayment ? `Payment completed (${CARD()} card form)` : `Payment completed (${CARD()} confirmed it)` });
          console.log(`Order ${orderId} successfully processed via webhook.`);
          // Repeat deliveries start with their paid first order. A failure sends the event again; both steps are safe twice.
          await repeatDesk.begin(orderId);
          // The real card fee, once the provider has it (code plan 7.10). Best effort: the payout fills it in later.
          await recordOrderMoney({ db, payments, orderId }).catch(err => console.warn(`Order ${orderId}: the card fee wasn't read yet (${err?.message || err}).`));
        } catch (err) {
          console.error("Failed to process order update in transaction:", err);
          await recordWebhookProcessingFailure(event, err);
          await releaseWebhookEvent(stripeEventRef);
          res.status(500).send(`Transaction failure: ${err.message}`);
          return;
        }
      }
    }

    // A refund the bank rejected after Stripe accepted it: the order goes back to paid.
    if (event.type === "charge.refund.updated") {
      const refund = event.data.object;
      const paymentIntentId = typeof refund.payment_intent === "string" ? refund.payment_intent : refund.payment_intent?.id || null;
      if (paymentIntentId && ["failed", "canceled"].includes(String(refund.status))) {
        try {
          const snap = await db.collection("orders")
            .where("stripePaymentIntentId", "==", paymentIntentId).limit(1).get();
          if (!snap.empty) await revertFailedRefund(snap.docs[0].id, { refundId: refund.id || null, source: `${CARD()} webhook${refund.failure_reason ? `: ${String(refund.failure_reason).replace(/_/g, " ")}` : ""}` });
        } catch (err) {
          console.error("Failed to sync charge.refund.updated:", err);
          await recordWebhookProcessingFailure(event, err);
          await releaseWebhookEvent(stripeEventRef);
          res.status(500).send(`Refund sync failure: ${err.message}`);
          return;
        }
      }
    }

    // Refunds issued directly from the Stripe Dashboard (or by any other path)
    // arrive as charge.refunded — sync them back so the order, inventory, and
    // analytics don't drift out of "paid".
    if (event.type === "charge.refunded") {
      const charge = event.data.object;
      const paymentIntentId = typeof charge.payment_intent === "string"
        ? charge.payment_intent
        : charge.payment_intent?.id || null;
      if (paymentIntentId) {
        try {
          const snap = await db.collection("orders")
            .where("stripePaymentIntentId", "==", paymentIntentId).limit(1).get();
          if (!snap.empty) {
            await syncStripeReversal(snap.docs[0].id, { charge, source: `${CARD()} webhook` });
            // The refund's own fee (any fee given back), on the order's money (code plan 7.10). Best effort.
            await recordOrderMoney({ db, payments, orderId: snap.docs[0].id }).catch(err => console.warn(`Order ${snap.docs[0].id}: the refund's fee wasn't read yet (${err?.message || err}).`));
          }
        } catch (err) {
          console.error("Failed to sync charge.refunded:", err);
          await recordWebhookProcessingFailure(event, err);
          await releaseWebhookEvent(stripeEventRef);
          res.status(500).send(`Refund sync failure: ${err.message}`);
          return;
        }
      }
    }

    // A payout reached the press's bank: each order in it keeps its fee, net, payout and payout date (code plan 7.10).
    // Safe to repeat; a failure asks Stripe (or Square, through the platform) to send the event again.
    if (event.type === "payout.paid") {
      const payout = event.data.object || {};
      try {
        const changed = await recordPayout({ db, payments, mode: event.livemode ? "live" : "test", payoutId: payout.id, accountId: event.account || null, arrivalDate: payout.arrival_date, provider: event.provider || null });
        console.log(`Payout ${payout.id}: ${changed} order(s) updated.`);
      } catch (err) {
        console.error("Failed to record payout.paid:", err);
        await recordWebhookProcessingFailure(event, err);
        await releaseWebhookEvent(stripeEventRef);
        res.status(500).send(`Payout sync failure: ${err.message}`);
        return;
      }
    }

    // Memberships (memberships.js): a subscription or invoice event reads that membership again. Best effort: the sweep
    // reads every live membership at least daily, so a failure here only makes the change slower.
    await membershipDesk.onEvent(event).catch(err => console.warn(`stripeWebhook: membership update for ${event.type} failed:`, err?.message || err));
    // Monthly gifts (giving.js): an invoice or subscription event for a pledge records that month now. Best effort too.
    if (/^(invoice|customer\.subscription)\./.test(String(event.type || ""))) await givingDesk.onEvent(event).catch(err => console.warn(`stripeWebhook: monthly gift update for ${event.type} failed:`, err?.message || err));

    // Mark this event processed (after successful handling) for idempotency.
    await completeWebhookEvent(stripeEventRef, {
      eventType: event.type,
      stripeEventId: event.id,
      processedAt: new Date().toISOString(),
      expiresAt: retainFor(90),
    });
    const receivedAt = new Date().toISOString();
    const eventMode = event.livemode ? "live" : "test";
    await db.collection("adminSecrets").doc("stripeWebhookStatus").set({
      lastReceivedAt: receivedAt,
      lastEventType: event.type,
      lastMode: eventMode,
      // Per Stripe account, so a test endpoint can't make the live one look healthy.
      [eventMode]: { lastReceivedAt: receivedAt, lastEventType: event.type },
    }, { merge: true }).catch(() => {});

    res.json({ received: true });
  }
);

// ──────────────────────────────────────────────────────────────
// 3. HTTP Endpoint: Refund a paid Stripe order (admin only)
// ──────────────────────────────────────────────────────────────
// Read-only profile estimate. Checkout resolves live carrier rates and reprices independently.
exports.cartShippingPreview = onBrowserRequest({}, async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
  if (!(await hitLimit(db, "cart-shipping", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
  const { items: requested, country, postalCode } = req.body || {};
  if (!Array.isArray(requested) || requested.length < 1 || requested.length > 50 || typeof country !== "string" || !resolveCountry(country) || typeof postalCode !== "string" || !postalCode.trim() || postalCode.length > 20) return res.status(400).json({ error: "invalid_destination" });
  try {
    const lines = await Promise.all(requested.map(async item => {
      if (typeof item?.id !== "string" || !item.id || item.id.includes("/") || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw new Error("invalid_cart");
      const snap = await db.collection("books").doc(item.id).get();
      const book = snap.data();
      // An estimate only: someone buying early (earlyAccess.js) sees theirs too, and checkout decides who may.
      if (!snap.exists || purchaseProblem(earlyAccessOpen(book) ? { ...book, comingSoon: false } : book, item.variantId)) throw new Error("invalid_cart");
      const variant = item.variantId ? (book.variants || []).find(value => value.id === item.variantId) : null;
      // An edition that no longer exists is refused here exactly as checkout refuses it.
      if (item.variantId && !variant) throw new Error("invalid_cart");
      const price = catalogUnitPrice(book, variant);
      if (!Number.isFinite(price) || price < 0) throw new Error("invalid_cart");
      // E-books and audiobooks are recognised by format too, as checkout does (isPhysicalItem).
      const digital = !isPhysicalItem({ format: catalogFormat(book, variant), digital: catalogDigital(book, variant) });
      // A box set without its own weight weighs what its books weigh (as priceOrder does), so the estimate matches the charge.
      let weightGrams = itemWeightGrams(book, variant);
      const parts = bundleComponents(book);
      if (weightGrams == null && parts.length) {
        const partBooks = await Promise.all(parts.map(part => db.collection("books").doc(part.id).get()));
        const weights = partBooks.map((doc, i) => {
          if (!doc.exists) return null;
          const partBook = doc.data();
          return itemWeightGrams(partBook, parts[i].variantId ? (partBook.variants || []).find(value => value.id === parts[i].variantId) || null : null);
        });
        if (weights.every(w => w != null)) weightGrams = weights.reduce((sum, w, i) => sum + w * parts[i].quantity, 0);
      }
      return { price, quantity: item.quantity, shippingProfileId: book.shippingProfileId || null, weightGrams, digital, fresh: shipLimits([book]).perishable };
    }));
    const profilesSnap = await db.collection("shipping-profiles").get();
    const physical = lines.filter(item => !item.digital);
    // No invented fallback rate when shipping has not been configured.
    const profiles = profilesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    // Fresh products never go by post (checkout says the same, resolveShipping), so no price is shown for it.
    const perishable = physical.some(item => item.fresh);
    const quotes = profiles.length && !perishable ? quoteShipping(physical, { country, postalCode }, profiles).filter(quote => quote.type !== "pickup") : [];
    res.status(200).json({ quotes, digitalOnly: physical.length === 0, ...(perishable ? { perishable } : {}), preliminary: true });
  } catch (error) { res.status(error.message === "invalid_cart" ? 409 : 500).json({ error: error.message === "invalid_cart" ? "invalid_cart" : "unavailable" }); }
});

// Admin-only return decisions; operational inspection details stay private.
exports.manageReturn = onBrowserRequest({}, async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
  const user = await requireAdmin(req, res);
  if (!user) return;
  const { orderId, action, instructions, inspection, swaps, label } = req.body || {};
  if (typeof orderId !== "string" || !orderId || orderId.length > 64 || orderId.includes("/")) return res.status(400).json({ error: "Invalid order ID." });
  try {
    const progress = await db.runTransaction(async tx => {
      const orderRef = db.collection("orders").doc(orderId);
      const opsRef = db.collection("order-operations").doc(orderId);
      const [orderSnap, opsSnap] = await Promise.all([tx.get(orderRef), tx.get(opsRef)]);
      if (!orderSnap.exists) { const error = new Error("Order not found."); error.status = 404; throw error; }
      const order = orderSnap.data(), ops = opsSnap.data() || {};
      const now = new Date().toISOString();
      checkReturnReview(order, ops.returnCase, req.body.returnRevision, action === "exchange");
      if (action === "exchange") {
        // Swap for another size (plan 10.22): the returned copies go back, the new version comes off the shelf, no money moves.
        const wanted = (Array.isArray(swaps) ? swaps : []).map(swap => ({ id: (order.items || [])[swap?.index]?.id, quantity: 1 })).filter(row => row.id);
        const books = await readBooks(tx, db, wanted);
        const holdIds = [...books.keys()];
        const holdSnaps = await Promise.all(holdIds.map(id => tx.get(db.collection("stock-holds").doc(id))));
        const holds = new Map(holdIds.map((id, i) => [id, holdSnaps[i].data()?.holds]));
        const plan = planExchange(order, ops.returnCase, swaps, books, holds);
        const actor = user.email || user.uid;
        const progress = { ...publicReturn(ops.returnCase), state: "completed", updatedAt: now };
        if (!(order.sandboxPayment === true && !sandboxStockTaken(order, shopConfig.testShop))) {
          for (const { id, data } of plan.updates) tx.update(db.collection("books").doc(id), { ...data, updatedAt: now });
        }
        tx.set(opsRef, { ...ops, returnCase: { ...ops.returnCase, state: "completed", exchangedAt: now, actor, updatedAt: now }, updatedAt: now,
          activity: [...(ops.activity || []), { type: "event", message: "Return exchanged for another version.", createdAt: now, actor }] });
        tx.update(orderRef, {
          returnProgress: progress, customerRequest: { ...order.customerRequest, status: "handled" },
          exchanges: [...(Array.isArray(order.exchanges) ? order.exchanges : []), { at: now, actor, lines: plan.lines }],
          updatedAt: now,
          activity: [...(order.activity || []), { type: "event", message: `Exchanged for another version: ${plan.lines.map(l => `${l.quantity} × ${l.toName || l.toVariantId}`).join(", ")}. Send the new items.`, createdAt: now, actor }],
        });
        return progress;
      }
      const next = returnTransition(order, ops.returnCase, action, { orderId, instructions, inspection, label }, now, user.email || user.uid);
      if (next === ops.returnCase) return publicReturn(next);
      const progress = publicReturn(next);
      tx.set(opsRef, { ...ops, returnCase: next, updatedAt: now, activity: [...(ops.activity || []), { type: "event", message: action === "label" ? `Return label ${label ? "added" : "taken away"}.` : `Return ${action}.`, createdAt: now, actor: user.email || user.uid }] });
      tx.update(orderRef, { returnProgress: progress, customerRequest: { ...order.customerRequest, status: ["rejected", "closed"].includes(next.state) ? "handled" : "open" }, updatedAt: now });
      return progress;
    });
    res.status(200).json({ progress });
  } catch (error) { res.status(error.status || 500).json({ error: error.message || "Could not update return." }); }
});

/**
 * Refunds a paid order in full or in part (Orders › Refund, and a changed order that leaves money to give back). Answers
 * { status, body }. For orderEdits.js only: `changeId` names a change's step, always a partial refund and sent once, and
 * `changeFrom` is what had been refunded before it (the provider's notice may already have counted it); `changeFinishing`
 * lets the change close its own order.
 */
async function refundPaidOrder(adminUser, body, { changeId = null, changeFrom = 0, changeFinishing = false } = {}) {
  const answer = (status, value) => ({ status, body: value });
  const { orderId, reason, restock = true, amountMinor = null, restockLines = null } = body;

  const orderRef = db.collection("orders").doc(orderId);
  const actor = adminUser.email || adminUser.uid;
  const reasonText = String(reason || "Admin refund").slice(0, 500);
  const claimedAt = new Date().toISOString();
  let claimed = false, providerAccepted = false, providerCalled = false;
  // A refund attempt that never reached the provider must not leave its claim behind:
  // a stale refundRequest would block every later return step on this order.
  const releaseClaim = () => db.runTransaction(async transaction => {
    const snap = await transaction.get(orderRef);
    const current = snap.exists ? snap.data() : null;
    if (current && current.paymentStatus === "paid" && current.refundRequest?.at === claimedAt) transaction.update(orderRef, { refundRequest: null });
  }).catch(err => console.warn(`Could not release refund claim for ${orderId}:`, err.message));
  try {
    // Claim the refund first and save the admin's restock choice, so a Stripe/PayPal
    // refund webhook that lands before we finish follows the same choice.
    let plan = null, partialLines = [], fromReturn = false;
    const order = await db.runTransaction(async transaction => {
      const snap = await transaction.get(orderRef);
      if (!snap.exists) { const e = new Error("Order not found"); e.status = 404; throw e; }
      const current = snap.data();
      if (current.paymentStatus !== "paid") {
        const e = new Error(current.paymentStatus === "refunded" ? "This order has already been refunded." : "Only paid orders can be refunded.");
        e.status = 409; throw e;
      }
      // Books on their way back (approved / received) are inspected before the money goes back.
      // A request the shop hasn't approved (e-book orders, goodwill refunds) can be refunded directly.
      if (current.customerRequest?.type === "return" && current.customerRequest.status === "open" && ["approved", "received"].includes(current.returnProgress?.state)) {
        const error = new Error("Receive and inspect the returned books before refunding this return."); error.status = 409; throw error;
      }
      // Never more than was charged; an amount reaching what is left is today's full refund.
      const reviewOps = body.returnRevision === undefined ? null :
        (await transaction.get(db.collection("order-operations").doc(orderId))).data() || {};
      if (reviewOps) checkReturnReview(current, reviewOps.returnCase, body.returnRevision, true);
      if (!changeId && !changeFinishing && (current.changes || []).some(change => change?.state === "working")) {
        const error = new Error("This order is being changed. Finish the change first."); error.status = 409; throw error;
      }
      plan = refundPlan(changeId ? { ...current, refundedAmountMinor: changeFrom } : current, amountMinor);
      if (changeId) plan.kind = "partial";
      partialLines = []; fromReturn = false;
      if (plan.kind === "partial") {
        fromReturn = current.returnProgress?.state === "inspected";
        if (fromReturn && restock !== false) {
          // A partial return: the inspected resellable copies go back, as for a full return refund.
          const ops = reviewOps || (await transaction.get(db.collection("order-operations").doc(orderId))).data() || {};
          partialLines = restockLinesFor(current, (ops.returnCase?.inspection || []).map(row => ({ index: row.index, quantity: row.restockQuantity ?? (row.condition === "resellable" ? row.quantity : 0) })));
        } else if (!fromReturn) partialLines = restockLinesFor(current, restockLines);
      }
      // A gift card this order bought that has since been spent can't be taken back by a refund.
      const issued = plan.kind === "full" && Array.isArray(current.giftCardsIssued) ? current.giftCardsIssued : [];
      if (issued.length) {
        const cards = await Promise.all(issued.map(card => transaction.get(db.collection("giftCards").doc(card.id))));
        const spentMinor = cards.reduce((sum, cardSnap) => {
          const card = cardSnap.exists ? cardSnap.data() : null;
          return card ? sum + Math.max(0, Math.floor(Number(card.initialMinor) || 0) - Math.floor(Number(card.balanceMinor) || 0)) : sum;
        }, 0);
        if (spentMinor > 0) {
          const error = new Error(`${shopSign()}${(spentMinor / 100).toFixed(2)} of the gift cards this order bought has already been spent. A full refund would give that money back twice. Refund only the unused part in ${CARD()} or PayPal directly, then disable the card in Gift cards.`);
          error.status = 409; throw error;
        }
      }
      transaction.update(orderRef, { refundRequest: plan.kind === "partial"
        ? { restock: false, partial: true, amountMinor: plan.amountMinor, reason: reasonText, actor, at: claimedAt }
        : { restock: restock !== false, reason: reasonText, actor, at: claimedAt } });
      return current;
    });
    claimed = true;

    const provider = refundProviderOf(order);
    // Part of it went back outside the card, so the card can only return what is left: always name the amount.
    const outside = outsideRefunded(order) > 0;
    if (!provider && !(outside && plan.remaining === 0)) {
      await releaseClaim();
      return answer(409, { error: `This order has no saved card or PayPal payment to refund. Refund it in ${CARD()} or PayPal directly; the order updates itself.` });
    }
    let outcome;
    if (changeId && refundedSoFar(order) >= changeFrom + plan.amountMinor) {
      // An earlier try reached the provider and its notice counted the money; only our own record is missing.
      outcome = { refundId: null, amountMinor: plan.amountMinor, currency: plan.currency, status: "succeeded" };
    } else if (outside && plan.kind === "full" && plan.remaining === 0) {
      // Everything already went back; this only closes the order.
      outcome = { refundId: null, amountMinor: 0, currency: plan.currency, status: "succeeded" };
    } else if (provider === "stripe") {
      outcome = await payments.refund({
        mode: order.stripeMode, accountId: order.stripeAccountId || null, paymentIntentId: order.stripePaymentIntentId,
        amountMinor: plan.kind === "partial" || outside ? plan.amountMinor : null,
        metadata: { order_id: orderId, admin_email: adminUser.email || "", reason: reasonText },
        idempotencyKey: changeId ? `order-change-${orderId}-${changeId}` : plan.kind === "partial" ? partialRefundKey(orderId, plan.already, plan.amountMinor) : `order-refund-${orderId}-full${refundRetrySuffix(order)}`,
        onCalling: () => { providerCalled = true; },
      });
    } else if (provider === "paypal") {
      const config = await getPayPalConfig();
      if (order.paypalMode === "test") config.testMode = true;
      else if (order.paypalMode === "live") config.testMode = false;
      providerCalled = true;
      const refund = await paypalRequest(config, `/v2/payments/captures/${encodeURIComponent(order.paypalCaptureId)}/refund`, {
        method: "POST",
        headers: { "PayPal-Request-Id": changeId ? `change-${orderId}-${changeId}` : plan.kind === "partial" ? `refund-${orderId}-partial-${plan.already}-${plan.amountMinor}` : `refund-${orderId}-full${refundRetrySuffix(order)}` },
        body: JSON.stringify({ note_to_payer: reasonText.slice(0, 255),
          ...(plan.kind === "partial" || outside ? { amount: { value: (plan.amountMinor / 100).toFixed(2), currency_code: String(order.paypalCurrency || plan.currency).toUpperCase() } } : {}) }),
      });
      const status = String(refund.status || "").toUpperCase();
      if (!["COMPLETED", "PENDING"].includes(status)) throw new Error(`PayPal refund was not accepted (status: ${refund.status}).`);
      outcome = {
        refundId: refund.id,
        amountMinor: refund.amount?.value != null ? toMinor(refund.amount.value) : null,
        currency: refund.amount?.currency_code || order.paypalCurrency || null,
        status: status === "COMPLETED" ? "succeeded" : "pending",
      };
    } else {
      // e-Transfer, cash, pickup: the money goes back outside the shop; this records it.
      outcome = { refundId: null, amountMinor: plan.kind === "partial" ? plan.amountMinor : null, currency: plan.kind === "partial" ? plan.currency : null, status: "succeeded" };
    }

    providerAccepted = true;
    if (plan.kind === "partial") {
      const result = await applyPartialRefund(orderId, {
        provider, refundId: outcome.refundId, amountMinor: outcome.amountMinor ?? plan.amountMinor, already: plan.already,
        currency: outcome.currency || plan.currency, status: outcome.status, restockLines: partialLines, fromReturn, reason: reasonText, actor, claimedAt, changeId,
      });
      return answer(200, { refundId: outcome.refundId, amount: (outcome.amountMinor ?? plan.amountMinor) / 100, currency: String(outcome.currency || plan.currency).toUpperCase(),
        status: outcome.status, provider, partial: true, alreadyRecorded: result.alreadyRecorded });
    }
    // After earlier partial refunds the provider refunds what is left; record the running total.
    if (plan.already > 0 && outcome.amountMinor != null) outcome.amountMinor += plan.already;
    const result = await applyOrderRefund(orderId, {
      provider: provider || "manual", ...outcome, restock: restock !== false, reason: reasonText, actor,
    });
    return answer(200, {
      refundId: outcome.refundId,
      amount: outcome.amountMinor != null ? outcome.amountMinor / 100 : Number(order.total) || 0,
      currency: String(outcome.currency || order.checkoutCurrency || shopCurrency()).toUpperCase(),
      status: outcome.status,
      provider,
      alreadyRecorded: result.alreadyRecorded,
    });
  } catch (err) {
    console.error("refundOrder failed:", err);
    // Keep the claim only when the provider may have taken the refund (accepted, or a lost
    // connection): its webhook then follows the admin's restock choice.
    // Only a certain refusal (refundRefusal.js, or the platform service's own: paymentGuards.js) means the provider
    // took no refund; anything else may still complete.
    if (claimed && !providerAccepted && (!providerCalled || refundRefused(err) || platformRefusedRefund(err))) await releaseClaim();
    const status = httpStatus(err) || (err.type?.startsWith("Stripe") ? 400 : 500); // Stripe shops only (an error type)
    return answer(status, { error: err.message || "Refund failed" });
  }
}

exports.refundOrder = onBrowserRequest(
  { secrets: withPlatformKey([STRIPE_SECRET_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET]) },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;

    const body = readBody(req, res, refundOrderBody);
    if (!body) return;
    const { status, body: answer } = await refundPaidOrder(adminUser, body);
    res.status(status).json(answer);
  },
);

const downloads = digitalDownloadEndpoint({
  onRequest, admin, db, crypto, catalogDigital, digitalDelivery, isPhysicalItem, preorderActive, applyCors, newsletterOpen,
  // Download traffic on the shop's meter (usageLog.js kind "file"); a shop on its own project has no meter.
  fileUsage: (bytes) => { const shop = currentShop(); if (shop?.id) require("./usageLog").usageLine({ shop: shop.id, kind: "file", bytes }); },
});

exports.downloadDigitalAsset = downloads.downloadDigitalAsset;

// ──────────────────────────────────────────────────────────────
// 4. Notification Settings and Helper Functions
// ──────────────────────────────────────────────────────────────
const DEFAULT_NOTIFICATIONS = {
  // Settings › Notifications: off by default (`enabled: false`); `delayDays` after shipping (functions/reviewRequests.js).
  review_request: REVIEW_REQUEST_TEMPLATE,
  // Off by default too: one email about the last product a subscriber looked at (functions/stillThinking.js).
  still_thinking: STILL_THINKING_TEMPLATE,
  // Off by default: the owner lowers a price and tells the people who saved it (functions/priceDrop.js).
  price_drop: PRICE_DROP_TEMPLATE,
  // Products › Launches (functions/launches.js): joining the list, and the moment it goes on sale. Both on.
  launch_joined: LAUNCH_JOINED_TEMPLATE,
  launch_early: LAUNCH_EARLY_TEMPLATE,
  launch_out: LAUNCH_OUT_TEMPLATE,
  // Marketing › Bring people back, both off by default (functions/bringBack.js).
  first_hello: FIRST_HELLO_TEMPLATE,
  missed_you: MISSED_YOU_TEMPLATE,
  brand: {
    logoUrl: "",
    brandColor: "#a9e8c6",
    emailTheme: "light"
  },
  order_confirmation: {
    subject: "Order confirmed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your purchase! We've received your order and are preparing it for shipment. We will send you another email when it has shipped.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  shipping_confirmation: {
    subject: "Your order is on the way!",
    body: "Hi {{customer_name}},\n\nGood news! Your order {{order_id}} has shipped with {{tracking_carrier}} and is on its way.\n\nTracking number: {{tracking_number}}\n\nUse the button below to follow your parcel on the carrier's website.",
    buttonText: "Track your shipment",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  abandoned_cart: {
    subject: "Did you forget something?",
    body: "Hi {{customer_name}},\n\nWe noticed you left some items in your cart. We've saved them for you, so you can easily complete your purchase whenever you're ready!",
    buttonText: "Resume purchase",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Marketing › Bring people back › Left in the cart: the second and last reminder, both off by default.
  abandoned_cart_step2: { ...cartReminderWords.CART_REMINDER_WORDS.abandoned_cart_step2, enabled: false },
  abandoned_cart_step3: { ...cartReminderWords.CART_REMINDER_WORDS.abandoned_cart_step3, enabled: false },
  // Newsletter › Welcome offer, off by default (functions/welcomeOfferJobs.js).
  welcome_offer: { ...WELCOME_OFFER_WORDS, enabled: false },
  // Points › A birthday treat, off by default (functions/birthdayTreatJobs.js).
  birthday_treat: { ...BIRTHDAY_WORDS, enabled: false },
  order_cancelled: {
    subject: "Order cancelled: {{order_id}}",
    body: "Hi {{customer_name}},\n\nYour order has been cancelled and you will not be charged. If you have any questions, please contact us.",
    buttonText: "",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  order_pending_payment: {
    subject: "Order received — payment needed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your order! It is reserved for you, but it is not paid yet. Please pay {{total_price}} by {{payment_method}} using the instructions below. We'll confirm by email as soon as your payment arrives and then prepare your order.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  order_refunded: {
    subject: "Order refunded: {{order_id}}",
    body: "Hi {{customer_name}},\n\nWe have successfully refunded {{total_price}} for order {{order_id}}. The funds should return to your original payment method in 5-10 business days.",
    buttonText: "",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  customer_welcome: {
    subject: "Welcome to {{shop_name}}!",
    body: "Hi {{customer_name}},\n\nThank you for creating an account with {{shop_name}}! You can now log in to view your orders, save shipping addresses, and download digital library books.",
    buttonText: "Go to your account",
    signoff: "Warmly,\nThe {{shop_name}} team",
    enabled: true
  },
  contact_reply: {
    subject: "We got your message",
    body: "Hi {{customer_name}},\n\nThanks for getting in touch with {{shop_name}}! We've received your message and will reply as soon as we can.",
    buttonText: "",
    signoff: "Warmly,\nThe {{shop_name}} team",
    enabled: true
  },
  gift_card: {
    subject: "You've received a {{amount}} gift card",
    body: "Hi {{recipient_name}},\n\n{{sender_name}} sent you a {{amount}} gift card for {{shop_name}}.\n\n{{message}}\n\nYour gift card code: {{code}}\n\nEnter it in the Gift card box at checkout. {{expires}}",
    buttonText: "Shop now",
    signoff: "Happy reading,\nThe {{shop_name}} team",
    enabled: true
  },
  // Gap list item 12: the owner's Send by email on an order to pay (paymentLinks.js sendLinkEmail).
  payment_link: {
    subject: "Your order {{order_id}} from {{shop_name}} is ready to pay",
    body: "Hi {{customer_name}},\n\nYour order from {{shop_name}} is ready. The total is {{total_price}}, and you can pay by card until {{expires_on}}.\n\n{{note}}",
    buttonText: "Pay now",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Code plan 21.5: two days before an unpaid payment link closes (paymentLinks.js sendLinkReminders).
  payment_link_reminder: {
    subject: "Reminder: your order {{order_id}} is ready to pay",
    body: "Hi {{customer_name}},\n\nJust a reminder that your order from {{shop_name}} is waiting for payment. The total is {{total_price}}, and the payment link stays open until {{expires_on}}.",
    buttonText: "Pay now",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Code plan 24.5: part of the order went in its own parcel; the rest follows with the normal shipping email.
  part_shipped: {
    subject: "Part of your order {{order_id}} is on the way",
    body: "Hi {{customer_name}},\n\nPart of your order {{order_id}} has shipped with {{tracking_carrier}}:\n\n{{items_list}}\n\nTracking number: {{tracking_number}}\n\nThe rest of your order will follow in another parcel, and we'll email you when it ships.",
    buttonText: "Track this parcel",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // Code plan 25.5: a shipped parcel is out for delivery or delivered. Off until the owner switches it on.
  carrier_delivery_update: {
    subject: "Your order {{order_id}} is {{status}}",
    body: "Hi {{customer_name}},\n\nYour order {{order_id}} is {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking number: {{tracking_number}}",
    buttonText: "Track your parcel",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: false
  },
  // Code plan 25.7: the shopper asked to cancel or return an order.
  request_received: {
    subject: "We got your request for order {{order_id}}",
    body: "Hi {{customer_name}},\n\nThanks for letting us know. We received your request to {{request}} order {{order_id}}, and we'll reply by email soon with the next steps.",
    buttonText: "View your order",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // Better customer accounts, stage 3: the shop agreed to a return or said no, or added the label for the parcel.
  return_answer: {
    subject: "About your return, order {{order_id}}",
    body: "Hi {{customer_name}},\n\nWe've looked at your request to return something from order {{order_id}}.\n\n{{answer}}",
    buttonText: "View your order",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // Code plan 25.8: a delayed bank payment failed after checkout.
  payment_failed: {
    subject: "Your payment for order {{order_id}} didn't go through",
    body: "Hi {{customer_name}},\n\nYour bank let us know that the {{total_price}} payment for order {{order_id}} didn't go through, so the order isn't paid yet.\n\nIf you'd still like it, reply to this email and we'll help you pay another way.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  delivery_update: {
    subject: "Delivery Update: Your order is {{status}}",
    body: "Hi {{customer_name}},\n\nYour package tracking status has been updated: {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking: {{tracking_number}}",
    buttonText: "Track shipment",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // A pickup order the owner marked collected (Orders › Confirm collected): a thank-you the shopper can keep.
  order_picked_up: {
    subject: "Thanks for picking up order {{order_id}}",
    body: "Hi {{customer_name}},\n\nYou've picked up order {{order_id}}. Thank you for shopping with {{shop_name}}! Keep this email as your receipt.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  }
};

/** Sign-up's "What do you sell?" answer (`firstWeek/start` › `publishes`), or "" when there is none or it can't be read. */
async function shopSellsAnswer() {
  try {
    // What the owner chose in Settings (`sells`) reads before the sign-up answer (`publishes`).
    const data = (await db.collection("firstWeek").doc("start").get()).data();
    const answer = data?.sells || data?.publishes;
    return typeof answer === "string" ? answer : "";
  } catch (err) {
    console.warn("Failed to read what the shop sells, using the books words:", err);
    return "";
  }
}

/**
 * firstWeek/start trigger (merged):
 * 1. Syncs what the shop sells (`sells` and `shopKind`) to settings/website and the stockroom (plan 12.14).
 * 2. Sends one email when the last part of a move from the old shop is ticked (plan 23.20).
 */
exports.onMoveFinished = onDocumentWritten(
  { document: "firstWeek/start", secrets: withPlatformKey([RESEND_API_KEY]) },
  async event => {
    const before = event.data?.before?.data?.();
    const after = event.data?.after?.data?.();
    const website = db.collection("settings").doc("website");
    await require("./sellsSync").syncSells({
      before,
      after,
      readWebsiteSells: async () => (await website.get()).get("sells"),
      writeWebsiteSells: answer => website.set({ sells: answer }, { merge: true }),
      writeStockroomWords: answer => require("./inventoryLinkStore").writeSellsWords(answer),
      readWebsiteKind: async () => (await website.get()).get("shopKind"),
      writeWebsiteKind: kind => website.set({ shopKind: kind }, { merge: true }),
      readWebsiteLead: async () => (await website.get()).get("shopLead"),
      writeWebsiteLead: lead => website.set({ shopLead: lead }, { merge: true }),
    });
    if (!before || !after) return;
    const { justFinished, moveCounts, moveDoneEmail } = require("./moveDone");
    // Counted only for the one change that finishes the move (plan 23.24); every other edit of the doc stops here.
    if (!justFinished(before, after)) return;
    const message = moveDoneEmail({
      before, after, counts: await moveCounts(db),
      ownerEmail: ADMIN_TO(), shopName: shopConfig.senderName, adminLink: siteLink("/admin"),
    });
    if (!message) return;
    try {
      await sendEmail({ queue: "moveFinished", ...message, secret: resendSecretValue() });
    } catch (err) {
      console.warn("Couldn't send the move-finished email:", err?.message || err);
    }
  },
);

// Your move so far (plan 23.26): one reminder when a move from the old shop has seen nothing new for a week. The mark
// is written before sending, so a failed send is never repeated daily.
exports.moveReminder = onSchedule(
  { schedule: "every day 10:00", name: "moveReminder", timeZone: "America/Toronto", timeoutSeconds: 60, secrets: withPlatformKey([RESEND_API_KEY]) },
  async () => {
    const markRef = db.collection("systemStatus").doc("moveReminder");
    const [week, mark] = await Promise.all([db.collection("firstWeek").doc("start").get(), markRef.get()]);
    if (!week.exists) return;
    const stall = require("./moveDone").moveStallEmail({
      doc: week.data(), mark: mark.exists ? mark.data() : null, now: new Date(),
      ownerEmail: ADMIN_TO(), shopName: shopConfig.senderName, adminLink: siteLink("/admin#overview"),
    });
    if (!stall) return;
    await markRef.set(stall.mark);
    try {
      await sendEmail({ queue: "moveReminder", ...stall.message, secret: resendSecretValue() });
    } catch (err) {
      console.warn("Couldn't send the move reminder:", err?.message || err);
    }
  }
);

async function loadNotificationSettings() {
  let dbSettings = {};
  try {
    const snap = await db.collection("settings").doc("notifications").get();
    if (snap.exists) {
      dbSettings = snap.data() || {};
    }
  } catch (err) {
    console.warn("Failed to load notifications from Firestore, using default fallback:", err);
  }

  // What the shop sells (plan 10.23): a shop that doesn't sell books gets "your order" and "items" in place of "your
  // book" and "reading" (src/shared/shopSells.ts). No answer, or one that can't be read, keeps the books words.
  const sells = await shopSellsAnswer();
  const defaults = emailDefaultsFor(sells, DEFAULT_NOTIFICATIONS);
  let merged = { ...defaults };
  for (const key of Object.keys(DEFAULT_NOTIFICATIONS)) {
    if (key === "brand") {
      merged.brand = { ...DEFAULT_NOTIFICATIONS.brand, ...(dbSettings.brand || {}) };
    } else {
      merged[key] = { ...defaults[key], ...(dbSettings[key] || {}) };
    }
  }
  merged = withShopEmailWords(sells, merged, DEFAULT_NOTIFICATIONS);
  merged.sells = sells;
  // Emails to the shop itself (Settings › Notifications › Emails to the shop). On unless switched off;
  // an older saved new_order_admin.enabled is honoured too.
  // {{shop_name}} in every email (plan 1.16): Settings › Email sender name, else the shop's name, else the deploy's.
  // Plan 5.8: else Text & labels › Site name (pressName), never the placeholder for a named shop.
  merged.shopName = pressName(null, shopConfig.senderName);
  try {
    const website = (await db.collection("settings").doc("website").get()).data() || {};
    merged.shopName = String(website.communications?.fromName || "").trim() || pressName(website, shopConfig.senderName);
    // No email of a feature the control room has off.
    merged = withoutFeatureEmails(merged, website);
  } catch (err) {
    console.warn("Failed to load the shop name for emails, using the deploy's:", err);
  }
  // Every Shop alerts switch is kept (low stock, weekly summary, fair day, ...), so a caller reading this copy sees the
  // owner's choice; the two below get their older defaults.
  merged.shopAlerts = {
    ...(dbSettings.shopAlerts && typeof dbSettings.shopAlerts === "object" ? dbSettings.shopAlerts : {}),
    newOrder: dbSettings.shopAlerts?.newOrder ?? (dbSettings.new_order_admin?.enabled !== false),
    shipped: dbSettings.shopAlerts?.shipped !== false,
  };
  return merged;
}

// Keep in step with src/app/lib/tracking.ts. A publisher-entered link (manual
// dispatch with a carrier we don't recognise) wins over the built-in pages.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

// How the order reaches the customer, for the order confirmation email.
// Pickup or local delivery (the server-priced choice, else the shopper's selection).
const localMethodOf = order => order?.fulfillment?.method || order?.fulfillmentSelection?.method || "";
const isLocalOrder = order => ["pickup", "local_delivery"].includes(localMethodOf(order));

// Pickup times (bookings.js pickupCheck): "Pickup time: Tuesday, November 17, 2:30 p.m." in the shop's time zone.
function pickupTimeLine(pickupAt, say = text => text) {
  const at = new Date(String(pickupAt || ""));
  if (!pickupAt || !Number.isFinite(at.getTime())) return "";
  const locale = emailFrench.emailLocale(say.language || "en");
  const when = new Intl.DateTimeFormat(locale, { timeZone: shopTimeZone(), weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
  return `${say("Pickup time:")} ${when}`;
}

function deliveryDetails(order, say = text => text) {
  const local = order.fulfillment || {};
  if (local.method === "pickup") {
    const a = local.address || {};
    return {
      heading: say("Pickup"),
      method: local.name || say("Pickup"),
      estimate: local.estimate || "",
      lines: [local.name, [a.street, a.city, a.state, a.zip].filter(Boolean).join(", "), pickupTimeLine(local.pickupAt, say), local.hours, local.estimate, say("We'll email you when your order is ready to collect.")].filter(Boolean),
    };
  }
  if (local.method === "local_delivery") {
    return { heading: say("Local delivery"), method: local.name || say("Local delivery"), estimate: local.estimate || "", lines: [local.name, local.estimate].filter(Boolean) };
  }
  if (!order.shippingMethod) return { heading: "", method: "", estimate: "", lines: [] };
  const est = order.shippingEstimate || {};
  const days = String(est.days || "").trim();
  const french = say("Shipping") !== "Shipping";
  const estimate = days ? (french ? `${days} jour${days === "1" ? "" : "s"} ouvrable${days === "1" ? "" : "s"} après l'envoi` : `${days} business day${days === "1" ? "" : "s"} after dispatch`) : String(est.terms || "").trim();
  const a = order.customer?.address || {};
  return {
    heading: say("Shipping"),
    method: order.shippingMethod,
    estimate,
    lines: [order.shippingMethod, estimate && `${say("Expected delivery:")} ${estimate}`, [a.street, a.city, a.state, a.zip, a.country].filter(Boolean).join(", "), say("We'll email your tracking number as soon as it ships.")].filter(Boolean),
  };
}

const isPhysicalAny = order => (order?.items || []).some(item => item && isPhysicalItem(item));

// Public storefront address for links in emails (Firebase Hosting). When the shop gets its own domain, set the
// repository variable SITE_URL: deploy-firebase.yml writes it into the Functions env (functions/.env.<project>),
// which shopConfig.js reads (else the project's own web.app address).
function siteLink(path) { return `${shopConfig.siteUrl}${path}`; }

// One-click order link for emails: /track opens the order straight away when the
// key matches, instead of asking the customer to type the order number and email.
async function orderTrackUrl(orderId, order) {
  let key = "";
  try {
    await db.runTransaction(async tx => {
      const ref = db.collection("orders").doc(orderId);
      const snap = await tx.get(ref);
      const saved = snap.exists ? snap.data() : order;
      key = typeof saved?.trackingKey === "string" && /^[a-f0-9]{32,64}$/.test(saved.trackingKey) ? saved.trackingKey : crypto.randomBytes(32).toString("hex");
      if (snap.exists && saved.trackingKey !== key) tx.update(ref, { trackingKey: key });
    });
  } catch (err) { return siteLink(`/track?orderId=${encodeURIComponent(orderId)}`); }
  return siteLink(`/track?orderId=${encodeURIComponent(orderId)}&key=${key}`);
}

function getTrackingUrl(carrier, trackingNum, customUrl) {
  try {
    const custom = new URL(String(customUrl || "").trim());
    if (custom.protocol === "https:" || custom.protocol === "http:") return custom.toString();
  } catch (_) { /* no usable custom link */ }
  // Shippo reports carriers as tokens ("canada_post"), people type "Canada Post".
  const cleanCarrier = (carrier || "").trim().toLowerCase().replace(/[_-]+/g, " ");
  const cleanNum = (trackingNum || "").trim();
  if (cleanCarrier.includes("purolator")) {
    return `https://www.purolator.com/en/shipping/tracker?pin=${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("canpar")) {
    return `https://www.canpar.com/en/tracking/delivery_options.htm?barcode=${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("canada post")) {
    return `https://www.canadapost-postescanada.ca/track-reperage/en#/details/${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("usps")) {
    return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("ups")) {
    return `https://www.ups.com/track?tracknum=${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("fedex")) {
    return `https://www.fedex.com/apps/fedextrack/?tracknumbers=${encodeURIComponent(cleanNum)}`;
  }
  if (cleanCarrier.includes("dhl")) {
    return `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(cleanNum)}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(carrier + " " + cleanNum)}`;
}

// `language` sends the French, Spanish or German words (emailFrench.js) where the email has them. `transform`
// rewrites the body that is sent (every language), for example to drop tracking lines when there is no tracking number.
function compileEmailTemplate(templateId, settings, vars, additionalSection, { language = "en", transform = null } = {}) {
  const brand = settings.brand || {};
  // {{shop_name}} is known to every email; a caller's own value wins.
  const shopName = String(settings.shopName || shopConfig.senderName || "");
  vars = { shop_name: shopName, ...vars };
  const logoUrl = brand.logoUrl || "";
  const brandColor = brand.brandColor || "#a9e8c6";
  
  // An emptied field falls back to this shop's default words (plan 10.23: settings.sells from loadNotificationSettings).
  const translated = language === "en" ? null : emailFrench.translatedTemplate(templateId, settings, language);
  const fallback = translated || emailDefaultsFor(settings.sells, DEFAULT_NOTIFICATIONS)[templateId];
  const template = translated || settings[templateId] || fallback;
  if (translated) vars = emailFrench.translatedValues(vars, language);
  let subject = template.subject || fallback.subject;
  // A required line (the gift-card code) comes back even if an edit removed it.
  let body = withRequiredPlaceholders(templateId, template.body || fallback.body, translated ? language : "en");
  if (transform) body = transform(body);
  // The last cart reminder with no offer says nothing about one.
  if (templateId === "abandoned_cart_step3" && !vars.offer) {
    subject = cartReminderWords.subjectWithoutOffer(subject, !!translated);
    body = cartReminderWords.bodyWithoutOffer(body);
  }
  if (templateId === "welcome_offer" && !vars.expires) body = bodyWithoutLastDay(body);
  let buttonText = template.buttonText !== undefined ? template.buttonText : fallback.buttonText;
  let signoff = template.signoff || fallback.signoff;

  // With no name to fill in, "Thank you, {{customer_name}}" loses its comma too.
  if (vars.customer_name === "") [subject, body] = [subject, body].map(text => String(text).replace(/\s*,?\s*\{\{\s*customer_name\s*\}\}/g, ""));

  // Replace placeholders in subject and body
  // Values are shopper-controlled (names, messages, statuses): HTML-escaped in the
  // body, newline-stripped in the subject. A replacer function keeps "$" literal.
  // items_table is the one var built here as trusted HTML.
  for (const [key, value] of Object.entries(vars)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    const text = String(value ?? "");
    // The order table is HTML: it belongs in the body only.
    subject = subject.replace(regex, () => (key === "items_table" ? "" : text.replace(/[\r\n]+/g, " ")));
    // items_table is placed after line breaks are added (placeItemsTable), so it is left in the body here.
    if (key !== "items_table") body = body.replace(regex, () => (key === "code" && text ? risoCode(escapeHtml(text)) : escapeHtml(text)));
    if (key !== "items_table") signoff = signoff.replace(regex, () => escapeHtml(text));
  }

  subject = blankUnknownPlaceholders(subject).replace(/\s{2,}/g, " ").trim();
  // Keep {{items_table}} for placeItemsTable; every other unknown placeholder reads as blank.
  body = blankUnknownPlaceholders(body.replace(/\{\{\s*items_table\s*\}\}/g, "\u0000ITEMS\u0000")).replace(/\u0000ITEMS\u0000/g, "{{items_table}}");
  buttonText = blankUnknownPlaceholders(buttonText);
  signoff = blankUnknownPlaceholders(signoff);

  // Only a real web link becomes a button (never javascript: or a broken attribute).
  const buttonUrl = /^https?:\/\//i.test(String(vars.button_url || "")) ? escapeHtml(String(vars.button_url)) : "";
  const ctaButtonHtml = buttonText && buttonUrl ? risoButton(buttonUrl, buttonText, brandColor, brand.emailTheme) : "";

  const placed = placeItemsTable(body.replace(/\n/g, "<br/>"), vars.items_table || "");
  const finalBody = placed.body;
  const itemsTableHtml = placed.after;
  const signoffHtml = signoff.replace(/\n/g, "<br/>");

  const html = risoLayout(`
    <p style="margin-top:0;">${finalBody}</p>
    ${ctaButtonHtml}
    ${itemsTableHtml}
    ${additionalSection || ""}
    <p style="margin-top:30px;font-weight:600;">${signoffHtml}</p>
  `, { logoUrl, accent: brandColor, theme: brand.emailTheme, shopName, subject });

  return { subject, html };
}


// [Duplicate exports.onOrderCreated removed; logic consolidated in export at bottom]

// ──────────────────────────────────────────────────────────────
// 5b. Order Paid: Trigger notifications only AFTER successful payment
// ──────────────────────────────────────────────────────────────
// Emails one gift card's code to its recipient (or `to`). Records emailedAt on the card.
async function emailGiftCard(cardId, card, { to = "", notificationSettings = null, queue = "", test = false } = {}) {
  const recipient = String(to || card.recipientEmail || card.purchaserEmail || "").trim();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) throw new Error("This gift card has no email address to send to.");
  const settings = notificationSettings || await loadNotificationSettings();
  const compiled = compileEmailTemplate("gift_card", settings, {
    recipient_name: card.recipientName || "there",
    sender_name: card.senderName || "Someone",
    amount: `${shopSign()}${(Number(card.initialMinor) / 100).toFixed(2)}`,
    code: card.code,
    message: card.message || "",
    expires: card.expiresOn ? emailFrench.inWords(emailFrench.emailLanguage(card), { en: `It can be used until ${card.expiresOn}.`, fr: `Elle est valide jusqu'au ${card.expiresOn}.`, es: `Puedes usarla hasta el ${card.expiresOn}.`, de: `Er ist bis zum ${card.expiresOn} gültig.` }) : "",
    button_url: siteLink("/"),
    shop_url: siteLink("/"),
  }, undefined, { language: emailFrench.emailLanguage(card) });
  await sendEmail({ to: recipient, subject: `${test ? "[TEST] " : ""}${compiled.subject}`, html: compiled.html, secret: RESEND_API_KEY.value(), queue, about: { giftCardId: cardId } });
  const at = new Date().toISOString();
  await db.collection("giftCards").doc(cardId).update({
    emailedAt: at, history: withHistory(card, { type: "emailed", minor: 0, to: recipient, at }), updatedAt: at,
    // One set to go out on a later day has now gone to the person it is for.
    ...(card.sendOn && recipient === card.recipientEmail ? { sendOn: "", sendError: "" } : {}),
  });
}

// A paid order with gift-card lines gets its cards once (giftCardsIssuedAt), then each is emailed. Cards are as good as
// cash, so they wait while the order needs the owner's look (orderReview.js giftCardHold: a risky card payment or
// "Check big orders"); "It looks fine" issues them (onOrderReviewCleared).
async function issueGiftCardsForOrder(orderId) {
  const orderRef = db.collection("orders").doc(orderId);
  const operationsRef = db.collection("order-operations").doc(orderId);
  // The card company's risk answer may not be on the order yet (the webhook reads it after marking the order paid):
  // read it now, so a risky payment is flagged before any code goes out. Best effort, as in the webhook.
  const first = (await orderRef.get()).data() || {};
  if (first.stripePaymentIntentId && !first.review && !first.giftCardsIssuedAt) {
    await recordOrderMoney({ db, payments, orderId }).catch(err => console.warn(`Order ${orderId}: the payment's risk wasn't read (${err?.message || err}).`));
  }
  const own = { above: Number((await db.collection("settings").doc("website").get().catch(() => null))?.data?.()?.payments?.reviewAbove) || 0 };
  let created = [];
  let testOrder = false;
  await db.runTransaction(async tx => {
    created = [];
    const snap = await tx.get(orderRef);
    const operationsSnap = await tx.get(operationsRef);
    if (!snap.exists) return;
    const order = snap.data();
    testOrder = order.isTest === true || order.sandboxPayment === true;
    if (order.giftCardsIssuedAt || order.paymentStatus !== "paid") return;
    const cards = cardsForOrder(orderId, order);
    if (!cards.length) return;
    const now = new Date().toISOString();
    // A rehearsal only ever emails the shop, so it is never held.
    const hold = testOrder ? { hold: false } : giftCardHold(order, operationsSnap.exists ? operationsSnap.data() : {}, own);
    if (hold.hold) {
      if (hold.reasons) tx.update(orderRef, { review: { status: "needs_review", reasons: hold.reasons, flaggedAt: now }, updatedAt: now });
      return;
    }
    for (const card of cards) tx.create(db.collection("giftCards").doc(card.id), card.data);
    tx.update(orderRef, {
      giftCardsIssuedAt: now,
      giftCardsIssued: cards.map(card => ({ id: card.id, last4: card.data.last4, minor: card.data.initialMinor, recipientEmail: card.data.recipientEmail, lineIndex: card.data.lineIndex })),
      updatedAt: now,
    });
    created = cards;
  });
  const notificationSettings = await loadNotificationSettings();
  if (notificationSettings.gift_card?.enabled === false) return;
  // A test-card (sandbox) purchase never emails the recipients it names: anyone could otherwise
  // use test mode to send the shop's mail to strangers. The shop gets one [TEST] copy instead.
  const sends = testOrder ? created.slice(0, 1) : created;
  for (const card of sends) {
    try {
      await emailGiftCard(card.id, card.data, testOrder ? { notificationSettings, to: ADMIN_TO(), test: true } : { notificationSettings, queue: "giftCard" });
    } catch (err) {
      console.error(`Gift card email failed for order ${orderId}:`, err.message);
    }
  }
}

// Tell a friend: once a friend's order is paid, the sharer is emailed a gift card (tellFriend.js). A card is as good as
// cash, so it waits, like bought gift cards, while the order needs the owner's look.
async function rewardReferral(orderId) {
  const orderRef = db.collection("orders").doc(orderId);
  const first = (await orderRef.get()).data() || {};
  if (!first.referralCode || first.referralReward) return;
  if (first.stripePaymentIntentId && !first.review) {
    await recordOrderMoney({ db, payments, orderId }).catch(err => console.warn(`Order ${orderId}: the payment's risk wasn't read (${err?.message || err}).`));
  }
  const settings = (await db.collection("settings").doc("website").get()).data() || {};
  const own = { above: Number(settings.payments?.reviewAbove) || 0 };
  const made = await rewardSharer({
    db, orderId, settings, shopName: shopConfig.senderName,
    held: async (order, tx) => {
      if (order.isTest === true || order.sandboxPayment === true) return { hold: false };
      const operations = await tx.get(db.collection("order-operations").doc(orderId));
      return giftCardHold(order, operations.exists ? operations.data() : {}, own);
    },
  });
  if (!made) return;
  const notificationSettings = await loadNotificationSettings();
  if (notificationSettings.gift_card?.enabled === false) return;
  // A test-card purchase never emails a customer: the shop gets one [TEST] copy.
  await emailGiftCard(made.id, made.data, made.data.isTest ? { notificationSettings, to: ADMIN_TO(), test: true } : { notificationSettings, queue: "giftCard" });
}

// The owner pressed "It looks fine" on an order under review (admin api.ts clear_review writes reviewCleared): the gift
// cards it held go out now. issueGiftCardsForOrder issues them once, so a repeat write changes nothing.
exports.onOrderReviewCleared = onDocumentWritten(
  { document: "order-operations/{orderId}", secrets: withPlatformKey([RESEND_API_KEY]) },
  async event => {
    const before = event.data?.before?.data?.() || {};
    const after = event.data?.after?.data?.() || {};
    if (before.reviewCleared || !after.reviewCleared) return;
    const order = (await db.collection("orders").doc(event.params.orderId).get()).data() || {};
    if ((order.isTest === true && order.sandboxPayment !== true) || order.source === "import") return;
    // Keys held while the order waited for the owner's look go out now (no email: the order page shows them).
    await assignLicenceKeys({ db, orderId: event.params.orderId }).catch(err => console.error(`Could not hand out held licence keys for ${event.params.orderId}:`, err));
    await rewardReferral(event.params.orderId).catch(err => console.error(`Could not send the held referral reward for ${event.params.orderId}:`, err));
    if (!(order.items || []).some(item => item && item.giftCard === true)) return;
    try {
      await issueGiftCardsForOrder(event.params.orderId);
    } catch (err) {
      console.error(`Could not issue the held gift cards for ${event.params.orderId}:`, err);
    }
  });

// The owner added licence keys to a product (Books › edit › Licence keys): paid orders still waiting for keys of it get
// them now, oldest first, and each customer is emailed the keys they were missing.
exports.onLicenceKeysAdded = onDocumentWritten(
  { document: "licenceKeys/{bookId}", secrets: withPlatformKey([RESEND_API_KEY]) },
  async event => {
    const before = event.data?.before?.data?.() || {};
    const after = event.data?.after?.data?.() || {};
    if ((after.available || []).length <= (before.available || []).length) return;
    const bookId = String(event.params.bookId);
    const waiting = await db.collection("orders").where("licenceKeysShort", ">", 0).limit(100).get();
    const orders = waiting.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(o => (o.items || []).some(item => item && String(item.id) === bookId))
      .sort((a, b) => String(a.paidAt || a.createdAt || "").localeCompare(String(b.paidAt || b.createdAt || "")));
    for (const waitingOrder of orders) {
      try {
        const result = await assignLicenceKeys({ db, orderId: waitingOrder.id });
        if (!result || !result.added || !waitingOrder.customer?.email) continue;
        const order = { ...waitingOrder, licenceKeys: result.assigned, licenceKeysShort: result.short };
        const say = emailFrench.sayer(emailFrench.emailLanguage(order));
        const name = pressName((await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {}, shopConfig.senderName);
        await sendEmail({
          to: order.customer.email,
          subject: `${say("Your licence codes")} · ${name} · ${order.orderId || order.id}`,
          html: `<p>${escapeHtml(say("Here are the licence codes we owed you for your order."))}</p>${licenceKeysEmailSection(order, { escapeHtml, say })}`,
          secret: RESEND_API_KEY.value(),
          queue: "licenceKeys",
          about: { orderId: order.id },
        });
      } catch (err) {
        console.error(`Could not send the waiting licence keys for ${waitingOrder.id}:`, err);
      }
    }
  });

// The carrier address check is a nice-to-have: it runs AFTER every email, so a slow Shippo can
// never cost the customer their confirmation or the shop its new-order alert.
async function checkAddressAfterPayment(event) {
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data() || {};
  if (after.isTest === true && after.sandboxPayment !== true) return;
  if (!(before.paymentStatus !== "paid" && after.paymentStatus === "paid") || !after.customer?.email) return;
  try {
    await autoApproveShippingAddress(event.params.orderId, after);
  } catch (err) {
    console.warn("Automatic address check failed; publisher review stays required", err);
  }
}
// Settings › Rules: what the shop does by itself when an order is paid or a product sells out (ruleDesk.js).
const ownerRules = require("./ruleDesk").ruleDesk({
  db, remove: () => admin.firestore.FieldValue.delete(), home: () => shopCountry(), today: () => shopDate(),
  countryName: country => resolveCountry(country)?.name || String(country || ""),
  emailBigOrder: async (orderId, order, rule) => {
    const link = siteLink(`/admin#orders/${encodeURIComponent(orderId)}`), total = chargedTotalFmt(order);
    await sendEmail({
      to: ADMIN_TO(), kind: "big-order", subject: `${rule.mark}: ${order.orderId || orderId} for ${total}`,
      html: `<h1>${escapeHtml(rule.mark)}</h1><p>${escapeHtml(order.customer?.name || "A customer")} just paid <strong>${escapeHtml(total)}</strong> for order ${escapeHtml(order.orderId || orderId)}.</p>${risoButton(link, "Open this order &rarr;")}<p>You get this because of your rule for orders over ${escapeHtml(chargedTotalFmt({ total: rule.amount }))}. Change it in Settings, Rules.</p>`,
      secret: resendSecretValue(),
    });
  },
});
exports.onOrderUpdated = onDocumentUpdated(
  { document: "orders/{orderId}", secrets: withPlatformKey([RESEND_API_KEY, SHIPPO_API_TOKEN]), timeoutSeconds: 120 },
  async event => {
    try { await handleOrderUpdated(event); }
    finally { await checkAddressAfterPayment(event); }
  }
);
async function handleOrderUpdated(event) {
    const before = event.data?.before?.data() || {};
    const after = event.data?.after?.data() || {};
    const orderId = event.params.orderId;

    // Test orders send nothing — except sandbox payments, whose emails are part of
    // the checkout rehearsal (they still never buy labels or touch stock).
    if (after.isTest === true && after.sandboxPayment !== true) return;
    // A past order brought over from the old shop is history only (functions/orderImport.js): an admin edit to it
    // never sends an email, issues a gift card, takes stock or buys a label.
    if (after.source === "import" || before.source === "import") return;
    // Sold on a marketplace (marketplaceLink.js): it takes the money, writes to the buyer and refunds them itself, so
    // the only thing to do here is tell it when a parcel leaves.
    if (isMarketplaceOrder(after)) return marketplaces.orderChanged(orderId, before, after);
    // A refund the bank rejected put this order back to paid: tell the shop, because the customer
    // was told they were refunded (Orders › Needs attention also lists it).
    if (after.refundFailedAt && before.refundFailedAt !== after.refundFailedAt && after.paymentStatus === "paid") {
      try {
        await sendEmail({
          to: ADMIN_TO(),
          kind: "refund-failed", subject: `Refund failed: order ${orderId} needs a new refund`,
          html: `<p>The refund for order <strong>${escapeHtml(orderId)}</strong> was rejected after it was accepted, so the customer was <strong>not</strong> refunded and the order is paid again.</p><p>Open the order in <a href="${siteLink(`/admin#orders/${encodeURIComponent(orderId)}`)}">Orders</a> to refund again or contact the customer. Do not pack it unless they still want it.</p>`,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error(`Could not email the shop about the failed refund on ${orderId}:`, err.message);
      }
    }
    // A new paid order buzzes the phones that asked (phoneAlerts.js). A manual order already did when it was placed.
    if (after.paymentStatus === "paid" && !["paid", "pending", "refunded", "refund_pending", "partially_refunded"].includes(before.paymentStatus)) await phoneAlerts.orderAlert(orderId, after);
    await phoneAlerts.alert("returns", requestAlertWords(orderId, before, after));
    await phoneAlerts.alert("payments", paymentFailedWords(orderId, before, after));
    // An order paid by e-Transfer or cash takes its copies out of stock now, whether or not it has an email address.
    if (before.paymentStatus !== "paid" && after.paymentStatus === "paid") {
      try {
        await takeManualStock(db, orderId, after);
      } catch (err) {
        console.error(`Failed to take stock for manual order ${orderId}:`, err);
      }
      // The owner's own rules (Settings › Rules, ruleDesk.js). A refund the bank sent back isn't a new order.
      if (!["refunded", "refund_pending", "partially_refunded"].includes(before.paymentStatus)) {
        try {
          await ownerRules.orderPaid(orderId, after);
        } catch (err) {
          console.error(`The shop's rules didn't run for ${orderId}:`, err);
        }
      }
    }
    if (!after.customer?.email) return;

    const notificationSettings = await loadNotificationSettings();
    let trackUrlPromise;
    const trackUrl = () => (trackUrlPromise = trackUrlPromise || orderTrackUrl(orderId, after));

    // 1. Order Confirmation (Order Paid)
    const becamePaid = before.paymentStatus !== "paid" && after.paymentStatus === "paid";
    // A paid order ends its checkout cart, so abandonedCartSweep never emails a paying customer.
    if (becamePaid && typeof after.cartId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(after.cartId)) {
      try {
        await db.collection("abandoned-carts").doc(after.cartId).set({ recovered: true, recoveredAt: new Date().toISOString() }, { merge: true });
      } catch (err) {
        console.warn("Could not mark checkout cart recovered", err);
      }
    }
    if (becamePaid && after.source !== "import") {
      try {
        const website = (await db.collection("settings").doc("website").get()).data() || {};
        if (featureOn(website, "friend") && referralProgram(website.referrals).on) await registerReferralCode(db, after.customer.email);
        if (after.referralCode) await rewardReferral(orderId);
      } catch (err) {
        console.error(`Could not handle tell-a-friend for ${orderId}:`, err);
      }
    }
    // Marketing › Bring people back: an order soon after one of its emails counts as "bought again" (bringBack.js).
    if (becamePaid) {
      await noteCartBought({ db, email: after.customer.email, order: after }).catch(err => console.warn(`Could not note a cart reminder's order for ${orderId}:`, err.message));
      await noteWelcomeUsed({ db, email: after.customer.email, order: after }).catch(err => console.warn(`Could not note a welcome code used by ${orderId}:`, err.message));
      await noteCameBack({ db, email: after.customer.email, order: after, optOutId }).catch(err => console.warn(`Could not note a returning customer for ${orderId}:`, err.message));
    }
    if (becamePaid && (after.items || []).some(item => item && item.giftCard === true)) {
      try {
        await issueGiftCardsForOrder(orderId);
      } catch (err) {
        console.error(`Could not issue gift cards for ${orderId}:`, err);
      }
    }
    // Licence keys (licenceKeys.js): each copy of a product with keys takes the next one, once, before the
    // confirmation email is written, so the email can carry them.
    if (becamePaid) {
      try {
        const keys = await assignLicenceKeys({ db, orderId });
        if (keys) { after.licenceKeys = keys.assigned; if (keys.short) after.licenceKeysShort = keys.short; }
      } catch (err) {
        console.error(`Could not hand out licence keys for ${orderId}:`, err);
      }
    }
    // Admin "Resend order confirmation" (Order detail › More order actions) stamps
    // confirmationEmailRequestedAt; each stamp sends the customer's confirmation once more.
    const resendConfirmation = !becamePaid && !!after.confirmationEmailRequestedAt && after.confirmationEmailRequestedAt !== before.confirmationEmailRequestedAt;
    if ((becamePaid || resendConfirmation) && after.paymentStatus === "paid") {
      // The customer's "Order confirmed" and the shop's new-order alert have separate switches:
      // pausing one must never silence the other. A resend never repeats the shop's alert.
      const customerPaidOn = notificationSettings.order_confirmation?.enabled !== false;
      const shopPaidOn = becamePaid && notificationSettings.shopAlerts?.newOrder !== false;
      if (customerPaidOn || shopPaidOn) {
      const order = after;

      // Compile digital items download section if any digital formats exist
      // Same digital rule as downloads, returns and labels ("Ebook", "Digital edition", digital: true).
      // Box sets contribute their e-book parts; pre-ordered e-books get no live link until release.
      const digitalItems = await digitalDelivery.emailDigitalEntries(order, {
        loadBook: async id => { const snap = await db.collection("books").doc(String(id)).get(); return snap.exists ? snap.data() : null; },
        isPhysical: isPhysicalItem, catalogDigital, preorderActive, releaseDateOf, today: shopDate(),
      });

      // The fixed words around the email in the shopper's language (emailFrench.js, plan 25.9).
      const say = emailFrench.sayer(emailFrench.emailLanguage(order));
      let downloadSection = "";
      if (digitalItems.length > 0) {
        const linkFor = (item, file = 0) => functionLink(shopConfig, "downloadDigitalAsset", { orderId, itemId: item.itemId, variantId: item.variantId || "", token: order.downloadToken || "", ...(file ? { file: String(file) } : {}) });
        // A product with several files gets one row per file (Digital D1), named as the owner named them.
        const rows = digitalItems.flatMap(item => (item.files || []).length > 1 && !item.pendingUntil
          ? item.files.map((name, file) => ({ item, file, title: `${item.title}: ${name}` }))
          : [{ item, file: 0, title: item.title }]);
        const limit = digitalDelivery.downloadLimitFrom((await db.collection("settings").doc("website").get()).data());
        const note = String(notificationSettings.order_confirmation?.downloadNote
          || (sellsBooks(notificationSettings.sells) ? digitalDelivery.downloadNote(limit) : goodsDownloadNote(limit)));
        downloadSection = `
          <div style="margin-top:28px;padding:24px;background:#f8f6ff;border-radius:16px;border:1px solid #7c3aed20;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;color:#7c3aed;">${say(sellsBooks(notificationSettings.sells) ? "Digital Library Access" : "Your downloads")}</h3>
            <p style="font-size:11px;color:#666;margin-bottom:16px;line-height:1.5;">${escapeHtml(note)}</p>
            <table style="width:100%;font-size:12px;border-collapse:collapse;">
              ${rows.map(({ item, file, title }) => `
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #7c3aed10;"><strong>${escapeHtml(title)}</strong></td>
                  <td style="padding:8px 0;text-align:right;border-bottom:1px solid #7c3aed10;">
                    ${item.pendingUntil
                      ? `<span style="font-size:11px;color:#666;">${item.pendingUntil === "announced" ? say(sellsBooks(notificationSettings.sells) ? "Available once the book is released" : "Available once it is released") : `${say("Available from")} ${escapeHtml(item.pendingUntil)}`}</span>`
                      : `<a href="${linkFor(item, file)}"
                       style="display:inline-block;background:#7C3AED;color:#fff;text-decoration:none;padding:6px 12px;border-radius:6px;font-size:10px;font-weight:bold;letter-spacing:.05em;text-transform:uppercase;">${say("Download File")}</a>`}
                  </td>
                </tr>
              `).join("")}
            </table>
          </div>
        `;
      }

      const itemsTable = customerTotalsTable(order, say, await orderPictures(order));

      let paymentConfirmedSection = "";
      if (order.paymentMethod && !["Stripe", "PayPal", "Free"].includes(order.paymentMethod)) {
        paymentConfirmedSection = `
          <div style="margin-top:28px;padding:24px;background:#ecfdf5;border-radius:16px;border:1px solid #10b98120;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;color:#10b981;">${say("Payment Verified")}</h3>
            <p style="font-size:12px;color:#065f46;margin-bottom:0;line-height:1.6;">${emailFrench.inWords(emailFrench.emailLanguage(order), {
              en: `We have verified your payment via <strong>${escapeHtml(order.paymentMethod)}</strong>. Your order is now confirmed${isPhysicalAny(order) ? " and being prepared for shipment" : ""}.`,
              fr: `Nous avons vérifié votre paiement par <strong>${escapeHtml(order.paymentMethod)}</strong>. Votre commande est maintenant confirmée${isPhysicalAny(order) ? " et en préparation pour l'envoi" : ""}.`,
              es: `Hemos comprobado tu pago por <strong>${escapeHtml(order.paymentMethod)}</strong>. Tu pedido está confirmado${isPhysicalAny(order) ? " y lo estamos preparando para el envío" : ""}.`,
              de: `Wir haben deine Zahlung per <strong>${escapeHtml(order.paymentMethod)}</strong> geprüft. Deine Bestellung ist jetzt bestätigt${isPhysicalAny(order) ? " und wird für den Versand vorbereitet" : ""}.`,
            })}</p>
          </div>
        `;
      }
      const delivery = deliveryDetails(order, say);
      // Nothing physical in the order: no "preparing it for shipment" / "we'll email when it ships".
      const digitalOnlyOrder = (order.items || []).length > 0 && (order.items || []).every(item => !item || !isPhysicalItem(item));
      const deliverySection = delivery.heading ? `
          <div style="margin-top:28px;padding:20px 24px;border:2px solid #111;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;">${escapeHtml(delivery.heading)}</h3>
            ${delivery.lines.map(line => `<p style="font-size:13px;margin:4px 0;line-height:1.6;">${escapeHtml(line)}</p>`).join("")}
          </div>` : "";
      // Pre-ordered books: when each is released and when the parcel ships.
      const preorderLines = preorderEmailLines(order);
      const preorderSection = preorderLines.length ? `
          <div style="margin-top:28px;padding:20px 24px;border:2px solid #111;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;">${say("Pre-order")}</h3>
            ${preorderLines.map(line => `<p style="font-size:13px;margin:4px 0;line-height:1.6;">${escapeHtml(line)}</p>`).join("")}
          </div>` : "";
      // Who sold it and the policies, always at the foot (sellerDetails.js: provincial and EU/UK consumer rules).
      const sellerWebsite = (await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {};
      const sellerBlock = sellerSection(sellerWebsite, siteLink, shopConfig.senderName, say);
      const keysSection = licenceKeysEmailSection(order, { escapeHtml, say });
      const combinedSection = [preorderSection, deliverySection, answersSection(order, say), paymentConfirmedSection, downloadSection, keysSection, digitalConsentSection(order, say), await require("./customerCards").cardEmailSection(db, { say, siteLink, escapeHtml }), socialEmailSection(sellerWebsite, say), sellerBlock].filter(Boolean).join("\n");

      const compiled = compileEmailTemplate("order_confirmation", notificationSettings, {
        customer_name: order.customer.name || "there",
        order_id: order.orderId || orderId,
        shipping_method: delivery.method,
        delivery_estimate: delivery.estimate,
        order_url: await trackUrl(),
        button_url: await trackUrl(),
        items_table: itemsTable,
        total_price: chargedTotalFmt(order)
      }, combinedSection, { language: emailFrench.emailLanguage(order),
        transform: digitalOnlyOrder ? body => forDigitalOnlyOrder(body, { hasDownloads: digitalItems.length > 0 }) : null });

      const adminOrderUrl = siteLink(`/admin#orders/${encodeURIComponent(orderId)}`);
      const adminAddr = order.customer?.address
        ? [order.customer.address.street, order.customer.address.unit, order.customer.address.city, order.customer.address.state, order.customer.address.zip, order.customer.address.country].filter(Boolean).join(", ")
        : "—";
      const adminPaidHtml = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h4>Payment received</h4><h2>${escapeHtml(chargedTotalFmt(order))} from ${escapeHtml(order.customer.name || "a customer")}</h2>
          <p><strong>Order:</strong> ${escapeHtml(order.orderId || orderId)} &nbsp;·&nbsp; <strong>${escapeHtml(chargedTotalFmt(order))}</strong></p>
          ${risoButton(adminOrderUrl, "Fulfil this order &rarr;", notificationSettings.brand?.brandColor, notificationSettings.brand?.emailTheme)}
          <p><strong>Customer:</strong> ${escapeHtml(order.customer.name)} &lt;${escapeHtml(order.customer.email)}&gt;${order.customer.phone ? ` · ${escapeHtml(order.customer.phone)}` : ""}</p>
          <p><strong>Ship to:</strong> ${escapeHtml(adminAddr)}</p>
          ${order.fulfillment?.method === "pickup" && order.fulfillment.pickupAt ? `<p><strong>${escapeHtml(pickupTimeLine(order.fulfillment.pickupAt))}</strong></p>` : ""}
          <p><strong>Payment:</strong> ${escapeHtml(paymentMethodLabel(order.paymentMethod))}</p>
          ${preorderLines.length ? `<p><strong>Pre-order:</strong> ${preorderLines.map(escapeHtml).join(" ")} It waits in Orders › Awaiting release until then.</p>` : ""}
          ${orderNoteHtml(order)}
          ${itemsTable}
          <p style="margin-top:24px;"><a href="${adminOrderUrl}">Open the order in the admin</a> to pack it, buy a label and mark it shipped.</p>
        </div>
      `;

      if (customerPaidOn) try {
        await sendOrderEmailOnce(orderId, becamePaid ? "orderConfirmed" : `orderConfirmedResend_${after.confirmationEmailRequestedAt}`, {
          to: order.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Payment confirmation email to customer failed", err);
      }
      // The shop's one email per paid order (Settings › Notifications › new-order alert).
      // It goes out even when the customer's address is rejected.
      if (shopPaidOn) try {
        // The shop's first real sale gets its own subject and a "what to do next" block (sign-up plan, move 5).
        // A failed check only means the plain email.
        const first = await isFirstRealSale(db, orderId, order).catch(() => false);
        const firstWords = first ? firstSaleWords({ orderRef: order.orderId || orderId, total: chargedTotalFmt(order), customer: order.customer.name || "A customer", escapeHtml }) : null;
        await sendOrderEmailOnce(orderId, "shopNewOrder", {
          to: ADMIN_TO(),
          subject: firstWords ? firstWords.subject : `${order.sandboxPayment ? "[TEST] " : ""}[NEW ${preorderLines.length ? "PRE-ORDER" : "ORDER"}] ${order.orderId || orderId} · paid · ${chargedTotalFmt(order)} · ${order.customer.name}`,
          html: firstWords ? firstWords.html + adminPaidHtml : adminPaidHtml,
          secret: RESEND_API_KEY.value(),
        });
        // The control room's sign-up funnel counts shops past their first sale. Only a shop with setup steps has the
        // document; `update` never makes one for an older shop (that would show it the setup steps).
        if (first) await db.collection("firstWeek").doc("start").update({ "done.firstSale": String(order.paidAt || new Date().toISOString()) }).catch(() => {});
      } catch (err) {
        console.error("Payment admin notification email failed", err);
      }
    }
  }

    // 2. Shipping Confirmation (Order Shipped)
    const becameShipped = before.fulfillmentStatus !== "shipped" && after.fulfillmentStatus === "shipped";
    // Admin "Resend shipping email" (Order detail › In transit) stamps shippingEmailRequestedAt.
    const resendShipped = !!after.shippingEmailRequestedAt && after.shippingEmailRequestedAt !== before.shippingEmailRequestedAt;
    const handedOverLocally = isLocalOrder(after);
    // Customer "Order shipped" and the shop's shipped copy have separate switches too.
    const customerShippedOn = notificationSettings.shipping_confirmation?.enabled !== false;
    const shopShippedOn = becameShipped && notificationSettings.shopAlerts?.shipped !== false;
    if ((becameShipped || resendShipped) && !handedOverLocally && (customerShippedOn || shopShippedOn)) {
      // Straight to the carrier's tracking page; without a tracking number, the shop's order-status page.
      const trackingUrl = after.trackingNumber
        ? getTrackingUrl(after.trackingCarrier, after.trackingNumber, after.trackingUrl)
        : await trackUrl();
      // No tracking number: leave out the carrier/tracking lines instead of printing blanks.
      const compiled = compileEmailTemplate("shipping_confirmation", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        tracking_carrier: after.trackingCarrier || "carrier",
        tracking_number: after.trackingNumber || "",
        button_url: trackingUrl,
        tracking_url: trackingUrl
      }, socialEmailSection((await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {}, emailFrench.sayer(emailFrench.emailLanguage(after))),
      { language: emailFrench.emailLanguage(after), transform: after.trackingNumber ? null : withoutTrackingLines });

      const shippedAdminHtml = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h4>Order shipped</h4><h2>${escapeHtml(after.orderId || orderId)}${after.customer?.name ? ` to ${escapeHtml(after.customer.name)}` : ""}</h2>
          <p><strong>Customer:</strong> ${escapeHtml(after.customer?.name)} &lt;${escapeHtml(after.customer?.email)}&gt;</p>
          <p><strong>Carrier:</strong> ${escapeHtml(after.trackingCarrier || "—")} &nbsp;·&nbsp; <strong>Tracking:</strong> ${escapeHtml(after.trackingNumber || "—")}</p>
          ${after.trackingNumber && /^https?:\/\//i.test(trackingUrl) ? `<p><a href="${escapeHtml(trackingUrl)}">Track shipment &rarr;</a></p>` : ""}
        </div>
      `;

      // A first dispatch sends once; each admin "Resend shipping email" (its own stamp) sends once more.
      const shippedKind = becameShipped ? "shipped" : `shippedResend_${after.shippingEmailRequestedAt}`;
      if (customerShippedOn) try {
        await sendOrderEmailOnce(orderId, shippedKind, {
          to: after.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Shipping confirmation email to customer failed", err);
      }
      // The shop's own copy goes out even when the customer's address is rejected (first dispatch only).
      if (shopShippedOn) try {
        await sendOrderEmailOnce(orderId, "shopShipped", {
          to: ADMIN_TO(),
          subject: `[SHIPPED] ${after.orderId || orderId} · ${after.customer?.name}`,
          html: shippedAdminHtml,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Shipping admin notification email failed", err);
      }
    }

    // 2a. Part of the order shipped (code plan 24.5): one email per new parcel, under the "Order shipped" switch's
    // sibling Part shipped. Never for the rest: that is the normal shipping email above.
    const partsBefore = new Set((Array.isArray(before.partShipments) ? before.partShipments : []).map(p => p?.id));
    const newParts = (Array.isArray(after.partShipments) ? after.partShipments : []).filter(p => p?.id && !partsBefore.has(p.id));
    if (newParts.length && !handedOverLocally && notificationSettings.part_shipped?.enabled !== false && after.customer?.email) {
      for (const part of newParts) {
        const partUrl = part.trackingNumber ? getTrackingUrl(part.trackingCarrier, part.trackingNumber, part.trackingUrl) : await trackUrl();
        const compiled = compileEmailTemplate("part_shipped", notificationSettings, {
          customer_name: after.customer?.name || "there",
          order_id: after.orderId || orderId,
          tracking_carrier: part.trackingCarrier || "carrier",
          tracking_number: part.trackingNumber || "",
          items_list: (part.lines || []).map(l => `${Number(l.quantity) || 0} × ${String(l.title || "Item")}`).join("\n"),
          button_url: partUrl,
          tracking_url: partUrl,
        }, "", { language: emailFrench.emailLanguage(after) });
        try {
          await sendOrderEmailOnce(orderId, `shippedPart_${part.id}`, {
            to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
          });
        } catch (err) {
          console.error("Part shipped email failed", err);
        }
      }
    }

    // 2b. Shipped parcels: "out for delivery" and "delivered" (admin buttons or Shippo tracking) send one
    // Carrier delivery email each (code plan 25.5), only when the owner has switched it on in Notifications:
    // off by default, so the shipping email stays the only one unless they choose more.
    const CARRIER_STEPS = { out_for_delivery: "out for delivery", delivered: "delivered" };
    const carrierStep = CARRIER_STEPS[after.fulfillmentStatus];
    if (carrierStep && !isLocalOrder(after) && before.fulfillmentStatus !== after.fulfillmentStatus
        && after.customer?.email && notificationSettings.carrier_delivery_update?.enabled === true) {
      const trackingUrl = after.trackingNumber
        ? getTrackingUrl(after.trackingCarrier, after.trackingNumber, after.trackingUrl)
        : await trackUrl();
      const compiled = compileEmailTemplate("carrier_delivery_update", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        status: carrierStep,
        tracking_carrier: after.trackingCarrier || "carrier",
        tracking_number: after.trackingNumber || "",
        button_url: trackingUrl,
        tracking_url: trackingUrl,
      }, "", { language: emailFrench.emailLanguage(after), transform: after.trackingNumber ? null : withoutTrackingLines });
      try {
        await sendOrderEmailOnce(orderId, `carrier_${after.fulfillmentStatus}`, {
          to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Carrier delivery email failed", err);
      }
    }

    // 2b2. The shopper asked to cancel or return (orderRequests.js saves customerRequest): they hear it arrived
    // (code plan 25.7). Before, only the owner was told. One email per request.
    const request = after.customerRequest;
    if (request?.createdAt && request.createdAt !== before.customerRequest?.createdAt && request.status === "open"
        && after.customer?.email && notificationSettings.request_received?.enabled !== false) {
      const compiled = compileEmailTemplate("request_received", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        request: request.type === "cancel" ? "cancel" : "return",
        button_url: await trackUrl(),
      }, "", { language: emailFrench.emailLanguage(after) });
      try {
        await sendOrderEmailOnce(orderId, `request_${request.type}_${request.createdAt}`, {
          to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Request received email failed", err);
      }
    }

    // 2b2b. The shop answered a return, or added the label for the parcel: the shopper reads the shop's own words and
    // finds the label on their order page. One email per answer (and one for a label added afterwards).
    const answered = after.returnProgress, was = before.returnProgress;
    const newAnswer = ["approved", "rejected"].includes(answered?.state) && was?.state !== answered.state;
    const newLabel = answered?.state === "approved" && answered.label?.addedAt && answered.label.addedAt !== was?.label?.addedAt;
    if ((newAnswer || newLabel) && after.customer?.email && notificationSettings.return_answer?.enabled !== false) {
      const language = emailFrench.emailLanguage(after);
      const labelLine = !answered.label ? "" : emailFrench.inWords(language, { en: "Your return label is ready to print on your order page.", fr: "Votre étiquette de retour est prête à imprimer sur la page de votre commande.", es: "Tu etiqueta de devolución está lista para imprimir en la página de tu pedido.", de: "Dein Rücksendeetikett kannst du auf deiner Bestellseite ausdrucken." });
      const compiled = compileEmailTemplate("return_answer", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        answer: [newAnswer ? answered.instructions : "", labelLine].filter(Boolean).join("\n\n"),
        button_url: await trackUrl(),
      }, "", { language });
      try {
        await sendOrderEmailOnce(orderId, newAnswer ? `return_${answered.state}_${answered.approvedAt || answered.rejectedAt || ""}` : `return_label_${answered.label.addedAt}`, {
          to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Return answer email failed", err);
      }
    }

    // 2b3. A delayed bank payment failed after checkout (the webhook marks paymentStatus "failed"): the shopper
    // hears it didn't go through, with a link back to the order (code plan 25.8). Once per order.
    if (before.paymentStatus !== "failed" && after.paymentStatus === "failed" && after.status !== "cancelled"
        && after.customer?.email && notificationSettings.payment_failed?.enabled !== false) {
      const compiled = compileEmailTemplate("payment_failed", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        total_price: chargedTotalFmt(after),
        button_url: await trackUrl(),
      }, "", { language: emailFrench.emailLanguage(after) });
      try {
        await sendOrderEmailOnce(orderId, "payment_failed", {
          to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Payment failed email failed", err);
      }
    }

    // 2c. Pickup and local delivery: the confirmation promises "we'll email you when your order is
    // ready to collect", so each customer-facing step the admin records sends one Delivery email.
    const localMethod = localMethodOf(after);
    const LOCAL_STEPS = localMethod === "pickup" ? { ready_for_pickup: "ready to collect" }
      : localMethod === "local_delivery" ? { out_for_delivery: "out for delivery", delivered: "delivered" } : {};
    const localStep = LOCAL_STEPS[after.fulfillmentStatus];
    if (localStep && before.fulfillmentStatus !== after.fulfillmentStatus && notificationSettings.delivery_update?.enabled !== false) {
      const compiled = compileEmailTemplate("delivery_update", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        status: localStep,
        button_url: await trackUrl(),
      }, localMethod === "pickup" ? (() => {
        const say = emailFrench.sayer(emailFrench.emailLanguage(after));
        const lines = deliveryDetails(after, say).lines.filter(line => !/we'll email you|nous vous écrirons/i.test(line));
        return lines.length ? `<div style="margin-top:28px;padding:20px 24px;border:2px solid #111;"><h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;">${say("Pickup")}</h3>${lines.map(line => `<p style="font-size:13px;margin:4px 0;line-height:1.6;">${escapeHtml(line)}</p>`).join("")}</div>` : "";
      })() : "", { language: emailFrench.emailLanguage(after), transform: withoutCarrierLines });
      try {
        await sendOrderEmailOnce(orderId, `local_${after.fulfillmentStatus}`, {
          to: after.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Pickup/local delivery email failed", err);
      }
    }

    // 2d. Picked up: the owner confirmed a pickup order was collected. One thank-you, kept as the receipt.
    if (localMethod === "pickup" && after.fulfillmentStatus === "collected" && before.fulfillmentStatus !== "collected"
      && after.customer?.email && notificationSettings.order_picked_up?.enabled !== false) {
      const compiled = compileEmailTemplate("order_picked_up", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        button_url: await trackUrl(),
      }, "", { language: emailFrench.emailLanguage(after) });
      try {
        await sendOrderEmailOnce(orderId, "picked_up", {
          to: after.customer.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Picked up email failed", err);
      }
    }

    // 3. Order Cancelled (skip if the order is being refunded simultaneously — the refund email is more accurate)
    // A cancelled order frees any copies it was holding at checkout.
    if (before.status !== "cancelled" && after.status === "cancelled") {
      await releaseStock(db, orderId, after.items || []);
      await releaseGiftCards(db, orderId, [...chargedRedemptions(after), ...(after.giftCardRedemptions || [])]);
    }
    const becameCancelled = before.status !== "cancelled" && after.status === "cancelled"
      && after.paymentStatus !== "refunded" && after.paymentStatus !== "refund_pending"
      // "You will not be charged" is only true for an order that was never paid.
      && after.paymentStatus !== "paid";
    if (becameCancelled && notificationSettings.order_cancelled?.enabled !== false) {
      const compiled = compileEmailTemplate("order_cancelled", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        button_url: await trackUrl()
      }, "", { language: emailFrench.emailLanguage(after) });

      try {
        await sendOrderEmailOnce(orderId, "cancelled", {
          to: after.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Order cancelled email failed", err);
      }
    }

    // 4. Order Refunded
    const becameRefunded = before.paymentStatus !== "refunded" && after.paymentStatus === "refunded";
    if (becameRefunded) {
      try {
        await restockManualOrder(db, orderId, after);
      } catch (err) {
        console.error(`Failed to restock manual order ${orderId}:`, err);
      }

      const facts = refundEmailFacts(after, chargedRedemptions(after));
      if (facts && notificationSettings.order_refunded?.enabled !== false) {
      // {{total_price}} now carries its own currency (e.g. "US$12.40"); older saved templates
      // that wrote "CA${{total_price}}" are read without the hard-coded prefix.
      const say = emailFrench.sayer(emailFrench.emailLanguage(after));
      const giftSection = facts.giftText ? `
          <div style="margin-top:28px;padding:20px 24px;border:2px solid #111;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;">${say("Gift card")}</h3>
            <p style="font-size:13px;margin:4px 0;line-height:1.6;">${emailFrench.inWords(emailFrench.emailLanguage(after), {
              fr: `${escapeHtml(facts.giftText)} ${facts.cards ? `est de retour sur votre carte-cadeau ${escapeHtml(facts.cards)}` : "est de retour sur votre carte-cadeau"} et peut être utilisé tout de suite.`,
              es: `${escapeHtml(facts.giftText)} vuelve a estar en tu tarjeta regalo${facts.cards ? ` ${escapeHtml(facts.cards)}` : ""} y puedes usarlo ya.`,
              de: `${escapeHtml(facts.giftText)} ist wieder auf deinem Gutschein${facts.cards ? ` ${escapeHtml(facts.cards)}` : ""} und sofort einlösbar.`,
              en: `${escapeHtml(facts.giftText)} is back on your gift card${facts.cards ? ` ${escapeHtml(facts.cards)}` : ""} and can be used right away.` })}</p>
          </div>` : "";
      const compiled = compileEmailTemplate("order_refunded", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        // What was actually refunded, in the currency it went back in.
        total_price: facts.amountText,
        button_url: await trackUrl()
      }, giftSection, { language: emailFrench.emailLanguage(after),
        // {{total_price}} now carries its own currency (e.g. "US$12.40"); older saved templates that wrote
        // "CA${{total_price}}" are read without the hard-coded prefix. Paid entirely by gift card: the money is back
        // on the card now, not "in 5-10 business days".
        transform: body => {
          const text = body.replace(/CA\$\s*\{\{total_price\}\}/g, "{{total_price}}");
          return facts.giftOnly ? withoutBankRefundSentences(text) : text;
        } });

      try {
        await sendOrderEmailOnce(orderId, "refunded", {
          to: after.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Order refunded email failed", err);
      }
    }
  }

    // 5. Partial refund (Stripe or PayPal): the order stays paid, so nothing above tells the
    // customer. One email per new running total.
    const refundedBefore = Number(before.refundedAmountMinor) || 0;
    const refundedAfter = Number(after.refundedAmountMinor) || 0;
    // Store credit from a changed order has its own email, or pays for what was added: not a refund to write about.
    const quietly = Math.max(0, (Number(after.refundedQuietMinor) || 0) - (Number(before.refundedQuietMinor) || 0));
    if (after.paymentStatus === "paid" && after.partiallyRefunded && refundedAfter > refundedBefore
      && refundedAfter - refundedBefore > quietly && notificationSettings.order_refunded?.enabled !== false) {
      const currency = String(after.expectedCurrency || after.checkoutCurrency || shopCurrency()).toUpperCase();
      // refundedAmountMinor is already in the charged currency: format it, never convert it again.
      const amountText = refundAmountText({ refund: { amount: (refundedAfter - refundedBefore - quietly) / 100, currency } });
      const compiled = compileEmailTemplate("order_refunded", notificationSettings, {
        customer_name: after.customer?.name || "there",
        order_id: after.orderId || orderId,
        total_price: amountText,
        button_url: await trackUrl()
      }, `<p style="margin-top:20px;font-size:13px;line-height:1.6;">${emailFrench.sayer(emailFrench.emailLanguage(after))("This is a partial refund. The rest of your order is unchanged.")}</p>`, { language: emailFrench.emailLanguage(after) });
      try {
        await sendOrderEmailOnce(orderId, `partialRefund_${refundedAfter}`, {
          to: after.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Partial refund email failed", err);
      }
    }
}

const { digestSince, digestNeedsOperations, DIGEST_ORDER_LIMIT } = require("./orderDigest");
const { lastWeek, buildWeeklySummary, weeklyHighlights, weeklySummaryEnabled, firstOrders } = require("./weeklySummary");
const { buildWeeklyPdf, weeklyPdfName } = require("./weeklyPdf");
const { fairDaySummary, buildFairDayEmail, fairDayEmailEnabled, torontoDay: fairTorontoDay } = require("./fairDayEmail");
const { pruneOldCarts } = require("./cartCleanup");

// Back-in-stock emails are sent a few at a time inside a time budget. Alerts a run could not reach keep
// `restockPending: true`, and backInStockSweep (every 15 minutes) finishes them, so a big list is never
// lost when the trigger runs out of time (the trigger only fires on the 0 -> available change).
const RESTOCK_BATCH = 5;
const RESTOCK_BUDGET_MS = 240 * 1000;

const jobs = scheduledJobs({
  onSchedule, admin, db, ADMIN_TO, RESEND_API_KEY, DIGEST_ORDER_LIMIT, RESTOCK_BUDGET_MS, TRANSIT_DAYS,
  buildOrderDigest, catalogUnitPrice, claimEmailSend, compileEmailTemplate, dailyDigestEnabled,
  digestNeedsOperations, digestSince, escapeHtml, footerAddress, loadNotificationSettings,
  marketingUnsubscribeKey, moneyFmt, nextDailyCount, normMarketingEmail, optOutId, pruneOldCarts,
  reminderFirstName, runInBatches, sendEmail: lateSendEmail, sendRestockAlerts, sendWeeklySummary, siteLink,
  stockOf, unsubscribeToken, weeklySummaryEnabled, sendFairDaySummary, fairDayEmailEnabled, launchDesk, emailGiftCard,
});

exports.dailyOrderDigest = jobs.dailyOrderDigest;

exports.fairDaySummary = jobs.fairDaySummary;

exports.weeklySummary = jobs.weeklySummary;

async function sendWeeklySummary(nowMs = Date.now()) {
  const week = lastWeek(nowMs);
  const paidSnap = await db.collection("orders").where("paymentStatus", "==", "paid")
    .select("createdAt", "paidAt", "paymentStatus", "isTest", "sandboxPayment", "customer.email", "total",
      "refundedAmountMinor", "expectedAmountMinor", "expectedCurrency", "checkoutCurrency", "items")
    .limit(20000).get();
  const paid = paidSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  // Analytics docs are keyed by UTC day; the two weeks plus a day either side cover the Toronto weeks.
  const dailySnap = await db.collection("analytics").where("date", ">=", week.prevStart).where("date", "<=", week.end).get();
  const daily = dailySnap.docs.map(d => ({ id: d.id, ...d.data() }));
  // "Waiting to ship" uses the daily digest's rule on the last 180 days of paid orders.
  const recentSnap = await db.collection("orders").where("paymentStatus", "==", "paid")
    .where("createdAt", ">=", digestSince(nowMs)).orderBy("createdAt", "desc").limit(DIGEST_ORDER_LIMIT).get();
  const toShip = buildOrderDigest(recentSnap.docs.map(d => ({ id: d.id, ...d.data() })), new Map(), nowMs).unshipped.length;
  const firstOrderIds = firstOrders(paid);
  // A shop that doesn't sell books reads "products" in the report's own words (plan 10.23).
  const words = wordsFor(await shopSellsAnswer());
  const { subject, html, pdfLine } = buildWeeklySummary({ orders: paid, daily, week, firstOrderIds, toDo: { toShip }, link: siteLink, withPdf: true, words });
  // The attached PDF (functions/weeklyPdf.js) names the most looked-at books, so it needs their titles.
  const bookTitles = new Map();
  await db.collection("books").select("title").get()
    .then(snap => snap.docs.forEach(d => bookTitles.set(d.id, String(d.data()?.title || ""))))
    .catch(err => console.warn("Weekly summary: book titles unavailable:", err.message));
  let attachments = [];
  try {
    // Headed with the press's own name (Text & labels › Site name, plan 5.8).
    const website = (await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {};
    const emailTheme = (await db.collection("settings").doc("notifications").get().catch(() => null))?.data?.()?.brand?.emailTheme;
    const pdf = buildWeeklyPdf(weeklyHighlights({ orders: paid, daily, week, firstOrderIds, bookTitles, words }), { shopName: pressName(website, shopConfig.senderName), words, theme: emailTheme });
    attachments = [{ filename: weeklyPdfName(week), content: pdf, contentType: "application/pdf" }];
  } catch (err) {
    console.error("Weekly summary PDF failed; sending the email without it:", err);
  }
  await sendEmail({ to: ADMIN_TO(), kind: "weekly-summary", subject, html: attachments.length ? html : html.replace(pdfLine, ""), secret: RESEND_API_KEY.value(), attachments });
  return { subject };
}

// The fair day email (functions/fairDayEmail.js): today's Fair till sales, from what the stockroom has uploaded. Sent once
// a day at most (systemStatus/fairDayEmail), and only when the till sold something; `force` (Send me today's now) sends
// again. Returns { sent, subject?, reason? }. A shop without the stockroom has nothing to send.
async function sendFairDaySummary(nowMs = Date.now(), { force = false } = {}) {
  const day = fairTorontoDay(nowMs);
  const markRef = db.collection("systemStatus").doc("fairDayEmail");
  if (!force && (await markRef.get().catch(() => null))?.data?.()?.lastDay === day) return { sent: false, reason: "already-sent" };
  let books;
  try {
    // Uploads of the last 36 hours cover the whole Toronto day, whatever the time zone of the server.
    books = await require("./inventoryLinkStore").readBooksSoldSince(nowMs - 36 * 60 * 60 * 1000);
  } catch (err) {
    const problem = require("./inventoryLinkStore").connectionProblem(err);
    if (problem === "no-stockroom") return { sent: false, reason: "no-stockroom" };
    throw err;
  }
  const words = wordsFor(await shopSellsAnswer());
  const email = buildFairDayEmail(fairDaySummary(books, day), { link: siteLink, words });
  if (!email) return { sent: false, reason: "no-sales" };
  await sendEmail({ to: ADMIN_TO(), kind: "fair-day", subject: email.subject, html: email.html, secret: RESEND_API_KEY.value() });
  await markRef.set({ lastDay: day, at: new Date(nowMs).toISOString() }, { merge: true });
  return { sent: true, subject: email.subject };
}

// Secret for signing unsubscribe links, created once and kept server-only in adminSecrets.
async function marketingUnsubscribeKey() {
  const ref = db.collection("adminSecrets").doc("marketing");
  const snap = await ref.get();
  const existing = snap.exists ? String(snap.data()?.unsubscribeKey || "") : "";
  if (existing.length >= 32) return existing;
  const key = crypto.randomBytes(32).toString("hex");
  await ref.set({ unsubscribeKey: key }, { merge: true });
  return key;
}

exports.abandonedCartSweep = jobs.abandonedCartSweep;
const shippo = shippoEndpoints({
  onBrowserRequest, onRequest, db, applyCors, requireAdmin, hitLimit, LIMITS, IS_EMULATOR, RESEND_API_KEY,
  SHIPPO_API_TOKEN, SHIPPO_CONFIG_DOC, ADDRESS_ACTIONS, FALLBACK_COPY_GRAMS, addressKeyProblem, addressMissing,
  advancesTracking, bundleComponents, callShippo, catalogDigital, catalogFormat, checkoutRate, liveQuoteMoney,
  cleanLiveRateExtra, getCountryCode, getShippoToken, getStateCode, handleAddressLookup, isPhysicalItem,
  itemWeightGrams, liveRateExtra, originAddress, parcelGrams, publicErrorMessage, readAdminSecret,
  withLiveRateExtra,
});

exports.getShippoConfig = shippo.getShippoConfig;

exports.setShippoDynamicRates = shippo.setShippoDynamicRates;

exports.getShippoRates = shippo.getShippoRates;

exports.saveShippoConfig = shippo.saveShippoConfig;

// Server-side carrier check of a paid order's shipping address. A valid address is
// recorded as reviewed in the admin-only order-operations record, so the publisher
// goes straight to packing. Anything else keeps the order in "Needs attention".
async function autoApproveShippingAddress(orderId, order) {
  const method = order.fulfillmentSelection?.method || order.fulfillment?.method || "shipping";
  const address = order.customer?.address || {};
  // Countries with no province list or no postal code are checked too (shared/addressRules).
  if (method !== "shipping" || order.isTest || addressMissing(address).length) return;
  const shippoToken = await getShippoToken();
  if (!shippoToken) return;
  const result = await callShippo("addresses/", "POST", {
    name: order.customer?.name || "Customer",
    street1: address.street,
    street2: address.unit || "",
    city: address.city,
    state: getStateCode(address.state),
    zip: address.zip,
    country: getCountryCode(address.country),
    validate: true,
  }, shippoToken);
  if (result?.validation_results?.is_valid !== true) return;
  const opsRef = db.collection("order-operations").doc(orderId);
  const now = new Date().toISOString();
  await db.runTransaction(async tx => {
    const [fresh, ops] = await Promise.all([tx.get(db.collection("orders").doc(orderId)), tx.get(opsRef)]);
    const current = fresh.data() || {};
    const key = guardAddressKey(current);
    // Only approve the address that was checked, and never override a publisher decision.
    if (key !== guardAddressKey(order) || (ops.data() || {}).addressReviewed) return;
    tx.set(opsRef, {
      addressReviewed: key,
      updatedAt: now,
      activity: [...((ops.data() || {}).activity || []), { type: "event", message: "Shipping address verified automatically with the carrier after payment.", createdAt: now }],
    }, { merge: true });
  });
}

exports.validateAddress = shippo.validateAddress;

// ──────────────────────────────────────────────────────────────
// 8. HTTP Endpoint: Create Shipping Label via Shippo (Secure)
// ──────────────────────────────────────────────────────────────
exports.createShippingLabel = shippingLabelEndpoints({
  onBrowserRequest, SHIPPO_API_TOKEN, applyCors, admin, requireAdmin, db, getShippoToken, callShippo, IS_EMULATOR, originAddress, getStateCode, getCountryCode,
}).createShippingLabel;

// ──────────────────────────────────────────────────────────────
// 9. HTTP Endpoint: Validate Discount Code (public checkout)
//    The discounts collection is admin-only in Firestore rules, so the
//    storefront validates codes through this endpoint instead.
// ──────────────────────────────────────────────────────────────
// A page or section that failed to draw in a shopper's browser (src/app/lib/errorReport.ts). Counted per distinct
// error in admin-only clientErrors (functions/clientErrors.js); nothing personal is kept. Always answers 204.
async function handleClientError(req, res) {
  const report = cleanReport(req.body.report);
  if (report && (await hitLimit(db, "client-error", req, LIMITS.clientError))) {
    const result = await recordClientError(db, report).catch(err => { console.warn("clientError record failed:", err.message); return null; });
    if (result === "full") console.warn("clientError: today's budget of new errors is used up; new errors aren't recorded until tomorrow.");
  }
  res.status(204).send("");
}

exports.validateDiscountCode = onBrowserRequest(async (req, res) => {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }

  // The storefront's starting currency: the visitor's country as Google's front end saw their IP
  // (serverGeoCountry). No database work and no third-party lookup; null when the platform sent none.
  if (req.body?.action === "visitorCountry") {
    res.set("Cache-Control", "private, no-store");
    res.status(200).json({ country: serverGeoCountry(req) || null });
    return;
  }

  if (req.body?.action === "clientError") return handleClientError(req, res);
  if (req.body?.action === "uploadOrderFile") {
    if (!(await hitLimit(db, "autodiscount", req, LIMITS.autoDiscount))) {
      res.status(429).json({ error: "Too many uploads. Please wait a few minutes and try again." });
      return;
    }
    const { storePendingOrderUpload } = require("./orderUploads");
    const bucket = admin.storage().bucket();
    const out = await storePendingOrderUpload({
      // Already this shop's own folder (shopScope.js), so the path is written as is.
      bucket,
      filename: req.body?.filename,
      contentType: req.body?.contentType,
      base64Data: req.body?.base64Data,
    });
    res.status(out.ok ? 200 : out.status || 400).json(out.ok ? { file: out.file } : { error: out.error });
    return;
  }
  // Bookings (beta): the Book a time page's own actions (bookings.js, rate limited there).
  if (typeof req.body?.action === "string" && PUBLIC_BOOKING_ACTIONS.includes(req.body.action)) return bookingDesk.handlePublic(req, res);
  // Events and tickets (beta): the events page's own actions (events.js, rate limited there).
  if (typeof req.body?.action === "string" && PUBLIC_EVENT_ACTIONS.includes(req.body.action)) return eventDesk.handlePublic(req, res);
  if (PUBLIC_LINK_PAGE_ACTIONS.includes(req.body?.action)) return linkPageDesk.handlePublic(req, res); // The link page's visits and taps
  if (typeof req.body?.action === "string" && PUBLIC_RENTAL_ACTIONS.includes(req.body.action)) return rentalDesk.handlePublic(req, res);
  if (PUBLIC_GIVING_ACTIONS.includes(req.body?.action)) return givingDesk.handlePublic(req, res); // Donations (giving.js)
  if (PUBLIC_MEMBERSHIP_ACTIONS.includes(req.body?.action)) return membershipDesk.handlePublic(req, res); // Memberships (memberships.js)
  if (PUBLIC_REPEAT_ACTIONS.includes(req.body?.action)) return repeatDesk.handlePublic(req, res); // Repeat deliveries
  if (PUBLIC_PAGE_PASSWORD_ACTIONS.includes(req.body?.action)) return pagePasswordDesk.handlePublic(req, res); // Password pages
  if (PUBLIC_SIGN_IN_ACTIONS.includes(req.body?.action)) return signInDesk.handlePublic(req, res); // Six-digit sign-in codes

  // Checkout's tax for a US address: the full rate the server will charge (handleLocalTaxRate).
  if (req.body?.action === "localTaxRate") return handleLocalTaxRate(req, res);

  // Checkout's automatic offers (no code): the conditions checkout needs to show the same saving
  // the server will charge. Customer lists and usage counts stay private.
  if (req.body?.action === "automaticDiscounts") {
    // Its own bucket (checkout asks on every cart change, which must not use up the code-guessing allowance),
    // and the discounts query is shared for 30 s so a loop of calls cannot turn into a loop of reads (#110).
    if (!(await hitLimit(db, "autodiscount", req, LIMITS.autoDiscount))) {
      res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
      return;
    }
    try {
      let offers = await cachedAutomaticDiscounts();
      // A shared link's saving shows at checkout too. Pricing checks the shopper is new, and checkout tells them if the
      // total changed before they pay.
      if (req.body.referralCode) {
        const settings = (await db.collection("settings").doc("website").get()).data() || {};
        const friend = await friendOffer({ db, settings, code: req.body.referralCode });
        if (friend) offers = [...offers, friend];
      }
      res.status(200).json({ discounts: offers.map(d => ({
        id: d.id, title: String(d.title || ""), type: d.type, value: d.value ?? null,
        minOrderAmount: d.minOrderAmount ?? null, minQuantity: d.minQuantity ?? null, maxDiscountAmount: d.maxDiscountAmount ?? null,
        appliesTo: d.appliesTo ?? "all", selectedCategories: d.selectedCategories ?? [], selectedProducts: d.selectedProducts ?? [], selectedTags: d.selectedTags ?? [],
        buyQuantity: d.buyQuantity ?? null, getQuantity: d.getQuantity ?? null, getDiscountValue: d.getDiscountValue ?? null, tiers: d.tiers ?? null,
        giftBookId: d.giftBookId ?? null, giftVariantId: d.giftVariantId ?? null,
        // Offers limited to some customers may not apply to this shopper: checkout re-prices on the server.
        restricted: !!(String(d.allowedCustomerEmails || "").trim() || String(d.allowedEmailDomains || "").trim() || d.onePerCustomer),
      })) });
    } catch (err) {
      console.error("automaticDiscounts failed:", err);
      res.status(200).json({ discounts: [] });
    }
    return;
  }

  // Checkout's "Gift card" box: the card's balance, by code. Rate limited like discount codes.
  if (req.body?.action === "giftCardBalance") {
    if (!(await hitLimit(db, "discount", req, LIMITS.discount))) {
      res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
      return;
    }
    const id = giftCardId(req.body.code);
    if (!id) return res.status(400).json({ error: GIFT_CARD_MESSAGES.not_found, code: "gift_card_not_found" });
    const snap = await db.collection("giftCards").doc(id).get();
    const card = snap.exists ? snap.data() : null;
    const problem = giftCardProblem(card, { testMode: await shopTestMode() });
    if (problem) return res.status(400).json({ error: GIFT_CARD_MESSAGES[problem], code: `gift_card_${problem}` });
    return res.status(200).json({ last4: card.last4 || last4(req.body.code), balanceMinor: availableMinor(card, "", Date.now()), currency: shopCurrency(), expiresOn: card.expiresOn || null });
  }

  const { code } = req.body;
  if (!code || typeof code !== "string") {
    res.status(400).json({ error: "Missing discount code" });
    return;
  }
  if (!(await hitLimit(db, "discount", req, LIMITS.discount))) {
    res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
    return;
  }

  try {
    const d = await fetchValidDiscount(code);
    res.status(200).json({
      discount: {
        id: d.id,
        code: d.code,
        type: d.type,
        value: d.value,
        minOrderAmount: d.minOrderAmount ?? null,
        minQuantity: d.minQuantity ?? null,
        // Checkout shows the same "up to $X off" ceiling the server applies.
        maxDiscountAmount: d.maxDiscountAmount ?? null,
        onePerCustomer: d.onePerCustomer ?? false,
        appliesTo: d.appliesTo ?? "all",
        selectedCategories: d.selectedCategories ?? [],
        selectedProducts: d.selectedProducts ?? [],
        selectedTags: d.selectedTags ?? [],
        allowedEmailDomains: d.allowedEmailDomains ?? "",
        // The list itself stays private: checkout re-checks the shopper's email on the server.
        restrictedToCustomers: !!String(d.allowedCustomerEmails || "").trim(),
        buyQuantity: d.buyQuantity ?? null,
        getQuantity: d.getQuantity ?? null,
        getDiscountValue: d.getDiscountValue ?? null,
        tiers: d.tiers ?? null,
      },
    });
  } catch (err) {
    res.status(400).json({ error: publicErrorMessage(err, "That code could not be checked. Please try again.") });
  }
});

// A sale on a marketplace arrives already paid (marketplaceLink.js): the owner hears of it as of any paid order. The
// buyer hears from the marketplace.
async function tellShopOfMarketplaceSale(orderId, order) {
  if (order.paymentStatus !== "paid" || order.fulfillmentStatus === "shipped") return;
  await phoneAlerts.orderAlert(orderId, order);
  const notificationSettings = await loadNotificationSettings();
  if (notificationSettings.shopAlerts?.newOrder === false) return;
  const total = chargedTotalFmt(order), where = escapeHtml(order.paymentMethod), a = order.customer?.address || {};
  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      <h4>Sold on ${where}</h4><h2>${escapeHtml(total)} from ${escapeHtml(order.customer?.name || "a buyer")}</h2>
      ${risoButton(siteLink(`/admin#orders/${encodeURIComponent(orderId)}`), "Fulfil this order &rarr;", notificationSettings.brand?.brandColor, notificationSettings.brand?.emailTheme)}
      <p><strong>Ship to:</strong> ${escapeHtml([a.street, a.unit, a.city, a.state, a.zip, a.country].filter(Boolean).join(", ") || "—")}</p>
      ${order.oversold ? "<p><strong>There weren't enough copies left for this one.</strong> Restock it, or cancel it there.</p>" : ""}
      ${orderLinesTile(order, { money: v => orderMoneyFmt(v, order), total, pictures: await orderPictures(order) })}
      <p style="margin-top:24px;">Paid on ${where}. Mark it shipped in your admin and ${where} is told, with the tracking.</p>
    </div>`;
  try {
    const first = await isFirstRealSale(db, orderId, order).catch(() => false);
    await sendOrderEmailOnce(orderId, "shopNewOrder", {
      to: ADMIN_TO(),
      subject: `[NEW ORDER] ${first ? "Your first order! " : ""}${order.paymentMethod} · paid · ${total} · ${order.customer?.name || ""}`,
      html,
      secret: RESEND_API_KEY.value(),
    });
    if (first) await db.collection("firstWeek").doc("start").update({ "done.firstSale": String(order.paidAt || new Date().toISOString()) }).catch(() => {});
  } catch (err) {
    console.error("Marketplace sale email failed", err);
  }
}

// ──────────────────────────────────────────────────────────────
// 10. Order Created Trigger (New Order Admin Alert / Customer Manual Order Confirmation)
// ──────────────────────────────────────────────────────────────
exports.onOrderCreated = onDocumentCreated(
  { document: "orders/{orderId}", secrets: withPlatformKey([RESEND_API_KEY]) },
  async event => {
    const order = event.data?.data() || {};
    const orderId = event.params.orderId;

    if (order.isTest === true) return;
    // A past order brought over from the old shop is history only (functions/orderImport.js): no email.
    if (order.source === "import") return;
    if (isMarketplaceOrder(order)) return tellShopOfMarketplaceSale(orderId, order);
    if (order.paymentStatus === "pending") await phoneAlerts.orderAlert(orderId, order);
    if (!order.customer?.email) return;

    const notificationSettings = await loadNotificationSettings();

    // 1. Admin Alert: Send email to ADMIN_TO about new order
    // Card/PayPal orders are created before payment (and many are never paid): the shop
    // hears about those once, when they're paid (onOrderUpdated). Only manual-payment
    // orders, which are paid later by e-Transfer/cash, are news when placed.
    if (notificationSettings.shopAlerts?.newOrder !== false && order.paymentStatus === "pending") {
      const itemsTable = orderLinesTile(order, { money: moneyFmt, total: moneyFmt(order.total), pictures: await orderPictures(order) });

      const adminHtml = `
        <p>A new order has been placed: <strong>${escapeHtml(order.orderId || orderId)}</strong> · ${moneyFmt(order.total)}</p>
        <p>It's waiting for a manual payment (${escapeHtml(order.paymentMethod || "manual")}). Once the money arrives, confirm it in the order and ship it.</p>
        ${risoButton(siteLink(`/admin#orders/${encodeURIComponent(orderId)}`), "Open this order &rarr;", notificationSettings.brand?.brandColor, notificationSettings.brand?.emailTheme)}
        <p><strong>Customer:</strong> ${escapeHtml(order.customer.name)} &lt;${escapeHtml(order.customer.email)}&gt;</p>
        <p><strong>Payment Method:</strong> ${escapeHtml(paymentMethodLabel(order.paymentMethod))}</p>
        <p><strong>Shipping Method:</strong> ${escapeHtml(order.shippingMethod || "Standard")}</p>
        ${orderNoteHtml(order)}
        ${itemsTable}
      `;

      try {
        await sendEmail({
          queue: "shopPendingOrder",
          about: { orderId },
          to: ADMIN_TO(),
          subject: `[NEW ORDER] ${order.orderId || orderId}`,
          html: adminHtml,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("New order admin email notification failed", err);
      }
    }

    // 2. Customer Email: Send "Order Received (Pending Payment)" confirmation email if order was placed via manual payment method (i.e. starts as "pending")
    if (order.paymentStatus === "pending" && notificationSettings.order_pending_payment?.enabled !== false) {
      const say = emailFrench.sayer(emailFrench.emailLanguage(order));
      const itemsTable = customerTotalsTable(order, say, await orderPictures(order));

      // Instructions come from the shop's own settings, never from the order
      // document (which a browser can write), so nobody can make the shop email
      // someone "pay to this account" text.
      const websiteSettings = (await db.collection("settings").doc("website").get()).data() || {};
      const manualMethod = (websiteSettings.payments?.manualMethods || []).find(m => m && m.name === order.paymentMethod);
      const paymentInstructions = String(manualMethod?.instructions || "");
      if (!manualMethod) return; // not a payment method this shop offers: no customer email
      let additionalSection = "";
      if (paymentInstructions) {
        additionalSection = `
          <div style="margin-top:28px;padding:24px;background:#fffbeb;border-radius:16px;border:1px solid #d9770620;">
            <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;color:#d97706;">${say("Payment Instructions")}</h3>
            <p style="font-size:12px;color:#451a03;margin-bottom:0;line-height:1.6;white-space:pre-wrap;">${escapeHtml(paymentInstructions)}</p>
          </div>
        `;
      }

      // Not paid yet: its own template, so the customer isn't told the order is paid for.
      const compiled = compileEmailTemplate("order_pending_payment", notificationSettings, {
        customer_name: order.customer.name || "there",
        order_id: order.orderId || orderId,
        payment_method: order.paymentMethod || "",
        button_url: await orderTrackUrl(orderId, order),
        items_table: itemsTable,
        total_price: chargedTotalFmt(order)
      }, additionalSection + answersSection(order, say), { language: emailFrench.emailLanguage(order) });

      try {
        await sendEmail({
          queue: "orderPendingPayment",
          about: { orderId },
          to: order.customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Order pending payment customer email failed", err);
      }
    }
  }
);

const shopMail = shopEmails({
  onBrowserRequest, onDocumentCreated, admin, db, mailer, applyCors, requireAdmin, ADMIN_TO,
  DEFAULT_NOTIFICATIONS, RESEND_API_KEY, claimEmailSend, cleanRecipients, compileEmailTemplate,
  loadNotificationSettings, logEmailAttempt, publicOutboxEntry, sendEmail: lateSendEmail, sendQueuedEmail,
  sendWeeklySummary, sendFairDaySummary, sendMonthlySearch: () => monthlySearch().sendNow(), siteLink, zone: () => shopTimeZone(),
  onNewMessage: (id, message) => phoneAlerts.alert("messages", messageAlertWords(id, message)),
});

exports.onContactMessage = shopMail.onContactMessage;

exports.onCustomerCreated = shopMail.onCustomerCreated;

exports.sendTestEmail = shopMail.sendTestEmail;

exports.shippoWebhook = shippo.shippoWebhook;

// ──────────────────────────────────────────────────────────────
// 12b. Back-in-stock alerts: email shoppers who signed up on a sold-out product
// ──────────────────────────────────────────────────────────────
function stockOf(item, fallback) {
  if (!item) return fallback;
  if (item.stockLevel !== undefined) return Number(item.stockLevel);
  if (item.stock !== undefined) return Number(item.stock);
  return fallback;
}

async function sendRestockAlerts({ bookId, book, docs, deadline, released = false }) {
  // released = the book just stopped being "Coming soon": signups made on that page get "Out now" wording.
  // (backInStockSweep can't see the switch any more; it reads the releasePending stamp set below.)
  const stuckBefore = Date.now() - 15 * 60 * 1000;
  // Back in stock emails, or Launches, is off: the people waiting stay on their list and nobody is written to.
  const [launchesOn, restocksOn] = [await shopHas(db, "launches"), await shopHas(db, "backinstock")];
  if (!launchesOn || !restocksOn) docs = docs.filter(doc => (released || doc.data().releasePending === true ? launchesOn : restocksOn));
  const restockSettings = await loadNotificationSettings();
  // /products/<slug> in a shop that doesn't sell books (src/shared/shopSells.ts productBase).
  const link = siteLink(`/${productBase(restockSettings.sells)}/${encodeURIComponent(book.slug || bookId)}`);
  const esc = t => String(t || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const keyOf = alert => `${String(alert.email || "").trim().toLowerCase()}|${String(alert.variantId || "")}`;
  // One email per address per book edition, however many signups exist for it: the first signup sends,
  // the repeats are closed once that send is done.
  const leaders = [];
  const repeats = [];
  const seen = new Set();
  for (const doc of docs) {
    const key = keyOf(doc.data());
    if (seen.has(key)) repeats.push(doc); else { seen.add(key); leaders.push(doc); }
  }
  const emailedThisRun = new Set();
  // A launch has its own words (Settings › Emails › It's on sale now) and its own daily allowance.
  const isRelease = alert => released || alert.releasePending === true;
  const launchOff = restockSettings.launch_out?.enabled === false;
  const french = docs.some(doc => isRelease(doc.data())) && (await emailFrench.shopLanguage(db)) === "fr";
  const launchEmail = () => {
    const values = launches.launchEmailValues(book, bookId, { notificationSettings: restockSettings, siteLink, escapeHtml, zone: shopTimeZone, french });
    return compileEmailTemplate("launch_out", restockSettings, values, "", { language: french ? "fr" : "en" });
  };

  // Someone who bought in early access already has it: launch day doesn't write to them.
  const bought = book.early?.round && docs.some(doc => isRelease(doc.data())) ? await earlyAccess.earlyBuyers(db, bookId, book.early.round).catch(() => new Set()) : new Set();

  // The wait is over: remove the signup so the shopper can ask again next time; if that fails, mark it notified —
  // never back to waiting, which would resend.
  const closeAlert = doc => doc.ref.delete().catch(() => doc.ref.update({ status: "notified", notifiedAt: new Date().toISOString(), restockPending: false, releasePending: false }).catch(() => {}));

  const sendOne = async doc => {
    // The owner switched that email off: the wait is over all the same, so a later restock never writes to them. The
    // signup is removed, not marked: its id is per address + edition, so one left behind would refuse their next one.
    if (isRelease(doc.data()) && (launchOff || bought.has(String(doc.data().email || "").trim().toLowerCase()))) {
      await closeAlert(doc);
      return;
    }
    const alert = doc.data();
    // Claim first so a duplicate trigger never double-sends.
    const claimed = await db.runTransaction(async tx => {
      const cur = await tx.get(doc.ref);
      if (!cur.exists) return false;
      const c = cur.data();
      const stuck = c.status === "sending" && Date.parse(c.sendingAt || 0) < stuckBefore;
      if (c.status !== "waiting" && !stuck) return false;
      tx.update(doc.ref, { status: "sending", sendingAt: new Date().toISOString() });
      return true;
    });
    if (!claimed) return;
    // Anyone can sign up (new guests included), so no proof is required, but every send takes
    // from the shop-wide budget. Over it, the signup keeps waiting for the next restock.
    if (!(await claimEmailSend(db, isRelease(alert) ? "launchOut" : "backInStock", "", { failOpen: false }))) {
      await doc.ref.update({ status: "waiting" }).catch(() => {});
      return;
    }
    try {
      const title = esc(book.title || alert.bookTitle);
      const variant = alert.variantName ? ` (${esc(alert.variantName)})` : "";
      const photo = require("./socialLink").bookPhotos(book)[0] || "";
      // Both senders down: the retry queue delivers it later (this trigger won't run again).
      if (isRelease(alert)) await sendEmail({ queue: "launchOut", to: alert.email, ...launchEmail(), secret: RESEND_API_KEY.value() });
      else await sendEmail({
        queue: "backInStock",
        to: alert.email,
        subject: `Back in stock: ${book.title || alert.bookTitle}`,
        html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;">
            <h4>It's back!</h4><h2>${title}${variant}</h2>
            ${photo ? `<p style="margin:0 0 20px;"><img src="${esc(photo)}" alt="${title}" width="180" style="display:block;width:180px;max-width:100%;height:auto;border-radius:12px;" /></p>` : ""}
            <p style="font-size:15px;line-height:1.6;"><strong>${title}</strong>${variant} is available again. Stock is limited, so grab ${sellsBooks(restockSettings.sells) ? "your copy" : "yours"} while you can.</p>
            ${risoButton(link, "Shop now", restockSettings.brand?.brandColor, restockSettings.brand?.emailTheme)}
            <p style="font-size:12px;color:#888;">You received this because you asked to be notified. This is a one-time message.</p>
          </div>`,
        secret: RESEND_API_KEY.value(),
      });
      emailedThisRun.add(keyOf(alert));
    } catch (err) {
      console.error("Back-in-stock email failed:", err.message);
      // Queued for a retry: it counts as sent here, so it is never also sent again by a later restock.
      if (!err?.queued) {
        // Back to waiting, still pending: the next sweep tries again.
        await doc.ref.update({ status: "waiting" }).catch(() => {});
        return;
      }
      emailedThisRun.add(keyOf(alert));
    }
    await closeAlert(doc);
  };

  const result = await runInBatches(leaders, RESTOCK_BATCH, sendOne, { deadline });
  for (const doc of repeats) {
    if (emailedThisRun.has(keyOf(doc.data()))) await closeAlert(doc);
  }
  if (result.skipped.length || result.failed) console.warn(`Back-in-stock for ${bookId}: ${result.skipped.length} left for the sweep, ${result.failed} failed`);
  return result;
}

exports.onBookRestocked = onDocumentUpdated(
  { document: "books/{bookId}", secrets: withPlatformKey([RESEND_API_KEY]), timeoutSeconds: 300 },
  async event => {
    const before = event.data?.before?.data() || {};
    const after = event.data?.after?.data() || {};
    const bookId = event.params.bookId;
    // Only books shoppers can actually buy: no "it's back" for drafts, archived or not-yet-released books.
    if (after.isTest === true) return;
    // (A future release date doesn't skip: the alert would otherwise wait for a second restock.)
    if (after.status && after.status !== "published") return;
    // Still "Coming soon": nothing can be bought yet, so no email (stock may be filled in ahead of release).
    if (after.comingSoon === true) return;

    // Which variant ids (and the base product, "") just went from 0 to available?
    const restocked = new Set();
    const afterVariants = Array.isArray(after.variants) ? after.variants : [];
    // Coming soon switched off = the book is out: everyone who asked on its page hears, for every edition
    // in stock. Signups there are for the book as a whole (""), so "" counts when any edition can be bought.
    const released = before.comingSoon === true;
    if (released) {
      const anyEdition = afterVariants.some(v => stockOf(v, 999) > 0);
      if (stockOf(after, 999) > 0 || anyEdition) restocked.add("");
      for (const v of afterVariants) if (stockOf(v, 999) > 0) restocked.add(String(v.id));
    }
    // A rule had hidden it while it was sold out, and it is back on the website: its stock went up a moment earlier.
    if (before.hiddenSoldOut && !after.hiddenSoldOut) {
      if (stockOf(after, 999) > 0 || afterVariants.some(v => stockOf(v, 999) > 0)) restocked.add("");
      for (const v of afterVariants) if (stockOf(v, 999) > 0) restocked.add(String(v.id));
    }
    if (stockOf(before, 999) <= 0 && stockOf(after, 999) > 0) restocked.add("");
    const beforeVariants = Array.isArray(before.variants) ? before.variants : [];
    for (const v of afterVariants) {
      const prev = beforeVariants.find(x => x.id === v.id);
      if (prev && stockOf(prev, 999) <= 0 && stockOf(v, 999) > 0) restocked.add(String(v.id));
    }
    // A base restock also covers signups made before variants existed.
    if (restocked.size === 0 && !released) return;
    // Taken down by Colophon: whoever put it on sale, it is coming off again (keepDown.js), so nobody hears it's back.
    if (takenDownOf(bookId, (await db.collection("platform").doc("takenDown").get()).data())) return;

    // Waiting alerts, plus any stuck in "sending" (a run that crashed mid-send) for over 15 minutes.
    // Everyone waiting for a launch is read; a restock stays at the first 500.
    const snap = await db
      .collection("stockAlerts")
      .where("bookId", "==", bookId)
      .where("status", "in", ["waiting", "sending"])
      .limit(released ? launches.MAX_PEOPLE : 500)
      .get();
    // Who was waiting is kept before anyone is written to (each sign-up goes as its email does).
    if (released) {
      await launches.recordRelease({ db, bookId, book: after, docs: snap.docs, at: Date.parse(event.time) || Date.now(), optOutId })
        .catch(err => console.error(`Launch of ${bookId} wasn't recorded:`, err.message));
    }
    const docs = snap.docs.filter(doc => restocked.has(String(doc.data().variantId || "")));
    if (!docs.length) return;
    // Mark them pending first: whatever this run cannot reach is finished by backInStockSweep.
    for (let i = 0; i < docs.length; i += 100) {
      await Promise.all(docs.slice(i, i + 100).map(doc => doc.ref.update({ restockPending: true, ...(released ? { releasePending: true } : {}) }).catch(() => {})));
    }
    await sendRestockAlerts({ bookId, book: after, docs, deadline: Date.now() + RESTOCK_BUDGET_MS, released });
  },
);

// Someone joined the list for something that isn't on sale yet: "You're on the list" (launches.js).
exports.onLaunchSignup = onDocumentCreated({ document: "stockAlerts/{alertId}", secrets: withPlatformKey([RESEND_API_KEY]), timeoutSeconds: 60 }, async event => {
  if (!event.data) return;
  await launches.onLaunchSignup({
    db, ref: event.data.ref, alert: event.data.data(), loadNotificationSettings, claimEmailSend, compileEmailTemplate, siteLink, escapeHtml,
    zone: shopTimeZone, language: emailFrench.shopLanguage, sendEmail: message => sendEmail({ ...message, secret: RESEND_API_KEY.value() }),
  }).catch(err => { if (!err?.queued) console.error("On the list email failed:", err.message); });
});

/**
 * Finishes back-in-stock emails a restock run could not reach in time (every 15 minutes). A pending
 * alert is only sent while its book is still published and in stock; otherwise it simply waits for the next restock.
 */
// Website sales → inventory app (docs/INVENTORY_LINK.md): every write to a counted order (paid, refunded,
// shipped…) is sent to the inventory app's inbox. Only reads the order; inventoryLinkSweep retries failures.
// Kept per shop (perShop): one shop's link settings must never decide another shop's sale.
const inventoryLinkStateCache = perShop(() => ({ at: 0, state: null }));
exports.onOrderInventoryPush = onDocumentWritten({ document: "orders/{orderId}", timeoutSeconds: 60 }, async event => {
  if (!event.data?.after?.exists) return;
  const jobs = require("./inventoryLinkJobs");
  if (!inventoryLinkStateCache.state || Date.now() - inventoryLinkStateCache.at > 60 * 1000) {
    const state = await jobs.readState(db);
    inventoryLinkStateCache.at = Date.now();
    inventoryLinkStateCache.state = state;
  }
  const state = inventoryLinkStateCache.state;
  if (!jobs.salesOn(state)) return;
  const result = await jobs.pushOrder(inventoryLinkDeps(), event.params.orderId, state);
  if (result.status === "failed") console.warn(`inventory link: order ${event.params.orderId} not delivered yet (${result.error}); the sweep retries it.`);
});

// Send bookings to other apps (Bookings plan 4, 5.8): a new, moved or cancelled booking is posted to the owner's
// addresses (bookingHooks.js). Never throws: a failed delivery waits in the queue for bookingSweep.
exports.bookingHooksOut = onDocumentWritten({ document: "bookings/{bookingId}", timeoutSeconds: 60, secrets: withPlatformKey([]) }, async event => {
  const before = event.data?.before?.exists ? event.data.before.data() : null;
  const after = event.data?.after?.exists ? event.data.after.data() : null;
  const out = await bookingDesk.bookingChanged(event.params.bookingId, before, after).catch(err => { console.warn("bookingHooksOut:", err?.message || err); return {}; });
  const when = start => (Date.parse(start) ? new Date(start).toLocaleString("en-CA", { timeZone: shopTimeZone(), weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  await phoneAlerts.alert("bookings", bookingAlertWords(event.params.bookingId, before, after, when));
  await walletCards.freshenFor([before?.customer?.email, after?.customer?.email]);
  if (out.queued) console.warn(`bookingHooksOut: booking ${event.params.bookingId} not delivered to ${out.queued} app(s) yet; the sweep tries again.`);
});

// Changes an installed outside app asked for (platform plan 26.3b, appRequests.js): the platform writes the request,
// this applies it with the shop's own checks and writes the answer back on the same document.
exports.onAppRequest = onDocumentCreated({ document: "appRequests/{requestId}", timeoutSeconds: 60 }, async event => {
  await require("./appRequests").applyAppRequest(db, event.params.requestId);
});

// The link's regular check: labels bought in the inventory app, missed or failed pushes, past orders,
// and (every 15 minutes, once the owner switched it on) linked books' stock.
exports.inventoryLinkSweep = onSchedule({ schedule: "every 15 minutes", name: "inventoryLinkSweep", timeoutSeconds: 300 }, async () => {
  const out = await require("./inventoryLinkJobs").runSweep(inventoryLinkDeps(), { stock: "auto" });
  if (out.error) console.error("inventoryLinkSweep:", out.error);
});

// Receipts by email (beta): collects what a shop's owner forwarded to its receipts address, for shops that have it on.
exports.receiptInboxSweep = onSchedule({ schedule: "every 15 minutes", name: "receiptInboxSweep", timeoutSeconds: 300, secrets: withPlatformKey([]) }, async () => {
  if (!shopConfig.platformReceiptsUrl) return;
  await receiptInbox.sweepReceiptInbox();
});

// Marketing › SEO: at night, a few pages at a time, whether Google lists each of the shop's pages (searchFinding.js).
exports.googlePagesSweep = onSchedule({ schedule: "every 15 minutes", name: "googlePagesSweep", timeoutSeconds: 120 }, async () => {
  await require("./searchFinding").createSearchFinding({ db, figures: require("./adminReports").searchFigures({ admin, readAdminSecret }), site: shopConfig.siteUrl }).sweep();
});

// Marketing › SEO: the monthly email about what Google brought in (monthlySearch.js). Looks each morning, writes once a month.
const monthlySearch = () => require("./monthlySearch").createMonthlySearch({
  db, figures: require("./adminReports").searchFigures({ admin, readAdminSecret }), link: siteLink,
  send: ({ subject, html }) => sendEmail({ to: ADMIN_TO(), kind: "monthly-search", subject, html, secret: RESEND_API_KEY.value() }),
});
exports.monthlySearch = onSchedule({ schedule: "every day 08:00", name: "monthlySearch", timeZone: SHOP_ZONE, timeoutSeconds: 120, secrets: withPlatformKey([RESEND_API_KEY]) }, async () => { await monthlySearch().due(); });

// Bank feed (beta): collects new bank transactions for shops with a bank connected.
exports.bankFeedSweep = onSchedule({ schedule: "every 3 hours", name: "bankFeedSweep", timeoutSeconds: 300, secrets: withPlatformKey([]) }, async () => {
  if (!shopConfig.platformBankFeedUrl) return;
  await bankFeed.sweepBankFeed();
});

// Bookings (beta): a paid booking's hold is confirmed once paid, or its time freed when the hold runs out (bookings.js).
exports.bookingSweep = onSchedule({ schedule: "every 5 minutes", name: "bookingSweep", timeoutSeconds: 120, secrets: withPlatformKey([RESEND_API_KEY]) }, async () => {
  const every15 = Math.floor(Date.now() / 60_000) % 15 < 5;
  if (every15) await walletCards.pastVisits();
  if (await bookingDesk.featureOn()) {
    const out = await bookingDesk.sweepHolds();
    if (out.confirmed || out.freed) console.log(`bookingSweep: ${out.confirmed} confirmed, ${out.freed} freed`);
    const sent = await bookingDesk.sweepReminders();
    if (sent.reminded) console.log(`bookingSweep: ${sent.reminded} reminders sent`);
    const soon = await bookingDesk.sweepSecondReminders();
    if (soon.reminded) console.log(`bookingSweep: ${soon.reminded} second reminders sent`);
    // Clients' answers to reminder texts (Y, C, M), taken from the platform and answered by text.
    const answered = await bookingDesk.sweepTextReplies().catch(err => { console.warn("bookingSweep: text replies failed:", err?.message || err); return {}; });
    if (answered.answered) console.log(`bookingSweep: ${answered.answered} text replies answered`);
    await bookingDesk.sweepWaitlist();
    // Each team member's own Google Calendar: their busy times close those times for them (at most every 15 minutes).
    const team = await bookingDesk.sweepTeamCalendars().catch(err => { console.warn("bookingSweep: team calendars failed:", err?.message || err); return {}; });
    if (team.days) console.log(`bookingSweep: team busy times changed on ${team.days} days`);
    // Outlook, Apple and other calendars (plan 4, 5.7): their busy times close those times (at most every 15 minutes).
    const feeds = await bookingDesk.sweepOtherCalendars().catch(err => { console.warn("bookingSweep: other calendars failed:", err?.message || err); return {}; });
    if (feeds.days) console.log(`bookingSweep: other calendars' busy times changed on ${feeds.days} days`);
    // Send bookings to other apps (plan 4, 5.8): deliveries that failed go again.
    const hookOut = await bookingDesk.sweepBookingHooks().catch(err => { console.warn("bookingSweep: other apps failed:", err?.message || err); return {}; });
    if (hookOut.sent || hookOut.dropped) console.log(`bookingSweep: ${hookOut.sent || 0} bookings sent to other apps, ${hookOut.dropped || 0} given up`);
    // Classes with a minimum number to run: decided once, cancelled and refunded when too few signed up.
    const minimum = await bookingDesk.sweepMinimum();
    if (minimum.cancelled || minimum.ran) console.log(`bookingSweep: ${minimum.ran} class times run, ${minimum.cancelled} cancelled for too few people`);
    if (every15) {
      const pages = await bookingDesk.sweepServicePages().catch(err => { console.warn("bookingSweep: service pages failed:", err?.message || err); return {}; });
      if (pages.made) console.log("bookingSweep: service pages listed");
      const summary = await bookingDesk.sweepSummary();
      if (summary.sent) console.log(`bookingSweep: day summary for ${summary.day} sent`);
      const staffDays = await bookingDesk.sweepStaffDays();
      if (staffDays.sent) console.log(`bookingSweep: ${staffDays.sent} team day lists sent`);
      const tips = await bookingDesk.sweepTips();
      if (tips.asked) console.log(`bookingSweep: ${tips.asked} tip emails sent`);
      const thanks = await bookingDesk.sweepThanks();
      if (thanks.thanked) console.log(`bookingSweep: ${thanks.thanked} thank-you emails sent`);
      const rebook = await bookingDesk.sweepRebook();
      if (rebook.reminded) console.log(`bookingSweep: ${rebook.reminded} rebook reminders sent`);
      // Keep in touch (plan 4, 5.4): welcome, birthday and "we miss you" emails.
      const kept = await bookingDesk.sweepKeepInTouch().catch(err => { console.warn("bookingSweep: keep in touch failed:", err?.message || err); return {}; });
      if (kept.welcomed || kept.birthdays || kept.missed) console.log(`bookingSweep: ${kept.welcomed} welcome, ${kept.birthdays} birthday, ${kept.missed} we-miss-you emails sent`);
    }
  }
  if (every15) {
    // Points, for any shop that switched them on: visits and paid orders earn once each; rewards go out as one-use codes.
    const points = await bookingDesk.sweepLoyalty().catch(err => { console.warn("bookingSweep: loyalty points failed:", err?.message || err); return {}; });
    if (points.visits || points.orders || points.rewards) console.log(`bookingSweep: points for ${points.visits} visits and ${points.orders} orders, ${points.rewards} rewards sent`);
  }
  const [eventsOn, rentalsOn, givingOn, membershipsOn] = await Promise.all([
    eventDesk.featureOn(), rentalDesk.featureOn(), givingDesk.featureOn(), membershipDesk.featureOn(),
  ]);
  // Ticket orders (events.js) share this run: a paid hold is confirmed, an unpaid one frees its places.
  if (eventsOn || every15) {
    const tickets = await eventDesk.sweep().catch(err => { console.warn("bookingSweep: the ticket orders sweep failed:", err?.message || err); return {}; });
    if (tickets.confirmed || tickets.freed) console.log(`bookingSweep: ${tickets.confirmed} ticket orders confirmed, ${tickets.freed} freed`);
    if (every15 && (await eventDesk.sweepEventPages().catch(err => { console.warn("bookingSweep: event pages failed:", err?.message || err); return {}; })).made) console.log("bookingSweep: event pages listed");
  }
  // Rentals (rentals.js): a paid hold is confirmed, an unpaid one frees its unit.
  if (rentalsOn || every15) {
    const rented = await rentalDesk.sweep().catch(err => { console.warn("bookingSweep: the rentals sweep failed:", err?.message || err); return {}; });
    if (rented.confirmed || rented.freed) console.log(`bookingSweep: ${rented.confirmed} rentals confirmed, ${rented.freed} freed`);
  }
  // Gifts (giving.js): a paid card page is confirmed, an unpaid one closed.
  if (givingOn || every15) {
    const given = await givingDesk.sweep().catch(err => { console.warn("bookingSweep: the gifts sweep failed:", err?.message || err); return {}; });
    if (given.confirmed || given.closed) console.log(`bookingSweep: ${given.confirmed} gifts confirmed, ${given.closed} closed`);
  }
  // Repeat deliveries (repeatOrders.js): what is due today is made and charged, and what is coming is announced.
  const repeated = !every15 ? {} : await repeatDesk.sweep().catch(err => { console.warn("bookingSweep: the repeat deliveries failed:", err?.message || err); return {}; });
  if (repeated.sent || repeated.refused || repeated.held) console.log(`bookingSweep: ${repeated.sent} repeat deliveries sent, ${repeated.refused} cards refused, ${repeated.held} waiting`);
  // Memberships (memberships.js): unfinished card pages closed, memberships due a read read again from the provider.
  if (membershipsOn || every15) {
    const membered = await membershipDesk.sweep().catch(err => { console.warn("bookingSweep: the memberships sweep failed:", err?.message || err); return {}; });
    if (membered.read || membered.closed) console.log(`bookingSweep: ${membered.read} memberships read, ${membered.closed} closed`);
  }
});

// Social posts whose time has come (plan 27.4): each is claimed, then sent once to each of its places.
exports.socialPostSweep = onSchedule({ schedule: "every 5 minutes", name: "socialPostSweep", timeoutSeconds: 300, secrets: withPlatformKey([RESEND_API_KEY]) }, async () => {
  // What sold on a marketplace comes into Orders (marketplaceLink.js). A shop that never listed anything there stops at one empty read.
  const sold = await marketplaces.look().catch(err => { console.error("Marketplace look failed:", err); return { orders: 0 }; });
  if (sold.orders) console.log(`socialPostSweep: ${sold.orders} marketplace order(s) brought in`);
  if (!shopConfig.platformSocialUrl) return;
  // Social posts is switched off: posts waiting to go out are held.
  if (!(await shopHas(db, "social"))) return;
  const out = await social.runDuePosts();
  if (out.sent) console.log(`socialPostSweep: sent ${out.sent} post(s)`);
});

// The storefront's catalog file stays in use only while nothing it holds has changed (functions/catalogVersion.js).
// Books and pages count only when a published version is involved (the file holds nothing else).
const catalogChanged = (source, { publishedOnly = false } = {}) => async event => {
  const catalogVersion = require("./catalogVersion");
  if (publishedOnly && !catalogVersion.touchesCatalogFile(event.data?.before?.data(), event.data?.after?.data())) return;
  try { await catalogVersion.bumpCatalogVersion(db, admin.firestore.FieldValue, `${source}/${Object.values(event.params || {})[0] || ""}`); }
  catch (err) { console.error("catalogVersion: could not record a change:", err.message); throw err; }
};
exports.catalogVersionPages = onDocumentWritten("pages/{pageId}", catalogChanged("pages", { publishedOnly: true }));
// A journal post isn't in the file, but its page is drawn ahead: published, changed or taken down, the pages are drawn again.
exports.journalPostPages = onDocumentWritten("posts/{postId}", async event => {
  const { markPagesChanged, touchesCatalogFile } = require("./catalogVersion");
  if (touchesCatalogFile(event.data?.before?.data(), event.data?.after?.data())) await markPagesChanged(db);
});
exports.catalogVersionSettings = onDocumentWritten("settings/website", catalogChanged("settings"));
// The file also carries the public shipping profiles (book pages' shipping figure, the bag's estimate and bar).
exports.catalogVersionShipping = onDocumentWritten("shipping-profiles/{profileId}", catalogChanged("shipping-profiles"));

exports.storageImageSweep = onScheduleReal(
  { schedule: "every 60 minutes", timeoutSeconds: 300, memory: "1GiB" },
  async () => {
    await shopEntry.eachShop(() => jobs.storageImageSweep(), { logIdle: false });
  },
);

exports.backInStockSweep = jobs.backInStockSweep;

// ──────────────────────────────────────────────────────────────
// 12. Combined books/{bookId} trigger (catalog version, price history, low stock alerts)
// ──────────────────────────────────────────────────────────────
// The shop's change history (legal protection plan part 4): what the policies, sales tax and prices said and when they
// changed, written only here (no rule lets a browser write or delete change-history), so it stands as the record.
async function keepChanges(changes, about = null) {
  if (!changes.length) return;
  const { historyEntry } = require("./changeHistory");
  const at = new Date().toISOString();
  const batch = db.batch();
  for (const change of changes) batch.set(db.collection("change-history").doc(), historyEntry(change, { at, about }));
  await batch.commit();
}
exports.onPoliciesChanged = onDocumentWritten({ document: "settings/website", secrets: withPlatformKey([]) }, async event => {
  const before = event.data?.before?.exists ? event.data.before.data() : {};
  const after = event.data?.after?.exists ? event.data.after.data() : {};
  await keepChanges(require("./changeHistory").settingsChanges(before, after));
  await walletCards.lookChanged(before, after);
});

const catalogChangedBooks = catalogChanged("books", { publishedOnly: true });
const keepDown = require("./keepDown").createKeepDown({ db });
exports.onBookWritten = onDocumentWritten(
  { document: "books/{bookId}", secrets: withPlatformKey([RESEND_API_KEY]) },
  async event => {
    await catalogChangedBooks(event);
    // Colophon took it down (shared/takenDown): no server path puts it back on sale. The browser is held by the rules.
    // A list that can't be read never holds up what comes after for an ordinary product.
    if (event.data?.after?.exists && await keepDown(event.data.before?.exists ? event.data.before.data() : null, event.data.after)
      .catch(err => { console.error(`Couldn't check whether ${event.params.bookId} was taken down:`, err); return false; })) return;
    // On a marketplace too: its copies and price there follow at once (marketplaceLink.js). Never holds up what comes after.
    await marketplaces.bookChanged(event.params.bookId, event.data?.before?.data(), event.data?.after?.data()).catch(err => console.error("Marketplace stock failed:", err));
    if (!event.data?.after?.exists) return;
    const history = require("./priceHistory").nextPriceHistory(event.data.before?.data(), event.data.after.data());
    if (history) await event.data.after.ref.update({ priceHistory: history });
    // The shop's change history (changeHistory.js, legal protection plan part 4): every price change, kept by the server.
    if (event.data?.before?.exists) await keepChanges(require("./changeHistory").priceChanges(event.data.before.data(), event.data.after.data()), { id: event.params.bookId, title: String(event.data.after.data()?.title ?? "").slice(0, 200) });
    if (!event.data?.before?.exists) return;

    const before = event.data.before.data() || {};
    const after = event.data.after.data() || {};

    if (after.isTest === true) return;
    // Settings › Rules "when a product sells out": hides it, and brings it back once it's in stock (ruleDesk.js).
    await ownerRules.productSaved(event.data.after.ref, before, after)
      .catch(err => console.error(`The sold out rule didn't run for ${event.params.bookId}:`, err));
    if (!after.trackInventory) return;

    // A missing stock field means "not counted" on both sides, so it never reads as a sale to 0.
    const stockBefore = stockOf(before.stockLevel !== undefined ? before : null, 999);
    const stockAfter = stockOf(after.stockLevel !== undefined ? after : null, 999);

    let shouldAlert = false;
    let alertLines = [];

    // Check parent product stock
    const parentBecameLowStock = (stockBefore > 3 && stockAfter <= 3 && stockAfter > 0);
    const parentBecameSoldOut = (stockBefore > 0 && stockAfter <= 0);

    if (parentBecameLowStock) {
      shouldAlert = true;
      alertLines.push(`Product "<strong>${escapeHtml(after.title)}</strong>" is running low on stock (${stockAfter} remaining).`);
    } else if (parentBecameSoldOut) {
      shouldAlert = true;
      alertLines.push(`Product "<strong>${escapeHtml(after.title)}</strong>" is now sold out!`);
    }

    // Check individual variants
    if (after.variants && Array.isArray(after.variants)) {
      const beforeVariants = before.variants || [];
      after.variants.forEach(vAfter => {
        const vBefore = beforeVariants.find(v => v.id === vAfter.id);
        // A newly added edition was never in stock: adding one with 0-3 copies is not a sale.
        if (!vBefore) return;
        const vStockBefore = stockOf(vBefore, 999);
        const vStockAfter = stockOf(vAfter, 999);

        const vBecameLowStock = (vStockBefore > 3 && vStockAfter <= 3 && vStockAfter > 0);
        const vBecameSoldOut = (vStockBefore > 0 && vStockAfter <= 0);

        if (vBecameLowStock) {
          shouldAlert = true;
          alertLines.push(`Variant "<strong>${escapeHtml(vAfter.name)}</strong>" of product "${escapeHtml(after.title)}" is running low on stock (${vStockAfter} remaining).`);
        } else if (vBecameSoldOut) {
          shouldAlert = true;
          alertLines.push(`Variant "<strong>${escapeHtml(vAfter.name)}</strong>" of product "${escapeHtml(after.title)}" is now sold out!`);
        }
      });
    }

    if (shouldAlert && alertLines.length > 0) {
      await phoneAlerts.alert("stock", stockAlertWords(event.params?.bookId, after.title, alertLines.some(line => line.endsWith("sold out!"))));
      const alertHtml = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h4>Inventory alert</h4><h2>${escapeHtml(after.title)}</h2>
          <p>${alertLines.join("<br><br>")}</p>
          <p style="font-size:12px;color:#888;margin:24px 0 0;">
            This email was sent automatically because inventory tracking is enabled for this item.
            You can update your catalog settings in the storefront dashboard.
          </p>
        </div>
      `;

      try {
        await sendEmail({
          queue: "inventoryAlert",
          to: ADMIN_TO(),
          subject: `[INVENTORY ALERT] ${after.title}`,
          html: alertHtml,
          secret: RESEND_API_KEY.value(),
        });
        console.log(`Inventory alert email sent to admin for book ${after.title}`);
      } catch (err) {
        console.error("Failed to send inventory low stock email alert:", err);
      }
    }
  }
);

// (The second, weaker `refundOrder` definition that previously lived here was
// removed: it shadowed the robust idempotent implementation above — see the
// `exports.refundOrder` near the top of this file. The version above carries a
// Stripe idempotency key, partial-refund recording, restock-once guards, and
// manual-payment handling.)

// ──────────────────────────────────────────────────────────────
// 14. HTTP Endpoint: Mark Manual Order as Paid (Admin Secure)
//     Decrements stock, records analytics, flips status to paid.
//     onOrderUpdated fires the customer order-confirmation email automatically.
// ──────────────────────────────────────────────────────────────
// Marks an order paid when no card or PayPal payment is involved (manual payment confirmed
// by the admin, or a $0 order): stock out once, discount use counted once, revenue recorded.
async function completeOrderWithoutCard(orderId, message, { reserve = true, req = null } = {}) {
  const initial = await db.collection("orders").doc(orderId).get();
  // A free order checks the 30-minute stock hold like any checkout. A manual payment the owner
  // confirms days later is money already received: it is recorded even if the books have
  // since sold (settlePayment flags oversold for the owner).
  if (reserve && initial.exists && initial.data().paymentStatus !== "paid") {
    const pending = initial.data();
    await reserveCheckout(orderId, pending.items || [], pending, pending.giftCardRedemptions, (await shopTestMode()), req);
  }
  // false when nothing was marked paid (a gift card could no longer cover its part).
  const result = await settlePayment(orderId, { provider: "Checkout", message });
  return result.paid || result.reason === "already-paid";
}

exports.markOrderPaid = onBrowserRequest(
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }

    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;

    const { orderId } = req.body;
    if (!orderId) { res.status(400).json({ error: "Missing orderId" }); return; }

    try {
      const snap = await db.collection("orders").doc(orderId).get();
      const refusal = manualPaidRefusal(snap.exists ? snap.data() : null);
      if (refusal === "missing") { res.status(404).json({ error: "Order not found" }); return; }
      if (refusal === "closed") { res.status(409).json({ error: "This order is cancelled or refunded, so it can't be marked paid." }); return; }
      if (refusal === "provider") { res.status(409).json({ error: `Card and PayPal orders are marked paid only when the payment provider confirms the payment. Use Check payment with ${CARD()}, or check PayPal.` }); return; }
      await completeOrderWithoutCard(orderId, `Payment confirmed manually by ${adminUser.email}.`, { reserve: false });
      res.status(200).json({ success: true });
    } catch (err) {
      console.error("markOrderPaid failed:", err);
      res.status(500).json({ error: err.message });
    }
  }
);

/**
 * Safety net for the Stripe webhook (every 15 minutes): if Stripe says an order's
 * payment succeeded but the order is still unpaid, record reconciliation pending
 * without settling it, and email the shop so the
 * webhook setup gets fixed. Each order is looked up in the Stripe account (test or
 * live) it was created in, then the other one.
 */
const SWEEP_LOOKUP_BATCH = 5;           // Stripe lookups in flight at once
const SWEEP_LOOKUP_MS = 100 * 1000;     // stop starting payment lookups after this
const SWEEP_REVERSAL_MS = 190 * 1000;   // stop starting refund/dispute checks after this (function limit: 300 s)
const SWEEP_REVERSAL_STOP_MS = 220 * 1000; // save the check record by then even if a check still waits on Stripe
const SWEEP_RUN_STOP_MS = 240 * 1000;      // …and never later than this after the sweep itself started
// Follows label refunds asked for from Orders (mode "voidLabel"): Shippo takes up to ~14 business days and
// may reject one (the carrier scanned the label). Each pending row is re-read at most hourly; the result is
// saved on order-operations.labelRefunds and a rejection shows in the admin alerts (labelVoid.js).
async function checkLabelRefunds(now = Date.now()) {
  const token = await getShippoToken();
  if (!token) return { checked: 0 };
  const snap = await db.collection("order-operations").where("labelRefundOpen", "==", true).limit(40).get();
  let checked = 0, settled = 0;
  for (const doc of snap.docs) {
    const due = openRefunds(doc.data().labelRefunds).filter(e => now - (Date.parse(e.checkedAt || "") || 0) >= 60 * 60 * 1000);
    if (!due.length) continue;
    const results = {};
    for (const entry of due) {
      try {
        const found = entry.refundId
          ? await callShippo(`refunds/${encodeURIComponent(entry.refundId)}/`, "GET", null, token)
          : await callShippo(`transactions/${encodeURIComponent(entry.transactionId)}/`, "GET", null, token);
        const status = entry.refundId ? found?.status : (transactionRefundState(found) ? found?.status : "PENDING");
        if (status) results[entry.refundId || entry.transactionId] = status;
        checked++;
      } catch (err) { console.warn(`label refund check ${doc.id}:`, err.message); }
    }
    if (!Object.keys(results).length) continue;
    const at = new Date(now).toISOString();
    await db.runTransaction(async tx => {
      const fresh = (await tx.get(doc.ref)).data() || {};
      const outcome = applyRefundChecks(fresh.labelRefunds, results, at);
      const done = outcome.entries.filter((e, i) => e?.state !== "pending" && fresh.labelRefunds?.[i]?.state === "pending");
      settled += done.length;
      tx.set(doc.ref, { labelRefunds: outcome.entries, labelRefundOpen: outcome.open, updatedAt: at,
        ...(done.length ? { activity: admin.firestore.FieldValue.arrayUnion(...done.map(e => ({ type: "event", createdAt: at,
          message: e.state === "refunded" ? `Shippo refunded label #${e.trackingNumber || ""}.` : `Shippo rejected the refund for label #${e.trackingNumber || ""} (the carrier scanned or used it).` }))) } : {}) }, { merge: true });
    });
  }
  return { checked, settled };
}

// Square payment pages close when their stock hold ends; late refunds that failed are tried again (code plan 5.1,
// paymentPages.js). Stripe's own Checkout Sessions expire by themselves, so a Stripe shop has nothing to do here.
// Team entries added for one day only (a fair helper, roles.js removeExpiredMembers): removed once their time is up.
exports.teamExpirySweep = onSchedule({ schedule: "every 30 minutes", name: "teamExpirySweep", timeoutSeconds: 120 }, async () => {
  const removed = await removeExpiredMembers({ db });
  if (removed) console.log(`teamExpirySweep: ${removed} Team entr${removed === 1 ? "y" : "ies"} removed.`);
});

exports.paymentPageSweep = onSchedule(
  { schedule: "every 5 minutes", name: "paymentPageSweep", timeoutSeconds: 120, secrets: withPlatformKey([RESEND_API_KEY]) },
  async () => {
    // Also after a switch away from Square, for the pages opened before it.
    if (payments.provider !== "square" && shopConfig.earlierPaymentProvider !== "square") return;
    const result = await paymentPages.closeDuePages();
    if (result.closed || result.refunded) console.log("paymentPageSweep:", result);
    // Fair helpers' QR links (payments/square.js standaloneCheckout): closed after their half hour, like Stripe's.
    for (const mode of ["test", "live"]) {
      try {
        const fair = await (await payments.standaloneCheckout(mode))?.closeDue?.();
        if (fair?.closed) console.log(`paymentPageSweep: ${fair.closed} fair QR link(s) closed (${mode}).`);
      } catch (err) {
        console.warn(`paymentPageSweep: fair QR links (${mode}) weren't checked: ${err?.message || err}`);
      }
    }
  });

exports.unpaidPaymentSweep = onSchedule(
  { schedule: "every 15 minutes", name: "unpaidPaymentSweep", timeoutSeconds: 300, secrets: withPlatformKey([STRIPE_SECRET_KEY, RESEND_API_KEY, SHIPPO_API_TOKEN]) },
  async () => {
    const runStartedAt = Date.now();
    // Studio 3.5: scheduled theme publishes and campaigns ride on this sweep (own try/catch: never blocks payments).
    try { await require("./themeSchedule").runThemeSchedule(db); }
    catch (err) { console.error("unpaidPaymentSweep: theme schedule failed:", err.message); }
    try { await require("./journalSchedule").runJournalSchedule(db); }
    catch (err) { console.error("unpaidPaymentSweep: journal schedule failed:", err.message); }
    try { await shopJobs.run(helperOn); }
    catch (err) { console.error("unpaidPaymentSweep: helper jobs failed:", err.message); }
    // The helper's daily round (shopRoutines.js): from 9am, shop time.
    try {
      if (Number(new Intl.DateTimeFormat("en-CA", { timeZone: require("./shared/shopTimeZone").shopTimeZone(), hour: "2-digit", hour12: false }).format(new Date())) >= 9 && await helperOn()) {
        await searchLook.look().catch((err) => console.error("unpaidPaymentSweep: weekly look at Google failed:", err.message));
        await shopRoutines.run(
          ({ subject, html }) => sendEmail({ to: ADMIN_TO(), kind: "helper-routine", subject, html, secret: RESEND_API_KEY.value() }),
          { link: siteLink("/admin#helper"), shopName: shopConfig.senderName },
        );
      }
    } catch (err) { console.error("unpaidPaymentSweep: helper round failed:", err.message); }
    const { suspectOrders, alertHtml } = require("./paymentSweep");
    // Newest unpaid orders first, within the 7-day window the sweep checks. Without an order
    // the 300 returned were an arbitrary slice, so new orders could be skipped for good.
    // Falls back to the old query while the composite index is still building.
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const snap = await db.collection("orders").where("paymentStatus", "==", "unpaid").where("createdAt", ">=", since)
      .orderBy("createdAt", "desc").limit(300).get()
      .catch(err => { console.error("unpaidPaymentSweep: ordered query failed (deploy firestore:indexes), using unordered:", err.message); return db.collection("orders").where("paymentStatus", "==", "unpaid").limit(300).get(); });
    // Payment links (plan 21.1) can be paid weeks after they were made, outside that window: read the open ones too.
    const linkSnap = await db.collection("orders").where("source", "==", "payment_link").where("paymentStatus", "==", "unpaid").limit(200).get()
      .catch(err => { console.error("unpaidPaymentSweep: payment link query failed:", err.message); return { docs: [] }; });
    const unpaid = new Map([...snap.docs, ...linkSnap.docs].map((d) => [d.id, { id: d.id, ...d.data() }]));
    const candidates = suspectOrders([...unpaid.values()]);
    const found = [];
    // The Stripe mode and keys are read once for the whole sweep (only when Stripe is asked at all).
    // A failed read falls back to the per-call reads every lookup used to do.
    let keysRead = null;
    const paymentKeys = () => keysRead || (keysRead = payments.readKeys().catch(err => {
      console.warn("unpaidPaymentSweep: could not read the Stripe keys once; reading them for each order:", err.message);
      return null;
    }));
    // Time budget (the function has 300 s): lookups run a few at a time and stop starting new ones after
    // SWEEP_LOOKUP_MS, so the owner alert, reversal checks and email queue below always get their turn.
    const sweepStartedAt = Date.now();
    await runInBatches(candidates, SWEEP_LOOKUP_BATCH, async order => {
      try {
        const usesIntent = isPaymentId(order.stripePaymentIntentId);
        const result = await retrieveOrderPayment(order.id, order, usesIntent
          ? { paymentIntentId: order.stripePaymentIntentId }
          : { sessionId: order.stripeCheckoutSessionId }, await paymentKeys());
        if (result?.session && result.session.payment_status === "paid") {
          const session = result.session;
          await recordStripeReconciliation(order.id, session)
            .catch(err => { console.error(`unpaidPaymentSweep: could not flag order ${order.id}:`, err); return false; });
          found.push({ orderId: order.id, email: order.customer?.email, amount: session.amount_total, currency: session.currency, intentId: session.id, fixed: false });
          return;
        }
        const intent = result?.intent;
        if (intent && intent.status === "succeeded") {
          await recordStripeReconciliation(order.id, intentAsSession(intent))
            .catch(err => { console.error(`unpaidPaymentSweep: could not flag order ${order.id}:`, err); return false; });
          found.push({ orderId: order.id, email: order.customer?.email, amount: intent.amount, currency: intent.currency, intentId: intent.id, fixed: false });
        }
      } catch (err) {
        console.warn(`unpaidPaymentSweep: could not check order ${order.id}:`, err.message);
      }
    }, { deadline: sweepStartedAt + SWEEP_LOOKUP_MS });

    // The owner alert goes out right after the lookups, before the slower reversal checks, email queue and
    // review requests: the safety net for a broken Stripe webhook must not depend on those finishing.
    // Stamp only after the alert really went out: a failed send leaves the orders unstamped so the next
    // sweep (15 minutes later) tries the alert again.
    if (found.length) {
      try {
        await sendEmail({
          to: ADMIN_TO(),
          kind: "paid-orders-missed", subject: `⚠ ${CARD()} missed ${found.length} paid order${found.length === 1 ? "" : "s"}`,
          html: alertHtml(found, CARD()),
          secret: RESEND_API_KEY.value(),
        });
        const at = new Date().toISOString();
        await Promise.all(found.map((f) => db.collection("orders").doc(f.orderId).update({ paymentAlertSentAt: at })
          .catch(err => console.error(`unpaidPaymentSweep: could not stamp ${f.orderId}:`, err.message))));
      } catch (err) {
        console.error("unpaidPaymentSweep: alert email failed; will retry on the next sweep:", err.message);
      }
    }

    // Safety net for refunds/disputes made in Stripe whose webhook never arrived: each watched paid order
    // is re-read from Stripe at least every 6 hours. The check times live in one server-only record
    // (systemStatus/stripeReversalChecks, reversalSchedule.js), so a sweep reads only new payments and the
    // orders that are due, and a check no longer writes to the order (which woke the order triggers).
    try {
      const { runReversalChecks, paidOrderScanner } = require("./reversalSchedule");
      const recordRef = db.collection("systemStatus").doc("stripeReversalChecks");
      const result = await runReversalChecks({
        readState: async () => { const doc = await recordRef.get(); return doc.exists ? doc.data() : null; },
        readRecheck: async () => { const doc = await reversalRecheckRef().get(); return doc.exists ? doc.data().at || null : null; },
        writeState: record => recordRef.set({ ...record, updatedAt: new Date().toISOString() }),
        queryPaid: paidOrderScanner(db),
        getOrders: async ids => (ids.length ? await db.getAll(...ids.map(id => db.collection("orders").doc(id))) : [])
          .map(doc => (doc.exists ? { id: doc.id, ...doc.data() } : null)),
        check: async (order, onChecked) => checkStripeReversal(order.id, order, "automatic check", { keys: await paymentKeys(), onChecked })
          .catch(err => console.warn(`reversal check ${order.id}:`, err.message)),
        stampOrders: ids => Promise.all(ids.map(id => db.collection("orders").doc(id).update({ stripeCheckedAt: new Date().toISOString() }))),
        warn: message => console.warn(`unpaidPaymentSweep: ${message}`),
      }, { deadline: sweepStartedAt + SWEEP_REVERSAL_MS, stopBy: Math.min(sweepStartedAt + SWEEP_REVERSAL_STOP_MS, runStartedAt + SWEEP_RUN_STOP_MS), batch: SWEEP_LOOKUP_BATCH });
      if (result.checked || result.reconcile) console.log("unpaidPaymentSweep: reversal checks", result);
    } catch (err) {
      console.warn("unpaidPaymentSweep: reversal checks failed:", err.message);
    }

    // Shippo label refunds asked for from Orders (own try/catch: never blocks payments).
    try {
      const labels = await checkLabelRefunds();
      if (labels.settled) console.log("unpaidPaymentSweep: label refunds", labels);
    } catch (err) { console.warn("unpaidPaymentSweep: label refund checks failed:", err.message); }

    // Emails that every sender refused are retried here on a widening schedule, after the payment
    // checks and within a time budget so a backlog can't starve them (own try/catch).
    try {
      const outbox = await runEmailOutbox();
      if (outbox.tried || outbox.prunedLog || outbox.prunedOutbox) console.log("unpaidPaymentSweep: email queue", outbox);
    } catch (err) { console.error("unpaidPaymentSweep: email retry queue failed:", err.message); }

    // "How was your book?" emails N days after shipping, when switched on (own try/catch).
    try {
      const notificationSettings = await loadNotificationSettings();
      // Once an hour: it reads every order in its window, and nobody needs this email to the minute.
      if (notificationSettings.review_request?.enabled === true && new Date().getUTCMinutes() < 15) {
        const unsubscribeKey = await marketingUnsubscribeKey();
        const result = await runReviewRequests({
          db, notificationSettings, compileEmailTemplate, siteLink, escapeHtml, optOutId,
          unsubscribeUrl: email => siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(normMarketingEmail(email))}&t=${unsubscribeToken(email, unsubscribeKey)}`),
          sendEmail: message => sendEmail({ ...message, secret: RESEND_API_KEY.value() }),
        });
        if (result.sent) console.log("unpaidPaymentSweep: review requests", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: review requests failed:", err.message); }

    // "Still on your mind?" emails to subscribers who looked and didn't buy, when switched on (own try/catch).
    try {
      const notificationSettings = await loadNotificationSettings();
      if (notificationSettings.still_thinking?.enabled === true) {
        const result = await runStillThinking({
          db, notificationSettings, compileEmailTemplate, siteLink, escapeHtml, optOutId, footerAddress,
          sign: shopSign, language: emailFrench.shopLanguage, unsubscribeUrl: await newsletterUnsubscribeLink(),
          sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
        });
        if (result.sent || result.skipped) console.log("unpaidPaymentSweep: still thinking", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: still thinking emails failed:", err.message); }

    // "It's cheaper now": the rest of the emails an owner started from a product page (own try/catch).
    try {
      const notificationSettings = await loadNotificationSettings();
      if (notificationSettings.price_drop?.enabled === true) {
        const result = await runPriceDrops({ ...(await priceDropSendDeps()), db, notificationSettings, optOutId });
        if (result.sent) console.log("unpaidPaymentSweep: price drops", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: price drop emails failed:", err.message); }

    // "Thank you for your first order" and "It's been a while", each when switched on (own try/catch).
    try {
      const notificationSettings = await loadNotificationSettings();
      if (notificationSettings.first_hello?.enabled === true || notificationSettings.missed_you?.enabled === true) {
        const result = await runBringBack({
          db, notificationSettings, compileEmailTemplate, siteLink, escapeHtml, optOutId, footerAddress,
          sign: shopSign, language: emailFrench.shopLanguage, unsubscribeUrl: await newsletterUnsubscribeLink(),
          sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
        });
        if (result.sent || result.skipped) console.log("unpaidPaymentSweep: bring people back", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: bring people back emails failed:", err.message); }

    // The birthday treat, once a day from nine in the shop's morning, when switched on (own try/catch).
    try {
      const notificationSettings = await loadNotificationSettings();
      if (notificationSettings.birthday_treat?.enabled === true) {
        const result = await runBirthdayTreats({
          db, notificationSettings, compileEmailTemplate, siteLink, escapeHtml, optOutId, footerAddress,
          sign: shopSign, language: emailFrench.shopLanguage, unsubscribeUrl: await newsletterUnsubscribeLink(),
          shopDay: ms => yearlyShopDay(ms, shopTimeZone()), shopHour: ms => Number(new Intl.DateTimeFormat("en-GB", { timeZone: shopTimeZone(), hour: "2-digit", hourCycle: "h23" }).format(ms)),
          sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
        });
        if (result.sent || result.skipped) console.log("unpaidPaymentSweep: birthday treats", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: birthday treats failed:", err.message); }

    // Payment link reminders two days before a link closes (plan 21.5; own try/catch).
    try {
      // Never one to a customer whose payment this sweep just found in Stripe.
      const due = [...unpaid.values()].filter(order => reminderDue(order) && !found.some(f => f.orderId === order.id));
      if (due.length) {
        const result = await sendLinkReminders({
          db, orders: due, settings: await loadNotificationSettings(), compileEmailTemplate, orderTrackUrl, sendOrderEmailOnce,
          formatTotal: chargedTotalFmt, secret: RESEND_API_KEY.value(),
        });
        if (result.sent) console.log("unpaidPaymentSweep: payment link reminders", result);
      }
    } catch (err) { console.error("unpaidPaymentSweep: payment link reminders failed:", err.message); }

    // Marketing › Newsletter: the next page of a newsletter that is sending (own try/catch; leased, so never twice).
    try {
      const result = !(await shopHas(db, "newsletter")) ? {} : await runNewsletterIssues({
        db, optOutId, compileEmailTemplate, escapeHtml,
        notificationSettings: await loadNotificationSettings(),
        unsubscribeUrl: await newsletterUnsubscribeLink(),
        countAudience: newsletterAudience, missed: newsletterMissedBy, groupEmails: async group => (await newsletterGroupMembers([group]))[0].emails, track: await newsletterTracker(),
        listSubscribers: listNewsletterSubscribers, optedOutIds: newsletterOptedOutIds,
        sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
      });
      if (result.sent || result.status) console.log("unpaidPaymentSweep: newsletter", result);
    } catch (err) { console.error("unpaidPaymentSweep: newsletter failed:", err.message); }

    // Donations › Fundraiser › Write an update: the next page of an update that is sending (leased, never twice).
    try {
      const result = await runFundraiserUpdates({
        db, optOutId, escapeHtml, risoLayout, risoButton, layout: givingEmailLayout, supportUrl: siteLink("/support"),
        unsubscribeUrl: await newsletterUnsubscribeLink(), listGifts: listFundraiserGifts, optedOutIds: newsletterOptedOutIds,
        sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
      });
      if (result.sent || result.status) console.log("unpaidPaymentSweep: fundraiser updates", result);
    } catch (err) { console.error("unpaidPaymentSweep: fundraiser updates failed:", err.message); }

    // Donations › Tax receipts: in January, last year's summary to each giver with receipts (leased, never twice).
    try {
      const result = await runYearlySummary({
        db, optOutId, escapeHtml, risoLayout, layout: givingEmailLayout,
        today: () => yearlyShopDay(Date.now(), shopTimeZone()),
        settings: async () => cleanGivingSettings((await db.collection("givingSettings").doc("main").get()).data() || {}),
        unsubscribeUrl: await newsletterUnsubscribeLink(), listGifts: listYearlyGifts, giverGifts: yearlyGiverGifts, optedOutIds: newsletterOptedOutIds,
        sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
      });
      if (result.sent || result.status) console.log("unpaidPaymentSweep: yearly giving summary", result);
    } catch (err) { console.error("unpaidPaymentSweep: yearly giving summary failed:", err.message); }

    // Books › Digital product › Tell buyers: the next page of a new-version email that is sending (leased, never twice).
    try {
      const result = await runDigitalUpdates({
        db, escapeHtml, linkFor: digitalUpdateLink, listOrders: listDigitalUpdateOrders, digitalCheck: digitalEditionCheck,
        shopName: (await loadNotificationSettings()).shopName,
        sendEmail: message => sendEmail({ ...message, secret: resendSecretValue() }),
      });
      if (result.sent || result.status) console.log("unpaidPaymentSweep: digital updates", result);
    } catch (err) { console.error("unpaidPaymentSweep: digital updates failed:", err.message); }
  }
);

/**
 * Nightly backup (weekly for a shop in the shared system: ownCopyDue in shopSettings.js) into the project's default Storage bucket, folder backups/YYYY-MM-DD/, done two ways:
 *  1. the managed Firestore export (restorable with `gcloud firestore import`). It needs the Functions
 *     service account to hold "Cloud Datastore Import Export Admin"; without it Google answers PERMISSION_DENIED.
 *  2. the Functions' own copy of every document (backupJson.js, backups/<day>/json/), which needs no extra
 *     role, so a refused export still leaves a complete, restorable backup (scripts/restore-json-backup.mjs).
 * The run succeeds when either works. The previous export's long-running operation is checked at the start
 * of each run, so an export that was accepted but failed later is reported too. Settings › General ›
 * Backups & export reads the result (systemStatus/backup) and has Back up now (action "backupNow").
 */
const BACKUP_KEEP_DAYS = 30;
const BACKUP_LOCK_MS = 10 * 60 * 1000;
const BACKUP_MANUAL_GAP_MS = 5 * 60 * 1000;

async function runFirestoreBackup({ trigger, budgetMs }) {
  const startedAt = Date.now();
  const deadline = startedAt + budgetMs;
  const projectId = process.env.GCLOUD_PROJECT || admin.app().options.projectId;
  const day = new Date(startedAt).toISOString().slice(0, 10);
  const bucketName = admin.app().options.storageBucket || `${projectId}.firebasestorage.app`;
  const statusRef = db.collection("systemStatus").doc("backup");
  const at = new Date(startedAt).toISOString();
  const shared = !!currentShop();

  // One backup at a time: a run holds `runningSince` for up to BACKUP_LOCK_MS.
  const claim = await db.runTransaction(async tx => {
    const snap = await tx.get(statusRef);
    const prev = snap.exists ? snap.data() : null;
    const running = prev?.runningSince && startedAt - Date.parse(prev.runningSince) < BACKUP_LOCK_MS;
    if (running) return { busy: true, previous: prev };
    if (!ownCopyDue({ trigger, shared, previous: prev, now: startedAt })) return { notDue: true, previous: prev };
    if (trigger === "manual" && prev?.lastAttemptAt && startedAt - Date.parse(prev.lastAttemptAt) < BACKUP_MANUAL_GAP_MS) return { tooSoon: true, previous: prev };
    tx.set(statusRef, { runningSince: at, runningTrigger: trigger }, { merge: true });
    return { previous: prev };
  });
  if (claim.busy || claim.tooSoon || claim.notDue) return claim;
  const previous = claim.previous;

  const { serviceAccountEmail } = require("./inventoryLinkStore");
  const { runJsonBackup, exportRefusedForPermission } = require("./backupJson");
  const { backupOutcome } = require("./shopSettings");
  const extra = { trigger, serviceAccount: await serviceAccountEmail().catch(() => ""), bucket: bucketName };
  try {
    // In the shared system a shop's backup is the copy of its own folder below. Google's managed export takes the whole
    // database (every shop), so it is the platform's nightly job, never a shop's (docs/shared-system.md).
    const ownProject = !currentShop();
    const client = ownProject ? new admin.firestore.v1.FirestoreAdminClient() : null;

    // Did the previous export actually finish? (It runs after the function returns.)
    if (ownProject && previous?.export?.operation) {
      try {
        const op = await client.checkExportDocumentsProgress(previous.export.operation);
        extra.previousExport = { operation: previous.export.operation, done: !!op.done, error: op.error ? String(op.error.message || op.error).slice(0, 300) : "" };
      } catch (err) {
        extra.previousExport = { operation: previous.export.operation, done: false, error: `Couldn't check: ${String(err.message || err).slice(0, 200)}` };
      }
    }

    let exportResult;
    if (!ownProject) exportResult = { ok: false, skipped: true, operation: "", error: "", permission: false };
    else try {
      const [operation] = await client.exportDocuments({
        name: client.databasePath(projectId, "(default)"),
        outputUriPrefix: `gs://${bucketName}/backups/${day}/export`,
        collectionIds: [],
      });
      console.log(`Firestore export started: ${operation.name}`);
      exportResult = { ok: true, operation: String(operation.name || "").slice(0, 300), error: "", permission: false };
    } catch (err) {
      const permission = exportRefusedForPermission(err);
      console.warn(`Firestore export refused (${permission ? "missing IAM role" : "error"}):`, err.message);
      exportResult = { ok: false, operation: "", error: String(err.message || err).slice(0, 300), permission };
    }
    extra.export = exportResult;

    let copyResult;
    try {
      const manifest = await runJsonBackup({
        db, bucket: admin.storage().bucket(bucketName), folder: `backups/${day}/json`,
        idField: admin.firestore.FieldPath.documentId(), deadline, at,
      });
      const failed = manifest.collections.filter(c => !c.complete);
      copyResult = {
        ok: manifest.complete, folder: manifest.folder, documents: manifest.documents, bytes: manifest.bytes,
        collections: manifest.collections.length, failed: failed.map(c => c.id).slice(0, 20),
        error: failed.length ? `${failed.length} collection(s) not copied: ${failed.slice(0, 3).map(c => `${c.id} (${c.error})`).join(", ")}` : "",
      };
    } catch (err) {
      console.error("Document copy backup failed:", err);
      copyResult = { ok: false, error: String(err.message || err).slice(0, 300) };
    }
    extra.copy = copyResult;

    const outcome = backupOutcome({ exportResult, copyResult });
    await statusRef.set(backupStatusRecord({ ok: outcome.ok, day, at, operation: exportResult.operation, error: outcome.error, previous, extra }))
      .catch(err => console.error("Could not record backup status:", err.message));

    // Keep 30 days: older day folders are deleted so storage cost cannot grow without limit. Only after a good
    // run, and a prune failure never fails the backup; it is recorded for Settings › General › Backups & export.
    if (outcome.ok) {
      try {
        const bucket = admin.storage().bucket(bucketName);
        const [, , api] = await bucket.getFiles({ prefix: "backups/", delimiter: "/", autoPaginate: false });
        const stale = backupFoldersToPrune(api?.prefixes || [], new Date(), BACKUP_KEEP_DAYS);
        for (const prefix of stale) await bucket.deleteFiles({ prefix, force: true });
        await statusRef.set({ prunedAt: new Date().toISOString(), prunedFolders: stale.length, pruneError: "" }, { merge: true });
      } catch (pruneErr) {
        console.error("Backup pruning failed:", pruneErr.message);
        await statusRef.set({ pruneError: String(pruneErr.message || pruneErr).slice(0, 300), prunedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
      }
    }
    return { ok: outcome.ok, error: outcome.error, export: exportResult, copy: copyResult };
  } catch (err) {
    await statusRef.set(backupStatusRecord({ ok: false, day, at, error: err.message, previous, extra })).catch(e => console.error("Could not record backup status:", e.message));
    throw err;
  }
}

exports.nightlyFirestoreBackup = onSchedule(
  { schedule: "every day 03:17", name: "nightlyFirestoreBackup", timeZone: "America/Toronto", timeoutSeconds: 540, memory: "512MiB" },
  async () => {
    const result = await runFirestoreBackup({ trigger: "nightly", budgetMs: 480 * 1000 });
    if (result.busy) { console.warn("nightlyFirestoreBackup: another backup is running; skipped."); return; }
    if (result.notDue) return; // shared system: the shop's own copy is weekly; the platform's export covers tonight.
    if (!result.ok) throw new Error(`Backup failed: ${result.error}`);
  }
);

// Order detail › Put the books back in stock: a refund that left its books out (Restock items unticked).
async function handleRestockRefunded(req, res) {
  const adminUser = await requireAdmin(req, res);
  if (!adminUser) return;
  const body = readBody(req, res, orderActionBody);
  if (!body) return;
  const { orderId } = body;
  try {
    const result = await restockRefundedOrder(db, orderId, { actor: adminUser.email || adminUser.uid, testShop: shopConfig.testShop });
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error("restockRefunded failed:", err);
    res.status(500).json({ error: "The books couldn't be put back just now. Try again in a minute." });
  }
}

/** Settings › General › Backups & export › Back up now (admin). Fits inside this endpoint's 60 s limit. */
async function handleBackupNow(req, res) {
  const adminUser = await requireAdmin(req, res);
  if (!adminUser) return;
  try {
    const result = await runFirestoreBackup({ trigger: "manual", budgetMs: 45 * 1000 });
    if (result.busy) return res.status(409).json({ error: "A backup is already running. Check back in a few minutes." });
    if (result.tooSoon) return res.status(429).json({ error: "A backup ran in the last 5 minutes. Try again shortly." });
    res.status(200).json({ ok: result.ok, error: result.error, copy: result.copy, export: result.export });
  } catch (err) {
    console.error("backupNow failed:", err);
    res.status(500).json({ error: "The backup didn't finish. Try again in a minute." });
  }
}

// The one scheduled job (code plan 15.16, tick.js): every sweep above registered itself with the tick, so a shop has one
// Cloud Scheduler job instead of ten. It declares every sweep's secrets and the largest memory any sweep asked for.
exports.tick = onScheduleReal(
  { schedule: `every ${TICK_EVERY_MINUTES} minutes`, timeoutSeconds: TICK_TIMEOUT_SECONDS, memory: "256MiB", secrets: tickRegistry.secrets() },
  async () => {
    // Once for every shop that isn't closed, each in its own folder (shopEntry.js eachShop): a shop's sweeps read and
    // write only that shop, and one shop's failure never stops the others.
    const results = await shopEntry.eachShop(async shop => {
      const { ran } = await runTick({ jobs: tickRegistry.jobs, db });
      if (ran.length) console.log(`tick ran${shop ? ` for ${shop.id}` : ""}:`, ran.join(", "));
      return ran;
    }, { logIdle: false });
    const failed = results.filter(r => !r.ok);
    if (failed.length) console.error(`tick failed for ${failed.length} shop(s):`, failed.map(f => f.id).join(", "));
  });

// A product photo as a JPG for places that don't take WebP (productPhoto.js; the product list link names them).
exports.productPhoto = require("firebase-functions/v2/https").onRequest(
  { memory: "512MiB", concurrency: 4, maxInstances: 4, timeoutSeconds: 30 },
  require("./productPhoto").productPhoto({ bucket: () => sdk.storage().bucket(), sharp: () => require("sharp") }),
);

// The front door (the shared system, step 5; frontDoor.js): one Hosting site for every shop's address. Hosting sends it
// the profile, each shop's published files and the storefront pages; it finds the shop by the address typed (the
// platform's addresses/{host}) and answers with that shop's own. It reads only: addresses, records, shops/<id>/site/ and,
// for a page not drawn yet, the shop's own product, page and redirect lists (frontDoorRoutes.js).
exports.frontDoor = require("firebase-functions/v2/https").onRequest(
  { memory: "256MiB", concurrency: 80, timeoutSeconds: 30 },
  require("./frontDoor").frontDoor({
    rootDb: () => sdk.firestore(),
    bucket: () => sdk.storage().bucket(),
    loadShop: shopEntry.loadShop,
    shellUrl: () => process.env.SHOP_FRONT_DOOR_SHELL_URL || `https://${process.env.GCLOUD_PROJECT}.web.app/spa.html`,
    // Pages with no drawn copy: real (blank page), missing (404) or redirected (301), read from the shop's own folder.
    routeCheck: require("./frontDoorRoutes").routeChecker({ db: () => sdk.firestore() }),
    // An address that leads nowhere is counted for the shop's Helper to point out.
    missed: require("./missedPagesStore").missedCounter({ db: () => sdk.firestore(), increment: (n) => admin.firestore.FieldValue.increment(n) }),
    // Marketing › Campaign links: where a short address leads, and one more visit for it.
    campaignLink: require("./campaignVisits").campaignLinks({ db: () => sdk.firestore(), increment: (n) => admin.firestore.FieldValue.increment(n), remove: () => admin.firestore.FieldValue.delete() }),
    bookingCalendar: (shop, id, key) => require("./bookings").customerBookingIcs({ db: sdk.firestore(), shopId: shop.id, id, key, shopName: shop.record?.profile?.name || "" }),
    calendarFeed: (shop, token) => require("./bookings").bookingsFeed({ db: sdk.firestore(), shopId: shop.id, token, shopName: shop.record?.profile?.name || "" }),
  }),
);
