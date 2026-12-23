// Everything the helper can do beyond prices, words, stock, sales and codes (shopActions.js), one file per part of the
// shop. An area gives `actions` and, where something new is made, `makes`.
//
//   actions[name] = { kind, ai?, needs?, together?, plan(ctx, request), summary(plan, request) }
//     kind     who may say yes to it (shopApprovals.js KINDS)
//     ai       what the AI is told: its details, then what it does. Left out: only the admin's own pages ask for it.
//     inside   its card names a customer, so only the shop's own helper has it, never the owner's outside AI
//     needs    a part of the shop it needs ("bookings"), else it isn't offered
//     plan     answers { lines } or { lines: [], make }, or refuses. Never writes.
//   makes[type] = { collection, log, document(make, { at, id, slug, read }), undo }
//   opens[name] = { ai, kind?, needs?, plan(ctx, request) } for what a person has to finish: { tab, title, button, rows, prefill }
//                With `finish: { run, args }` the card can do it there: the owner's own yes runs the admin's own function
//                in the owner's browser (admin/helper/finish.ts), one at a time. The helper never holds that power itself.
//                or { run } for a job the page does itself. It changes nothing.
//   facts(ctx)   what the AI is told about this part, by name; productFacts(book) the same for one product.
//     undo     "remove" (only while it is exactly as made), or (data) -> { patch } or { left: why }
"use strict";
// Each part, and what the AI is told it is for when it picks where to look (shopAsk.js pickParts). Only the parts it
// picks are spelled out to it, so the helper can learn more without every question costing more.
const PARTS = [
  { part: "products", about: "collections, tags, limits, what goes together, launch days, copies, sizes and colours, photos, a product's details (category, weight, codes, cost and so on), publishing one, archiving or hiding one, telling people who saved or bought it", areas: [require("./products"), require("./productMoves")] },
  { part: "posts", about: "blog posts; newsletters to write, send or plan; deleting a product, a collection or a post", areas: [require("./content")] },
  { part: "orders", about: "one order: notes, refunds, sending, tracking, marking paid, cancelling, holding, putting away, pick-ups, local deliveries, pre-orders, sending an email again, returns", areas: [require("./orders"), require("./orderMoves")] },
  { part: "reviews", about: "product reviews, and messages from customers", areas: [require("./reviews")] },
  { part: "customers", about: "groups of customers; one customer: notes, tags, the newsletter list, downloading or deleting their details", areas: [require("./customers")] },
  { part: "bookings", about: "the calendar, appointments, services, opening hours, days off, away replies", areas: [require("./bookings")] },
  { part: "marketing", about: "offers and codes: making, changing, stopping, deleting; social posts; stopping or carrying on a newsletter; tell a friend; emails that bring people back; photos in reviews; AI tools reading the shop", areas: [require("./marketing")] },
  { part: "gift cards", about: "making, sending, topping up, switching off gift cards; store credit for a customer", areas: [require("./giftCards")] },
  { part: "website", about: "the home page, its words, sections, colours, the announcement line at the top, new pages, sending an old web address to a new page", areas: [require("./website"), require("./redirects")] },
  { part: "settings", about: "shop details and policies, writing down what the shop paid for, reordering and counting stock, opening any page of the admin", areas: [require("./settings")] },
];
const AREAS = PARTS.flatMap(({ areas }) => areas);

const actions = Object.assign({}, ...AREAS.map((area) => area.actions));
const makes = Object.assign({}, ...AREAS.map((area) => area.makes || {}));
const opens = Object.assign({}, ...AREAS.map((area) => area.opens || {}));
const offered = (has = {}) => Object.entries({ ...actions, ...opens }).filter(([, a]) => a.ai && (!a.needs || has[a.needs]));

const NAMES = offered({ bookings: true }).map(([name]) => name);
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

module.exports = { actions, makes, opens, NAMES, PARTS: PARTS.map(({ part, about }) => ({ part, about })), namesIn: (parts) => NAMES.filter((name) => parts.includes(partOf[name])), doRules, canDo, factsFor, productFacts };
