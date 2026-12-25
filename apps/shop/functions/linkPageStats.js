// The link page (/links, Marketing › Links): how many people opened it, from where, what they tapped, and the bookings and
// tickets that came of it. Plain counts by the shop's own day, nothing about who.
//
//   linkPageStats/{YYYY-MM-DD}   { visits, taps, cards: { <card id>: taps }, places: { <place>: visits } }, written only here
//   bookings/*, eventOrders/*    carry `linkTap: { card, place }` and `linkAt` when they came from a card (bookings.js, events.js)
//
// Product orders are the shop's own records, which the admin already has: admin/linkPageResults.ts adds those.
// The rules (places, card names) are shared/linkPage.js.
"use strict";
const { LINK_PLACES, LINK_RESULT_DAYS, cleanLinkPage, isLinkCardId, isOlderCardId, linkPlace } = require("./shared/linkPage");
const { shopCalendarDay } = require("./shared/shopTimeZone");

const PUBLIC_LINK_PAGE_ACTIONS = Object.freeze(["linkPageHit"]);
const DAY = 86_400_000;
const MAX_READ = 2000;
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|externalhit|facebookcatalog|embedly|headless|lighthouse|monitor|curl|wget|python/i;

/** A booking the shop has: not called off, still waiting for its yes, or held for a card page nobody finished. */
const bookingCounts = (b) => ["confirmed", "completed"].includes(b.status) && b.cardMode !== "test";
const ticketCounts = (o) => o.status === "paid" && o.mode !== "test";
const minor = (v) => Math.max(0, Math.round(Number(v) || 0));

/** Bookings and tickets by card and by place. Pure. */
function linkSales(bookings, tickets) {
  const cards = {}, places = {};
  let count = 0, soldMinor = 0;
  const add = (tap, worth) => {
    const card = isLinkCardId(tap?.card) ? tap.card : "", place = Object.hasOwn(LINK_PLACES, tap?.place) ? tap.place : "direct";
    if (!card) return;
    for (const [group, key] of [[cards, card], [places, place]]) { group[key] ??= { count: 0, soldMinor: 0 }; group[key].count += 1; group[key].soldMinor += worth; }
    count += 1; soldMinor += worth;
  };
  // A run of visits booked at once is one booking to the owner's eye, worth all its visits.
  for (const b of bookings) if (bookingCounts(b)) add(b.linkTap, minor(b.priceMinor));
  for (const o of tickets) if (ticketCounts(o)) add(o.linkTap, Math.max(0, minor(o.chargedMinor) - minor(o.refundedMinor)));
  return { count, soldMinor, cards, places };
}

function linkPageStats({ db, requireAdmin, hitLimit, LIMITS, zone, increment, now = () => Date.now(), log = console }) {
  const days = () => db.collection("linkPageStats");
  async function handlePublic(req, res) {
    const action = req.body?.action;
    res.set("Cache-Control", "private, no-store");
    const done = (counted) => res.status(200).json({ ok: true, counted });
    if (action === "linkPageHit") {
      const agent = String(req.get?.("user-agent") || req.headers?.["user-agent"] || "");
      const kind = req.body?.kind, card = req.body?.card;
      if (ROBOT.test(agent) || !(kind === "visit" || (kind === "tap" && isLinkCardId(card)))) return done(false);
      if (!(await hitLimit(db, "linkPage", req, LIMITS.linkPage))) return done(false);
      try {
        if (kind === "tap") {
          // Only cards that are on the page, so nobody can fill the record with made-up names.
          const saved = (await db.collection("settings").doc("website").get()).data()?.linkPage;
          if (saved ? !cleanLinkPage(saved).cards.some((c) => c.id === card) : !isOlderCardId(card)) return done(false);
        }
        const day = shopCalendarDay(now(), zone());
        await days().doc(day).set({ day, ...(kind === "visit" ? { visits: increment(1), places: { [linkPlace(req.body?.place)]: increment(1) } } : { taps: increment(1), cards: { [card]: increment(1) } }) }, { merge: true });
        return done(true);
      } catch (error) {
        log.error?.(`a link page ${kind} wasn't counted: ${error?.message || error}`);
        return done(false);
      }
    }
    return res.status(400).json({ error: "Unknown request." });
  }
  async function handleAdmin(req, res) {
    if (!(await requireAdmin(req, res))) return;
    try {
      const nowMs = now();
      const first = shopCalendarDay(nowMs - (LINK_RESULT_DAYS - 1) * DAY, zone());
      // The first day's own midnight falls inside the day before in UTC, so ask from there and keep the days that count.
      const since = new Date(nowMs - LINK_RESULT_DAYS * DAY).toISOString();
      const [counts, bookings, tickets] = await Promise.all([
        days().where("day", ">=", first).limit(LINK_RESULT_DAYS + 2).get(),
        db.collection("bookings").where("linkAt", ">=", since).limit(MAX_READ).get(),
        db.collection("eventOrders").where("linkAt", ">=", since).limit(MAX_READ).get(),
      ]);
      const inside = (snap) => snap.docs.map((d) => d.data()).filter((d) => shopCalendarDay(Date.parse(d.linkAt), zone()) >= first);
      return res.status(200).json({
        ok: true, first,
        days: counts.docs.map((d) => d.data()).map(({ day, visits = 0, taps = 0, cards = {}, places = {} }) => ({ day, visits, taps, cards, places })),
        sales: linkSales(inside(bookings), inside(tickets)),
      });
    } catch (error) {
      log.error?.("linkPageAdmin: couldn't read the results:", error?.message || error);
      return res.status(500).json({ error: "These numbers couldn't be loaded. Please try again." });
    }
  }
  return { handlePublic, handleAdmin };
}

module.exports = { linkPageStats, linkSales, PUBLIC_LINK_PAGE_ACTIONS };
