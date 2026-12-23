// The helper and marketing (overnight round, step 13, 23 December 2026): automatic discounts, stopping or changing one
// that is there, and a social post opened written. Posting stays the owner's press.
"use strict";
const { discountRecord } = require("../shared/discountRecord");
const { check } = require("../shared/edge");
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, listed, plural, money, count, day, period, yes, several, dayWords, lineAt } = require("./common");

/** A whole discounts/{id} record, the same fields the Discounts screen writes (shared/discountRecord.ts). */
function discountDocument(data, at) {
  const record = {
    isActive: true, usageCount: 0, minOrderAmount: null, minQuantity: null, maxDiscountAmount: null, onePerCustomer: false,
    forBookings: false, forTickets: false, appliesTo: "all", selectedCategories: [], selectedProducts: [], selectedTags: [],
    allowedEmailDomains: "", allowedCustomerEmails: "", description: "", buyQuantity: null, getQuantity: null, getDiscountValue: null,
    tiers: null, method: "code", title: "", giftBookId: null, giftVariantId: null, ...data, createdAt: at, updatedAt: at,
  };
  const checked = check(discountRecord, record);
  if (!checked.ok) throw new Error(`discount ${checked.error.path} has the wrong kind of value`);
  return record;
}

const nameOf = (d) => text(d.code || d.title, 60) || "A discount";
const offWords = (type, value) => (type === "percentage" ? `${value}% off` : type === "fixed" ? `$${value} off` : "Free shipping");
const dayOr = (value, none) => (value ? dayWords(value) : none);

async function offer(ctx, request) {
  const title = text(request.title, 60);
  if (!title) refuse("Give the offer a name shoppers will see.");
  const type = { percentage: "percentage", fixed: "fixed", free_shipping: "freeship" }[String(request.type ?? "").trim().replace(/[\s-]+/g, "_")] || refuse("An offer is a percentage off, an amount off or free shipping.");
  const value = type === "freeship" ? 0 : money(request.value, "Say how much is taken off.");
  if (type !== "freeship" && !(value > 0)) refuse("Say how much is taken off.");
  if (type === "percentage" && value > 100) refuse("Give no more than 100 percent.");
  const { start, end } = period(request.from, request.to, ctx.now);
  const least = given(request.spend) ? money(request.spend) : null, items = given(request.items) ? count(request.items, "Give the number of items as a whole number.") : null;
  const picked = given(request.products) ? await ctx.products(request.products) : [], tags = several(request.tags, 60).slice(0, 20);
  if (picked.length && tags.length) refuse("Choose products or tags, not both.");
  const snap = await ctx.get(ctx.db.collection("discounts").limit(300));
  if (snap.docs.some((d) => d.data().method === "automatic" && d.data().isActive !== false && String(d.data().title || "").toLowerCase() === title.toLowerCase())) refuse(`You already have an offer called ${title}.`);
  const on = picked.length ? listed(picked.map((p) => text(p.book.title, 200))) : tags.length ? `Anything tagged ${listed(tags)}` : "Everything";
  return {
    lines: [], title,
    make: {
      type: "offer",
      data: { method: "automatic", code: "", title, type, value, startDate: start || null, expiryDate: end || null, usageLimit: null, minOrderAmount: least || null, minQuantity: items || null, appliesTo: picked.length ? "products" : tags.length ? "tags" : "all", selectedProducts: picked.map((p) => p.id), selectedTags: tags },
      rows: [["Shoppers see", title], ["They get", offWords(type, value)], ["On", on], ...(least ? [["When they spend", `$${least} or more`]] : []), ...(items ? [["When they buy", `${plural(items, "item")} or more`]] : []), ["Starts", dayOr(start, "As soon as you say yes")], ["Ends", dayOr(end, "When you stop it")]],
    },
  };
}

