// Who may say yes to the helper (safety pieces, 22 December 2026). The owner picks, for each kind of change, whether the
// whole team may approve it or only the owner. Everyone may still ask, turn down and undo. Kept in
// `helperApprovals/main` (server only); shopActions and shopJobs ask `check` inside the same transaction as the yes.
//
//   createShopApprovals({ db }) -> { list(), set(who), guard(role) }
//   guard(role) -> { check(kinds) refuses, needsOwner(kinds) }
"use strict";
const shopDo = require("./shopDo");

const KINDS = {
  price: "Prices", sale: "Sales", code: "Discount codes", stock: "Stock counts, sales by hand and supplier orders", stockroom: "Stockists, invoices and quotes", money: "Costs, bills and tax records", words: "Names, descriptions and search words", draft: "New drafts, copies and sizes",
  group: "Collections, tags and what goes together", order: "Notes on orders, changes to a paid order and repeat deliveries", customer: "Customer groups, tags and notes", booking: "Bookings, services, opening hours and your team's days", ways: "Events, rentals, donations and memberships",
  site: "Your website's draft", setting: "Shop details, policies and marketing switches",
  delivery: "Delivery prices, pick-up and sales tax rates", emails: "The emails your shop sends", doors: "Opening, closing and pausing your shop",
  handle: "Holding orders, handing them over and returns", review: "Reviews and answers to them",
  gift: "Gift cards and store credit", refund: "Refunds and orders marked paid", send: "Sending orders, emails and newsletters", publish: "Putting things on your website", remove: "Deleting things",
};
const WHO = ["team", "owner"];
const FIELD_KIND = { price: "price", retailPrice: "price", stockLevel: "stock" };

/** The kinds of change in a record or a job's step: `{ action, lines }` or `{ action, changes }`. */
function kindsOf({ action, lines, changes }) {
  if (action === "sale.start" || action === "sale.end") return ["sale"];
  if (action === "discount.create") return ["code"];
  if (action === "product.draft") return ["draft"];
  if (Object.hasOwn(shopDo.actions, action || "")) return [shopDo.actions[action].kind];
  if (Object.hasOwn(shopDo.opens, action || "")) return [shopDo.opens[action].kind].filter(Boolean);
  return [...new Set((lines || changes || []).map((line) => FIELD_KIND[line.field] || "words"))];
}

function createShopApprovals({ db, refuse = (message) => { const { Refused } = require("./shopActions"); throw new Refused(message); } }) {
  const doc = () => db.collection("helperApprovals").doc("main");
  const read = async () => { const snap = await doc().get(); return (snap.exists && snap.data().who) || {}; };

  async function list() {
    const saved = await read();
    return Object.entries(KINDS).map(([id, title]) => ({ id, title, who: saved[id] === "owner" ? "owner" : "team" }));
  }

  async function set(who) {
    const picked = Object.fromEntries(Object.entries(who || {}).filter(([id, value]) => Object.hasOwn(KINDS, id) && WHO.includes(value)));
    if (Object.keys(picked).length) await doc().set({ who: picked }, { merge: true });
    return list();
  }

  async function guard(role) {
    const saved = role === "owner" ? {} : await read();
    const held = (kinds) => kinds.filter((kind) => saved[kind] === "owner");
    return {
      needsOwner: (kinds) => held(kinds).length > 0,
      check(kinds) {
        const [kind] = held(kinds);
        if (kind) refuse(`Only the owner can say yes to this (${KINDS[kind].toLowerCase()}). It's waiting for them under Activity in the Helper.`);
      },
    };
  }

  return { list, set, guard };
}

module.exports = { createShopApprovals, kindsOf };
