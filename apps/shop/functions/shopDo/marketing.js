// The helper and marketing (overnight round, step 13, 23 December 2026): automatic discounts, stopping or changing one
// that is there, and a social post opened written. Posting stays the owner's press.
"use strict";
const { discountRecord } = require("../shared/discountRecord");
const { check } = require("../shared/edge");
const { shopDate } = require("../shared/preorder");
const { referralProgram, FRIEND_REWARDS, SHARER_REWARD_CENTS } = require("../shared/referrals");
const { serviceChange } = require("./bookings");
const { refuse, text, isId, same, given, listed, plural, money, count, day, period, yes, several, dayWords, lineAt, whenAt, whenWords } = require("./common");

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

const TYPES = { percentage: "percentage", percent: "percentage", fixed: "fixed", amount: "fixed", free_shipping: "freeship", buy_get: "bogo", bogo: "bogo" };
/** "A pack of 5 cuts for the price of 4": where the cut is a service, the pack goes on it. An offer is for products. */
async function packOf(ctx, request) {
  const [, visits, pays] = /^(\d+) for (\d+)$/.exec(request.pack || "") || [], id = text([request.products].flat()[0], 128);
  if (!visits || !/^[\w-]+$/.test(id)) return null;
  const { exists, data } = await ctx.read(`bookingServices/${id}`);
  return exists && data.priceMinor > 0 ? serviceChange(ctx, { service: id, pack_visits: visits, pack_price: (data.priceMinor * Number(pays)) / 100 }) : null;
}

