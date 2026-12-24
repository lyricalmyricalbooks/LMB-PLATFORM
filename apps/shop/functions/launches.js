// Launches (Products › Launches, 24 December 2026): people join a list for something that isn't on sale yet, and hear the
// moment it is. A launch is a Coming soon product (shared/launchDay.ts); its list is the product page's own sign-ups
// (`stockAlerts`, BackInStockForm.tsx), so every shop's existing sign-ups are already here.
//
//   onLaunchSignup       someone joined: the "You're on the list" email (`launch_joined`), once per sign-up.
//   recordRelease        the product went on sale: sign-ups are deleted as each "It's out" email goes, so who was waiting is
//                        kept first, on `launches/{bookId}` { launchedAt, waited } and one `launchPeople/{bookId}__{hash of
//                        the email}` { bookId, email, joinedAt, launch } each. `launch` is that release's own time, so a
//                        product launched twice never mixes its two lists.
//   launchLeave          "Leave the list", from the page or the email: the random key the sign-up carries takes it off.
//   launchActions        what Products › Launches shows. Admin only.
// Both collections are the server's alone; privacy export and erase cover the people.
"use strict";
const crypto = require("node:crypto");
const { earlyAccessOf, launchArrived, launchTimeOf, stillComingSoon } = require("./shared/launchDay");
const { buildCustomers, refundedOf } = require("./shared/customerGroups");
const { productBase } = require("./shared/shopSells");
const { bookPhotos } = require("./socialLink");
const { productCard } = require("./stillThinking");
const { ORDER_FIELDS } = require("./newsletterGroups");
const { RESULT_FIELDS, resultsOf, stillWaiting } = require("./launchResults");

const DAY = 86400000;
const WEEKS = 4;
const LAUNCHES = "launches";
const PEOPLE = "launchPeople";
const MAX_PEOPLE = 5000;
const MAX_PAST = 24;
const NEWEST = 4;
const LEAVE_KEY = /^[a-f0-9]{32}$/;
const ID = /^[A-Za-z0-9_-]{1,128}$/;

const LAUNCH_JOINED_TEMPLATE = {
  subject: "You're on the list",
  body: "{{item_title}} will be on sale {{launch_date}}. We'll write to you then.\n\n{{items_table}}",
  buttonText: "Have another look",
  signoff: "The {{shop_name}} team",
};
const LAUNCH_OUT_TEMPLATE = {
  subject: "On sale now: {{item_title}}",
  body: "You asked us to tell you, so here it is.\n\n{{items_table}}",
  buttonText: "Get yours",
  signoff: "The {{shop_name}} team",
};

const lower = (value) => String(value || "").trim().toLowerCase();
const isoOf = (value) => (value && typeof value.toMillis === "function" ? new Date(value.toMillis()).toISOString() : String(value || ""));

/** "on Friday, January 15 at 10 am", or "soon" while there is no date. In the shop's own time. */
function launchWhen(ms, { zone, french = false }) {
  if (!Number.isFinite(ms) || ms === null) return french ? "bientôt" : "soon";
  const at = new Date(ms);
  if (french) {
    const day = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(at);
    const [h, m] = new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone: zone }).formatToParts(at)
      .filter((p) => p.type === "hour" || p.type === "minute").map((p) => p.value);
    return `le ${day} à ${Number(h)} h${m === "00" ? "" : ` ${m}`}`;
  }
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: zone }).format(at);
  return `on ${day} at ${clock(at, zone)}`;
}
function clock(at, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).formatToParts(at).map((p) => [p.type, p.value]));
  return `${parts.hour}${parts.minute === "00" ? "" : `:${parts.minute}`} ${String(parts.dayPeriod).toLowerCase()}`;
}

/** What a launch email is filled in with. deps: { notificationSettings, siteLink, escapeHtml, zone(), french } */
function launchEmailValues(book, bookId, { notificationSettings = {}, siteLink, escapeHtml, zone, french = false, pass = "" }) {
  const title = String(book.title || "").slice(0, 200);
  const url = siteLink(`/${productBase(notificationSettings.sells)}/${encodeURIComponent(book.slug || bookId)}${pass ? `?early=${encodeURIComponent(pass)}` : ""}`);
  return {
    item_title: title, launch_date: launchWhen(launchTimeOf(book), { zone: zone(), french }), button_url: url,
    items_table: productCard({ title, url, photo: bookPhotos(book)[0] || "", price: "", theme: notificationSettings.brand?.emailTheme, escapeHtml }),
  };
}

