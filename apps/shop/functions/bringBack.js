// Bring people back (Marketing › Bring people back): two emails, each off until the shop turns it on.
//  first_hello  a few days after someone's first paid order (`delayDays` 1, 2 or 7), about what they bought.
//  missed_you   once, after a while without an order (`afterDays` 60, 90 or 180), with the newest products.
// Both are saved in settings/notifications beside every other email, so their words are changed in Settings › Emails.
// Marketing mail: only to people on the newsletter list who haven't opted out, never without the shop's postal address,
// claimed in a transaction before it goes, never through Gmail, and never twice to one person.
// `returnEmails/{hash of the email}`: { email, helloAt, helloBoughtAt, missedAt, missedBoughtAt, attempts }. Server only;
// privacy export and erase cover it. `returnEmails/_state` keeps how far through the orders each email has read, so a
// quiet run costs one read and an empty query.
const { mayMail } = require("./newsletter");
const { risoPalette } = require("./emailTheme");
const { productBase } = require("./shared/shopSells");
const { bookPhotos } = require("./socialLink");
const { canBuy, productCard, priceOf } = require("./stillThinking");

const DAY = 86400000;
const COLLECTION = "returnEmails";
const STATE = "_state";
const MAX_SCAN = 100;
const MAX_SENDS = 40;
const MAX_ATTEMPTS = 3;
const BACK_WITHIN_DAYS = 60; // an order this soon after the email counts as "bought again"
const NEW_PRODUCTS = 3;
const FORECAST_ORDERS = 3000;

const FIRST_HELLO_TEMPLATE = {
  subject: "Thank you for your first order, {{customer_name}}",
  body: "It means a lot to have you with us. Here's what you chose, if you'd like another look at it.\n\n{{items_table}}",
  buttonText: "Take another look",
  signoff: "The {{shop_name}} team",
  enabled: false,
  delayDays: 2,
};
const MISSED_YOU_TEMPLATE = {
  subject: "It's been a while, {{customer_name}}",
  body: "We'd love to see you again. Here's what's newest in the shop.\n\n{{items_table}}",
  buttonText: "See what's new",
  signoff: "The {{shop_name}} team",
  enabled: false,
  afterDays: 90,
};

/** Each email: its saved settings, how long it waits, and how late it may still go (then it would read as out of the blue). */
const KINDS = {
  hello: { template: "first_hello", kind: "first-hello", lateDays: 4, waitDays: (t) => ([1, 2, 7].includes(Number(t?.delayDays)) ? Number(t.delayDays) : 2) },
  missed: { template: "missed_you", kind: "missed-you", lateDays: 31, waitDays: (t) => ([60, 90, 180].includes(Number(t?.afterDays)) ? Number(t.afterDays) : 90) },
};

const BOUGHT = ["paid", "partially_refunded", "refunded", "refund_pending"];
const iso = (ms) => new Date(ms).toISOString();
const lower = (email) => String(email || "").trim().toLowerCase();
const isReal = (o) => !!o && o.isTest !== true && !o.sandboxPayment && !o.practiceOrder;
const firstName = (name) => String(name || "").trim().split(/\s+/)[0].slice(0, 60);

/** Paid for and kept: a refunded first order is no reason to say thank you. */
const kept = (o) => isReal(o) && ["paid", "partially_refunded"].includes(o.paymentStatus);

/** Every real order this address has paid for, except `orderId`. */
async function otherOrders(db, email, orderId) {
  const addresses = [...new Set([String(email || "").trim(), lower(email)])].filter(Boolean);
  const snaps = await Promise.all(addresses.map((a) => db.collection("orders").where("customer.email", "==", a).limit(50).get()));
  const all = new Map(snaps.flatMap((s) => s.docs).map((d) => [d.id, d.data()]));
  all.delete(orderId);
  return [...all.values()].filter((o) => isReal(o) && BOUGHT.includes(o.paymentStatus));
}

const productView = (book, id, { notificationSettings = {}, siteLink, sign, french = false }) => {
  const priced = priceOf(book);
  return {
    title: String(book.title || "").slice(0, 200),
    url: siteLink(`/${productBase(notificationSettings.sells)}/${encodeURIComponent(book.slug || id)}`),
    photo: bookPhotos(book)[0] || "",
    price: priced ? `${priced.from ? (french ? "À partir de " : "From ") : ""}${sign()}${priced.price.toFixed(2)}` : "",
  };
};

