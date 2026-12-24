// The Stripe payment provider (functions/payments/index.js lists the interface every provider implements). This is the
// code that used to live in index.js, moved as is (code plans 1.11 and 1.12); payments.test.js pins it with a fake
// Stripe. Nothing here loads the Stripe package itself: index.js passes in its lazy `Stripe` constructor, so functions
// that never pay start fast and the vm-based handler tests' fake Stripe still applies.
//
// Two modes (code plan 2.2). "own": the shop's own keys, as before. "platform": no key in the shop at all; every call
// goes through the platform's payment service on the press's connected account (platform.js hands in a Stripe-shaped
// client per mode, and the code below runs unchanged). In platform mode a webhook delivery is never believed as sent:
// the event is fetched again through the service, which only reaches this shop's own account.

const { modesToTry } = require("../stripeRecovery");

// Platform mode has no key to check: each mode is "set" and the service decides.
const PLATFORM_KEY = "platform";

// An id this Stripe account doesn't know (or a key it refuses): the other account may know it. In platform mode, a
// test-only account refusing a live call is the same: nothing to find there.
function wrongAccount(err) {
  return err?.code === "resource_missing" || err?.statusCode === 404 || err?.type === "StripeAuthenticationError" || err?.code === "test_only";
}

/**
 * The Stripe provider for one shop.
 * @param {object} deps
 * @param {object} deps.db Firestore (settings/website, adminSecrets/stripe)
 * @param {Function} deps.Stripe constructor: `new Stripe(secret[, options])`
 * @param {{ value: () => string }} deps.liveSecretKey the deployed STRIPE_SECRET_KEY secret (live fallback)
 * @param {(id: string) => Promise<object>} deps.readAdminSecret reads adminSecrets/<id>, {} when missing or unreadable
 * @param {{ client: (mode: string) => object }} [deps.platform] platform mode (platform.js createPlatformAccess)
 */
