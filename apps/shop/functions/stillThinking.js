// "Still on your mind?": one email about the last product a subscriber looked at and didn't buy (Settings › Emails ›
// Cart › Still thinking; `still_thinking` in settings/notifications: `enabled`, off by default; `delayHours` 3, 24 or
// 72; `everyDays` 7 or 30). Two halves:
//  noteLook          a product page tells the server who looked at what. Only someone we can name counts: a signed-in
//                    shopper with a verified email, or a browser that opened its own newsletter confirmation link. They
//                    must be a confirmed subscriber. A visitor can never name someone else.
//  runStillThinking  inside unpaidPaymentSweep: sends what is due, after checking again that the person still wants
//                    mail, didn't buy it, has no bag waiting, and that it can still be bought.
// `productLooks/{hash of the email}` holds one product per person, the latest: { email, bookId, at, dueAt, sent: [ids],
// lastSentAt, attempts }. Server only (no rule opens it); privacy export and erase cover it, and unsubscribing deletes it.
// Marketing mail: claimed in a transaction before it goes, never twice about one product, never through Gmail.

const { mayMail } = require("./newsletter");
const { catalogUnitPrice } = require("./catalogPrice");
const { risoPalette } = require("./emailTheme");
const { productBase } = require("./shared/shopSells");
const { boughtBefore } = require("./tellFriend");
const { bookPhotos } = require("./socialLink");

const HOUR = 3600000;
const DAY = 24 * HOUR;
const COLLECTION = "productLooks";
const MAX_LATE_DAYS = 7; // older than this it would read as out of the blue
const MAX_SCAN = 100;
const MAX_SENDS = 40;
const MAX_ATTEMPTS = 3;
const KEEP_DAYS = 365;
const PURPOSE = "still-thinking";

const STILL_THINKING_TEMPLATE = {
  subject: "Still on your mind?",
  body: "You had a look at {{item_title}}. Here it is, whenever you're ready.\n\n{{items_table}}",
  buttonText: "Look again",
  signoff: "The {{shop_name}} team",
  enabled: false,
  delayHours: 24,
  everyDays: 7,
};

const delayHoursOf = (template) => ([3, 24, 72].includes(Number(template?.delayHours)) ? Number(template.delayHours) : 24);
const everyDaysOf = (template) => ([7, 30].includes(Number(template?.everyDays)) ? Number(template.everyDays) : 7);
const versionsOf = (book) => (Array.isArray(book?.variants) ? book.variants : []).filter((v) => v && v.id);
const iso = (ms) => new Date(ms).toISOString();

/** Whether a shopper could buy this right now: published, out, and in stock (any one of its versions). */
function canBuy(book) {
  if (!book || book.isTest === true || (book.status && book.status !== "published") || book.comingSoon === true) return false;
  if (book.trackInventory !== true) return true;
  const count = (x) => Number(x?.stockLevel !== undefined ? x.stockLevel : x?.stock) || 0;
  const versions = versionsOf(book);
  return versions.length ? versions.some((v) => count(v) > 0) : count(book) > 0;
}

/** The lowest price of the product and whether its versions differ. */
function priceOf(book) {
  const versions = versionsOf(book);
  const prices = (versions.length ? versions.map((v) => catalogUnitPrice(book, v)) : [catalogUnitPrice(book, null)]).filter((n) => Number.isFinite(n) && n >= 0);
  return prices.length ? { price: Math.min(...prices), from: Math.max(...prices) > Math.min(...prices) } : null;
}

/** Why a look isn't kept (or "" when it is). Pure. */
function lookProblem(record, bookId, template, now) {
  if ((record?.sent || []).includes(bookId)) return "already_sent";
  if (record?.lastSentAt && now - Date.parse(record.lastSentAt) < everyDaysOf(template) * DAY) return "had_one_lately";
  return "";
}

/**
 * Keeps the latest product a subscriber looked at. Answers whether this browser is worth asking about again: `on` is
 * false when the email is off or the person isn't a subscriber, so the page stops telling us for the visit.
 */
async function noteLook({ db, email, bookId, template, optOutId, now = Date.now() }) {
  if (template?.enabled !== true || !email) return { on: false };
  const [listed, optedOut] = await Promise.all([
    db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get(),
  ]);
  if (!listed.exists || !mayMail(listed.data()) || optedOut.exists) return { on: false };
  if (typeof bookId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(bookId)) return { on: true };
  const book = await db.collection("books").doc(bookId).get();
  if (!book.exists || !canBuy(book.data())) return { on: true };
  const ref = db.collection(COLLECTION).doc(optOutId(email));
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const record = snap.exists ? snap.data() : null;
    if (lookProblem(record, bookId, template, now)) return;
    tx.set(ref, {
      email, bookId, at: iso(now), dueAt: iso(now + delayHoursOf(template) * HOUR), attempts: 0,
      sent: record?.sent || [], lastSentAt: record?.lastSentAt || null,
    });
  });
  return { on: true };
}