/** Up to three products side by side, each opening its page. The admin's preview draws the same (emailPreviewData.ts). */
function productRow(products, theme, esc) {
  const p = risoPalette(theme);
  const width = Math.floor(100 / Math.max(1, products.length));
  const cells = products.map(({ title, url, photo, price }) => `<td valign="top" align="center" width="${width}%" style="padding:16px 6px;">`
    + `${photo ? `<a href="${esc(url)}"><img src="${esc(photo)}" alt="${esc(title)}" width="150" style="display:block;width:100%;max-width:150px;height:auto;border:0;border-radius:8px;margin:0 auto 12px;" /></a>` : ""}`
    + `<a href="${esc(url)}" style="color:${p.text};text-decoration:none;font-size:14px;font-weight:600;line-height:1.35;">${esc(title)}</a>`
    + `${price ? `<br/><span style="color:${p.muted};font-size:13px;">${esc(price)}</span>` : ""}</td>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${p.sunken}" style="margin:8px 0 0;background:${p.sunken};border-radius:20px;border-collapse:separate;"><tr><td style="padding:6px 10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr></table>`;
}

/** The newest products someone can buy, with a photo first. */
async function newestProducts(db, count = NEW_PRODUCTS) {
  const snap = await db.collection("books").orderBy("createdAt", "desc").limit(30).get();
  const ready = snap.docs.map((d) => ({ id: d.id, book: d.data() })).filter((r) => canBuy(r.book));
  const pictured = ready.filter((r) => bookPhotos(r.book).length);
  return (pictured.length >= count ? pictured : [...pictured, ...ready.filter((r) => !pictured.includes(r))]).slice(0, count);
}

/** What fills one of the two emails. Null when there is nothing to show. */
async function values(db, which, order, options) {
  const theme = options.notificationSettings?.brand?.emailTheme;
  const esc = options.escapeHtml;
  const name = firstName(order?.customer?.name);
  if (which === "missed") {
    const newest = await newestProducts(db);
    if (!newest.length) return null;
    return { customer_name: name, button_url: options.siteLink("/"), items_table: productRow(newest.map((r) => productView(r.book, r.id, options)), theme, esc) };
  }
  // The first thing in the order that still has a page.
  for (const item of (order?.items || []).slice(0, 10)) {
    if (!item || item.giftCard === true || typeof item.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(item.id)) continue;
    const snap = await db.collection("books").doc(item.id).get();
    const book = snap.exists ? snap.data() : null;
    if (!book || (book.status && book.status !== "published") || book.isTest === true) continue;
    const view = productView(book, item.id, options);
    // They have paid already: the price has no place in a thank you.
    return { customer_name: name, item_title: view.title, button_url: view.url, items_table: productCard({ ...view, price: "", theme, escapeHtml: esc }) };
  }
  return { customer_name: name, item_title: "", button_url: options.siteLink("/"), items_table: "" };
}

/** Send test: the shop's own newest products, or a made-up one in an empty shop. */
async function sampleValues(db, templateId, options) {
  const which = templateId === "missed_you" ? "missed" : "hello";
  const [first] = await newestProducts(db, 1);
  const order = { customer: { name: "Ann" }, items: first ? [{ id: first.id }] : [] };
  const found = await values(db, which, order, options);
  if (found && (which === "missed" || first)) return found;
  const view = productView({ title: "Canvas tote bag", retailPrice: 35 }, "sample", options);
  const theme = options.notificationSettings?.brand?.emailTheme;
  return { customer_name: "Ann", item_title: view.title, button_url: view.url, items_table: which === "missed"
    ? productRow([view], theme, options.escapeHtml) : productCard({ ...view, price: "", theme, escapeHtml: options.escapeHtml }) };
}

/** Whether this order's customer is due the email now. Pure once the orders are read. */
function isDue(which, order, others, record) {
  if (which === "hello") return kept(order) && !record?.helloAt && !others.length;
  return !record?.missedAt && !others.some((o) => String(o.paidAt || "") > String(order.paidAt || ""));
}

async function runKind(which, deps, state, french) {
  const { db, notificationSettings, now, optOutId } = deps;
  const meta = KINDS[which];
  const template = notificationSettings[meta.template];
  const wait = meta.waitDays(template) * DAY;
  const until = iso(now - wait);
  const oldest = iso(now - wait - meta.lateDays * DAY);
  const from = String(state[which] || "") > oldest ? state[which] : oldest;
  if (from >= until) return { scanned: 0, sent: 0 };
  const snap = await db.collection("orders").where("paidAt", ">", from).where("paidAt", "<=", until).orderBy("paidAt").limit(MAX_SCAN).get();
  const options = { ...deps, french };
  let sent = 0;
  let reached = from;
  for (const doc of snap.docs) {
    if (sent >= MAX_SENDS) break;
    const order = doc.data();
    const email = lower(order.customer?.email);
    const pass = () => { reached = order.paidAt; };
    if (!email || email.includes("/") || !isReal(order) || !BOUGHT.includes(order.paymentStatus)) { pass(); continue; }
    const ref = db.collection(COLLECTION).doc(optOutId(email));
    const [listed, optedOut, recordSnap] = await Promise.all([
      db.collection("newsletter").doc(email).get(), db.collection("marketing-optout").doc(optOutId(email)).get(), ref.get(),
    ]);
    const record = recordSnap.exists ? recordSnap.data() : null;
    if (!listed.exists || !mayMail(listed.data()) || optedOut.exists || record?.[`${which}At`]
      || !isDue(which, order, await otherOrders(db, email, doc.id), record)) { pass(); continue; }
    const filled = await values(db, which, order, options);
    if (!filled) { pass(); continue; }

    const claimed = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(ref);
      if (fresh.exists && fresh.data()[`${which}At`]) return false;
      tx.set(ref, { email, [`${which}At`]: iso(now) }, { merge: true });
      return true;
    }).catch(() => false);
    if (!claimed) { pass(); continue; }

    const esc = deps.escapeHtml;
    const footer = `<p style="margin-top:28px;font-size:12px;color:#888;">${french ? "Vous recevez ce courriel parce que vous avez accepté nos nouvelles." : "You get this because you said yes to email."} <a href="${esc(deps.unsubscribeUrl(email))}">${french ? "Ne plus en recevoir" : "Stop these emails"}</a>.</p>`;
    try {
      const compiled = deps.compileEmailTemplate(meta.template, notificationSettings, filled, footer, { language: french ? "fr" : "en" });
      await deps.sendEmail({ to: email, subject: compiled.subject, html: compiled.html, bulk: true, kind: meta.kind });
      sent += 1;
      pass();
    } catch (err) {
      // Give the claim back. The next run starts at this order again, a few times at most.
      const attempts = (Number(record?.attempts) || 0) + 1;
      await ref.set({ email, [`${which}At`]: null, attempts: attempts < MAX_ATTEMPTS ? attempts : 0, error: String(err?.message || err).slice(0, 200) }, { merge: true }).catch(() => {});
      if (attempts < MAX_ATTEMPTS) break;
      pass();
    }
  }
  // Everything up to `until` has been looked at: a run with nothing left starts there next time.
  if (snap.docs.length < MAX_SCAN && (!snap.docs.length || reached === snap.docs[snap.docs.length - 1].data().paidAt)) reached = until;
  return { scanned: snap.docs.length, sent, reached };
}