function createStripeProvider({ db, Stripe, liveSecretKey, readAdminSecret, platform = null }) {
  // A client for one mode: the shop's own key, or the platform's service.
  const stripeFor = (secret, mode, options) => {
    if (platform) return platform.client(mode);
    return options ? new Stripe(secret, options) : new Stripe(secret);
  };

  async function websiteSettings() {
    const settingsDoc = await db.collection("settings").doc("website").get();
    return settingsDoc.exists ? settingsDoc.data() || {} : {};
  }

  // Secret keys entered in the admin live in adminSecrets/stripe; older saves in settings win only when it has none.
  async function withPrivateStripeKeys(stripeSettings) {
    const merged = { ...(stripeSettings || {}) };
    const priv = await readAdminSecret("stripe");
    if (priv.secretKey) merged.secretKey = priv.secretKey;
    if (priv.testSecretKey) merged.testSecretKey = priv.testSecretKey;
    return merged;
  }

  // A client for one mode, acting for a connected account when the order recorded one. Throws when no key is set.
  async function getStripeClientForMode(mode, stripeAccountId = null) {
    // The service always acts on the account the platform lists for this shop; the order's own record isn't sent.
    if (platform) return { stripe: platform.client(mode === "test" ? "test" : "live"), requestOptions: {} };
    const settings = await websiteSettings();
    const stripeSettings = await withPrivateStripeKeys(settings.payments?.stripe);
    const stripeSecret = mode === "test"
      ? stripeSettings.testSecretKey
      : (stripeSettings.secretKey || liveSecretKey.value());

    if (!stripeSecret) {
      throw new Error(`Stripe ${mode === "test" ? "test" : "live"} secret key is not configured.`);
    }

    return {
      stripe: new Stripe(stripeSecret),
      requestOptions: stripeAccountId ? { stripeAccount: stripeAccountId } : {},
    };
  }

  // The secret key for one Stripe mode, or "" when none is set (never throws).
  async function stripeSecretFor(mode) {
    if (platform) return PLATFORM_KEY;
    const settings = await websiteSettings();
    const stripeSettings = await withPrivateStripeKeys(settings.payments?.stripe);
    if (mode === "test") return stripeSettings.testSecretKey || "";
    try { return stripeSettings.secretKey || liveSecretKey.value() || ""; } catch { return stripeSettings.secretKey || ""; }
  }

  async function shopTestMode() {
    const settingsDoc = await db.collection("settings").doc("website").get();
    return !!(settingsDoc.exists && settingsDoc.data()?.payments?.testMode);
  }

  // The shop's Stripe mode and both secret keys, read once for a whole sweep (the sweep asks Stripe about
  // many orders; each call used to read settings/website and adminSecrets/stripe again). Same keys as
  // shopTestMode/stripeSecretFor. Throws when either read fails, so the caller falls back to per-call reads
  // instead of running a whole sweep on a fallback key.
  async function readStripeKeys() {
    if (platform) {
      return { testMode: await shopTestMode(), secrets: { test: PLATFORM_KEY, live: PLATFORM_KEY }, clientOptions: { timeout: 20 * 1000, maxNetworkRetries: 1 } };
    }
    const [settingsDoc, secretDoc] = await Promise.all([
      db.collection("settings").doc("website").get(),
      db.collection("adminSecrets").doc("stripe").get(),
    ]);
    const stripe = settingsDoc.exists ? settingsDoc.data()?.payments?.stripe || {} : {};
    const priv = secretDoc.exists ? secretDoc.data() || {} : {};
    let live = priv.secretKey || stripe.secretKey || "";
    if (!live) { try { live = liveSecretKey.value() || ""; } catch { live = ""; } }
    return {
      testMode: !!(settingsDoc.exists && settingsDoc.data()?.payments?.testMode),
      secrets: { test: priv.testSecretKey || stripe.testSecretKey || "", live },
      // A slow Stripe answer must not run the sweep past its 300 s limit: give up sooner, retry next sweep.
      clientOptions: { timeout: 20 * 1000, maxNetworkRetries: 1 },
    };
  }

  // Runs `ask(stripe, mode)` against each Stripe account that may hold the order's payment (the order's own mode
  // first, modesToTry) and returns its answer. An account without a key is skipped; one that doesn't know the id
  // (wrongAccount) is skipped too; any other error is thrown. null when no account answered.
  // `keys` (readStripeKeys) skips the settings reads and adds the sweep's client options.
  async function inOrderAccounts(order, keys, ask) {
    const testMode = keys ? keys.testMode : await shopTestMode();
    for (const mode of modesToTry(order, testMode)) {
      const secret = keys ? keys.secrets[mode] : await stripeSecretFor(mode);
      if (!secret) continue;
      const stripe = stripeFor(secret, mode, keys ? keys.clientOptions : undefined);
      try {
        return await ask(stripe, mode);
      } catch (err) {
        if (wrongAccount(err)) continue;
        throw err;
      }
    }
    return null;
  }

  // Asks Stripe (test and live accounts, the order's own mode first) for one of the
  // order's saved payments. Returns { intent | session, mode } or null when no account knows it.
  // Only a payment whose metadata/client_reference_id names this order counts.
  async function retrieveOrderPayment(orderId, order, { paymentIntentId, sessionId } = {}, keys = null) {
    return inOrderAccounts(order, keys, async (stripe, mode) => {
      if (paymentIntentId) {
        const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
        if (intent.metadata?.order_id !== orderId) return null;
        return { intent, mode };
      }
      if (sessionId) {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.client_reference_id !== orderId) return null;
        return { session, mode };
      }
      return null;
    });
  }

  // Reads what Stripe says happened to a paid order's charge after payment (refunds, a dispute) and hands it to
  // `apply({ charge, dispute, listRefunds })`, whose answer is returned. listRefunds() asks Stripe for the payment's
  // refunds (up to 10) only when the caller needs them. null when the order has no PaymentIntent, the intent names
  // another order, or it has no charge. An error inside `apply` is handled like Stripe's own (inOrderAccounts).
  async function checkReversal(orderId, order, { keys = null } = {}, apply) {
    const pi = String(order.stripePaymentIntentId || "");
    if (!pi.startsWith("pi_")) return null;
    return inOrderAccounts(order, keys, async stripe => {
      const intent = await stripe.paymentIntents.retrieve(pi, { expand: ["latest_charge"] });
      if (intent.metadata?.order_id !== orderId) return null;
      const charge = intent.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
      if (!charge) return null;
      let dispute = null;
      if (charge.disputed) {
        const list = await stripe.disputes.list({ payment_intent: pi, limit: 1 });
        dispute = list.data[0] || null;
      }
      const listRefunds = async () => {
        const refunds = await stripe.refunds.list({ payment_intent: pi, limit: 10 });
        return refunds?.data || [];
      };
      return apply({ charge, dispute, listRefunds });
    });
  }

  // The bank's question about this order's card payment, handed to `ask({ dispute, charge, answer, giveUp, addFile })`.
  // null when the order has none, or the one it names is about another payment. A bank takes one answer only, so the
  // caller reads `dispute.status` before it sends.
  async function withDispute(orderId, order, ask) {
    const pi = String(order.stripePaymentIntentId || "");
    if (!pi.startsWith("pi_")) return null;
    return inOrderAccounts(order, null, async stripe => {
      const intent = await stripe.paymentIntents.retrieve(pi, { expand: ["latest_charge"] });
      if (intent.metadata?.order_id !== orderId) return null;
      const found = order.disputeId ? await stripe.disputes.retrieve(order.disputeId) : (await stripe.disputes.list({ payment_intent: pi, limit: 1 })).data[0];
      const about = typeof found?.payment_intent === "string" ? found.payment_intent : found?.payment_intent?.id;
      if (!found || about !== pi) return null;
      return ask({
        dispute: found,
        charge: intent.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null,
        answer: evidence => stripe.disputes.update(found.id, { evidence, submit: true }),
        giveUp: () => stripe.disputes.close(found.id),
        addFile: async ({ name, type, data }) => (await stripe.files.create({ purpose: "dispute_evidence", file: { name, type, data } })).id,
      });
    });
  }

  // Refunds a Stripe payment in the order's own mode and account. `onCalling` runs once the client is ready, just
  // before Stripe is asked (the caller then knows a refund may have been taken). Throws when Stripe answers with
  // anything but succeeded/pending. Returns { refundId, amountMinor, currency, status }.
  async function refundPayment({ mode, accountId = null, paymentIntentId, amountMinor = null, metadata, idempotencyKey, onCalling = () => {} }) {
    const { stripe, requestOptions } = await getStripeClientForMode(mode === "test" ? "test" : "live", accountId);
    onCalling();
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      ...(amountMinor != null ? { amount: amountMinor } : {}),
      reason: "requested_by_customer",
      metadata,
    }, { ...requestOptions, idempotencyKey });
    if (!["succeeded", "pending"].includes(refund.status)) {
      throw new Error(`Stripe refund was not accepted (status: ${refund.status}).`);
    }
    return { refundId: refund.id, amountMinor: refund.amount, currency: refund.currency, status: refund.status };
  }

  // The webhook's client: the shop's key for its current mode, else the deployed secret. Reading the deployed secret
  // can throw (not set); a failed settings read falls back to it with a warning.
  async function webhookClient() {
    // Platform mode checks no signature here: verifyWebhookEvent fetches the event again through the service.
    if (platform) return platform.client("live");
    let stripeSecret = liveSecretKey.value();
    try {
      const settingsDoc = await db.collection("settings").doc("website").get();
      if (settingsDoc.exists) {
        const settings = settingsDoc.data() || {};
        const testMode = settings.payments?.testMode || false;
        const stripeSettings = await withPrivateStripeKeys(settings.payments?.stripe);
        if (testMode && stripeSettings.testSecretKey) {
          stripeSecret = stripeSettings.testSecretKey;
        } else if (!testMode && stripeSettings.secretKey) {
          stripeSecret = stripeSettings.secretKey;
        }
      }
    } catch (dbErr) {
      console.warn("Failed to load settings in webhook, falling back to env secret key:", dbErr);
    }
    return new Stripe(stripeSecret);
  }

  // Checks a webhook delivery's signature against each signing secret in turn. { event } for the first that
  // verifies, else { event: null, lastError } (lastError null when there were no secrets to try).
  //
  // Platform mode (a promise; callers await it): the platform passes events on unsigned, so nothing in the delivery is
  // believed. Only its event id and mode are read, and the event is fetched again through the payment service, which
  // only reaches this shop's own account. A delivery the service can't find is refused, so a forged post changes
  // nothing. The signature and secrets are not used.
  function verifyWebhookEvent(stripe, rawBody, signature, secrets) {
    if (platform) return refetchPlatformEvent(rawBody);
    let lastError = null;
    for (const secret of secrets) {
      try {
        return { event: stripe.webhooks.constructEvent(rawBody, signature, secret), lastError: null };
      } catch (err) {
        lastError = err;
      }
    }
    return { event: null, lastError };
  }

  async function refetchPlatformEvent(rawBody) {
    let claimed;
    try { claimed = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody)); } catch { claimed = null; }
    const id = claimed?.id;
    if (typeof id !== "string" || !/^evt_[A-Za-z0-9_]+$/.test(id)) return { event: null, lastError: new Error("The delivery names no Stripe event.") };
    const mode = claimed.livemode === true ? "live" : "test";
    try {
      const event = await platform.client(mode).events.retrieve(id);
      if (!event || event.id !== id) return { event: null, lastError: new Error("The payment service returned another event.") };
      return { event, lastError: null };
    } catch (err) {
      return { event: null, lastError: err };
    }
  }

  // ── Checkout (plan 1.12) ──────────────────────────────────────────────────────────────────────────────────────

  // The card payment side of one checkout, for the shop's current mode. `settings` is settings/website as the checkout
  // already read it. Throws (with the shopper-safe messages checkout always used) when that mode has no key.
  async function forCheckout(settings) {
    const testMode = settings.payments?.testMode || false;
    let stripe;
    if (platform) {
      stripe = platform.client(testMode ? "test" : "live");
    } else {
      const stripeSettings = await withPrivateStripeKeys(settings.payments?.stripe);
      const stripeSecret = testMode
        ? stripeSettings.testSecretKey
        : (stripeSettings.secretKey || liveSecretKey.value());

      if (!stripeSecret) {
        throw new Error(testMode
          ? "Stripe Test Secret Key is not configured in settings."
          : "Stripe Secret Key is not configured.");
      }
      stripe = new Stripe(stripeSecret);
    }
    return {
      // An earlier card payment on the same order: "in_progress" when it took (or may be taking) the money, else
      // "cleared" (cancelled here, or by a simultaneous request first). Throws when unsure whether it is still live.
      async settlePreviousIntent(intentId) {
        const previous = await stripe.paymentIntents.retrieve(intentId);
        if (["succeeded", "processing", "requires_capture"].includes(previous.status)) return "in_progress";
        if (["requires_payment_method", "requires_confirmation", "requires_action"].includes(previous.status)) {
          try {
            await stripe.paymentIntents.cancel(previous.id);
          } catch (cancelErr) {
            // A simultaneous request may have cancelled it first; only a still-live intent blocks a new one.
            const again = await stripe.paymentIntents.retrieve(previous.id);
            if (again.status !== "canceled") throw cancelErr;
          }
        }
        return "cleared";
      },
      // The PaymentIntent for the card form on the checkout page, for exactly the server-priced amount.
      // `saveFor` (a customer from createCustomer) keeps the card for repeat deliveries: cards only, because other ways to
      // pay can't be charged again without the shopper.
      createCardIntent({ amount, currency, orderId, idempotencyKey, saveFor = "" }) {
        return stripe.paymentIntents.create({
          amount,
          currency,
          ...(saveFor ? { payment_method_types: ["card"], customer: saveFor, setup_future_usage: "off_session" } : { automatic_payment_methods: { enabled: true } }),
          // No receipt_email: the shop's own "Order confirmed" email is the customer's
          // one confirmation (Stripe's receipt duplicated it).
          description: `Order ${orderId}`,
          metadata: { order_id: orderId, checkout: "payment_element" },
        }, { idempotencyKey });
      },
      // The card holder a saved card belongs to (repeat deliveries). Returns its id.
      async createCustomer({ email, name = "", orderId }) {
        const made = await stripe.customers.create({ email, ...(name ? { name } : {}), metadata: { order_id: orderId } });
        return made.id;
      },
      // A Stripe Checkout Session (hosted or embedded) with the caller's server-priced parameters.
      createCheckoutSession(params, { idempotencyKey }) {
        return stripe.checkout.sessions.create(params, { idempotencyKey });
      },
    };
  }

  // ── Admin: key test, webhook setup, wallet domains (plan 1.12) ─────────────────────────────────────────────────

  // The deployed live key, or "" when it isn't set (never throws).
  function deployedLiveKey() {
    if (platform) return "";
    try { return liveSecretKey.value() || ""; } catch { return ""; }
  }

  // Does this secret key work, and for which account? Restricted keys may not read the account: a balance read
  // still proves the key works. { ok: true, accountId, accountName?, chargesEnabled? } or { ok: false, error }.
  async function checkKey(key) {
    if (platform) return { ok: false, error: "Payments run through the platform, so the shop needs no Stripe key." };
    try {
      const account = await new Stripe(key).accounts.retrieve();
      return { ok: true, accountId: account.id, accountName: account.settings?.dashboard?.display_name || account.business_profile?.name || null, chargesEnabled: account.charges_enabled !== false };
    } catch (err) {
      try { await new Stripe(key).balance.retrieve(); return { ok: true, accountId: null }; }
      catch (err2) { return { ok: false, error: err2?.message || err?.message || "Stripe rejected the key." }; }
    }
  }

  // The webhook endpoints of the account for the shop's current mode: { mode, endpoints } where endpoints is null when
  // that mode has no key. endpoints.list/remove/create/update are Stripe's webhookEndpoints calls.
  async function webhookEndpoints() {
    const testMode = await shopTestMode();
    const mode = testMode ? "test" : "live";
    // Platform mode: the platform's one events address serves every shop; the shop has no endpoints of its own.
    if (platform) return { mode, endpoints: null };
    const secret = await stripeSecretFor(mode);
    if (!secret) return { mode, endpoints: null };
    const stripe = new Stripe(secret);
    return {
      mode,
      endpoints: {
        list: () => stripe.webhookEndpoints.list({ limit: 100 }),
        remove: id => stripe.webhookEndpoints.del(id),
        create: params => stripe.webhookEndpoints.create(params),
        update: (id, changes) => stripe.webhookEndpoints.update(id, changes),
      },
    };
  }

  // Registers (or re-validates) a storefront domain for Apple Pay / Google Pay in the current mode's account.
  // Throws "Stripe is not configured." when that mode has no key. Returns Stripe's payment method domain.
  async function registerPaymentDomain(domainName) {
    // Through the platform (plan 2.9): registered on the press's own account, for one of the shop's own addresses.
    if (platform) return platform.account.paymentDomain(domainName);
    const settingsDoc = await db.collection("settings").doc("website").get();
    const settings = settingsDoc.exists ? settingsDoc.data() : {};
    const testMode = settings.payments?.testMode || false;
    const stripeSettings = await withPrivateStripeKeys(settings.payments?.stripe);
    const stripeSecret = testMode
      ? stripeSettings.testSecretKey
      : (stripeSettings.secretKey || liveSecretKey.value());
    if (!stripeSecret) throw new Error("Stripe is not configured.");
    const stripe = new Stripe(stripeSecret);
    const existing = await stripe.paymentMethodDomains.list({ domain_name: domainName, limit: 1 });
    const domain = existing.data[0];
    if (!domain) return stripe.paymentMethodDomains.create({ domain_name: domainName, enabled: true });
    return stripe.paymentMethodDomains.validate(domain.id);
  }

  // ── An unpaid order's payment attempt (cancel an unpaid order, a shopper's retry) ─────────────────────────────

  // Reads the attempt's PaymentIntent and/or Checkout Session with a clientForMode account, writing each into
  // `found` as it arrives: when the second read throws, the caller still has the first.
  async function readAttempt(account, { intentId = "", sessionId = "" }, found = {}) {
    const { stripe, requestOptions } = account;
    if (intentId.startsWith("pi_")) found.intent = await stripe.paymentIntents.retrieve(intentId, {}, requestOptions);
    if (sessionId.startsWith("cs_")) found.session = await stripe.checkout.sessions.retrieve(sessionId, {}, requestOptions);
    return found;
  }

  // Best effort: stops an attempt the shopper may still finish (an open Checkout Session expires, an unfinished
  // PaymentIntent is cancelled). A refusal is ignored. Returns what was stopped: "checkout", "card".
  async function stopAttempt(account, { intent = null, session = null }) {
    const { stripe, requestOptions } = account;
    const stopped = [];
    if (session && session.status === "open") {
      await stripe.checkout.sessions.expire(session.id, {}, requestOptions).then(() => stopped.push("checkout")).catch(() => {});
    }
    if (intent && ["requires_payment_method", "requires_confirmation", "requires_action"].includes(intent.status)) {
      await stripe.paymentIntents.cancel(intent.id, {}, requestOptions).then(() => stopped.push("card")).catch(() => {});
    }
    return stopped;
  }

  // ── Fees and payouts (code plan 7.10; orderMoney.js keeps them on the order) ─────────────────────────────────

  // One balance transaction as a part of an order's money: everything Stripe took (its fee and Colophon's application
  // fee, `fee_details`), what is left for the press (net), in the transaction's currency with the rate Stripe used.
  const partFrom = (txn) => ({
    fee: txn.fee,
    net: txn.net,
    platformFee: (txn.fee_details || []).filter(d => d?.type === "application_fee").reduce((sum, d) => sum + (Number.isInteger(d.amount) ? d.amount : 0), 0),
    currency: txn.currency,
    exchangeRate: txn.exchange_rate ?? null,
  });
  const objectOf = (value) => (value && typeof value === "object" ? value : null);
  const idOf = (value) => (typeof value === "string" ? value : value?.id || null);

  // The order's charge and refunds as Stripe has them now: { parts: { charge, <refund id>… } }, or null. The charge's
  // part is left out until Stripe has its balance transaction (the payout brings it later).
  async function paymentMoney(orderId, order, { keys = null } = {}) {
    const pi = String(order.stripePaymentIntentId || "");
    if (!pi.startsWith("pi_")) return null;
    return inOrderAccounts(order, keys, async stripe => {
      const intent = await stripe.paymentIntents.retrieve(pi, { expand: ["latest_charge.balance_transaction"] });
      if (intent.metadata?.order_id !== orderId) return null;
      const charge = objectOf(intent.latest_charge);
      const parts = {};
      const txn = objectOf(charge?.balance_transaction);
      if (txn) parts.charge = partFrom(txn);
      if (charge && charge.amount_refunded > 0) {
        const refunds = await stripe.refunds.list({ payment_intent: pi, limit: 100, expand: ["data.balance_transaction"] });
        for (const refund of refunds?.data || []) {
          const refundTxn = objectOf(refund.balance_transaction);
          if (refund.id && refundTxn) parts[refund.id] = partFrom(refundTxn);
        }
      }
      // What the card company said about the payment, for the order review queue (orderReview.js).
      const card = charge?.payment_method_details?.card || null;
      const risk = charge ? {
        level: charge.outcome?.risk_level || null,
        cvcCheck: card?.checks?.cvc_check || null,
        postalCheck: card?.checks?.address_postal_code_check || null,
        cardCountry: card?.country || null,
      } : null;
      return { parts, risk };
    });
  }

  const CHARGE_TYPES = new Set(["charge", "payment"]);
  const REFUND_TYPES = new Set(["refund", "payment_refund"]);

  // What one payout paid in: { payout: { id, date }, lines: [{ paymentId, key, part }] }, one line per charge ("charge")
  // and refund (its id), read 100 at a time. `date` is the day the payout reached the bank (Stripe's arrival_date).
  async function payoutMoney({ mode, payoutId, accountId = null, arrivalDate = null }) {
    if (!/^po_[A-Za-z0-9_]+$/.test(String(payoutId || ""))) throw new Error("A Stripe payout id is needed.");
    const { stripe, requestOptions } = await getStripeClientForMode(mode === "test" ? "test" : "live", accountId);
    const lines = [];
    let after = null;
    for (let page = 0; page < 100; page += 1) {
      const list = await stripe.balanceTransactions.list({ payout: payoutId, limit: 100, expand: ["data.source"], ...(after ? { starting_after: after } : {}) }, requestOptions);
      const data = list?.data || [];
      for (const txn of data) {
        const source = objectOf(txn.source);
        const paymentId = idOf(source?.payment_intent);
        if (!paymentId) continue;
        if (CHARGE_TYPES.has(txn.type)) lines.push({ paymentId, key: "charge", part: partFrom(txn) });
        else if (REFUND_TYPES.has(txn.type) && source.id) lines.push({ paymentId, key: source.id, part: partFrom(txn) });
      }
      if (!list?.has_more || !data.length) break;
      after = data[data.length - 1].id;
    }
    const date = Number.isFinite(arrivalDate) ? new Date(arrivalDate * 1000).toISOString().slice(0, 10) : null;
    return { payout: { id: payoutId, date }, lines };
  }

  // A hosted Stripe Checkout that belongs to no shop order (a fair helper's card payment by QR, fairHelperPay.js): it
  // carries no client_reference_id, so the webhook never treats it as an order's payment.
  async function standaloneCheckout(mode) {
    const own = mode === "test" ? "test" : "live";
    const { stripe, requestOptions } = await getStripeClientForMode(own);
    // A page is read and closed in the mode it was made in, which its id says: a shop that turns test mode on or off
    // while someone is paying still finds that payment.
    const madeIn = async (id) => {
      const pageMode = /^cs_(test|live)_/.exec(String(id))?.[1] || own;
      return pageMode === own ? { stripe, requestOptions } : getStripeClientForMode(pageMode);
    };
    return Object.freeze({
      open: (params, idempotencyKey) => stripe.checkout.sessions.create(params, { ...requestOptions, idempotencyKey }),
      read: async (id) => { const c = await madeIn(id); return c.stripe.checkout.sessions.retrieve(id, {}, c.requestOptions); },
      close: async (id) => { const c = await madeIn(id); return c.stripe.checkout.sessions.expire(id, {}, c.requestOptions); },
      // Card on file (bookings): the card a finished page saved for later, with its brand and last four, or null.
      // A setup page saves it through its setup intent, a payment page (setup_future_usage) through its payment intent.
      async savedCard(id) {
        const c = await madeIn(id);
        const session = await c.stripe.checkout.sessions.retrieve(id, { expand: ["setup_intent.payment_method", "payment_intent.payment_method"] }, c.requestOptions);
        const holder = [session?.setup_intent, session?.payment_intent].find((v) => v && typeof v === "object" && v.payment_method) || null;
        const method = holder?.payment_method;
        const customer = typeof session?.customer === "string" ? session.customer : session?.customer?.id;
        const paymentMethod = typeof method === "string" ? method : method?.id;
        if (!customer || !paymentMethod) return null;
        return { customer, paymentMethod, brand: String(method?.card?.brand || ""), last4: String(method?.card?.last4 || "") };
      },
      // The card a checkout payment saved (createCardIntent with `saveFor`), as savedCard answers it, or null.
      async cardOfPayment(intentId) {
        const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ["latest_charge"] }, requestOptions);
        const customer = typeof intent?.customer === "string" ? intent.customer : intent?.customer?.id;
        const paymentMethod = typeof intent?.payment_method === "string" ? intent.payment_method : intent?.payment_method?.id;
        if (!customer || !paymentMethod) return null;
        const card = intent.latest_charge?.payment_method_details?.card;
        return { customer, paymentMethod, brand: String(card?.brand || ""), last4: String(card?.last4 || "") };
      },
      // Charges a saved card with nobody at the page (a missed-booking fee). A declined card throws Stripe's error.
      chargeSaved: ({ customer, paymentMethod, amountMinor, currency, description, metadata }, idempotencyKey) => stripe.paymentIntents.create({
        amount: amountMinor, currency, customer, payment_method: paymentMethod, off_session: true, confirm: true, description, metadata,
      }, { ...requestOptions, idempotencyKey }),
      reader: cardReader(stripe, requestOptions, mode === "test"),
      subscriptions: memberSubscriptions(stripe, requestOptions),
    });
  }

  // Memberships (M1): a member's subscription on the press's account. Each answer is the plain shape the shop keeps
  // (memberSubscription), never Stripe's whole object. A subscription page itself is opened with `open` (mode
  // "subscription"); the card is changed through a setup page, then `setCard`.
  function memberSubscriptions(stripe, requestOptions) {
    const shaped = (sub) => memberSubscription(sub);
    return Object.freeze({
      read: async (id) => shaped(await stripe.subscriptions.retrieve(id, { expand: ["default_payment_method"] }, requestOptions)),
      cancelAtEnd: async (id) => shaped(await stripe.subscriptions.update(id, { cancel_at_period_end: true }, requestOptions)),
      resume: async (id) => shaped(await stripe.subscriptions.update(id, { cancel_at_period_end: false }, requestOptions)),
      setCard: async (id, paymentMethod) => shaped(await stripe.subscriptions.update(id, { default_payment_method: paymentMethod }, requestOptions)),
      endNow: async (id) => shaped(await stripe.subscriptions.cancel(id, {}, requestOptions)),
      // Skip and pause (M3c): payments due while held are voided, never charged later. With an ISO date the hold ends
      // by itself then (a skipped month); without one it holds until `unpause`.
      pause: async (id, resumesAt = "") => shaped(await stripe.subscriptions.update(id, {
        pause_collection: { behavior: "void", ...(resumesAt ? { resumes_at: Math.floor(Date.parse(resumesAt) / 1000) } : {}) },
      }, requestOptions)),
      unpause: async (id) => shaped(await stripe.subscriptions.update(id, { pause_collection: "" }, requestOptions)),
      async invoices(id, limit = 12) {
        const page = await stripe.invoices.list({ subscription: id, limit }, requestOptions);
        return (page?.data || []).map((inv) => ({
          id: inv.id, status: String(inv.status || ""), amountMinor: Number(inv.amount_paid ?? inv.amount_due ?? 0) || 0, currency: String(inv.currency || "").toUpperCase(),
          paidAt: inv.status_transitions?.paid_at ? new Date(inv.status_transitions.paid_at * 1000).toISOString() : "",
          periodStart: inv.period_start ? new Date(inv.period_start * 1000).toISOString() : "", periodEnd: inv.period_end ? new Date(inv.period_end * 1000).toISOString() : "",
          paymentIntent: typeof inv.payment_intent === "string" ? inv.payment_intent : inv.payment_intent?.id || "",
        }));
      },
    });
  }

  // Card readers at the desk (Stripe Terminal smart readers, Services plan phase 3). The shop has one place (a Terminal
  // location, the caller keeps its id) and the readers registered to it. A charge is a card-present payment sent to one
  // reader; the caller reads the payment to learn whether it went through.
  function cardReader(stripe, requestOptions, testMode) {
    const readerOf = (r) => ({ id: r.id, label: String(r.label || ""), online: r.status === "online", device: String(r.device_type || ""), action: r.action ? { status: r.action.status, error: r.action.failure_message || "", intent: r.action.process_payment_intent?.payment_intent || null } : null });
    return Object.freeze({
      testMode,
      async makePlace({ name, address }) {
        const place = await stripe.terminal.locations.create({ display_name: name, address }, requestOptions);
        return place.id;
      },
      async list(place) {
        const page = await stripe.terminal.readers.list({ location: place, limit: 20 }, requestOptions);
        return (page?.data || []).map(readerOf);
      },
      async add({ code, label, place }) {
        return readerOf(await stripe.terminal.readers.create({ registration_code: code, label, location: place }, requestOptions));
      },
      remove: (id) => stripe.terminal.readers.del(id, {}, requestOptions),
      read: async (id) => readerOf(await stripe.terminal.readers.retrieve(id, {}, requestOptions)),
      // The shop's tip choices on the place's reader settings (one Terminal configuration, updated when they change).
      async setTips({ place, currency, percents, config }) {
        const tipping = { [String(currency).toLowerCase()]: { percentages: percents.slice(0, 3) } };
        const made = config
          ? await stripe.terminal.configurations.update(config, { tipping }, requestOptions)
          : await stripe.terminal.configurations.create({ tipping }, requestOptions);
        await stripe.terminal.locations.update(place, { configuration_overrides: made.id }, requestOptions);
        return made.id;
      },
      // Canadian debit cards pay through Interac on the reader, so a CAD payment takes both. With `tipPercents` the reader
      // asks for a tip first (choices from setTips), added on top of the amount.
      async charge({ readerId, amountMinor, currency, description, metadata, tipPercents }, idempotencyKey) {
        const types = String(currency).toLowerCase() === "cad" ? ["card_present", "interac_present"] : ["card_present"];
        const intent = await stripe.paymentIntents.create({
          amount: amountMinor, currency: String(currency).toLowerCase(), payment_method_types: types, capture_method: "automatic", description, metadata,
        }, { ...requestOptions, idempotencyKey });
        try {
          const tips = Array.isArray(tipPercents) && tipPercents.length ? { process_config: { tipping: { amount_eligible: amountMinor } } } : {};
          await stripe.terminal.readers.processPaymentIntent(readerId, { payment_intent: intent.id, ...tips }, requestOptions);
        } catch (err) {
          // The reader never got it (offline, busy): stop the payment so it can't be taken later.
          await stripe.paymentIntents.cancel(intent.id, {}, requestOptions).catch(() => {});
          throw err;
        }
        return { intent: intent.id };
      },
      async payment(intentId) {
        const intent = await stripe.paymentIntents.retrieve(intentId, {}, requestOptions);
        return { status: intent.status, amountMinor: intent.amount_received || 0, tipMinor: intent.amount_details?.tip?.amount || 0, error: intent.last_payment_error?.message || "" };
      },
      async cancel(readerId, intentId) {
        await stripe.terminal.readers.cancelAction(readerId, {}, requestOptions).catch(() => {});
        if (intentId) await stripe.paymentIntents.cancel(intentId, {}, requestOptions).catch(() => {});
      },
      // Stripe's simulated reader taps a test card (test mode only).
      testCard: (readerId) => {
        if (!testMode) throw Object.assign(new Error("Test cards work in test mode only."), { code: "test_only" });
        return stripe.testHelpers.terminal.readers.presentPaymentMethod(readerId, {}, requestOptions);
      },
    });
  }

  return {
    id: "stripe",
    // The provider interface (payments/index.js), under its provider-neutral names.
    testMode: shopTestMode, readKeys: readStripeKeys, clientForMode: getStripeClientForMode,
    findOrderPayment: retrieveOrderPayment, readAttempt, stopAttempt, checkReversal, withDispute, refund: refundPayment,
    webhookClient, verifyWebhookEvent, forCheckout, deployedLiveKey, checkKey, webhookEndpoints, registerPaymentDomain,
    paymentMoney, payoutMoney, standaloneCheckout,
    // Stripe-only helpers, for this provider's own tests.
    withPrivateStripeKeys, stripeSecretFor, inOrderAccounts,
  };
}