/** The product as the email shows it: its photo, name and price, centred, each opening its page. `was` strikes out an older price. */
function productCard({ title, url, photo, price, was = "", note = "", theme, escapeHtml: esc }) {
  const p = risoPalette(theme);
  const picture = photo
    ? `<tr><td align="center" style="padding:24px 24px 0;"><a href="${esc(url)}"><img src="${esc(photo)}" alt="${esc(title)}" width="200" style="display:block;width:200px;max-width:100%;height:auto;border:0;border-radius:10px;" /></a></td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${p.sunken}" style="margin:8px 0 0;background:${p.sunken};border-radius:20px;border-collapse:separate;">${picture}`
    + `<tr><td align="center" style="padding:18px 24px 24px;"><a href="${esc(url)}" style="color:${p.text};text-decoration:none;font-size:18px;font-weight:600;line-height:1.35;">${esc(title)}</a>`
    + `${was ? `<br/><span style="font-size:20px;line-height:1.7;"><s style="color:${p.muted};font-size:15px;">${esc(was)}</s>&nbsp; <strong style="color:${p.text};">${esc(price)}</strong></span>` : price ? `<br/><span style="color:${p.muted};font-size:15px;">${esc(price)}</span>` : ""}`
    + `${note ? `<br/><span style="color:${p.muted};font-size:13px;">${esc(note)}</span>` : ""}</td></tr></table>`;
}

/** What fills the email for one product. */
function emailValues(book, bookId, { notificationSettings = {}, siteLink, sign, escapeHtml, french = false }) {
  const title = String(book.title || "").slice(0, 200);
  const url = siteLink(`/${productBase(notificationSettings.sells)}/${encodeURIComponent(book.slug || bookId)}`);
  const priced = priceOf(book);
  const price = priced ? `${priced.from ? (french ? "À partir de " : "From ") : ""}${sign()}${priced.price.toFixed(2)}` : "";
  return {
    item_title: title, item_price: price, button_url: url,
    items_table: productCard({ title, url, photo: bookPhotos(book)[0] || "", price, theme: notificationSettings.brand?.emailTheme, escapeHtml }),
  };
}

/** Send test: the shop's newest product that can be bought (one with a photo first), or a made-up one in an empty shop. */
async function sampleValues(db, options) {
  const snap = await db.collection("books").orderBy("createdAt", "desc").limit(20).get();
  const ready = snap.docs.filter((d) => canBuy(d.data()));
  const pick = ready.find((d) => bookPhotos(d.data()).length) || ready[0];
  return emailValues(pick ? pick.data() : { title: "Visions of Toronto", retailPrice: 35 }, pick ? pick.id : "sample", options);
}

/**
 * deps: { db, notificationSettings, footerAddress(location), sendEmail({to, subject, html, bulk, kind}),
 *         compileEmailTemplate, siteLink, escapeHtml, sign(), language(db), optOutId(email), unsubscribeUrl(email), now }
 */
