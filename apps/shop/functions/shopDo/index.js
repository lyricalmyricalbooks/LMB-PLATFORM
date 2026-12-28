// Everything the helper can do beyond prices, words, stock, sales and codes (shopActions.js), one file per part of the
// shop. An area gives `actions` and, where something new is made, `makes`.
//
//   actions[name] = { kind, ai?, needs?, together?, plan(ctx, request), summary(plan, request) }
//     kind     who may say yes to it (shopApprovals.js KINDS)
//     ai       what the AI is told: its details, then what it does. Left out: only the admin's own pages ask for it.
//     inside   its card names a customer, so only the shop's own helper has it, never the owner's outside AI
//     pick     the owner may say yes to some of its lines and reword others (each line has a `key`)
//     needs    a part of the shop it needs ("bookings"), else it isn't offered
//     plan     answers { lines } or { lines: [], make }, or refuses. Never writes.
//   makes[type] = { collection, log, document(make, { at, id, slug, read }), undo }
//   opens[name] = { ai, kind?, needs?, plan(ctx, request) } for what a person has to finish: { tab, title, button, rows, prefill }
//                With `finish: { run, args }` the card can do it there: the owner's own yes runs the admin's own function
//                in the owner's browser (admin/helper/finish.ts), one at a time. The helper never holds that power itself.
//                `also` in it: other kinds this one needs a yes for too, like "refund" when money goes back.
//                or { run } for a job the page does itself. It changes nothing.
//   facts(ctx)   what the AI is told about this part, by name; productFacts(book) the same for one product.
//     undo     "remove" (only while it is exactly as made), or (data) -> { patch } or { left: why }
"use strict";
const { EVERYTHING, missing } = require("./has");
const { areas: extras } = require("./extras");
// Each part, and what the AI is told it is for when it picks where to look (shopAsk.js pickParts). Only the parts it
// picks are spelled out to it, so the helper can learn more without every question costing more.
const PARTS = [
  { part: "products", about: "collections, tags, limits, what goes together, launch days, copies, sizes and colours, photos, a product's details (category, weight, codes, cost and so on), publishing one, archiving or hiding one, telling people who saved or bought it; shop filters; prices in another country", areas: [require("./products"), require("./productMoves"), extras.products] },
  { part: "posts", about: "blog posts; newsletters to write, send or plan; deleting a product, a collection or a post", areas: [require("./content")] },
  { part: "orders", about: "one order: show it, notes, refunds, sending, tracking, marking paid, cancelling, holding, putting away, pick-ups, local deliveries, pre-orders, sending an email again, returns; changing what is in a paid order; repeat deliveries", areas: [require("./orders"), require("./orderMoves"), extras.orders] },
  { part: "reviews", about: "product reviews, and messages from customers", areas: [require("./reviews")] },
  { part: "customers", about: "who they are: best, new, quiet, who bought what; groups; one customer: notes, tags, the newsletter list, their data; points, birthday treats, trade prices", areas: [require("./customers"), extras.customers] },
  { part: "bookings", about: "the calendar and appointments: booking someone in, moving, cancelling, checking in, missed ones, fees; services and weekly classes, opening hours, days off, holidays, time kept free, the team and their shifts, booking rules, the waiting list, packs, loyalty points, texts to clients, away replies", areas: [require("./bookings"), require("./bookingMoves"), require("./bookingSetup")] },
  { part: "events", about: "events people buy tickets for: adding, changing, calling off; one guest's tickets", areas: [require("./events")] },
  { part: "rentals", about: "things the shop rents out, what is out or late, repairs; one rental: handing over, taking back, cancelling, fees", areas: [require("./rentals")] },
  { part: "donations", about: "donations, fundraisers, updates to givers, thank-yous, monthly gifts, tips at the checkout", areas: [require("./giving")] },
  { part: "members", about: "memberships people join, their perks, ending one, posts only members see", areas: [require("./memberships")] },
  { part: "marketing", about: "offers and codes: making, changing, stopping, deleting; social posts; stopping or carrying on a newsletter; tell a friend; emails that bring people back; photos in reviews; AI tools reading the shop; the newsletter's welcome code; short links for posters; notes on a day; link page", areas: [require("./marketing"), extras.marketing, require("./linkPage")] },
  { part: "gift cards", about: "selling them; making, sending, topping up, switching off one; store credit", areas: [require("./giftCards")] },
  { part: "website", about: "the home page, its words, sections, colours, the announcement line at the top, new pages, sending an old web address to a new page", areas: [require("./website"), require("./redirects"), require("./search")] },
  { part: "stock", about: "copies in the stockroom: what is on hand and where, copies that came in, places, sales made in person or elsewhere, taking one back, ordering from suppliers and their deliveries", areas: [require("./stockroom")] },
  { part: "stockists", about: "shops that sell for the owner (stockists, consignment): what they hold, sold, sent back and owe; invoices, reminders, quotes, repeating invoices", areas: [require("./stockists")] },
  { part: "money", about: "the books: what the shop paid for, bills to pay, repeating costs, trips and drives, sales tax returns, royalties, shares of a sale, closing a month, and any question about profit, spending, cash, what is owed or what the stock is worth", areas: [require("./money")] },
  { part: "shipping", about: "shipping prices and where to, free shipping, the carrier's prices, picking up, own deliveries, how long shoppers can return things", areas: [require("./delivery")] },
  { part: "tax", about: "the sales tax the checkout charges and its rates, import tax for buyers abroad (not tax returns)", areas: [require("./taxes")] },
  { part: "emails", about: "the emails the shop sends by itself: which, when, their words, who they are from; the ones the owner gets", areas: [require("./emails")] },
  { part: "downloads", about: "any list or report as a spreadsheet; the tax pack", areas: [require("./downloads")] },
  { part: "settings", about: "shop details, policies, social accounts, opening or pausing the shop, what is left, checkout limits, counting the stock, what is running low to reorder, visitors, switching a way to sell or an extra feature on; checkout questions; rules (when this happens, do that); opening any page", areas: [require("./settings"), require("./ways"), extras.settings] },
];
const AREAS = PARTS.flatMap(({ areas }) => areas);

