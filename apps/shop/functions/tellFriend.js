// Tell a friend (Marketing › Tell a friend). A customer shares a link ending in ?ref=REF-XXXXXX. The friend, buying for
// the first time, gets the shop's saving as an automatic offer (priced here like any other), and once the friend has
// paid, the sharer is emailed a gift card. Nothing the browser sends is trusted: the code must be on file, the friend
// must not be the sharer and must not have bought before. `referralCodes/{code}` holds the sharer's email and is read
// and written only by the server.
const { featureOn } = require("./shared/featureSwitches");
const { referralCodeFor, referralProgram, referralOffer, cleanReferralCode, referralRewardEarned } = require("./shared/referrals");
const { emailIdentity } = require("./discountClaims");
const { newGiftCardCode, giftCardId, last4 } = require("./giftCards");
const { shopCurrency } = require("./shopMoney");

/** An order that was paid for, even if refunded later: whoever placed it is not a new customer. */
const BOUGHT = ["paid", "partially_refunded", "refunded", "refund_pending"];

const lower = (email) => String(email || "").trim().toLowerCase();

/** Puts a customer's share code on file, once. */
async function registerReferralCode(db, email, now = new Date().toISOString()) {
  const address = lower(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) return "";
  const code = referralCodeFor(address);
  const ref = db.collection("referralCodes").doc(code);
  if (!(await ref.get()).exists) await ref.set({ email: address, createdAt: now });
  return code;
}

/** Whether this address has paid for any order but `orderId`; with a `bookId`, for that product. */
async function boughtBefore(db, email, orderId, bookId = "") {
  const addresses = [...new Set([String(email || "").trim(), lower(email)])].filter(Boolean);
  for (const address of addresses) {
    const snap = await db.collection("orders").where("customer.email", "==", address).limit(50).get();
    if (snap.docs.some((d) => d.id !== orderId && (!bookId || (d.data().items || []).some((i) => i?.id === bookId)) && BOUGHT.includes(d.data().paymentStatus) && d.data().isTest !== true && !d.data().sandboxPayment)) return true;
  }
  return false;
}

/** The sharer's email, or "" when the code isn't on file. */
async function sharerOf(db, code) {
  const snap = await db.collection("referralCodes").doc(code).get();
  return snap.exists ? lower(snap.data().email) : "";
}

/**
 * The friend's saving for this cart, or null. Without an email (checkout asking what offers there are) only the program
 * and the code are checked; pricing an order always passes the email.
 */
async function friendOffer({ db, settings, code: raw, email = "", orderId = "", locale = "" }) {
  const program = referralProgram(featureOn(settings, "friend") ? settings?.referrals : null);
  const code = cleanReferralCode(raw);
  if (!program.on || !code) return null;
  const sharer = await sharerOf(db, code);
  if (!sharer) return null;
  if (email) {
    if (emailIdentity(lower(email)) === emailIdentity(sharer)) return null;
    if (await boughtBefore(db, email, orderId)) return null;
  }
  const offer = referralOffer(program);
  return /^fr/i.test(String(locale || "")) ? { ...offer, title: "De la part d'un ami" } : offer;
}

/** What the friend paid for goods, in cents: gift cards they bought don't count. */
function goodsCents(order) {
  const goods = (order.items || []).filter((i) => i && i.giftCard !== true)
    .reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  return Math.round(Math.max(0, goods - (Number(order.discount) || 0)) * 100);
}

/**
 * The sharer's gift card for one paid order, made at most once. Returns { id, data } for the caller to email, or null.
 * A test-card purchase makes a test card (the caller emails only the shop). `held` answers { hold: true } while the order
 * waits for the owner's look (orderReview.js giftCardHold); no card is made then, so it can be tried again.
 */
async function rewardSharer({ db, orderId, settings, shopName = "", held = () => ({ hold: false }), now = new Date().toISOString(), makeCode = newGiftCardCode }) {
  const orderRef = db.collection("orders").doc(orderId);
  const first = (await orderRef.get()).data();
  if (!first || first.referralReward || first.paymentStatus !== "paid" || first.source === "import") return null;
  const program = referralProgram(featureOn(settings, "friend") ? settings?.referrals : null);
  const code = cleanReferralCode(first.referralCode);
  if (!program.on || !code) return null;
  const sharer = await sharerOf(db, code);
  const friend = lower(first.customer?.email);
  if (!sharer || !friend || emailIdentity(sharer) === emailIdentity(friend)) return null;
  if (!referralRewardEarned(goodsCents(first), program.rewardCents)) return null;
  if (await boughtBefore(db, first.customer.email, orderId)) return null;

  const secret = makeCode();
  const id = giftCardId(secret);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    const order = snap.exists ? snap.data() : null;
    if (!order || order.referralReward || order.paymentStatus !== "paid") return null;
    const wait = await held(order, tx);
    if (wait.hold) {
      // Flagged like an order with bought gift cards, so "It looks fine" is there to press.
      if (wait.reasons) tx.update(orderRef, { review: { status: "needs_review", reasons: wait.reasons, flaggedAt: now }, updatedAt: now });
      return null;
    }
    const test = order.isTest === true || order.sandboxPayment === true;
    const data = {
      code: secret, last4: last4(secret), initialMinor: program.rewardCents, balanceMinor: program.rewardCents,
      currency: shopCurrency(), enabled: true, ...(test ? { isTest: true } : {}),
      recipientEmail: sharer, recipientName: "", senderName: shopName,
      message: "A friend you sent our way has placed an order. Thank you, this is yours to spend.",
      purchaserEmail: sharer, source: "referral", orderId,
      holds: {}, history: [{ type: "issued", minor: program.rewardCents, orderId, at: now }],
      createdAt: now, updatedAt: now,
    };
    tx.create(db.collection("giftCards").doc(id), data);
    tx.update(orderRef, { referralReward: { cardId: id, last4: data.last4, minor: program.rewardCents, at: now }, updatedAt: now });
    return { id, data };
  });
}

/** An order's gift cards that a full refund switches off: the ones it bought and the one its referral earned. */
function cardsMadeBy(order) {
  const earned = order?.referralReward?.cardId ? [{ id: order.referralReward.cardId }] : [];
  return [...(order?.giftCardsIssued || []), ...earned];
}

/** How many friends a sharer's link has brought, and what it has earned them (cents), from the orders that paid out. */
async function friendsOf(db, code) {
  const snap = await db.collection("orders").where("referralCode", "==", code).limit(500).get();
  const paidOut = snap.docs.map((d) => d.data()).filter((o) => o.referralReward && o.paymentStatus !== "refunded" && !o.isTest);
  return { friends: paidOut.length, earnedMinor: paidOut.reduce((sum, o) => sum + (Number(o.referralReward.minor) || 0), 0) };
}

module.exports = { friendsOf, registerReferralCode, friendOffer, rewardSharer, cardsMadeBy, goodsCents, boughtBefore };