async function offer(ctx, request) {
  const pack = await packOf(ctx, request);
  if (pack) return pack;
  const code = text(request.code, 32).toUpperCase().replace(/\s+/g, ""), automatic = !code;
  const title = automatic ? text(request.title, 60) : code;
  if (!title) refuse("Give the offer a name shoppers will see, or a code to type.");
  if (code && !/^[A-Z0-9_-]{3,32}$/.test(code)) refuse("A code is 3 to 32 letters and numbers.");
  const type = TYPES[String(request.type ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_")] || refuse("An offer is a percentage off, an amount off, free shipping, or buy some and get some.");
  const deal = type === "bogo", plain = type === "percentage" || type === "fixed";
  const value = plain ? money(request.value, "Say how much is taken off.") : 0;
  if (plain && !(value > 0)) refuse("Say how much is taken off.");
  if (type === "percentage" && value > 100) refuse("Give no more than 100 percent.");
  const buy = deal ? count(request.buy, "Say how many they buy.") : null, gets = deal ? count(request.get ?? 1, "Say how many they get.") : null;
  const off = deal ? (given(request.value) ? money(request.value) : 100) : null;
  if (deal && (buy < 1 || gets < 1 || !(off > 0 && off <= 100))) refuse("Say how many they buy, how many they get, and how much off those are.");
  const { start, end } = period(request.from, request.to, ctx.now);
  const least = given(request.spend) ? money(request.spend) : null, items = given(request.items) ? count(request.items, "Give the number of items as a whole number.") : null;
  const uses = given(request.uses) ? count(request.uses, "Give the number of uses as a whole number.") : null;
  if (uses === 0) refuse("Use a whole-number limit of at least 1.");
  const once = given(request.once) && yes(request.once), most = given(request.most) ? money(request.most) : null;
  const picked = given(request.products) ? await ctx.products(request.products) : [], tags = several(request.tags, 60).slice(0, 20);
  if (picked.length && tags.length) refuse("Choose products or tags, not both.");
  const snap = await ctx.get(ctx.db.collection("discounts").limit(500));
  if (snap.docs.some((d) => (automatic ? d.data().method === "automatic" && d.data().isActive !== false && String(d.data().title || "").toLowerCase() === title.toLowerCase() : String(d.data().code || "").toUpperCase() === code))) refuse(`You already have ${automatic ? "an offer" : "a code"} called ${title}.`);
  const on = picked.length ? listed(picked.map((p) => text(p.book.title, 200))) : tags.length ? `Anything tagged ${listed(tags)}` : "Everything";
  return {
    lines: [], title, code,
    make: {
      type: "offer",
      data: {
        method: automatic ? "automatic" : "code", code, title: automatic ? title : "", type, value, startDate: start || null, expiryDate: end || null, usageLimit: uses, minOrderAmount: least || null, minQuantity: items || null,
        appliesTo: picked.length ? "products" : tags.length ? "tags" : "all", selectedProducts: picked.map((p) => p.id), selectedTags: tags,
        ...(once ? { onePerCustomer: true } : {}), ...(most ? { maxDiscountAmount: most } : {}), ...(deal ? { buyQuantity: buy, getQuantity: gets, getDiscountValue: off } : {}),
      },
      rows: [[automatic ? "Shoppers see" : "They type", title], ["They get", deal ? `Buy ${buy}, get ${gets} ${off === 100 ? "free" : `at ${off}% off`}` : offWords(type, value)], ["On", on], ...(least ? [["When they spend", `$${least} or more`]] : []), ...(items ? [["When they buy", `${plural(items, "item")} or more`]] : []),
        ...(most ? [["At most", `$${most} off`]] : []), ...(once ? [["Each customer", "Once"]] : []), ...(uses ? [["Works", `${plural(uses, "time")} in all`]] : []), ["Starts", dayOr(start, "As soon as you say yes")], ["Ends", dayOr(end, "When you stop it")]],
    },
  };
}

/** The one code or offer the owner means. */
async function discountCalled(ctx, wanted) {
  const said = text(wanted, 60).toLowerCase();
  if (!said) refuse("Say which code or offer.");
  const snap = await ctx.get(ctx.db.collection("discounts").limit(500));
  const found = snap.docs.filter((d) => !d.data().madeFor && nameOf(d.data()).toLowerCase() === said || (d.id === wanted && !d.data().madeFor));
  if (!found.length) refuse(`There's no code or offer called ${text(wanted, 60)}.`);
  return found.length === 1 ? found[0] : found.filter((d) => d.data().isActive !== false)[0] || found[0];
}

async function change(ctx, request) {
  const pick = await discountCalled(ctx, request.discount);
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

async function discountDelete(ctx, request) {
  const pick = await discountCalled(ctx, request.discount), name = nameOf(pick.data());
  return { tab: "discounts", button: "Open Discounts", prefill: {}, title: `Delete ${name}`, finish: { run: "deleteDiscount", args: { id: pick.id, name } }, rows: [["To delete", name]] };
}

const NETWORKS = ["instagram", "facebook", "pinterest", "tiktok", "google"];
async function postOpen(ctx, request) {
  const [picked] = await ctx.products(request.product, { max: 1 });
  const words = text(request.words, 2000), title = text(picked.book.title, 200);
  if (!words) refuse("Say what the post should say.");
  if (picked.book.status !== "published") refuse(`${title} isn't in your shop yet, so a post about it would lead nowhere.`);
  const sendAt = whenAt(ctx, request), where = several(request.where, 40).map((w) => NETWORKS.find((n) => w.toLowerCase().includes(n))).filter(Boolean);
  return {
    tab: "socialPosts", title: sendAt ? "Plan a social post" : "Social post", button: "Open it in Social posts", hint: "Nothing is posted until you press Post there.",
    prefill: { social: { bookId: picked.id, caption: words } }, finish: { run: "socialPost", args: { bookId: picked.id, caption: words, where, sendAt } },
    rows: [["Shows", title], ["Words", words], ["When", sendAt ? whenWords(request) : "Now"]],
  };
}

const socialStop = (run, title) => async (ctx, request) => {
  const state = run === "stopPost" ? ["scheduled"] : ["failed", "partly"], said = text(request.product, 128);
  const all = (await ctx.get(ctx.db.collection("socialPosts").limit(300))).docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => state.includes(p.status) && (!said || p.bookId === said)).sort((a, b) => String(a.sendAt || "").localeCompare(String(b.sendAt || "")));
  if (!all.length) refuse(run === "stopPost" ? "No post like that is waiting to go out." : "No post like that needs another try.");
  return { tab: "socialPosts", button: "Open Social posts", prefill: {}, title, finish: { run, args: { id: all[0].id } }, rows: [["About", text(all[0].bookTitle, 200)], ["Words", text(all[0].caption, 300)]] };
};

const NEWSLETTER = { stop: [["scheduled", "queued", "sending"], "Stop a newsletter", "stopNewsletter"], resume: [["paused"], "Carry on with a newsletter", "resumeNewsletter"] };
const newsletterChange = (what) => async (ctx, request) => {
  const [states, title, run] = NEWSLETTER[what], said = text(request.subject, 150).toLowerCase().replace(/\b(the|my|newsletter|email)\b/g, " ").trim().replace(/\s+/g, " ");
  const all = (await ctx.get(ctx.db.collection("newsletterIssues").limit(200))).docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((n) => states.includes(n.status) && (!said || String(n.subject || "").toLowerCase().includes(said))).sort((a, b) => String(a.sendAt || a.createdAt || "").localeCompare(String(b.sendAt || b.createdAt || "")));
  if (!all.length) refuse(what === "stop" ? "No newsletter is on its way or waiting." : "No newsletter is paused.");
  const n = all[0];
  return { tab: "newsletter", button: "Open Newsletter", prefill: {}, title, finish: { run, args: { id: n.id, waiting: n.status === "scheduled" } }, rows: [["Subject", text(n.subject, 150)]] };
};

// ── Switches on the Marketing pages: each writes only its own page's choices, and Undo puts them back. ──
const WEBSITE = "settings/website", EMAILS = "settings/notifications";
const state = (on) => (on ? "On" : "Off");
const REWARD_WORDS = { percent5: "5% off", percent10: "10% off", percent15: "15% off", freeship: "Free shipping" };

async function friends(ctx, request) {
  const { data } = await ctx.read(WEBSITE), now = referralProgram(data.referrals), next = { ...now };
  if (given(request.on)) next.on = yes(request.on);
  if (given(request.friend)) {
    const n = String(request.friend).toLowerCase();
    next.friendReward = /ship/.test(n) ? "freeship" : FRIEND_REWARDS.find((r) => r === `percent${n.replace(/[^0-9]/g, "")}`) || refuse("The friend gets 5, 10 or 15 percent off, or free shipping.");
  }
  if (given(request.reward)) next.rewardCents = SHARER_REWARD_CENTS.find((c) => c === Math.round(money(request.reward) * 100)) || refuse("The one who shared gets a gift card of $3, $5 or $10.");
  const said = (p) => (p.on ? `On: ${REWARD_WORDS[p.friendReward].toLowerCase()} for the friend, $${p.rewardCents / 100} for the one who shared` : "Off");
  if (said(now) === said(next) && same(now, next)) return { lines: [] };
  // In the page's own shape (adminApi.setReferrals).
  return { lines: [lineAt(WEBSITE, data, ["referrals"], { on: next.on, friendReward: next.friendReward, referrerCreditCents: next.rewardCents }, { on: "Tell a friend", label: "Tell a friend", show: { from: said(now), to: said(next) } })] };
}

const BACK = {
  hello: ["first_hello", "A hello after a first order", "delayDays", { 1: "1 day", 2: "2 days", 7: "1 week" }, 2],
  missed: ["missed_you", "We've missed you", "afterDays", { 60: "2 months", 90: "3 months", 180: "6 months" }, 90],
};
async function bringBack(ctx, request) {
  const which = String(request.email ?? "").trim().toLowerCase();
  const [id, on, field, waits, usual] = Object.hasOwn(BACK, which) ? BACK[which] : refuse("Say which one: the hello after a first order, or we've missed you.");
  const { data } = await ctx.read(EMAILS), now = data[id] || {}, lines = [];
  if (given(request.on)) { const to = yes(request.on); if ((now.enabled === true) !== to) lines.push(lineAt(EMAILS, data, [id, "enabled"], to, { on, label: "Sent", show: { from: state(now.enabled === true), to: state(to) } })); }
  if (given(request.after)) {
    const to = count(request.after, "Give the wait in days."), was = Object.hasOwn(waits, now[field]) ? now[field] : usual;
    if (!Object.hasOwn(waits, to)) refuse(`It can wait ${listed(Object.entries(waits).map(([n, w]) => `${w} (${n} days)`)).replace(" and ", " or ")}.`);
    if (to !== was) lines.push(lineAt(EMAILS, data, [id, field], to, { on, label: "Goes after", show: { from: waits[was], to: waits[to] } }));
  }
  return { lines, name: on };
}

const SWITCHES = { review_photos: ["reviewPhotos", "Photos in reviews", false], ai_tools: ["aiCrawlers", "AI tools may read your shop", true] };
async function marketingSwitch(ctx, request) {
  const which = String(request.what ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const [field, label, usual] = Object.hasOwn(SWITCHES, which) ? SWITCHES[which] : refuse("Change that one on its own page.");
  const { data } = await ctx.read(WEBSITE), to = yes(request.on), now = typeof data[field] === "boolean" ? data[field] : usual;
  return { label, on: to, lines: now === to ? [] : [lineAt(WEBSITE, data, [field], to, { on: label, label, show: { from: state(now), to: state(to) } })] };
}

async function facts(ctx) {
  const snap = await ctx.get(ctx.db.collection("discounts").limit(300));
  const offers = snap.docs.map((d) => d.data()).filter((d) => d.method === "automatic" && d.isActive !== false).slice(0, 20)
    .map((d) => ({ name: nameOf(d), gives: ["percentage", "fixed", "freeship"].includes(d.type) ? offWords(d.type, d.value) : "a special offer", ...(d.expiryDate ? { ends: String(d.expiryDate).slice(0, 10) } : {}) }));
  return offers.length ? { "automatic offers running": offers } : {};
}

async function disableExpired(ctx, request) {
  const ids = [...new Set((Array.isArray(request.discountIds) ? request.discountIds : []).map((id) => text(id, 128)).filter(Boolean))];
  if (!ids.length || ids.length > 50) refuse("Choose between 1 and 50 discount codes.");
  const today = shopDate(ctx.now);
  const at = ctx.now.getTime();
  const lines = [];
  for (const id of ids) {
    if (!isId(id)) refuse("One of those discount codes isn't valid.");
    const path = `discounts/${id}`;
    const { exists, data } = await ctx.read(path);
    if (!exists || data.isActive === false || data.madeFor) continue;
    const raw = String(data.expiryDate || "").trim();
    const day = raw.slice(0, 10);
    const isPast = /^\d{4}-\d{2}-\d{2}$/.test(day) && (day < today || (raw.length > 10 && Date.parse(raw) < at));
    if (!isPast) continue;
    lines.push(lineAt(path, data, ["isActive"], false, { on: nameOf(data), label: "Working", show: { from: "Yes", to: "Stopped" } }));
  }
  return { lines };
}

module.exports = {
  actions: {
    "offer.create": { kind: "code", log: "campaigns", ai: "(not for members of a membership: that is membership.change; not a pack of visits to a service: that is booking.service_change) title (what shoppers see) or code (what they type), type (percentage, fixed, free_shipping or buy_get), value? (percent or amount), buy? and get? (how many, for buy_get), spend? (smallest order), items? (fewest items), most? (the most taken off), once? (yes: once per customer), uses?, products? (ids) or tags?, from?, to?: an automatic discount with no code to type, or a code that needs more than a percent or an amount off everything. For a plain code use \"code\" instead", plan: offer, summary: (p) => (!p.make ? `Change the service “${p.name}”` : p.code ? `Make the code ${p.code}` : `Start the offer “${p.title}”`) },
    "friend.program": { kind: "setting", ai: "on? (yes or no), friend? (5, 10 or 15 percent, or free shipping), reward? (3, 5 or 10 dollars for the one who shared): the Tell a friend program", plan: friends, summary: () => "Change Tell a friend" },
    "bringback.set": { kind: "setting", ai: "email (hello: after a first order; missed: after a long while without one), on? (yes or no), after? (days: 1, 2 or 7 for hello; 60, 90 or 180 for missed): the emails that bring customers back", plan: bringBack, summary: (p) => `Change the email “${p.name}”` },
    "marketing.switch": { kind: "setting", ai: "what (review_photos: shoppers may add photos to reviews; ai_tools: AI tools like ChatGPT may read the shop), on (yes or no)", plan: marketingSwitch, summary: (p) => `Turn ${p.on ? "on" : "off"}: ${p.label}` },
    "discount.change": { kind: "code", log: "campaigns", ai: "discount (the code or the offer's name), working? (\"no\" stops it, \"yes\" starts it again), to? (new last day, or \"none\"), uses? (or \"none\"): stop or change a code or an automatic offer that is there", plan: change, summary: (p) => `Change the discount ${p.name}` },
    "discount.disable_expired": { kind: "code", log: "campaigns", plan: disableExpired, summary: (p) => `Turn off ${plural(p.lines.length, "expired discount code")}` },
  },
  opens: { 
    "social.draft": { kind: "send", ai: "product (one id), words (the whole post, written by you), where? (instagram, facebook, pinterest, tiktok; left out: everywhere connected), day? and time? (24-hour) to post it later: write a social post, to post now or on a day", plan: postOpen },
    "social.stop": { kind: "send", ai: "product? (id): stop a planned social post before it goes out (\"stop the mug post\")", plan: socialStop("stopPost", "Stop a planned post") },
    "social.retry": { kind: "send", ai: "product? (id): try a social post again that didn't go out", plan: socialStop("retryPost", "Try a post again") },
    "newsletter.stop": { kind: "send", ai: "subject? (words in it): stop a newsletter that is planned or being sent", plan: newsletterChange("stop") },
    "newsletter.resume": { kind: "send", ai: "subject?: carry on with a newsletter that paused", plan: newsletterChange("resume") },
    "discount.delete": { kind: "remove", ai: "discount (the code or the offer's name): delete a code or an offer for good. To only stop it, use discount.change", plan: discountDelete },
  },
  makes: { offer: { collection: "discounts", log: "campaigns", document: ({ data }, { at }) => ({ data: discountDocument(data, at) }), undo: () => ({ patch: { isActive: false } }) } },
  facts, discountDocument,
};
