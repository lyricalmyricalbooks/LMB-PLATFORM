// "Not right?" under an answer in the helper's chat: the owner tells Colophon the helper got something wrong, so the
// mistake can become one of the questions it is tested on (scripts/askTasks.mjs). Customer details are taken out here,
// before anything leaves the shop: names from the shop's own orders, bookings, customers and messages, then emails,
// phone numbers, links, street addresses, post codes and long numbers. If those names can't be read, nothing is sent.
//
//   createShopMisses({ db, send }) -> { report({ asked, said, want }) }   (send: shopHelper.miss)
"use strict";
const { Refused } = require("./shopActions");
const LONGEST = 600;
const READ = 500;
const WHERE = ["orders", "bookings", "customers", "contactMessages"];
const ADDRESS = ["street", "road", "avenue", "lane", "drive", "boulevard", "court", "place", "crescent", "terrace", "way", "st", "rd", "ave", "ln", "dr", "blvd", "cres", "rue"].join("|");
const PATTERNS = [
  [/[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+/g, "[email]"],
  [/\b(?:https?:\/\/|www\.)\S+/gi, "[link]"],
  [new RegExp(`\\b\\d{1,6}[a-z]?,?\\s+(?:rue\\s+)?(?:[\\p{L}'’.-]+\\s+){0,4}?(?:${ADDRESS})\\b\\.?`, "giu"), "[address]"],
  [/\b[a-z]\d[a-z][ -]?\d[a-z]\d\b/gi, "[post code]"],
  [/\+?\(?\d{1,4}\)?(?:[ .-]\(?\d{2,4}\)?){1,4}[ .-]\d{2,4}(?!\d)/g, (found) => { const n = found.replace(/\D/g, "").length; return n < 9 ? found : n > 13 ? "[number]" : "[phone]"; }],
  [/\d{3}[ .-]\d{4}(?!\d)/g, "[phone]"],
  [/\d(?:[ -]?\d){7,}/g, "[number]"],
  [/\b\d{5,}\b/g, "[number]"],
];
// Dates look like phone numbers to the patterns, and a test needs them.
const DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
const quoted = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The words without anyone in them. Pure. */
function cleanWords(words, people = []) {
  let text = String(words || "").replace(/\s+/g, " ").trim();
  const dates = [];
  text = text.replace(DATE, (d) => `\u0001${String.fromCharCode(0xe000 + dates.push(d) - 1)}\u0001`);
  for (const [pattern, instead] of PATTERNS) text = text.replace(pattern, instead);
  // Whole names first, then each part of one ("Maria", "O'Neil"), whatever the capitals.
  const names = [...new Set(people.flatMap((name) => [name, ...name.split(/\s+/)]).map((n) => n.trim()).filter((n) => n.length > 1 && /\p{L}{2}/u.test(n)))].sort((a, b) => b.length - a.length);
  if (names.length) text = text.replace(new RegExp(`(?<![\\p{L}\\p{N}\\[])(?:${names.map(quoted).join("|")})(?![\\p{L}\\p{N}\\]])`, "giu"), "[name]");
  text = text.replace(/\u0001(.)\u0001/gu, (_, at) => dates[at.charCodeAt(0) - 0xe000]);
  return text.slice(0, LONGEST);
}

const namesIn = (r) => [r.name, r.customerName, r.customer?.name, r.customer?.address?.name, r.shippingAddress?.name, r.gift?.recipientName].filter((n) => typeof n === "string" && n.trim());

function createShopMisses({ db, send }) {
  async function report({ asked, said, want } = {}) {
    if (![asked, said, want].every((v) => v === undefined || typeof v === "string") || !String(asked || "").trim()) throw new Refused("Ask the helper something first, then tell us what was wrong.");
    const snaps = await Promise.all(WHERE.map((name) => (name === "customers" ? db.collection(name) : db.collection(name).orderBy("createdAt", "desc")).limit(READ).get()));
    const people = snaps.flatMap((snap) => snap.docs.flatMap((d) => namesIn(d.data())));
    const answer = await send({ asked: cleanWords(asked, people), said: cleanWords(said, people), want: cleanWords(want, people) });
    if (answer.failed) throw new Refused(answer.message);
    return { sent: true };
  }
  return { report };
}

module.exports = { createShopMisses, cleanWords };
