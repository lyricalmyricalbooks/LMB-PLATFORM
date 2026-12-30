// The helper and the emails the shop sends by itself (step 9 of "the Helper does everything", 23 December 2026): which
// go out, when, what they say, who they are from, and the ones the owner gets. This only checks what was asked: the
// owner's browser reads the emails as they are, shows old and new and saves them with Settings › Emails' own checks
// (admin/helper/finishSettings.ts).
"use strict";
const { refuse, text, given, yes, count } = require("./common");
const { lower } = require("./people");

const EMAILS = {
  still_thinking: "Still thinking", price_drop: "It's cheaper now", abandoned_cart: "Left in the cart", abandoned_cart_step2: "Second cart reminder", abandoned_cart_step3: "Last cart reminder", launch_joined: "On the list", launch_early: "In early", launch_out: "It's on sale now", order_confirmation: "Order paid", order_pending_payment: "Waiting for payment",
  payment_failed: "Payment didn't go through", payment_link: "Payment link", payment_link_reminder: "Payment link reminder", shipping_confirmation: "Shipped", part_shipped: "Part shipped",
  carrier_delivery_update: "Out for delivery", delivery_update: "Your own delivery", order_picked_up: "Picked up", first_hello: "Hello after a first order", review_request: "Ask for a review",
  missed_you: "We've missed you", order_refunded: "Refunded", order_cancelled: "Cancelled", request_received: "Return or cancel request", return_answer: "Your answer to a return", customer_welcome: "Welcome", welcome_offer: "Welcome offer", birthday_treat: "A birthday treat", contact_reply: "Message received", gift_card: "Gift card",
};
const ALERTS = {
  new_order: ["newOrder", "New order email"], shipped_copy: ["shipped", "Shipped copy"], orders_needing_you: ["dailyOrderDigest", "Orders needing you"], running_low: ["lowStock", "Running low"], sales_tax_permit: ["salesTaxPermit", "Sales tax permit"], tax_dates: ["taxDates", "Tax dates"],
  monday_summary: ["weeklySummary", "Monday summary"], google_each_month: ["monthlySearch", "Google each month"], fair_day_summary: ["fairDaySummary", "Fair day summary"], post_failed: ["socialPostFailed", "Post didn't go out"],
};
const card = (title, run, args, also) => ({ tab: "settings/notifications", title, button: "Open Emails", prefill: {}, rows: [], finish: { run, args, ...(also ? { also } : {}) } });
function which(request) {
  const said = lower(request.email).replace(/[\s-]+/g, "_");
  const id = Object.hasOwn(EMAILS, said) ? said : Object.keys(EMAILS).find((k) => lower(EMAILS[k]) === lower(request.email));
  return id || refuse("Say which email, like Shipped or Order paid.");
}
const french = (value) => /^(fr|french|fran[cç]ais)$/.test(lower(value));

function flip(_ctx, request) {
  const email = which(request), on = yes(request.on);
  return card(`${on ? "Send" : "Stop sending"} the email “${EMAILS[email]}”`, "emailSwitch", { email, on });
}
function words(_ctx, request) {
  const email = which(request), set = {}, usual = given(request.usual) && yes(request.usual);
  for (const [key, field, max] of [["subject", "subject", 200], ["message", "body", 5000], ["button", "buttonText", 60], ["sign_off", "signoff", 300]]) if (given(request[key])) set[field] = text(request[key], max);
  if (!usual && !Object.keys(set).length) refuse("Say what the email should say.");
  return card(usual ? `Put back the usual words of “${EMAILS[email]}”` : `Change the words of “${EMAILS[email]}”`, "emailWords", { email, fr: french(request.language), usual, set });
}
const TIMED = ["abandoned_cart", "abandoned_cart_step2", "abandoned_cart_step3", "review_request", "still_thinking", "price_drop", "first_hello", "missed_you"];
function timing(_ctx, request) {
  const email = which(request), set = {};
  if (!TIMED.includes(email)) refuse(`“${EMAILS[email]}” goes out when it happens, so there's no wait to change.`);
  if (given(request.wait_hours)) set.hours = count(request.wait_hours, "Give the wait as a whole number.");
  if (given(request.wait_days)) set.days = count(request.wait_days, "Give the wait as a whole number of days.");
  if (given(request.at_most_every)) set.every = count(request.at_most_every, "Give it as a whole number of days.");
  if (given(request.drop)) set.drop = count(String(request.drop).replace(/%$/, ""), "Give the drop as a percent.");
  if (!Object.keys(set).length) refuse("Say how long it should wait, or how often one person can get it.");
  return card(`Change when “${EMAILS[email]}” goes out`, "emailTiming", { email, set });
}
function sender(_ctx, request) {
  const set = {}, clear = (v) => (/^(none|usual|default|remove)$/.test(lower(v)) ? "" : null);
  if (given(request.name)) set.fromName = clear(request.name) ?? text(request.name, 200);
  if (given(request.replies_to)) set.replyTo = clear(request.replies_to) ?? text(request.replies_to, 254);
  if (!Object.keys(set).length) refuse("Say what name your emails should come from, or where replies should go.");
  return card("Change who your emails are from", "emailSender", { set });
}
function alert(_ctx, request) {
  const said = lower(request.alert).replace(/[\s-]+/g, "_"), [key, name] = Object.hasOwn(ALERTS, said) ? ALERTS[said] : refuse("Say which one: new order, shipped copy, orders needing you, running low, Monday summary, fair day summary or a post that didn't go out.");
  const on = yes(request.on);
  return card(`${on ? "Send" : "Stop sending"} me “${name}”`, "ownerEmail", { key, name, on });
}
const test = (_ctx, request) => { const email = which(request); return card(`Send yourself a test of “${EMAILS[email]}”`, "testEmail", { email, fr: french(request.language) }, ["send"]); };
const show = (_ctx, request) => { const email = given(request.email) ? which(request) : ""; return card(email ? `The email “${EMAILS[email]}”` : "The emails your shop sends", "showEmails", { email }); };

const open = (ai, plan) => ({ kind: "emails", ai, plan });
module.exports = {
  EMAILS, ALERTS,
  opens: {
    "email.show": open(`email? (one of ${Object.entries(EMAILS).map(([id, name]) => `${id} = ${name}`).join(", ")}): show which emails the shop sends by itself, or what one says`, show),
    "email.switch": open("email (a name from email.show), on (yes or no): start or stop one of the emails customers get", flip),
    "email.words": open("email, then any of subject?, message?, button?, sign_off?, language? (french), usual? (yes puts the usual words back): what a customer email says. A detail that changes goes in square brackets, like [customer name], [order number] or [tracking link]", words),
    "email.timing": open("email (abandoned_cart, abandoned_cart_step2, abandoned_cart_step3, review_request, still_thinking, price_drop, first_hello, missed_you), then any of wait_days?, wait_hours?, at_most_every? (days), drop? (smallest price drop, percent): when it goes out, for one that is already on. To turn on still_thinking, price_drop, first_hello or missed_you as well, use bringback.set", timing),
    "email.sender": open("name? (who emails are from), replies_to? (an address, or none for the usual): who the shop's emails come from", sender),
    "email.alert": open(`alert (${Object.keys(ALERTS).join(", ")}), on (yes or no): the emails the owner gets`, alert),
    "email.test": open("email, language? (french): send one of the emails to the owner, to look at", test),
  },
};