/**
 * A Stripe subscription as the shop keeps it (Memberships M1). Stripe's newer API versions moved the period from the
 * subscription to its items, so both are read. Times are ISO strings ("" when Stripe gave none).
 */
function memberSubscription(sub) {
  if (!sub || typeof sub !== "object") return null;
  const item = sub.items?.data?.[0] || {};
  const time = (s) => (Number.isFinite(s) && s > 0 ? new Date(s * 1000).toISOString() : "");
  const method = sub.default_payment_method;
  return {
    id: String(sub.id || ""), status: String(sub.status || ""), customer: typeof sub.customer === "string" ? sub.customer : String(sub.customer?.id || ""),
    cancelAtPeriodEnd: sub.cancel_at_period_end === true,
    // Held payments (M3c): paused, and until when ("" = until the member resumes).
    paused: !!(sub.pause_collection && typeof sub.pause_collection === "object"), pausedUntil: time(sub.pause_collection?.resumes_at),
    periodStart: time(sub.current_period_start ?? item.current_period_start), periodEnd: time(sub.current_period_end ?? item.current_period_end),
    trialEnd: time(sub.trial_end), endedAt: time(sub.ended_at), canceledAt: time(sub.canceled_at),
    card: method && typeof method === "object" ? { brand: String(method.card?.brand || ""), last4: String(method.card?.last4 || "") } : null,
    amountMinor: Number(item.price?.unit_amount ?? item.plan?.amount ?? 0) || 0, currency: String(item.price?.currency || sub.currency || "").toUpperCase(),
    interval: String(item.price?.recurring?.interval || item.plan?.interval || ""),
    metadata: sub.metadata && typeof sub.metadata === "object" ? { ...sub.metadata } : {},
  };
}

module.exports = { createStripeProvider, wrongAccount, memberSubscription };
