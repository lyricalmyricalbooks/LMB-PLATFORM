// Early access to a launch (Products › Launches, 24 December 2026): the people the owner chose can buy a Coming soon
// product a while before everyone else. The product itself says only when it opens, how many pieces wait for launch day and
// the most each (`early`, shared/launchDay.ts); who gets in is the server's alone.
//
//   launches/{bookId}.plan                { round, who, groupId, first, expected, openedAt }: the owner's choice.
//   launchGuests/{bookId}__{hash email}   { bookId, round, email, name, mail, orders: { orderId: pieces } }: one person let
//                                         in, written when early access opens, so who gets in is settled at that moment.
//   the pass                              "{hash}.{signature}": in the person's own link, or given to them when they sign in
//                                         with that address. It is kept on the bag's line (`earlyPass`), and every pricing
//                                         reads the guest again (passProblem), so nothing the browser says is believed.
// The hold taken before payment (stockHolds.js) counts what the person already bought and leaves the kept pieces alone.
"use strict";
const { shopHas } = require("./featureGate");
const crypto = require("crypto");
const { earlyAccessOf, earlyAccessOpen, launchTimeOf, stillComingSoon } = require("./shared/launchDay");
const { cleanFilters } = require("./shared/customerGroups");

const GUESTS = "launchGuests";
const PLANS = "launches";
const WHO = ["best", "list", "first", "group"];
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const PASS = /^([a-f0-9]{64})\.([a-f0-9]{40})$/;
// The sweep runs every 15 minutes: guests are written on the run before, so signing in works from the first minute.
const READY_MS = 20 * 60000;
const STUCK_MS = 15 * 60000;
const MAX_GUESTS = 5000;
const MAX_MINUTES = 60 * 24 * 60;

const LAUNCH_EARLY_TEMPLATE = {
  subject: "You're in early",
  body: "Hi {{customer_name}},\n\n{{item_title}} is yours to buy now. It opens to everyone {{launch_date}}.\n\n{{items_table}}",
  buttonText: "Buy it now",
  signoff: "The {{shop_name}} team",
};

const lower = (v) => String(v || "").trim().toLowerCase();
const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
const guestId = (bookId, hash) => `${bookId}__${hash}`;
const sign = (key, bookId, round, hash) => crypto.createHmac("sha256", String(key)).update(`early:${bookId}:${round}:${hash}`).digest("hex").slice(0, 40);
const passFor = (key, bookId, round, hash) => `${hash}.${sign(key, bookId, round, hash)}`;

/** The hash of the address this pass was made for, or "" when it isn't one of ours for this launch. Pure. */
function passHolder(pass, { key, bookId, round }) {
  const [, hash, given] = PASS.exec(String(pass || "")) || [];
  if (!hash || !key) return "";
  return crypto.timingSafeEqual(Buffer.from(sign(key, bookId, round, hash)), Buffer.from(given)) ? hash : "";
}

/** The guest a pass or a signed-in address belongs to, while early access is open: { id, hash, guest } or null. */
async function findGuest(db, { key, bookId, book, pass, hash: signedIn = "" }) {
  const early = earlyAccessOf(book);
  if (!early || !ID.test(bookId)) return null;
  const hash = passHolder(pass, { key, bookId, round: early.round }) || signedIn;
  if (!hash) return null;
  const snap = await db.collection(GUESTS).doc(guestId(bookId, hash)).get();
  const guest = snap.exists ? snap.data() : null;
  return guest && guest.round === early.round ? { id: snap.id, hash, guest } : null;
}

/**
 * May this line buy a product that isn't on sale yet? { guest } when it may, { message, code } when the pass is real but
 * can't be used like this, or null (no early access here: the product is simply not for sale).
 */
async function checkLine(db, { key, bookId, book, pass, email, pieces, optOutId, now = Date.now() }) {
  if (!pass || !earlyAccessOpen(book, now)) return null;
  const found = await findGuest(db, { key: await key(), bookId, book, pass });
  if (!found) return null;
  const title = book.title || "this";
  if (optOutId(email) !== found.hash) return { code: "early_email", message: `Early access to "${title}" belongs to the address your invitation went to. Use that email address at checkout.` };
  const { max } = earlyAccessOf(book);
  if (max && pieces > max) return { code: "early_limit", message: `You can buy up to ${max} of "${title}" before everyone else. Please lower the number in your bag.` };
  return { guest: found.id };
}

