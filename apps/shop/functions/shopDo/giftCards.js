// The helper and gift cards (step 4 of "the Helper does everything", 23 December 2026). A gift card is money, so every
// one of these is the owner's own press, through the Gift cards page's own function (admin/helper/finishCatalog.ts).
// Whose card it is comes from the owner's words or an order; it is shown beside the button and never told to the AI.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, money, day, yes, dayWords, several } = require("./common");
const { whoIs } = require("./customers");

const lower = (value) => String(value ?? "").trim().toLowerCase();
const minor = (value) => Math.round(value * 100);
const card = (plan) => ({ tab: "giftCards", button: "Open Gift cards", prefill: {}, ...plan });

function expiry(ctx, value) {
  if (!given(value) || lower(value) === "none") return "";
  const on = day(value);
  if (on < shopDate(ctx.now)) refuse("The last day must be today or later.");
  return on;
}

async function make(ctx, request) {
  const amount = money(request.amount, "Say how much the gift card is for.");
  if (amount < 1 || amount > 10000) refuse("A gift card is for $1 to $10,000.");
  const typed = lower(request.email), said = typed || given(request.customer) || given(request.order);
  if (typed && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(typed)) refuse("That email address doesn't look right.");
  const who = typed ? { email: typed, name: "" } : said ? await whoIs(ctx, request) : { email: "", name: "" };
  const expiresOn = expiry(ctx, request.expires), message = text(request.message, 300);
  return card({
    title: `Make a gift card for $${amount}`,
    finish: { run: "makeGiftCard", args: { amountMinor: minor(amount), email: who.email, name: text(who.name, 100), message, expiresOn } },
    rows: [...(message ? [["Message", message]] : []), ["Good until", expiresOn ? dayWords(expiresOn) : "It's used up"]],
  });
}

/** The one card the owner means: the last four of its code, or whose it is. */
async function cardFor(ctx, request) {
  const code = String(request.card ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code && !given(request.customer) && !given(request.order)) refuse("Say which gift card: the last four of its code, or whose it is.");
  const all = (await ctx.get(ctx.db.collection("giftCards").limit(2000))).docs.map((d) => ({ id: d.id, ...d.data() }));
  let found = code ? all.filter((c) => String(c.last4 || "").toUpperCase() === code.slice(-4) && (code.length <= 4 || String(c.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "") === code)) : [];
  if (!code) {
    const said = lower(request.customer);
    found = said ? all.filter((c) => [c.recipientEmail, c.recipientName, c.purchaserEmail].some((v) => lower(v) === said)) : [];
    if (!found.length) { const { email } = await whoIs(ctx, request); found = all.filter((c) => [c.recipientEmail, c.purchaserEmail].some((v) => lower(v) === email)); }
    if (found.length > 1) found = found.filter((c) => c.enabled !== false && Number(c.balanceMinor) > 0);
  }
  if (!found.length) refuse("I can't find that gift card. Give the last four of its code.");
  if (found.length > 1) refuse("There's more than one like that. Give the last four of its code.");
  return found[0];
}
const named = (c) => ["Gift card", `Ending ${text(c.last4, 4)}`];
const left = (c) => ["Left on it now", `$${((Number(c.balanceMinor) || 0) / 100).toFixed(2)}`];

async function balance(ctx, request) {
  const c = await cardFor(ctx, request);
  const add = given(request.add) ? money(request.add) : 0, take = given(request.take) ? money(request.take) : 0;
  if (!add === !take) refuse("Say how much to add, or how much to take off.");
  if (take && minor(take) > (Number(c.balanceMinor) || 0)) refuse("There isn't that much left on it.");
  const delta = minor(add || -take);
  return card({
    title: add ? `Add $${add} to a gift card` : `Take $${take} off a gift card`,
    finish: { run: "changeGiftCard", args: { id: c.id, deltaMinor: delta, was: Number(c.balanceMinor) || 0, reason: text(request.reason, 300) || "Changed by the owner" } },
    rows: [named(c), left(c), ["After", `$${(((Number(c.balanceMinor) || 0) + delta) / 100).toFixed(2)}`]],
  });
}