async function change(ctx, request) {
  const said = text(request.discount, 60).toLowerCase();
  if (!said) refuse("Say which code or offer.");
  const snap = await ctx.get(ctx.db.collection("discounts").limit(300));
  const found = snap.docs.filter((d) => nameOf(d.data()).toLowerCase() === said || d.id === request.discount);
  if (!found.length) refuse(`There's no code or offer called ${text(request.discount, 60)}.`);
  const pick = found.length === 1 ? found[0] : found.filter((d) => d.data().isActive !== false)[0] || found[0];
  const path = `discounts/${pick.id}`, { data } = await ctx.read(path), on = nameOf(data), lines = [];
  const push = (field, to, label, show) => { if ((data[field] ?? null) !== to) lines.push(lineAt(path, data, [field], to, { on, label, show })); };
  if (given(request.working)) { const to = yes(request.working); push("isActive", to, "Working", { from: data.isActive === false ? "Stopped" : "Yes", to: to ? "Yes" : "Stopped" }); }
  if (given(request.to)) {
    const to = String(request.to).trim().toLowerCase() === "none" ? null : day(request.to);
    if (to && to < shopDate(ctx.now)) refuse("That end date has passed. To end it now, stop it.");
    if (to && data.startDate && to < data.startDate) refuse("The end date must be on or after the start date.");
    push("expiryDate", to, "Ends", { from: dayOr(data.expiryDate, "No end"), to: dayOr(to, "No end") });
  }
  if (given(request.uses)) {
    const to = String(request.uses).trim().toLowerCase() === "none" ? null : count(request.uses, "Give the number of uses as a whole number.");
    if (to === 0) refuse("Use a whole-number limit of at least 1.");
    push("usageLimit", to, "Times it can be used", { from: data.usageLimit ? String(data.usageLimit) : "No limit", to: to ? String(to) : "No limit" });
  }
  return { name: on, lines };
}

async function postOpen(ctx, request) {
  const [picked] = await ctx.products(request.product, { max: 1 });
  const words = text(request.words, 2000);
  if (!words) refuse("Say what the post should say.");
  if (picked.book.status !== "published") refuse(`${text(picked.book.title, 200)} isn't in your shop yet, so a post about it would lead nowhere.`);
  return {
    tab: "socialPosts", title: "Social post", button: "Open it in Social posts", hint: "Nothing is posted until you press Post there.",
    prefill: { social: { bookId: picked.id, caption: words } }, rows: [["Shows", text(picked.book.title, 200)], ["Words", words]],
  };
}

async function facts(ctx) {
  const snap = await ctx.get(ctx.db.collection("discounts").limit(300));
  const offers = snap.docs.map((d) => d.data()).filter((d) => d.method === "automatic" && d.isActive !== false).slice(0, 20)
    .map((d) => ({ name: nameOf(d), gives: ["percentage", "fixed", "freeship"].includes(d.type) ? offWords(d.type, d.value) : "a special offer", ...(d.expiryDate ? { ends: String(d.expiryDate).slice(0, 10) } : {}) }));
  return offers.length ? { "automatic offers running": offers } : {};
}

module.exports = {
  actions: {
    "offer.create": { kind: "code", log: "campaigns", ai: "title (what shoppers see), type (percentage, fixed or free_shipping), value? (percent or amount), spend? (smallest order), items? (fewest items), products? (ids) or tags?, from?, to?: an automatic discount with no code to type. With a code to type, use \"code\" instead", plan: offer, summary: (p) => `Start the offer “${p.title}”` },
    "discount.change": { kind: "code", log: "campaigns", ai: "discount (the code or the offer's name), working? (\"no\" stops it, \"yes\" starts it again), to? (new last day, or \"none\"), uses? (or \"none\"): stop or change a code or an automatic offer that is there", plan: change, summary: (p) => `Change the discount ${p.name}` },
  },
  opens: { "social.draft": { ai: "product (one id), words (the whole post, written by you): write a social post and open it ready to check; the owner posts it", plan: postOpen } },
  makes: { offer: { collection: "discounts", log: "campaigns", document: ({ data }, { at }) => ({ data: discountDocument(data, at) }), undo: () => ({ patch: { isActive: false } }) } },
  facts, discountDocument,
};