/** An order that really bought: paid, or placed to be paid by hand. A refunded, cancelled or abandoned one frees its pieces. Pure. */
function orderCounts(order) {
  if (!order || order.isTest === true) return false;
  const status = String(order.status || ""), paid = String(order.paymentStatus || "");
  return !["cancelled", "refunded"].includes(status) && ["paid", "pending", "partially_refunded"].includes(paid);
}

/** What a guest's record keeps: every order that counts, and the latest few that may still be paid. Pure. */
function keptOrders(orders, counted, latest = 10) {
  const ids = Object.keys(orders || {});
  const open = ids.filter((id) => !counted.has(id)).slice(-latest);
  return Object.fromEntries(ids.filter((id) => counted.has(id) || open.includes(id)).map((id) => [id, orders[id]]));
}

// ---------------------------------------------------------------- the owner's side

/** { on, who, groupId, first, minutes, keep, max } as the page may save it, or a plain sentence saying what's missing. Pure. */
function cleanPlan(body, book, now) {
  if (!stillComingSoon(book, now)) return "This is on sale already, so there is no early access to set.";
  if (launchTimeOf(book) === null) return "Add the launch date first. Early access opens before it.";
  const who = WHO.includes(body.who) ? body.who : "best";
  const minutes = whole(body.minutes, MAX_MINUTES);
  if (!minutes) return "Choose how early it opens.";
  if (who === "group" && !String(body.groupId || "").trim()) return "Pick a group of customers.";
  const first = whole(body.first, MAX_GUESTS);
  if (who === "first" && !first) return "Choose how many people get in.";
  return { who, groupId: who === "group" ? String(body.groupId).slice(0, 40) : "", first: who === "first" ? first : 0, minutes, keep: whole(body.keep, 1e6), max: whole(body.max, 99) };
}

/** Pieces in stock, over every size, or null when the shop doesn't count them. Pure. */
function piecesOf(book) {
  if (!book || book.trackInventory !== true || book.allowBackorder === true) return null;
  const sizes = Array.isArray(book.variants) ? book.variants : [];
  return sizes.length ? sizes.reduce((n, v) => n + (v.notMade === true ? 0 : Math.max(0, Number(v.stock ?? v.stockLevel) || 0)), 0) : Math.max(0, Number(book.stockLevel) || 0);
}

/**
 * deps: { db, optOutId, groups: newsletterGroups(), reachable() -> Set of addresses the shop may write to, optedOut() -> Set
 * of hashes, waiting(bookId) -> [{ email, joinedAt }] newest first, address() -> the shop's postal address, or "" }
 */
