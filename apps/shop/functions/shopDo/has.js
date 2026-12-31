// Which optional parts this shop has switched on: bookings (or classes, which run on them), the ways to sell, every
// feature the platform's control room can switch off (shared/featureSwitches.ts) and the owner's own extra features
// (shared/extraFeatures.ts). What the helper offers and reads for a part the shop doesn't have is left out, and it is
// told so, instead of trying something near it.
"use strict";
const { waysAllowed, waysOn } = require("../shared/waysToSell");
const { adminFeatures, pagesOff } = require("../shared/featureSwitches");
const { EXTRA_FEATURES } = require("../shared/extraFeatures");
const { setAt } = require("./common");
const WAYS = ["events", "rentals", "giving", "memberships"];

// What each feature's actions are: a whole family ("stockist.") or one by name. `fresh` goes as soon as the feature is
// off; `tend` looks after what was already sold, so it stays while the shop keeps the feature's page (`kept`).
const FEATURE_ACTIONS = {
  giftcards: { fresh: ["giftcard.sell", "giftcard.make"], tend: ["giftcard."] },
  discounts: { fresh: ["discount.create", "offer.create", "discount.change", "discount.delete", "discount.disable_expired"] },
  newsletter: { fresh: ["newsletter."] }, welcome: { fresh: ["welcome.offer"] },
  reviews: { fresh: ["review."] }, blog: { fresh: ["post.draft"] }, collections: { fresh: ["collection."] }, filters: { fresh: ["filter.set"] },
  launches: { fresh: ["product.launch"] }, questions: { fresh: ["question."] },
  friend: { fresh: ["friend.program"] }, bringback: { fresh: ["bringback.set"] }, campaign: { fresh: ["link.make"] }, social: { fresh: ["social."] },
  linkpage: { fresh: ["linkpage."] },
  points: { fresh: ["points.", "birthday.treat", "booking.points"] }, countries: { fresh: ["country.price"] }, reports: { fresh: ["note.day"] },
  repeats: { fresh: [], tend: ["repeat."] }, trade: { fresh: ["trade."] }, rules: { fresh: ["rule.set"] },
  invoicelinks: { fresh: ["invoice.card_link"] }, stockists: { fresh: ["stockist."] }, invoices: { fresh: ["invoice.", "quote."] }, suppliers: { fresh: ["stock.order", "stock.order_arrived", "stock.order_close", "stock.reorder"] },
  tax: { fresh: ["money.show", "expense.", "bill.", "trip.", "drive.", "tax.filed", "tax.paid", "share."] }, shares: { fresh: ["share."] },
};
/** Actions that only work once the owner has switched the extra on. Repeats and trade shops can be there from before the switch, so those are looked after either way. */
const EXTRA_ACTIONS = { points: ["points.", "booking.points", "birthday.treat"], countries: ["country.price"], reports: ["note.day"] };
const NAMES = {
  repeats: "repeat deliveries", trade: "trade accounts", giftcards: "gift cards", paylinks: "payment links", till: "the till", collections: "collections", filters: "shopper filters", launches: "launches and waitlists", reviews: "reviews", blog: "the blog",
  invoicelinks: "card pay links on invoices", accounts: "customer accounts", questions: "checkout questions", pickthree: "pick any three", trywebsites: "trying websites in the list", wallview: "See it on your wall", shopcard: "the shop card", newmenus: "the new lists and calendars", newstart: "the new way to start a shop", startsite: "a website from the start", drawings: "a drawing for now", firstweek: "the first week on Home", cardsmail: "the cards work email", newshipping: "the new shipping pages", receiptfinder: "the receipt finder", starterproducts: "samples before the first product", openingday: "the opening day look", wishlist: "the wishlist", backinstock: "back in stock emails", nearyou: "in stock near you", discounts: "discount codes and offers", newsletter: "the newsletter", writeall: "writing to everyone at once",
  friend: "tell a friend", points: "points and birthday treats", countries: "prices by country", languages: "more languages", reports: "own reports and notes", insights: "fuller analytics", bringback: "emails that bring people back", welcome: "the welcome offer", linkpage: "the link page", campaign: "campaign links", social: "social posts", ads: "ads",
  channels: "sales channels", searchcheck: "SEO", onesearch: "SEO on one page", searchfind: "which pages Google can find", searchsales: "what Google brings in", searchtable: "editing titles as a table and the monthly Google email", stockists: "stockists", invoices: "invoices and quotes", suppliers: "orders to suppliers", tax: "tax and bookkeeping", shares: "shares and royalties", sheet: "the sales spreadsheet", rules: "rules", apps: "the app store", applog: "what each app got", google: "Google extras", refer: "refer a shop",
};
const within = (list, name) => (list || []).some((one) => (one.endsWith(".") ? name.startsWith(one) : one === name));

/** What a shop with these records can use: platform/features, firstWeek/start, settings/website and bookingSettings/main. */
function hasFrom(platform, start, website, booking) {
  const on = waysOn(platform, start), off = adminFeatures(platform);
  const extras = EXTRA_FEATURES.filter(({ id }) => !off.off.includes(id));
  return {
    // `off`: what the owner could switch on. The helper says so instead of trying something near it.
    off: waysAllowed(platform).filter((way) => !on.includes(way)), bookings: platform?.bookings === true || on.includes("classes"), ...Object.fromEntries(WAYS.map((way) => [way, on.includes(way)])),
    // `gone`: switched off for this shop by the platform. `kept`: gone, but what was sold is still looked after.
    gone: off.off, kept: off.kept, noPages: pagesOff(off),
    // `extrasOff`: the owner can switch these on under Settings, Your shop.
    extrasOff: extras.filter(({ id }) => website?.extras?.[id] !== true && !(id === "points" && booking?.loyalty?.on === true)).map(({ id }) => id),
  };
}
/** `assume`: the lines a job's earlier steps will have made by then, so "switch it on, then set it up" is one job. */
async function hasFor(db, assume = []) {
  const read = async (collection, id) => {
    const snap = await db.collection(collection).doc(id).get().catch(() => null);
    return assume.filter((line) => line.path === `${collection}/${id}`).reduce((data, line) => setAt(data, line.at, line.to), snap?.exists === true ? snap.data() : null);
  };
  return hasFrom(...await Promise.all([read("platform", "features"), read("firstWeek", "start"), read("settings", "website"), read("bookingSettings", "main")]));
}

/** Why this shop's helper can't do that, in words for the owner, or "" when it can. */
function missing(has, name, needs) {
  if (needs && !has[needs]) return "That part of your shop isn't switched on.";
  for (const id of has.gone || []) {
    const { fresh, tend } = FEATURE_ACTIONS[id] || {};
    if (within(fresh, name) || (within(tend, name) && !(has.kept || []).includes(id))) return `Your shop doesn't have ${NAMES[id]} just now.`;
  }
  const extra = (has.extrasOff || []).find((id) => within(EXTRA_ACTIONS[id], name));
  return extra ? `${EXTRA_FEATURES.find((f) => f.id === extra).label} ${extra === "countries" ? "is" : "are"} off. Ask me to switch ${extra === "countries" ? "it" : "them"} on first.` : "";
}
const EVERYTHING = Object.fromEntries(["bookings", ...WAYS].map((k) => [k, true]));
module.exports = { hasFor, hasFrom, missing, EVERYTHING, FEATURE_ACTIONS, EXTRA_ACTIONS, FEATURE_NAMES: NAMES };