/**
 * deps: { db, notificationSettings, footerAddress(location), sendEmail, compileEmailTemplate, siteLink, escapeHtml, sign(),
 *         language(db), optOutId(email), unsubscribeUrl(email), now }
 */
async function runBringBack(given) {
  const deps = { now: Date.now(), ...given };
  const { db, notificationSettings = {} } = deps;
  const on = Object.keys(KINDS).filter((k) => notificationSettings[KINDS[k].template]?.enabled === true);
  if (!on.length) return { scanned: 0, sent: 0, skipped: "off" };
  // Marketing mail must carry the shop's postal address, so nothing goes until one is saved.
  const website = (await db.collection("settings").doc("website").get()).data() || {};
  if (!deps.footerAddress(website.location)) return { scanned: 0, sent: 0, skipped: "no_address" };
  const french = (await deps.language(db)) === "fr";
  const stateRef = db.collection(COLLECTION).doc(STATE);
  const state = (await stateRef.get()).data() || {};
  const out = { scanned: 0, sent: 0 };
  for (const which of on) {
    const result = await runKind(which, deps, state, french);
    out.scanned += result.scanned;
    out.sent += result.sent;
    if (result.reached && result.reached !== state[which]) await stateRef.set({ [which]: result.reached }, { merge: true });
  }
  return out;
}

