// "It's cheaper now": when the owner lowers a price they can tell the people who saved that product, one email each
// (`price_drop` in settings/notifications: `enabled`, off by default; `dropPercent` 10, 20 or 30; `everyDays` 30 or 90).
//  noteSaved       the shopper's saved list, kept only for a confirmed subscriber we can name (same proof as
//                  stillThinking.js) and only while the email is on. `savedProducts/{hash of the email}`:
//                  { email, items: [ids], at, lastToldAt }.
//  priceDropPeople the product page asks who would hear. Admin only.
//  tellPriceDrop   the owner pressed "Save and tell": the list is fixed on `priceDrops/{bookId}` and the first few go.
//  runPriceDrops   inside unpaidPaymentSweep: sends the rest. Nothing is ever sent without the owner's press.
// Everything is checked again before each email: still a subscriber, still saved, not bought, still in stock, still that
// price. Both collections are server only; privacy export and erase cover the saved list, unsubscribing deletes it.

const { mayMail } = require("./newsletter");
const { productBase } = require("./shared/shopSells");
const { saleActive, saleEndDate } = require("./shared/promotions");
const { boughtBefore } = require("./tellFriend");
const { bookPhotos } = require("./socialLink");
const { canBuy, priceOf, productCard } = require("./stillThinking");

const HOUR = 3600000;
const DAY = 24 * HOUR;
const SAVED = "savedProducts";
const DROPS = "priceDrops";
const MAX_SAVED = 200;
const MAX_PEOPLE = 300;
const MAX_SENDS = 40;
const FIRST_SENDS = 15; // while the owner waits; the sweep sends the rest
const MAX_TRIES = 3;
const JOB_DAYS = 2;
const LEASE_MS = 5 * 60000;
const ID = /^[A-Za-z0-9_-]{1,128}$/;

const PRICE_DROP_TEMPLATE = {
  subject: "The one you saved is {{price_off}} less",
  body: "You saved {{item_title}}. It's now {{item_price}}.\n\n{{items_table}}",
  buttonText: "Get it now",
  signoff: "The {{shop_name}} team",
  enabled: false,
  dropPercent: 10,
  everyDays: 30,
};

const dropPercentOf = (template) => ([10, 20, 30].includes(Number(template?.dropPercent)) ? Number(template.dropPercent) : 10);
const everyDaysOf = (template) => ([30, 90].includes(Number(template?.everyDays)) ? Number(template.everyDays) : 30);
const iso = (ms) => new Date(ms).toISOString();
const round = (n) => Math.round(n * 100) / 100;

/** Keeps what a subscriber has saved. `on: false` tells the page to stop asking for this visit. */
async function noteSaved({ db, email, ids, template, optOutId, now = Date.now() }) {
  if (template?.enabled !== true || !email) return { on: false };
  const [listed, optedOut] = await Promise.all([
    db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get(),
  ]);
  if (!listed.exists || !mayMail(listed.data()) || optedOut.exists) return { on: false };
  const items = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === "string" && ID.test(id)))].slice(-MAX_SAVED);
  await db.collection(SAVED).doc(optOutId(email)).set({ email, items, at: iso(now) }, { merge: true });
  return { on: true };
}

/**
 * The drop as the email states it, or null when it is too small to mention. `was` is what the owner's page showed before
 * the save; the saving is never measured from more than the lowest price of the last 30 days (priceHistory.js).
 */
function dropOf(book, was, template, now = Date.now()) {
  const priced = priceOf(book);
  let before = Number(was);
  if (!priced || !Number.isFinite(before) || before <= 0) return null;
  if (!(Array.isArray(book.variants) && book.variants.length)) {
    const recent = (Array.isArray(book.priceHistory) ? book.priceHistory : [])
      .filter((e) => typeof e?.price === "number" && e.price > 0 && Date.parse(e.until) >= now - 30 * DAY).map((e) => e.price);
    before = Math.min(before, ...recent, ...(saleActive(book, new Date(now)) ? [Number(book.retailPrice) || Infinity] : []));
  }
  const off = round(before - priced.price);
  if (off <= 0 || (off / before) * 100 < dropPercentOf(template) - 0.001) return null;
  return { was: round(before), price: round(priced.price), off };
}

/** Who saved it and may hear about it now. */
async function peopleFor({ db, bookId, template, optOutId, now }) {
  const snap = await db.collection(SAVED).where("items", "array-contains", bookId).limit(MAX_PEOPLE).get();
  const rested = snap.docs.filter((d) => !d.data().lastToldAt || now - Date.parse(d.data().lastToldAt) >= everyDaysOf(template) * DAY);
  const found = [];
  for (let i = 0; i < rested.length; i += 20) {
    found.push(...await Promise.all(rested.slice(i, i + 20).map(async (doc) => {
      const { email } = doc.data();
      const [listed, optedOut] = await Promise.all([
        db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get(),
      ]);
      if (!listed.exists || !mayMail(listed.data()) || optedOut.exists || await boughtBefore(db, email, "", bookId)) return null;
      return { key: doc.id, initial: String(listed.data().name || email).trim().charAt(0).toUpperCase() };
    })));
  }
  return found.filter(Boolean);
}

