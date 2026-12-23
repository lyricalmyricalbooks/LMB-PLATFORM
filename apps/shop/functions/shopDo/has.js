// Which optional parts this shop has switched on: bookings (or classes, which run on them) and the ways to sell. What
// the helper offers and reads for a part it doesn't have is left out (index.js `needs`).
"use strict";
const { waysAllowed, waysOn } = require("../shared/waysToSell");
const WAYS = ["events", "rentals", "giving", "memberships"];

async function hasFor(db) {
  const read = async (collection, id) => {
    const snap = await db.collection(collection).doc(id).get().catch(() => null);
    return snap?.exists === true ? snap.data() : null;
  };
  const [features, start] = await Promise.all([read("platform", "features"), read("firstWeek", "start")]);
  const on = waysOn(features, start);
  // `off`: what the owner could switch on. The helper says so instead of trying something near it.
  return { off: waysAllowed(features).filter((way) => !on.includes(way)), bookings: features?.bookings === true || on.includes("classes"), ...Object.fromEntries(WAYS.map((way) => [way, on.includes(way)])) };
}
const EVERYTHING = Object.fromEntries(["bookings", ...WAYS].map((k) => [k, true]));
module.exports = { hasFor, EVERYTHING };