/** A paid order from someone who had one of these emails lately: it counts as "bought again", once per email. */
async function noteCameBack({ db, email, order, optOutId, now = Date.now() }) {
  const address = lower(email);
  if (!address || !isReal(order)) return false;
  const ref = db.collection(COLLECTION).doc(optOutId(address));
  const snap = await ref.get();
  if (!snap.exists) return false;
  const record = snap.data();
  const recent = (at) => !!at && now - Date.parse(at) <= BACK_WITHIN_DAYS * DAY;
  const patch = {};
  // The latest email gets the credit.
  if (recent(record.missedAt) && !record.missedBoughtAt) patch.missedBoughtAt = iso(now);
  else if (recent(record.helloAt) && !record.helloBoughtAt && !recent(record.missedAt)) patch.helloBoughtAt = iso(now);
  if (!Object.keys(patch).length) return false;
  await ref.set(patch, { merge: true });
  return true;
}

/** How many people "We've missed you" reaches this calendar month (UTC), from their last orders. Null when there are too many orders to read. */
async function missedForecast({ db, template, optOutId, now }) {
  const wait = KINDS.missed.waitDays(template) * DAY;
  const day = new Date(now);
  const start = iso(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1) - wait);
  const end = iso(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1) - wait);
  const snap = await db.collection("orders").where("paidAt", ">=", start).orderBy("paidAt")
    .select("customer", "paidAt", "paymentStatus", "isTest", "sandboxPayment", "practiceOrder").limit(FORECAST_ORDERS).get();
  if (snap.docs.length >= FORECAST_ORDERS) return null;
  const last = new Map();
  for (const d of snap.docs) {
    const o = d.data();
    const email = lower(o.customer?.email);
    if (email && !email.includes("/") && isReal(o) && BOUGHT.includes(o.paymentStatus)) last.set(email, String(o.paidAt));
  }
  const due = [...last].filter(([, at]) => at < end).map(([email]) => email).slice(0, 500);
  if (!due.length) return 0;
  const refs = (collection, id) => due.map((email) => db.collection(collection).doc(id(email)));
  const [listed, optedOut, records] = await Promise.all([
    db.getAll(...refs("newsletter", (e) => e)), db.getAll(...refs("marketing-optout", optOutId)), db.getAll(...refs(COLLECTION, optOutId)),
  ]);
  return due.filter((_, i) => listed[i].exists && mayMail(listed[i].data()) && !optedOut[i].exists && !(records[i].exists && records[i].data().missedAt)).length;
}

/** The page's figures. Admin only. */
function bringBackActions({ db, requireAdmin, loadNotificationSettings, optOutId, footerAddress = () => true }) {
  const count = async (field) => Number((await db.collection(COLLECTION).where(field, ">", "").count().get()).data().count) || 0;
  // Who has a cart waiting and what the reminders won back. The page's other figures don't wait on a slow or failed read.
  const carts = async (settings) => {
    try {
      const { cartsWaiting, cartsWonBack } = require("./cartsWaiting");
      const website = (await db.collection("settings").doc("website").get()).data() || {};
      const [waiting, won] = await Promise.all([cartsWaiting({ db, settings, optOutId, hasAddress: !!footerAddress(website.location) }), cartsWonBack(db)]);
      return { waiting, won };
    } catch (err) {
      console.error("bringBack carts failed:", err);
      return {};
    }
  };
  return {
    async bringBack(req, res) {
      if (!(await requireAdmin(req, res))) return;
      try {
        const settings = await loadNotificationSettings();
        const [helloSent, helloBack, missedSent, missedBack] = await Promise.all(["helloAt", "helloBoughtAt", "missedAt", "missedBoughtAt"].map(count));
        const cart = await require("./cartReminderJobs").cartFigures(db);
        const people = missedSent ? null : await missedForecast({ db, template: settings.missed_you, optOutId, now: Date.now() });
        res.status(200).json({ hello: { sent: helloSent, back: helloBack }, missed: { sent: missedSent, back: missedBack, people }, cart, ...(await carts(settings)) });
      } catch (err) {
        console.error("bringBack figures failed:", err);
        res.status(500).json({ error: "The figures couldn't be loaded." });
      }
    },
  };
}

module.exports = {
  runBringBack, noteCameBack, bringBackActions, missedForecast, sampleValues, productRow, newestProducts, isDue,
  FIRST_HELLO_TEMPLATE, MISSED_YOU_TEMPLATE, COLLECTION, MAX_ATTEMPTS,
};