const actions = Object.assign({}, ...AREAS.map((area) => area.actions));
const makes = Object.assign({}, ...AREAS.map((area) => area.makes || {}));
const opens = Object.assign({}, ...AREAS.map((area) => area.opens || {}));
const offered = (has = {}) => Object.entries({ ...actions, ...opens }).filter(([name, a]) => a.ai && !missing(has, name, a.needs));

const NAMES = offered(EVERYTHING).map(([name]) => name);
/** Every area's facts. One that can't be read is left out: the rest can still be answered. */
const factsFor = async (ctx, has = {}) => Object.assign({}, ...await Promise.all(AREAS.filter((area) => area.facts && (!area.needs || has[area.needs]))
  .map((area) => area.facts(ctx).catch((error) => { console.error("The helper could not read part of the shop", error); return {}; }))));
const productFacts = (book) => Object.assign({}, ...AREAS.map((area) => area.productFacts?.(book) || {}));

/** What the AI is told it can do with "do", for a shop with these parts. */
const partOf = Object.fromEntries(PARTS.flatMap(({ part, areas }) => areas.flatMap((area) => Object.keys({ ...area.actions, ...(area.opens || {}) }).map((name) => [name, part]))));
/** Only for these parts; without a list, everything. */
const doRules = (has, parts) => offered(has).filter(([name]) => !parts || parts.includes(partOf[name])).map(([name, a]) => `- "${name}": ${a.ai}.`).join("\n");

/** The same as data, for the owner's own AI: only what waits for a yes, not the pages a person finishes. */
const canDo = (has) => offered(has).filter(([name, a]) => Object.hasOwn(actions, name) && !a.inside).map(([action, a]) => ({ action, details: a.ai }));

module.exports = { actions, makes, opens, NAMES, PARTS: PARTS.map(({ part, about }) => ({ part, about })), partsFor: (has) => PARTS.filter(({ part }) => offered(has).some(([name]) => partOf[name] === part)).map(({ part, about }) => ({ part, about })),
  // Only what this shop has: a name it could pick but not use spoiled a whole plan (23 December 2026).
  namesIn: (parts, has = EVERYTHING) => offered(has).map(([name]) => name).filter((name) => !parts || parts.includes(partOf[name])), doRules, canDo, factsFor, productFacts };