function earlyDesk({ db, optOutId, groups, reachable, optedOut, waiting, address = async () => "-", now = Date.now }) {
  /** Everyone this choice lets in now: [{ email, name, mail }]. Someone who joined this list asked to be written to about it. */
  async function peopleFor({ who, groupId, first }, bookId) {
    const list = await waiting(bookId);
    if (who === "list" || who === "first") {
      const oldest = [...list].reverse();
      return (who === "first" ? oldest.slice(0, first) : oldest).slice(0, MAX_GUESTS).map((p) => ({ email: p.email, name: "", mail: true }));
    }
    const group = who === "best" ? { id: "best", name: "Best customers", ...cleanFilters({ seg: "vip" }) } : (await groups.saved()).find((g) => g.id === groupId);
    if (!group) return [];
    const [may, out] = await Promise.all([reachable(), optedOut()]);
    const joined = new Set(list.map((p) => p.email));
    const [found] = await groups.membersOf([group], { mayReach: (email) => may.has(email) || joined.has(email), optedOut: out });
    return found.people.filter((p) => /^[^\s@]+@[^\s@]+$/.test(p.email)).slice(0, MAX_GUESTS)
      .map((p) => ({ email: lower(p.email), name: p.name, mail: joined.has(lower(p.email)) || (p.on && !out.has(optOutId(p.email))) }));
  }
  const counted = (people) => {
    const mailed = people.filter((p) => p.mail);
    return { mailed: mailed.length, others: people.length - mailed.length, names: mailed.slice(0, 5).map((p) => p.name || p.email) };
  };

  /** What one launch's page shows: the choice as saved, who it lets in, and the pieces there are. */
  async function show(bookId, book, record) {
    const early = earlyAccessOf(book), plan = record?.plan || null;
    const same = early && plan?.round === early.round;
    return {
      on: !!early, who: plan?.who || "best", groupId: plan?.groupId || "", first: plan?.first || 50,
      minutes: early?.minutes || plan?.minutes || 1440, keep: early?.keep ?? plan?.keep ?? Math.floor((piecesOf(book) || 0) / 3 / 5) * 5, max: early?.max ?? plan?.max ?? 2,
      opened: !!(same && plan.openedAt), pieces: piecesOf(book),
      groups: (await groups.saved()).map((g) => ({ id: g.id, name: g.name })),
      reach: same && plan.openedAt ? plan.expected : counted(await peopleFor({ who: plan?.who || "best", groupId: plan?.groupId, first: plan?.first || 50 }, bookId)),
    };
  }

  async function save(bookId, body) {
    const bookRef = db.collection("books").doc(bookId), planRef = db.collection(PLANS).doc(bookId);
    const [bookSnap, planSnap] = await Promise.all([bookRef.get(), planRef.get()]);
    if (!bookSnap.exists) return { error: "This product isn't in your shop any more." };
    const book = bookSnap.data(), before = planSnap.exists ? planSnap.data().plan : null;
    if (body.on !== true) {
      const batch = db.batch();
      batch.update(bookRef, { early: null });
      // A new launch of the same product starts from nothing; switching it off keeps the choices.
      if (body.reset === true && before) batch.set(planRef, { plan: null }, { merge: true });
      await batch.commit();
      return { saved: true };
    }
    const wanted = cleanPlan(body, book, now());
    if (typeof wanted === "string") return { error: wanted };
    if (!(await address())) return { error: "Add your shop's address in Settings, General first. An email like this has to show it." };
    // Once people have their links, who gets in is settled: only the numbers can still change.
    const opened = !!before?.openedAt;
    const choice = opened ? { ...wanted, who: before.who, groupId: before.groupId, first: before.first } : wanted;
    const round = before?.round || crypto.randomBytes(9).toString("hex");
    const expected = opened ? before.expected : counted(await peopleFor(choice, bookId));
    const batch = db.batch();
    batch.update(bookRef, { early: { round, minutes: choice.minutes, keep: choice.keep, max: choice.max } });
    batch.set(planRef, { bookId, plan: { ...choice, round, expected, openedAt: before?.openedAt || "" } }, { merge: true });
    await batch.commit();
    return { saved: true };
  }

  /** Writes the guest list for every early access about to open. Safe to run twice: a person already on it is left as is. */
  async function open(coming) {
    const at = now();
    let opened = 0;
    for (const doc of coming) {
      const book = doc.data(), early = earlyAccessOf(book);
      if (!early || !stillComingSoon(book, at) || early.at - READY_MS > at || (book.status && book.status !== "published")) continue;
      const planRef = db.collection(PLANS).doc(doc.id);
      const plan = (await planRef.get()).data()?.plan;
      if (!plan || plan.round !== early.round || plan.openedAt) continue;
      const people = await peopleFor(plan, doc.id);
      const there = await db.collection(GUESTS).where("bookId", "==", doc.id).limit(MAX_GUESTS * 2).get();
      const known = new Set(there.docs.filter((d) => d.data().round === early.round).map((d) => d.id));
      const fresh = people.map((p) => ({ ...p, id: guestId(doc.id, optOutId(p.email)) })).filter((p) => !known.has(p.id));
      for (let i = 0; i < fresh.length; i += 400) {
        const batch = db.batch();
        for (const p of fresh.slice(i, i + 400)) {
          batch.set(db.collection(GUESTS).doc(p.id), { bookId: doc.id, round: early.round, email: p.email, name: String(p.name || "").slice(0, 120), mail: p.mail ? "waiting" : "none", orders: {} });
        }
        await batch.commit();
      }
      await planRef.set({ plan: { ...plan, expected: counted(people), openedAt: new Date(at).toISOString() } }, { merge: true });
      opened += 1;
    }
    return opened;
  }

  /**
   * "You're in early", to everyone whose early access is open and who hasn't had it. Claimed on the guest first, so nobody is
   * written to twice; past the hour's allowance the rest wait for the next run. mail: { enabled, claim(), send(guest, book) }
   */
  async function invite(coming, { enabled, claim, send, deadline }) {
    let sent = 0;
    for (const doc of coming) {
      const book = doc.data(), early = earlyAccessOf(book);
      if (!early || !earlyAccessOpen(book, now())) continue;
      const rows = await db.collection(GUESTS).where("bookId", "==", doc.id).where("mail", "in", ["waiting", "sending"]).limit(400).get();
      for (const row of rows.docs) {
        if (now() >= deadline) return sent;
        if (row.data().round !== early.round) continue;
        const mine = await db.runTransaction(async (tx) => {
          const cur = await tx.get(row.ref), g = cur.exists ? cur.data() : null;
          if (!g || !(g.mail === "waiting" || (g.mail === "sending" && Date.parse(g.mailAt || 0) < now() - STUCK_MS))) return false;
          tx.update(row.ref, { mail: enabled ? "sending" : "off", mailAt: new Date(now()).toISOString() });
          return enabled;
        });
        if (!mine) continue;
        if (!(await claim())) { await row.ref.update({ mail: "waiting" }); return sent; }
        try { await send(row.data(), book, doc.id, early.round); } catch (err) {
          if (!err?.queued) { console.error("Early access email failed:", err.message); await row.ref.update({ mail: "waiting" }); continue; }
        }
        await row.ref.update({ mail: "sent" });
        sent += 1;
      }
    }
    return sent;
  }

  return { peopleFor, counted, show, save, open, invite };
}

