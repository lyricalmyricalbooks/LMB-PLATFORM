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
const AREAS = [require("./products"), require("./content"), require("./orders"), require("./customers"), require("./bookings"), require("./marketing"), require("./website"), require("./settings")];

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
const doRules = (has) => offered(has).map(([name, a]) => `- "${name}": ${a.ai}.`).join("\n");

/** The same as data, for the owner's own AI: only what waits for a yes, not the pages a person finishes. */
const canDo = (has) => offered(has).filter(([name, a]) => Object.hasOwn(actions, name) && !a.inside).map(([action, a]) => ({ action, details: a.ai }));

module.exports = { actions, makes, opens, NAMES, doRules, canDo, factsFor, productFacts };