/** An amount as people say it: $6, or $6.50. */
const amount = (n, sign) => `${sign}${Number.isInteger(n) ? n : n.toFixed(2)}`;

function endsLine(book, french, now) {
  const end = saleEndDate(book, new Date(now));
  if (!end) return "";
  const day = new Intl.DateTimeFormat(french ? "fr-CA" : "en-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${end}T12:00:00Z`));
  return french ? `Jusqu'au ${day}` : `Until ${day}`;
}

function emailValues(book, bookId, drop, { notificationSettings = {}, siteLink, sign, escapeHtml, french = false, now = Date.now() }) {
  const title = String(book.title || "").slice(0, 200);
  const url = siteLink(`/${productBase(notificationSettings.sells)}/${encodeURIComponent(book.slug || bookId)}`);
  const from = priceOf(book)?.from ? (french ? "À partir de " : "From ") : "";
  const price = `${from}${sign()}${drop.price.toFixed(2)}`;
  return {
    item_title: title, item_price: `${sign()}${drop.price.toFixed(2)}`, price_off: amount(drop.off, sign()), button_url: url,
    items_table: productCard({
      title, url, photo: bookPhotos(book)[0] || "", price, was: `${sign()}${drop.was.toFixed(2)}`, note: endsLine(book, french, now),
      theme: notificationSettings.brand?.emailTheme, escapeHtml,
    }),
  };
}

/** Send test: the shop's newest product as if it had just dropped, or a made-up one in an empty shop. */
async function sampleValues(db, options) {
  const snap = await db.collection("books").orderBy("createdAt", "desc").limit(20).get();
  const ready = snap.docs.filter((d) => canBuy(d.data()) && priceOf(d.data())?.price > 0);
  const pick = ready.find((d) => bookPhotos(d.data()).length) || ready[0];
  const book = pick ? pick.data() : { title: "Visions of Toronto", retailPrice: 35 };
  const { price } = priceOf(book);
  const off = Math.max(1, Math.round(price * 0.25));
  return emailValues(book, pick ? pick.id : "sample", { price, off, was: round(price + off) }, options);
}

/** Sends up to `limit` of one product's emails. Leased, so the owner's press and the sweep never overlap. */
async function sendDrop(ref, deps, limit) {
  const { db, notificationSettings, optOutId, now } = deps;
  const template = notificationSettings.price_drop;
  const job = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;
    if (!data || data.state !== "sending" || (data.leaseUntil && Date.parse(data.leaseUntil) > now)) return null;
    tx.update(ref, { leaseUntil: iso(now + LEASE_MS) });
    return data;
  });
  if (!job) return { sent: 0 };
  let sent = 0;
  let to = job.to || [];
  const tries = { ...(job.tries || {}) };
  const finish = (state) => ref.update({ state, to, tries, sent: (job.sent || 0) + sent, leaseUntil: null });
  const bookSnap = await db.collection("books").doc(job.bookId).get();
  const book = bookSnap.exists ? bookSnap.data() : null;
  const priced = book && priceOf(book);
  // Sold out, taken down, or dearer again: the rest never go.
  if (now - Date.parse(job.at) > JOB_DAYS * DAY || !canBuy(book) || !priced || priced.price > job.price + 0.004) { await finish("stopped"); return { sent }; }
  const french = (await deps.language(db)) === "fr";
  const values = emailValues(book, job.bookId, { was: job.was, price: round(priced.price), off: round(job.was - priced.price) }, { ...deps, french });
  const esc = deps.escapeHtml;
  const again = [];
  while (to.length && sent < limit) {
    const [key, ...rest] = to;
    to = rest;
    const saved = db.collection(SAVED).doc(key);
    const claim = await db.runTransaction(async (tx) => {
      const snap = await tx.get(saved);
      const data = snap.exists ? snap.data() : null;
      if (!data?.email || !(data.items || []).includes(job.bookId)) return null;
      if (data.lastToldAt && now - Date.parse(data.lastToldAt) < everyDaysOf(template) * DAY) return null;
      tx.update(saved, { lastToldAt: iso(now) });
      return { email: data.email, before: data.lastToldAt || null };
    }).catch(() => null);
    if (!claim) continue;
    const { email } = claim;
    const giveBack = () => saved.update({ lastToldAt: claim.before }).catch(() => {});
    try {
      const [listed, optedOut] = await Promise.all([db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get()]);
      if (!listed.exists || !mayMail(listed.data()) || optedOut.exists || await boughtBefore(db, email, "", job.bookId)) { await giveBack(); continue; }
      const footer = `<p style="margin-top:28px;font-size:12px;color:#888;">${french ? "Vous recevez ce courriel parce que vous avez gardé cet article et accepté nos nouvelles." : "You get this because you saved this and said yes to email."} <a href="${esc(deps.unsubscribeUrl(email))}">${french ? "Ne plus en recevoir" : "Stop these emails"}</a>.</p>`;
      const compiled = deps.compileEmailTemplate("price_drop", notificationSettings, values, footer, { language: french ? "fr" : "en", headline: true });
      await deps.sendEmail({ to: email, subject: compiled.subject, html: compiled.html, bulk: true, kind: "price-drop" });
      sent += 1;
    } catch (err) {
      console.warn("price drop email failed:", err?.message || err);
      await giveBack();
      tries[key] = (tries[key] || 0) + 1;
      if (tries[key] < MAX_TRIES) again.push(key);
    }
  }
  to = [...to, ...again];
  await finish(to.length ? "sending" : "done");
  return { sent };
}