async function runStillThinking(deps) {
  const { db, notificationSettings = {}, now = Date.now(), optOutId } = deps;
  const template = notificationSettings.still_thinking || {};
  if (template.enabled !== true) return { scanned: 0, sent: 0, skipped: "off" };
  const looks = db.collection(COLLECTION);
  const snap = await looks.where("dueAt", "<=", iso(now)).orderBy("dueAt").limit(MAX_SCAN).get();
  if (!snap.docs.length) {
    // A quiet run tidies up: nobody's look is kept more than a year.
    const old = await looks.where("at", "<", iso(now - KEEP_DAYS * DAY)).limit(50).get();
    await Promise.all(old.docs.map((d) => d.ref.delete()));
    return { scanned: 0, sent: 0 };
  }
  // Marketing mail must carry the shop's postal address, so nothing goes until one is saved.
  const website = (await db.collection("settings").doc("website").get()).data() || {};
  if (!deps.footerAddress(website.location)) return { scanned: snap.docs.length, sent: 0, skipped: "no_address" };
  const french = (await deps.language(db)) === "fr";

  let sent = 0;
  for (const doc of snap.docs) {
    if (sent >= MAX_SENDS) break;
    const look = doc.data();
    const drop = () => doc.ref.update({ dueAt: null }).catch(() => {});
    if (now - Date.parse(look.dueAt) > MAX_LATE_DAYS * DAY || lookProblem(look, look.bookId, template, now)) { await drop(); continue; }
    const email = look.email;
    const [listed, optedOut, bookSnap, carts] = await Promise.all([
      db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get(),
      db.collection("books").doc(look.bookId).get(), db.collection("abandoned-carts").where("email", "==", email).limit(20).get(),
    ]);
    const book = bookSnap.exists ? bookSnap.data() : null;
    // A bag left since the look gets its own reminder (abandonedCartSweep); two emails about one visit is one too many.
    const bagWaiting = carts.docs.some((c) => c.data().recovered !== true && Date.parse(c.data().updatedAt || 0) >= Date.parse(look.at) - DAY);
    if (!listed.exists || !mayMail(listed.data()) || optedOut.exists || !canBuy(book) || bagWaiting
      || await boughtBefore(db, email, "", look.bookId)) { await drop(); continue; }

    const claimed = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(doc.ref);
      if (!fresh.exists || fresh.data().dueAt !== look.dueAt || fresh.data().bookId !== look.bookId) return false;
      tx.update(doc.ref, { dueAt: null, lastSentAt: iso(now), sent: [...(look.sent || []), look.bookId].slice(-200) });
      return true;
    }).catch(() => false);
    if (!claimed) continue;

    const esc = deps.escapeHtml;
    const footer = `<p style="margin-top:28px;font-size:12px;color:#888;">${french ? "Vous recevez ce courriel parce que vous êtes sur notre liste." : "You get this because you joined our list."} <a href="${esc(deps.unsubscribeUrl(email))}">${french ? "Se désabonner" : "Unsubscribe"}</a>.</p>`;
    try {
      const compiled = deps.compileEmailTemplate("still_thinking", notificationSettings, emailValues(book, look.bookId, { ...deps, french }), footer, { language: french ? "fr" : "en" });
      await deps.sendEmail({ to: email, subject: compiled.subject, html: compiled.html, bulk: true, kind: "still-thinking" });
      sent += 1;
    } catch (err) {
      // Give the claim back for another try in an hour, a few times at most.
      const attempts = (Number(look.attempts) || 0) + 1;
      await doc.ref.update({
        attempts, error: String(err?.message || err).slice(0, 200), sent: look.sent || [], lastSentAt: look.lastSentAt || null,
        dueAt: attempts < MAX_ATTEMPTS ? iso(now + HOUR) : null,
      }).catch(() => {});
    }
  }
  return { scanned: snap.docs.length, sent };
}

/** The shopper's address when they have proven it: signed in, or the token from their own newsletter confirmation. Else "". */
function readerProof({ normEmail, purposeTokenMatches, readAdminSecret, whoIs }) {
  return async (req) => {
    const who = await whoIs(req);
    if (who?.email && who.email_verified === true) return normEmail(who.email);
    const claimed = normEmail(req.body?.email);
    const key = (await readAdminSecret("marketing")).unsubscribeKey;
    return claimed && !claimed.includes("/") && purposeTokenMatches(claimed, String(req.body?.token || ""), key, PURPOSE) ? claimed : "";
  };
}

/** The request a product page makes. Only a proven address counts; the answer never says more than on or off. */
function stillThinkingActions({ db, hitLimit, LIMITS, loadNotificationSettings, optOutId, ...proof }) {
  const provenReader = readerProof(proof);
  return {
    async noteLook(req, res) {
      if (!(await hitLimit(db, "look", req, LIMITS.look))) return res.status(429).json({ error: "too_many" });
      try {
        const template = (await loadNotificationSettings()).still_thinking;
        if (template?.enabled !== true) return res.status(200).json({ on: false });
        const email = await provenReader(req);
        return res.status(200).json(await noteLook({ db, email, bookId: req.body?.bookId, template, optOutId }));
      } catch (err) {
        console.warn("noteLook failed:", err.message);
        return res.status(200).json({ on: true });
      }
    },
  };
}

module.exports = {
  runStillThinking, noteLook, stillThinkingActions, readerProof, canBuy, priceOf, productCard, emailValues, sampleValues, delayHoursOf, everyDaysOf,
  STILL_THINKING_TEMPLATE, COLLECTION, PURPOSE, MAX_ATTEMPTS,
};