async function working(ctx, request) {
  const c = await cardFor(ctx, request), on = yes(request.working);
  if ((c.enabled !== false) === on) refuse(on ? "It works already." : "It's switched off already.");
  return card({ title: on ? "Switch a gift card on again" : "Switch a gift card off", finish: { run: "switchGiftCard", args: { id: c.id, on } }, rows: [named(c), left(c), ["After", on ? "It can be spent again" : "It can't be spent. The money on it stays."]] });
}

async function until(ctx, request) {
  const c = await cardFor(ctx, request);
  if (!given(request.expires)) refuse("Say until when, or none.");
  const to = expiry(ctx, request.expires), was = text(c.expiresOn, 10);
  if (to === was) refuse("That's its last day already.");
  return card({ title: "Change how long a gift card lasts", finish: { run: "giftCardUntil", args: { id: c.id, to, was } }, rows: [named(c), ["Good until, now", was ? dayWords(was) : "It's used up"], ["Good until", to ? dayWords(to) : "It's used up"]] });
}

async function again(ctx, request) {
  const c = await cardFor(ctx, request), to = lower(request.email);
  if (!to && !lower(c.recipientEmail)) refuse("That card has no email address. Tell me where to send it.");
  return card({ title: "Send a gift card again", finish: { run: "sendGiftCard", args: { id: c.id, to } }, rows: [named(c), left(c)] });
}

/** The gift card shoppers buy: a product with an amount for each choice, made the way Add a product makes one. A draft. */
async function sell(ctx, request) {
  const amounts = [...new Set(several(request.amounts, 20).map((a) => money(a.replace(/^[^\d.-]+/, ""), "Say the amounts, like 25, 50 and 100.")))].sort((a, b) => a - b);
  if (amounts.length > 12) refuse("Give up to 12 amounts.");
  if (amounts.some((a) => a < 1 || a > 10000)) refuse("A gift card is for $1 to $10,000.");
  const own = (await ctx.get(ctx.db.collection("books").where("productType", "==", "giftCard").limit(10))).docs.map((d) => d.data()).find((b) => b.status !== "archived");
  if (own) refuse(`You have one already: ${text(own.title, 200)}${own.status === "published" ? "" : ", a draft"}. Ask me to add an amount to it${own.status === "published" ? "" : ", or to publish it"}.`);
  const title = text(request.name, 200) || "Gift card", choices = amounts.length ? amounts : [25, 50, 100];
  const variants = choices.map((n) => ({ id: `gift-${String(n).replace(".", "-")}`, name: `$${n}`, price: n, stock: 0, stockLevel: 0, photoUrl: "", sku: "", weight: "", digital: true }));
  return {
    lines: [], title,
    make: {
      type: "product", data: { title, description: text(request.description, 10000), productType: "giftCard", trackInventory: false, retailPrice: choices[0], stockLevel: 0, status: "draft", format: "", variants },
      rows: [["Name", title], ["Amounts", choices.map((n) => `$${n}`).join(", ")], ["How it works", "The buyer picks an amount, and the code is emailed to them or to the person it's for"], ["Shown in your shop", "Not until you publish it"]],
    },
  };
}

const WHICH = "card (the last four of its code), or customer (exactly the name or email the owner typed), or order";
module.exports = {
  sell,
  actions: {
    "giftcard.sell": { kind: "draft", ai: "amounts? (like 25,50,100), name?, description?: add a gift card that shoppers can buy in the shop. Never draft one as an ordinary product", plan: sell, summary: (p) => `Add “${p.title}” for shoppers to buy` },
  },
  opens: {
    "giftcard.make": { kind: "gift", ai: "amount, and email or customer (exactly as the owner typed it) or order (its number) to send it to, message?, expires?: make a gift card. Also how to give a customer or the person on an order store credit", plan: make },
    "giftcard.balance": { kind: "gift", ai: `${WHICH}, add or take (amount), reason?: put money on a gift card that already exists, or take it off. Only when the owner names the card: store credit for a customer is giftcard.make`, plan: balance },
    "giftcard.switch": { kind: "gift", ai: `${WHICH}, working (no switches it off): stop a gift card from being spent, or let it again`, plan: working },
    "giftcard.until": { kind: "gift", ai: `${WHICH}, expires (date or none): change a gift card's last day`, plan: until },
    "giftcard.send": { kind: "gift", ai: `${WHICH}, email? (another address the owner typed): email a gift card's code again`, plan: again },
  },
};