/** deps: as runStillThinking (stillThinking.js). */
async function runPriceDrops(given) {
  const deps = { now: Date.now(), ...given };
  const { db, notificationSettings = {} } = deps;
  if (notificationSettings.price_drop?.enabled !== true) return { sent: 0, skipped: "off" };
  const jobs = await db.collection(DROPS).where("state", "==", "sending").limit(10).get();
  let sent = 0;
  for (const job of jobs.docs) {
    if (sent >= MAX_SENDS) break;
    sent += (await sendDrop(job.ref, deps, MAX_SENDS - sent)).sent;
  }
  return { sent };
}

function priceDropActions({ db, requireAdmin, hitLimit, LIMITS, loadNotificationSettings, optOutId, provenReader, footerAddress, sendDeps }) {
  const hasAddress = async () => !!footerAddress(((await db.collection("settings").doc("website").get()).data() || {}).location);
  return {
    async noteSaved(req, res) {
      if (!(await hitLimit(db, "look", req, LIMITS.look))) return res.status(429).json({ error: "too_many" });
      try {
        const template = (await loadNotificationSettings()).price_drop;
        if (template?.enabled !== true) return res.status(200).json({ on: false });
        return res.status(200).json(await noteSaved({ db, email: await provenReader(req), ids: req.body?.ids, template, optOutId }));
      } catch (err) {
        console.warn("noteSaved failed:", err.message);
        return res.status(200).json({ on: true });
      }
    },
    async priceDropPeople(req, res) {
      if (!(await requireAdmin(req, res))) return undefined;
      const bookId = String(req.body?.bookId || "");
      if (!ID.test(bookId)) return res.status(400).json({ error: "Save the product first." });
      try {
        const template = (await loadNotificationSettings()).price_drop;
        const rules = { dropPercent: dropPercentOf(template), everyDays: everyDaysOf(template) };
        if (template?.enabled !== true) return res.status(200).json({ on: false, people: 0, initials: [], address: true, ...rules });
        const [people, address] = await Promise.all([peopleFor({ db, bookId, template, optOutId, now: Date.now() }), hasAddress()]);
        return res.status(200).json({ on: true, people: people.length, initials: people.slice(0, 4).map((p) => p.initial), address, ...rules });
      } catch (err) {
        console.error("priceDropPeople failed:", err);
        return res.status(500).json({ error: "We couldn't look up who saved this." });
      }
    },
    async tellPriceDrop(req, res) {
      if (!(await requireAdmin(req, res))) return undefined;
      const bookId = String(req.body?.bookId || "");
      if (!ID.test(bookId)) return res.status(400).json({ error: "Save the product first." });
      try {
        const now = Date.now();
        const notificationSettings = await loadNotificationSettings();
        const template = notificationSettings.price_drop;
        if (template?.enabled !== true) return res.status(409).json({ error: "This email is switched off in Settings › Emails." });
        if (!(await hasAddress())) return res.status(409).json({ error: "Add your postal address first. These emails have to show it." });
        const snap = await db.collection("books").doc(bookId).get();
        const book = snap.exists ? snap.data() : null;
        if (!canBuy(book)) return res.status(409).json({ error: "It can't be bought right now, so nobody was told." });
        const drop = dropOf(book, req.body?.was, template, now);
        if (!drop) return res.status(409).json({ error: `It has to be at least ${dropPercentOf(template)}% less than its lowest price this month, so nobody was told.` });
        const people = await peopleFor({ db, bookId, template, optOutId, now });
        if (!people.length) return res.status(200).json({ people: 0 });
        const ref = db.collection(DROPS).doc(bookId);
        const started = await db.runTransaction(async (tx) => {
          const before = await tx.get(ref);
          // A second press while the first is still going out changes nothing.
          if (before.exists && before.data().state === "sending" && before.data().price === drop.price) return false;
          tx.set(ref, { bookId, ...drop, at: iso(now), state: "sending", to: people.map((p) => p.key), people: people.length, sent: 0, tries: {}, leaseUntil: null });
          return true;
        });
        if (started) await sendDrop(ref, { ...(await sendDeps()), db, notificationSettings, optOutId, now }, FIRST_SENDS).catch((err) => console.error("price drop, first emails:", err));
        return res.status(200).json({ people: people.length });
      } catch (err) {
        console.error("tellPriceDrop failed:", err);
        return res.status(500).json({ error: "The emails couldn't be started." });
      }
    },
  };
}

module.exports = {
  noteSaved, dropOf, peopleFor, runPriceDrops, sendDrop, priceDropActions, sampleValues, emailValues,
  PRICE_DROP_TEMPLATE, SAVED, DROPS, MAX_TRIES, FIRST_SENDS,
};
