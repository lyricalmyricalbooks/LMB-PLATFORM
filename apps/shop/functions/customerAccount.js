// A signed-in customer's account beside their orders (better customer accounts, stage 4): saved products on every device,
// several addresses, their gift cards and points, their trade account, and what they already reviewed.
//
//   customerLists/{uid}   { email, saved: [product ids], addresses: [...], birthday: "MM-DD", treatAt, updatedAt }   server only
//
// Everything needs a proven email (a verified sign-in): a card's code or a trade price is never shown to someone who only
// typed an address. The first address is copied to customers/{uid}.defaultAddress, which checkout and the admin read.
// Rules shared with the page: shared/customerLists.ts. Money is only read here; checkout prices gift cards as before.
const crypto = require("crypto");
const { applySaved, cleanAddresses, cleanSaved } = require("./shared/customerLists");
const { shopHas } = require("./featureGate");
const { cleanBirthday } = require("./shared/bookingTimes");
const { birthdayChoice, birthdayValues } = require("./shared/birthdayTreat");
const { cleanLoyalty, pointsToNext } = require("./shared/loyalty");
const { giftCardProblem } = require("./giftCards");
const { loadStockist } = require("./stockists");
const { normEmail } = require("./orderAccess");

const { cardFacts, cardOf, liveCard } = require("./customerCards");

const LISTS = "customerLists";
const MAX_CARDS = 20;
const MAX_REWARDS = 5;
const hash = (email) => crypto.createHash("sha256").update(email).digest("hex");

/** Their usable cards, the soonest to run out first. Only cards made out to this address: never ones they gave away. */
function ownCards(cards, options) {
  return cards.filter((card) => card && card.code && !giftCardProblem(card, options))
    .sort((a, b) => String(a.expiresOn || "9999").localeCompare(String(b.expiresOn || "9999")))
    .slice(0, MAX_CARDS)
    .map((card) => ({ code: card.code, last4: card.last4, balanceMinor: Math.floor(Number(card.balanceMinor)), expiresOn: String(card.expiresOn || "").slice(0, 10), from: String(card.senderName || "").slice(0, 120) }));
}

/** Orders on terms nobody has marked paid, the soonest due first. */
function openInvoices(orders) {
  return orders.filter((o) => o.invoice && !o.invoice.paidAt && o.status !== "cancelled" && !["refunded", "refund_pending"].includes(o.paymentStatus))
    .sort((a, b) => String(a.invoice.dueAt || "").localeCompare(String(b.invoice.dueAt || "")))
    .map((o) => ({ id: o.id, orderId: o.orderId || o.id, dueAt: o.invoice.dueAt || "", total: Number(o.total) || 0, expectedAmountMinor: o.expectedAmountMinor ?? null, expectedCurrency: o.expectedCurrency || null }));
}

