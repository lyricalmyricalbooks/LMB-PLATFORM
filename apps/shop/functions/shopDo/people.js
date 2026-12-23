// Finding the one record the owner means by who it is for, without ever saying who to the AI: what comes back in words
// is a day, a time or a count, never a name or an address. A name is used only as the owner typed it.
"use strict";
const { dayOf } = require("../shared/bookingTimes");
const { shopTimeZone } = require("../shared/shopTimeZone");
const { refuse, dayWords, listed } = require("./common");

const lower = (value) => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** An address as the owner typed it, or "". */
function emailOf(value) {
  const to = lower(value);
  if (to && !EMAIL.test(to)) refuse("That email address doesn't look right.");
  return to;
}
/** Their whole name or address wins; only when nobody has it does a first or last name count. */
function theirs(rows, said, who) {
  const want = lower(said);
  if (!want) return rows;
  const exact = rows.filter((r) => { const { name, email } = who(r); return lower(email) === want || lower(name) === want; });
  return exact.length ? exact : rows.filter((r) => lower(who(r).name).split(" ").includes(want));
}
const onDay = (at) => dayOf(typeof at === "number" ? at : Date.parse(at), shopTimeZone());
const clockOf = (at) => new Date(at).toLocaleTimeString("en-GB", { timeZone: shopTimeZone(), hour: "2-digit", minute: "2-digit" });
const whenOf = (at) => `${dayWords(onDay(at))} at ${clockOf(at)}`;
/** Just one, or words that help the owner say which. */
function onlyOne(rows, { none, many = "There's more than one like that.", when }) {
  if (!rows.length) refuse(none);
  if (rows.length > 1) refuse(when ? `${many} Say which: ${listed(rows.map((r) => when(r)), 4)}.` : many);
  return rows[0];
}
/** Everyone the shop keeps a note about, the clients brought over from an old shop included: they may not have ordered or booked here yet. */
const kept = async (ctx) => (await ctx.get(ctx.db.collection("customerNotes").limit(3000))).docs.map((d) => d.data()).filter((n) => lower(n.email) && lower(n.name)).map((n) => ({ email: lower(n.email), name: String(n.name).trim().slice(0, 120) }));
const minor = (value) => Math.round(value * 100);
const dollars = (value) => `$${((Number(value) || 0) / 100).toFixed(2)}`;
module.exports = { kept, lower, emailOf, theirs, onDay, clockOf, whenOf, onlyOne, minor, dollars };
