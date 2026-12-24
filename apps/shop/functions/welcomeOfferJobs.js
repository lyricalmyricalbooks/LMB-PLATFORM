// The welcome offer (Newsletter › Welcome offer): the code sent once somebody confirms their email. Choices and words are
// shared/welcomeOffer.ts; the code itself is an ordinary discount for one person (cartReminderJobs personalCode), so
// checkout prices and limits it like any other. One code per person, ever:
//   welcomeOffers/{sha256(the mailbox)}  sentAt, codeId, then boughtAt, sold and saved (in cents) once it is used
// The mailbox is the address without "+anything" (discountClaims emailIdentity), so ann+2@ gets no second code.
const crypto = require("crypto");
const { welcomeChoice, welcomeWords, lastDayWords } = require("./shared/welcomeOffer");
const { personalCode } = require("./cartReminderJobs");
const { boughtBefore } = require("./tellFriend");
const { emailIdentity } = require("./discountClaims");
const { shopTimeZone } = require("./shared/shopTimeZone");

const COLLECTION = "welcomeOffers";
const DAY = 86400000;
const PAID = ["paid", "partially_refunded", "refunded", "refund_pending"];
const iso = (ms) => new Date(ms).toISOString();
const welcomeKey = (email) => crypto.createHash("sha256").update(emailIdentity(email)).digest("hex");
const cents = (value) => Math.max(0, Math.round((Number(value) || 0) * 100));

/** The code's last day in the shop's own time zone, or null when it works at any time. */
function lastDay(days, now = Date.now()) {
  if (!days) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: shopTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now + days * DAY));
}

/** What fills the email. */
function values(choice, { code, expiry, siteLink, sign, french }) {
  const url = siteLink(`/?discount=${code}`);
  return { code, offer: welcomeWords(choice.offer, sign(), french), expires: lastDayWords(expiry, french), button_url: url };
}

/**
 * Sends the code to somebody who has just confirmed. Resolves true when it went. Never throws: joining the list worked
 * whatever happens here.
 */
async function sendWelcome(deps, { email, record, unsubscribeUrl, now = Date.now() }) {
  const { db, loadNotificationSettings, footerAddress, optOutId, compileEmailTemplate, sendEmail, siteLink, sign, escapeHtml, language, secret } = deps;
  let gift = null;
  let claimed = null;
  try {
    // Only just now: an old link opened again months later makes no code.
    if (record?.status !== "confirmed" || now - Date.parse(record.confirmedAt) > DAY) return false;
    const settings = await loadNotificationSettings();
    const choice = welcomeChoice(settings.welcome_offer);
    if (!choice.enabled) return false;
    const website = (await db.collection("settings").doc("website").get()).data() || {};
    // An email that sells must carry the shop's postal address.
    if (!footerAddress(website.location)) return false;
    if ((await db.collection("marketing-optout").doc(optOutId(email)).get()).exists) return false;
    if (await boughtBefore(db, email, "")) return false;

    const ref = db.collection(COLLECTION).doc(welcomeKey(email));
    const mine = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, { sentAt: iso(now) });
      return true;
    });
    if (!mine) return false;
    claimed = ref;

    const expiry = lastDay(choice.days, now);
    gift = await personalCode(db, { email, offer: choice.offer, prefix: "HELLO", madeFor: "welcome", expiry, now });
    await ref.set({ codeId: gift.id }, { merge: true });
    const french = (await language(db)) === "fr";
    const stop = `<p style="margin-top:28px;font-size:12px;color:#888;">${french ? "Vous recevez ce courriel parce que vous avez accepté nos nouvelles." : "You get this because you joined our newsletter."} <a href="${escapeHtml(unsubscribeUrl)}">${french ? "Se désabonner" : "Unsubscribe"}</a>.</p>`;
    const mail = compileEmailTemplate("welcome_offer", settings, values(choice, { code: gift.code, expiry, siteLink, sign, french }), stop, { language: french ? "fr" : "en" });
    await sendEmail({ to: email, kind: "welcome-offer", subject: mail.subject, html: mail.html, secret });
    return true;
  } catch (err) {
    console.error("The welcome offer couldn't be sent:", err?.message || err);
    // Nothing went out, so their place is given back: the link in the first email can be tried again.
    if (gift) await gift.remove();
    if (claimed) await claimed.delete().catch(() => {});
    return false;
  }
}

/** A paid order that used its welcome code: counted once, with what they paid and what the code took off. */
async function noteWelcomeUsed({ db, email, order, now = Date.now() }) {
  const codeId = order?.appliedDiscount?.id;
  if (!codeId || !email || !PAID.includes(order.paymentStatus) || order.isTest === true || order.sandboxPayment || order.practiceOrder) return false;
  const ref = db.collection(COLLECTION).doc(welcomeKey(email));
  const snap = await ref.get();
  if (!snap.exists || snap.data().codeId !== codeId || snap.data().boughtAt) return false;
  await ref.set({ boughtAt: iso(now), sold: cents(order.total), saved: cents(order.discount) }, { merge: true });
  return true;
}

/** The page's last 30 days. */
async function welcomeFigures(db, now = Date.now()) {
  const since = iso(now - 30 * DAY);
  const all = db.collection(COLLECTION);
  const [joined, used] = await Promise.all([
    all.where("sentAt", ">=", since).count().get(), all.where("boughtAt", ">=", since).limit(1000).get(),
  ]);
  const sum = (field) => used.docs.reduce((total, d) => total + (Number(d.data()[field]) || 0), 0);
  return { sent: Number(joined.data().count) || 0, orders: used.size, sold: sum("sold"), saved: sum("saved") };
}

/** Send test: the choices on screen, saved or not. */
function sampleValues(saved, { siteLink, sign, french = false, now = Date.now() }) {
  const choice = welcomeChoice(saved);
  return values(choice, { code: "HELLO-7Q3FXB", expiry: lastDay(choice.days, now), siteLink, sign, french });
}

function welcomeOfferActions({ db, requireAdmin }) {
  return {
    async welcomeOffer(req, res) {
      if (!(await requireAdmin(req, res))) return;
      try {
        res.status(200).json(await welcomeFigures(db));
      } catch (err) {
        console.error("welcome offer figures failed:", err);
        res.status(500).json({ error: "The figures couldn't be loaded." });
      }
    },
  };
}

module.exports = { sendWelcome, noteWelcomeUsed, welcomeFigures, welcomeOfferActions, sampleValues, welcomeKey, lastDay, COLLECTION };