function customerAccountActions({ wallet = null, db, hitLimit, LIMITS, orderRequestIdentity, shopTestMode = async () => false, today, sign = () => "$" }) {
  const signedIn = async (req) => {
    const who = await orderRequestIdentity(req);
    const email = who?.email_verified === true ? normEmail(who.email) : "";
    return email && who.uid ? { uid: who.uid, email } : null;
  };
  /** Every action: rate limited, for one proven customer, and a failure never says more than "failed". */
  const action = (work) => async (req, res) => {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    try {
      const who = await signedIn(req);
      if (!who) return res.status(403).json({ error: "sign_in" });
      const answer = await work(who, req.body || {});
      return answer.error ? res.status(400).json(answer) : res.status(200).json(answer);
    } catch (err) {
      console.error("Customer account failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  };

  // Someone who used accounts before this had one address, on their profile: it is their first.
  const addressesOf = (lists, profile) => Array.isArray(lists?.addresses) ? cleanAddresses(lists.addresses)
    : cleanAddresses([{ ...(profile?.defaultAddress || {}), name: profile?.defaultAddress?.name || profile?.name, phone: profile?.phone }]);

  async function points(email) {
    const settings = cleanLoyalty((await db.collection("bookingSettings").doc("main").get()).data()?.loyalty);
    if (!settings.on || !(await shopHas(db, "points"))) return null;
    const ref = db.collection("loyalty").doc(hash(email));
    const [account, rows] = await Promise.all([ref.get(), ref.collection("entries").orderBy("at", "desc").limit(50).get()]);
    const balance = Math.max(0, Math.floor(Number(account.data()?.points) || 0));
    const earned = rows.docs.map((d) => d.data()).filter((r) => r.kind === "reward" && r.code && String(r.expiry || "9999") >= today()).slice(0, MAX_REWARDS);
    // A code already spent is not a reward any more.
    const codes = await Promise.all(earned.map(async (r) => {
      const found = (await db.collection("discounts").where("code", "==", r.code).limit(1).get()).docs[0]?.data();
      return found && found.isActive !== false && !(Number(found.usageCount) > 0) ? { code: r.code, minor: Number(r.rewardMinor) || 0, until: r.expiry || "" } : null;
    }));
    return { balance, toNext: pointsToNext(settings, balance), rewardMinor: settings.rewardMinor, rewards: codes.filter(Boolean) };
  }

  async function trade(email) {
    const stockist = await loadStockist(db, email);
    if (!stockist) return null;
    const orders = stockist.terms ? (await db.collection("orders").where("stockistId", "==", stockist.id).limit(200).get()).docs.map((d) => ({ id: d.id, ...d.data() })) : [];
    return { name: stockist.name, terms: stockist.terms, invoices: openInvoices(orders) };
  }

  async function reviewed(email) {
    const contacts = (await db.collection("reviewContacts").where("email", "==", email).limit(100).get()).docs;
    if (!contacts.length) return [];
    const reviews = await db.getAll(...contacts.map((c) => db.collection("reviews").doc(c.id)));
    return [...new Set(reviews.filter((r) => r.exists).map((r) => r.data().bookId).filter(Boolean))];
  }

  /** Their birthday and what it gets them, or null while the shop gives no birthday treat. */
  async function birthday(lists, french) {
    const treat = birthdayChoice((await db.collection("settings").doc("notifications").get()).data()?.birthday_treat);
    return treat.enabled && (await shopHas(db, "points")) ? { day: cleanBirthday(lists?.birthday), offer: birthdayValues(treat, "", "", sign(), french).offer } : null;
  }

  // A part that can't be read is left out of the page; it never takes the rest down with it.
  const part = (name, work, empty) => work.catch((err) => { console.warn(`account ${name} failed:`, err?.message || err); return empty; });

  // Action "accountHome": everything the account shows beside the orders.
  const handleAccountHome = action(async ({ uid, email }, body) => {
    const [lists, profile, cards, testMode, loyal, dealer, done, coming, look] = await Promise.all([
      db.collection(LISTS).doc(uid).get(), db.collection("customers").doc(uid).get(),
      part("gift cards", db.collection("giftCards").where("recipientEmail", "==", email).limit(100).get().then((s) => s.docs.map((d) => d.data())), []),
      Promise.resolve(shopTestMode()).catch(() => false),
      part("points", points(email), null), part("trade", trade(email), null), part("reviews", reviewed(email), []),
      part("deliveries", db.collection("repeats").where("customer.email", "==", email).limit(20).get().then((s) => s.docs.some((d) => d.data().state !== "ended")), false),
      part("shop card", liveCard(db), null),
    ]);
    const facts = look && await part("shop card", cardFacts(db, look, email, profile.data()?.name), null);
    const born = await part("birthday", birthday(lists.data(), body.language === "fr"), null);
    return { ...(born ? { birthday: born } : {}), ...(facts ? { card: facts } : {}), saved: cleanSaved(lists.data()?.saved), addresses: addressesOf(lists.data(), profile.data()), giftCards: ownCards(cards, { testMode }), points: loyal, trade: dealer, reviewed: done, deliveries: coming };
  });

  // Action "accountSaved": { add, remove } → the whole list. One device's changes, so two devices never undo each other.
  const handleAccountSaved = action(async ({ uid, email }, body) => {
    const ref = db.collection(LISTS).doc(uid);
    let saved = [];
    await db.runTransaction(async (tx) => {
      const before = (await tx.get(ref)).data()?.saved;
      saved = applySaved(before, body);
      if (JSON.stringify(saved) !== JSON.stringify(before || [])) tx.set(ref, { email, saved, updatedAt: new Date().toISOString() }, { merge: true });
    });
    return { saved };
  });

  // Action "accountAddresses": { addresses } → the list as kept, the first being the one parcels go to.
  const handleAccountAddresses = action(async ({ uid, email }, body) => {
    if (!Array.isArray(body.addresses)) return { error: "invalid" };
    const addresses = cleanAddresses(body.addresses);
    // An address missing a street or a town is refused, not silently dropped.
    if (addresses.length < body.addresses.length && body.addresses.some((a) => !cleanAddresses([a]).length)) return { error: "invalid" };
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection(LISTS).doc(uid), { email, addresses, updatedAt: now }, { merge: true });
    const first = addresses[0];
    const { phone, ...place } = first || { name: "", street: "", unit: "", city: "", state: "", zip: "", country: "" };
    // mergeFields replaces the whole address, so a removed unit number doesn't linger.
    batch.set(db.collection("customers").doc(uid), { uid, email, defaultAddress: place }, { mergeFields: ["uid", "email", "defaultAddress"] });
    await batch.commit();
    return { addresses };
  });

  // Action "accountBirthday": { birthday: "MM-DD" or "" } → as kept. Never a year.
  const handleAccountBirthday = action(async ({ uid, email }, body) => {
    const day = cleanBirthday(body.birthday);
    if (!day && body.birthday !== "") return { error: "invalid" };
    await db.collection(LISTS).doc(uid).set({ email, birthday: day, updatedAt: new Date().toISOString() }, { merge: true });
    return { birthday: day };
  });

  // Action "accountCard": the code on their shop card, which makes the card the first time (customerCards.js).
  const handleAccountCard = action(async ({ uid, email }) => {
    if (!(await liveCard(db))) return { error: "off" };
    const profile = (await db.collection("customers").doc(uid).get()).data();
    const code = await cardOf(db, email, profile?.name);
    return { code, google: Boolean(wallet && (await wallet.open())) };
  });

  // Action "accountWallet": { words, lang } → { link } to Google's own page, which adds their card (walletCards.js).
  const handleAccountWallet = action(async ({ uid, email }, body) => {
    if (!wallet || !(await liveCard(db))) return { error: "off" };
    const profile = (await db.collection("customers").doc(uid).get()).data();
    await cardOf(db, email, profile?.name);
    const link = await wallet.add(email, { words: body.words, lang: body.lang });
    return link ? { link } : { error: "failed" };
  });

  /** What someone's card may say about money: their points, and what is left on their gift cards. */
  const cardMoney = async (email) => {
    const [loyal, cards, testMode] = await Promise.all([points(email), db.collection("giftCards").where("recipientEmail", "==", email).limit(100).get(), Promise.resolve(shopTestMode()).catch(() => false)]);
    return { points: loyal, giftMinor: ownCards(cards.docs.map((d) => d.data()), { testMode }).reduce((sum, card) => sum + card.balanceMinor, 0) };
  };

  return { cardMoney, handleAccountWallet, handleAccountCard, handleAccountHome, handleAccountSaved, handleAccountAddresses, handleAccountBirthday };
}

module.exports = { customerAccountActions, ownCards, openInvoices, LISTS };