/** "Leave the list", small, under the email. It opens the product's page, where one press takes them off. */
function leaveLine({ siteLink, escapeHtml }, book, bookId, notificationSettings, key, french) {
  const url = siteLink(`/${productBase(notificationSettings.sells)}/${encodeURIComponent(book.slug || bookId)}?leave=${key}`);
  return `<p style="margin:28px 0 0;font-size:12px;color:#6b6b6b;">${french ? "Vous avez changé d'avis ?" : "Changed your mind?"} <a href="${escapeHtml(url)}" style="color:#6b6b6b;">${french ? "Quitter la liste" : "Leave the list"}</a></p>`;
}

/** Takes one sign-up off its list. The answer never says whether there was one. deps: { db, allowed(req) } */
function leaveAction({ db, allowed }) {
  return async function launchLeave(req, res) {
    if (!(await allowed(req))) return res.status(429).json({ error: "too_many" });
    const bookId = String(req.body?.bookId || ""), key = typeof req.body?.key === "string" ? req.body.key : "";
    if (!ID.test(bookId) || !LEAVE_KEY.test(key)) return res.status(400).json({ error: "bad_request" });
    try {
      const found = await db.collection("stockAlerts").where("leaveKey", "==", key).limit(5).get();
      for (const doc of found.docs) if (doc.data().bookId === bookId && doc.data().status === "waiting") await doc.ref.delete();
      return res.status(200).json({ left: true });
    } catch (err) {
      console.error("launchLeave failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  };
}

/** Send me a test: the next thing coming, else the newest product, as if it launched in three weeks. */
async function sampleValues(db, options) {
  const coming = await db.collection("books").where("comingSoon", "==", true).limit(50).get();
  let doc = coming.docs.filter((d) => stillComingSoon(d.data())).sort((a, b) => (launchTimeOf(a.data()) ?? Infinity) - (launchTimeOf(b.data()) ?? Infinity))[0];
  if (!doc) doc = (await db.collection("books").orderBy("createdAt", "desc").limit(1).get()).docs[0];
  const book = { ...(doc ? doc.data() : { title: "Canvas tote bag" }) };
  if (!stillComingSoon(book) || launchTimeOf(book) === null) {
    const at = new Date(Date.now() + 21 * DAY);
    at.setUTCMinutes(0, 0, 0);
    book.launchAt = at.toISOString();
  }
  return launchEmailValues(book, doc ? doc.id : "sample", options);
}

/**
 * Someone joined a Coming soon product's list. Claimed on the sign-up itself before it goes, so a repeated trigger never
 * writes twice; an address over its daily allowance, or a shop over its hourly one, simply gets no email (the page has
 * already said they're on the list). deps: { db, ref, alert, loadNotificationSettings, claimEmailSend, compileEmailTemplate,
 * sendEmail, siteLink, escapeHtml, zone, language }
 */
async function onLaunchSignup(deps) {
  const { db, ref, alert } = deps;
  const bookId = String(alert?.bookId || ""), email = lower(alert?.email);
  if (!email || !ID.test(bookId) || alert.status !== "waiting") return { sent: false };
  const snap = await db.collection("books").doc(bookId).get();
  const book = snap.exists ? snap.data() : null;
  if (!book || book.isTest === true || (book.status && book.status !== "published") || !stillComingSoon(book)) return { sent: false };
  const notificationSettings = await deps.loadNotificationSettings();
  if (notificationSettings.launch_joined?.enabled === false) return { sent: false };
  const claimed = await db.runTransaction(async (tx) => {
    const cur = await tx.get(ref);
    if (!cur.exists || cur.data().joinedMailAt) return false;
    // The page writes its own key; a sign-up without one (an older page) gets it here, for the email's link.
    const leaveKey = LEAVE_KEY.test(cur.data().leaveKey) ? cur.data().leaveKey : crypto.randomBytes(16).toString("hex");
    tx.update(ref, { joinedMailAt: new Date().toISOString(), leaveKey });
    return leaveKey;
  });
  if (!claimed || !(await deps.claimEmailSend(db, "launchJoined", email, { failOpen: false }))) return { sent: false };
  const french = (await deps.language(db)) === "fr";
  const compiled = deps.compileEmailTemplate("launch_joined", notificationSettings, launchEmailValues(book, bookId, { ...deps, notificationSettings, french }), leaveLine(deps, book, bookId, notificationSettings, claimed, french), { language: french ? "fr" : "en" });
  await deps.sendEmail({ queue: "launchJoined", to: email, subject: compiled.subject, html: compiled.html });
  return { sent: true };
}

/** Keeps who was waiting when a product went on sale. `at`: when the change was made. Safe to run twice. */
async function recordRelease({ db, bookId, book, docs, at, optOutId }) {
  const planned = launchTimeOf(book);
  // The 15-minute sweep turns Coming soon off a little after the launch time, but people could buy from that time.
  const launchedAt = new Date(planned !== null && planned <= at && at - planned < DAY ? planned : at).toISOString();
  const people = new Map();
  for (const doc of docs) {
    const d = doc.data(), email = lower(d.email);
    if (!email) continue;
    const joinedAt = isoOf(d.createdAt);
    const known = people.get(email);
    if (!known || (joinedAt && joinedAt < known)) people.set(email, joinedAt);
  }
  const rows = [...people];
  for (let i = 0; i < rows.length; i += 400) {
    const batch = db.batch();
    for (const [email, joinedAt] of rows.slice(i, i + 400)) {
      batch.set(db.collection(PEOPLE).doc(`${bookId}__${optOutId(email)}`), { bookId, email, joinedAt, launch: launchedAt }, { merge: true });
    }
    await batch.commit();
  }
  // What early access was set to stays with this launch; the next one starts from nothing.
  const kept = (await db.collection(LAUNCHES).doc(bookId).get()).data(), plan = kept?.plan, again = kept?.launchedAt === launchedAt;
  await db.collection(LAUNCHES).doc(bookId).set({ bookId, title: String(book.title || "").slice(0, 200), launchedAt, waited: rows.length, firstDay: null, ...(plan || !again ? { early: plan?.openedAt ? plan : null, plan: null } : {}) }, { merge: true });
  return { launchedAt, waited: rows.length };
}

/** How many joined in each of the last four weeks, this week last: [{ from, n }]. Pure. */
function joinedByWeek(dates, now) {
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({ from: new Date(now - (WEEKS - i) * 7 * DAY).toISOString(), n: 0 }));
  for (const date of dates) {
    const ago = now - Date.parse(date);
    if (ago >= 0 && ago < WEEKS * 7 * DAY) weeks[WEEKS - 1 - Math.floor(ago / (7 * DAY))].n += 1;
  }
  return weeks;
}

/** One row per person, however many sizes they asked about: [{ email, joinedAt }], newest first. Pure. */
function peopleOf(rows) {
  const people = new Map();
  for (const r of rows) {
    const email = lower(r.email), joinedAt = isoOf(r.createdAt || r.joinedAt);
    if (email && (!people.has(email) || joinedAt < people.get(email))) people.set(email, joinedAt);
  }
  return [...people].map(([email, joinedAt]) => ({ email, joinedAt })).sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
}

const productRow = (id, book) => ({ id, title: String(book.title || ""), slug: String(book.slug || id), photo: bookPhotos(book)[0] || "" });
const onShelf = (book) => book && book.isTest !== true && book.isExample !== true && (!book.status || book.status === "published");

/** deps: { db, requireAdmin, currency(), early: earlyDesk() } */
function launchActions({ db, requireAdmin, currency, early: desk, now = Date.now }) {
  const waiting = (bookId) => {
    let query = db.collection("stockAlerts");
    if (bookId) query = query.where("bookId", "==", bookId);
    return query.limit(MAX_PEOPLE).get().then((snap) => snap.docs.map((d) => d.data()).filter((d) => d.status === "waiting" || d.status === "sending"));
  };

  const launchPeople = (bookId, launchedAt) => db.collection(PEOPLE).where("bookId", "==", bookId).limit(MAX_PEOPLE).get()
    .then((s) => s.docs.map((d) => d.data()).filter((p) => p.launch === launchedAt));

  /**
   * What each past launch took on its first day, as { id: money }. A finished day is counted once and kept on the launch;
   * one still running, or counted for the first time, reads the orders since the oldest of them.
   */
  async function firstDays(rows, kept, at) {
    const out = new Map(), open = [];
    for (const r of rows) {
      const had = kept.get(r.id)?.firstDay;
      if (had && had.launchedAt === r.launchedAt) out.set(r.id, had.money); else open.push(r);
    }
    if (!open.length) return out;
    const opened = (r) => Math.min(Date.parse(r.launchedAt), Date.parse(kept.get(r.id)?.early?.openedAt) || Infinity);
    const orders = await ordersSince(Math.min(...open.map(opened)));
    const batch = db.batch();
    let saved = 0;
    for (const r of open) {
      const { money, over } = resultsOf({ bookId: r.id, book: {}, launchedAt: r.launchedAt, early: kept.get(r.id)?.early || null, list: [], orders, now: at });
      out.set(r.id, money);
      // A launch from before this page has no record; its day is counted again rather than made to look like one.
      if (over && kept.get(r.id)?.recorded) { batch.set(db.collection(LAUNCHES).doc(r.id), { firstDay: { launchedAt: r.launchedAt, money } }, { merge: true }); saved += 1; }
    }
    if (saved) await batch.commit();
    return out;
  }
  const ordersSince = (from) => db.collection("orders").where("createdAt", ">=", new Date(from).toISOString()).select(...RESULT_FIELDS).limit(20000).get().then((s) => s.docs.map((d) => d.data()));

  async function list() {
    const at = now();
    const [coming, past, launched, alerts] = await Promise.all([
      db.collection("books").where("comingSoon", "==", true).limit(300).get(),
      db.collection(LAUNCHES).orderBy("launchedAt", "desc").limit(MAX_PAST).get(),
      db.collection("books").orderBy("launchedAt", "desc").limit(MAX_PAST).get(),
      waiting(),
    ]);
    const soon = coming.docs.filter((d) => onShelf(d.data()) && stillComingSoon(d.data(), at));
    const soonIds = new Set(soon.map((d) => d.id));
    const byBook = new Map();
    for (const a of alerts) if (soonIds.has(a.bookId)) byBook.set(a.bookId, [...(byBook.get(a.bookId) || []), a]);
    const joined = [];
    const upcoming = soon.map((d) => {
      const people = peopleOf(byBook.get(d.id) || []);
      joined.push(...people.map((p) => p.joinedAt));
      return { ...productRow(d.id, d.data()), launchAt: launchTimeOf(d.data()) === null ? "" : d.data().launchAt, waiting: people.length, early: null };
    }).sort((a, b) => (a.launchAt || "9").localeCompare(b.launchAt || "9") || b.waiting - a.waiting);

    const withEarly = soon.filter((d) => earlyAccessOf(d.data()));
    const plans = withEarly.length ? await db.getAll(...withEarly.map((d) => db.collection(LAUNCHES).doc(d.id))) : [];
    withEarly.forEach((d, i) => {
      const plan = plans[i].exists ? plans[i].data().plan : null, reach = plan?.expected;
      if (plan) upcoming.find((l) => l.id === d.id).early = { who: plan.who, people: reach ? reach.mailed + reach.others : 0, at: new Date(earlyAccessOf(d.data()).at).toISOString() };
    });

    // Launches before this page existed left only the date on the product.
    const done = new Map(past.docs.map((d) => [d.id, { ...d.data(), recorded: true }]));
    for (const d of launched.docs) if (!done.has(d.id)) done.set(d.id, { launchedAt: d.data().launchedAt, waited: null });
    // Its launch time has come and the sweep is about to turn it on: on sale already.
    for (const d of coming.docs) if (onShelf(d.data()) && launchArrived(d.data(), at)) done.set(d.id, { launchedAt: d.data().launchAt, waited: null });
    const ids = [...done.keys()].filter((id) => !soonIds.has(id));
    const books = ids.length ? await db.getAll(...ids.map((id) => db.collection("books").doc(id))) : [];
    const before = books.filter((d) => d.exists && onShelf(d.data()))
      .map((d) => ({ ...productRow(d.id, d.data()), launchedAt: String(done.get(d.id).launchedAt || ""), waited: done.get(d.id).waited ?? null }))
      .filter((r) => Number.isFinite(Date.parse(r.launchedAt))).sort((a, b) => b.launchedAt.localeCompare(a.launchedAt)).slice(0, MAX_PAST);
    const took = await firstDays(before, done, at);
    return { upcoming, past: before.map((r) => ({ ...r, firstDay: took.get(r.id) ?? 0 })), weeks: joinedByWeek(joined, at) };
  }

  /** Names and best customers, from the shop's own orders: { email: { name, best } } */
  async function known() {
    const snap = await db.collection("orders").select(...ORDER_FIELDS).limit(20000).get();
    const rows = buildCustomers(snap.docs.map((d) => ({ ...d.data(), createdAt: isoOf(d.data().createdAt) })), (o) => refundedOf(o, currency()), now());
    return new Map(rows.map((c) => [c.key, { name: c.name, best: c.segment === "vip" }]));
  }

  async function one(id) {
    const snap = await db.collection("books").doc(id).get();
    if (!snap.exists) return null;
    const book = snap.data(), at = now();
    const upcoming = stillComingSoon(book, at);
    const kept = (await db.collection(LAUNCHES).doc(id).get()).data() || null, record = upcoming ? null : kept;
    const launchedAt = upcoming ? "" : record?.launchedAt || book.launchedAt || (launchArrived(book, at) ? book.launchAt : "");
    const [rows, customers] = await Promise.all([
      upcoming || !record ? waiting(id)
        : launchPeople(id, record.launchedAt),
      known(),
    ]);
    const people = peopleOf(rows).map((p) => ({ ...p, name: customers.get(p.email)?.name || "", best: customers.get(p.email)?.best === true }));
    const early = !upcoming && launchedAt && record?.launchedAt === launchedAt ? record.early || null : null;
    return {
      ...productRow(id, book), upcoming, launchAt: upcoming && launchTimeOf(book) !== null ? book.launchAt : "", launchedAt: String(launchedAt || ""),
      waiting: people.length, weeks: joinedByWeek(people.map((p) => p.joinedAt), at), newest: people.slice(0, NEWEST), people,
      early: upcoming && desk ? await desk.show(id, book, kept) : null,
      results: !upcoming && Number.isFinite(Date.parse(launchedAt))
        ? resultsOf({ bookId: id, book, launchedAt, early, list: people.map((p) => p.email), now: at, orders: await ordersSince(Math.min(Date.parse(launchedAt), Date.parse(early?.openedAt) || Infinity)) }) : null,
    };
  }

  return {
    async launches(req, res) {
      if (!(await requireAdmin(req, res))) return undefined;
      try {
        const op = req.body?.op, bookId = String(req.body?.id || "");
        if (op === "early" || op === "who") {
          if (!ID.test(bookId)) return res.status(404).json({ error: "This product isn't in your shop any more." });
          if (op === "who") return res.status(200).json(desk.counted(await desk.peopleFor({ who: String(req.body.who || ""), groupId: String(req.body.groupId || ""), first: Math.min(MAX_PEOPLE, Math.max(0, Math.floor(Number(req.body.first)) || 0)) }, bookId)));
          const done = await desk.save(bookId, req.body);
          return res.status(done.error ? 400 : 200).json(done);
        }
        if (op === "one") {
          const id = String(req.body?.id || "");
          const found = ID.test(id) ? await one(id) : null;
          return found ? res.status(200).json(found) : res.status(404).json({ error: "This product isn't in your shop any more." });
        }
        return res.status(200).json(await list());
      } catch (err) {
        console.error("launches failed:", err);
        return res.status(500).json({ error: "Your launches couldn't be loaded." });
      }
    },
  };
}

/**
 * "Write to them" (Newsletter › Send to): the people who joined this launch's list and haven't bought yet, as
 * { name, emails }, or null when it isn't a launch that has opened. They asked to hear about this one product.
 */
async function waitingFor(db, bookId) {
  if (!ID.test(String(bookId || ""))) return null;
  const snap = await db.collection(LAUNCHES).doc(bookId).get(), record = snap.exists ? snap.data() : null;
  if (!record?.launchedAt) return null;
  const from = Math.min(Date.parse(record.launchedAt), Date.parse(record.early?.openedAt) || Infinity);
  const [people, orders] = await Promise.all([
    db.collection(PEOPLE).where("bookId", "==", bookId).limit(MAX_PEOPLE).get(),
    db.collection("orders").where("createdAt", ">=", new Date(from).toISOString()).select(...RESULT_FIELDS).limit(20000).get(),
  ]);
  const list = people.docs.map((d) => d.data()).filter((p) => p.launch === record.launchedAt).map((p) => p.email);
  return { name: String(record.title || "").slice(0, 60), emails: stillWaiting({ bookId, launchedAt: record.launchedAt, early: record.early || null, list, orders: orders.docs.map((d) => d.data()) }) };
}

module.exports = {
  waitingFor,
  launchActions, leaveAction, launchEmailValues, launchWhen, onLaunchSignup, recordRelease, sampleValues, joinedByWeek, peopleOf,
  LAUNCH_JOINED_TEMPLATE, LAUNCH_OUT_TEMPLATE, LAUNCHES, PEOPLE, MAX_PEOPLE,
};