/** The addresses that already bought early, so launch day doesn't tell them what they have. */
async function earlyBuyers(db, bookId, round) {
  if (!round) return new Set();
  const snap = await db.collection(GUESTS).where("bookId", "==", bookId).limit(MAX_GUESTS).get();
  const guests = snap.docs.map((d) => d.data()).filter((g) => g.round === round && Object.keys(g.orders || {}).length);
  const ids = [...new Set(guests.flatMap((g) => Object.keys(g.orders)))];
  const bought = new Set();
  for (let i = 0; i < ids.length; i += 300) {
    for (const o of await db.getAll(...ids.slice(i, i + 300).map((id) => db.collection("orders").doc(id)))) if (o.exists && orderCounts(o.data())) bought.add(o.id);
  }
  return new Set(guests.filter((g) => Object.keys(g.orders).some((id) => bought.has(id))).map((g) => lower(g.email)));
}

/** "m…@example.com": enough to recognise your own address, nothing for anyone the link was passed to. Pure. */
const hintOf = (email) => { const [name, host] = lower(email).split("@"); return host ? `${name[0]}…@${host}` : ""; };

/**
 * The product page asks: is this visitor in early? With the link's pass, or a signed-in address.
 * { early: false } or { early: true, pass, name, email (a hint), max, bought }. deps: { db, key(), identityOf(req), allowed(req), optOutId }
 */
function earlyAction({ db, key, identityOf, allowed, optOutId }) {
  return async function launchEarly(req, res) {
    if (!(await allowed(req))) return res.status(429).json({ error: "too_many" });
    try {
      if (!(await shopHas(db, "launches"))) return res.status(200).json({ early: false });
      const bookId = String(req.body?.bookId || "");
      const snap = ID.test(bookId) ? await db.collection("books").doc(bookId).get() : null;
      const book = snap?.exists ? snap.data() : null;
      if (!book || (book.status && book.status !== "published") || !earlyAccessOpen(book)) return res.status(200).json({ early: false });
      const pass = typeof req.body.pass === "string" ? req.body.pass : "";
      const signing = await key();
      let found = pass ? await findGuest(db, { key: signing, bookId, book, pass }) : null;
      if (!found) {
        const who = await identityOf(req);
        if (who?.email && who.email_verified === true) found = await findGuest(db, { key: signing, bookId, book, hash: optOutId(who.email) });
      }
      if (!found) return res.status(200).json({ early: false });
      const { max, round } = earlyAccessOf(book), orders = Object.entries(found.guest.orders || {});
      const docs = orders.length ? await db.getAll(...orders.map(([id]) => db.collection("orders").doc(id))) : [];
      const bought = docs.reduce((n, d) => n + (d.exists && orderCounts(d.data()) ? Number(found.guest.orders[d.id]) || 0 : 0), 0);
      return res.status(200).json({ early: true, pass: passFor(signing, bookId, round, found.hash), name: String(found.guest.name || "").trim().split(/\s+/)[0] || "", email: hintOf(found.guest.email), max, bought });
    } catch (err) {
      console.error("launchEarly failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  };
}

module.exports = {
  GUESTS, LAUNCH_EARLY_TEMPLATE, checkLine, cleanPlan, earlyAction, earlyBuyers, earlyDesk, findGuest, guestId, hintOf, keptOrders, orderCounts, passFor, passHolder, piecesOf,
};
