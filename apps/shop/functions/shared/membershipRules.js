// GENERATED from src/shared/membershipRules.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Memberships & subscriptions (beta; LMB-PLATFORM tasks/todo/2026-11-18-memberships-m1.md): what a plan may be and what
// a member's state means. One source for the admin, the shop's Membership page and account, and the server
// (functions/shared/membershipRules.js is a generated copy; functions/memberships.js keeps the records).
//
// A plan is paid every month or every year on the shop's own card account, with an optional free trial. A member's
// state comes from the card provider's subscription (memberState), never from the browser.
Object.defineProperty(exports, "__esModule", { value: true });
exports.postFor = exports.POST_MESSAGES = exports.MAX_POST_BODY = exports.MAX_POST_TITLE = exports.MAX_POSTS = exports.mayPause = exports.dayOrdinal = exports.inStockWarning = exports.getsBox = exports.mayJoin = exports.hasPerks = exports.GIFT_MESSAGES = exports.MAX_GIFT_NAME = exports.MAX_GIFT_MESSAGE = exports.GIFT_MONTHS = exports.PLAN_MESSAGES = exports.MAX_INCLUDED_VISITS = exports.PLAN_INTERVALS = exports.BOX_COUNTRIES = exports.MAX_CUTOFF_DAY = exports.MAX_BOX_QUANTITY = exports.MAX_BOX_ITEMS = exports.MAX_MEMBER_PERCENT = exports.MAX_TRIAL_DAYS = exports.MAX_PLAN_MINOR = exports.MIN_PLAN_MINOR = exports.MAX_PERK = exports.MAX_PERKS = exports.MAX_PLAN_DESCRIPTION = exports.MAX_PLAN_NAME = exports.MAX_PLANS = void 0;
exports.cleanBox = cleanBox;
exports.cleanPlan = cleanPlan;
exports.giftPriceMinor = giftPriceMinor;
exports.cleanGift = cleanGift;
exports.giftEnd = giftEnd;
exports.memberState = memberState;
exports.planPriceWords = planPriceWords;
exports.memberUnitPrice = memberUnitPrice;
exports.memberFreeProduct = memberFreeProduct;
exports.cleanBoxAddress = cleanBoxAddress;
exports.boxMonth = boxMonth;
exports.shopDayOfMonth = shopDayOfMonth;
exports.shopHour = shopHour;
exports.paidByCutoff = paidByCutoff;
exports.boxShortfall = boxShortfall;
exports.nextBoxMonth = nextBoxMonth;
exports.cleanPost = cleanPost;
exports.memberBookingBenefit = memberBookingBenefit;
exports.MAX_PLANS = 8;
exports.MAX_PLAN_NAME = 60;
exports.MAX_PLAN_DESCRIPTION = 400;
exports.MAX_PERKS = 8;
exports.MAX_PERK = 100;
/** The lowest price: below this the card fee eats most of it. */
exports.MIN_PLAN_MINOR = 200;
/** The highest price one payment takes. */
exports.MAX_PLAN_MINOR = 500_000;
exports.MAX_TRIAL_DAYS = 60;
/** The most a plan can take off the shop's prices for its members (M2a). */
exports.MAX_MEMBER_PERCENT = 50;
/** Products in one plan's box (M3), and how many of each. */
exports.MAX_BOX_ITEMS = 10;
exports.MAX_BOX_QUANTITY = 10;
/** The latest cut-off day: every month has it. */
exports.MAX_CUTOFF_DAY = 28;
/** Where a box can be sent (the provider's own address step asks for these). */
exports.BOX_COUNTRIES = Object.freeze(["CA", "US"]);
exports.PLAN_INTERVALS = Object.freeze(["month", "year"]);
exports.MAX_INCLUDED_VISITS = 31;
exports.PLAN_MESSAGES = Object.freeze({
    name: "Give the plan a name.",
    interval: "Choose monthly or yearly.",
    price: (min, max) => `Enter a price from ${min} to ${max}.`,
    trial: `A free trial can be up to ${exports.MAX_TRIAL_DAYS} days.`,
    percent: `A member price can take 0 to ${exports.MAX_MEMBER_PERCENT}% off.`,
    boxItems: "Pick at least one product for the box.",
    boxQuantity: `Each product in the box can be 1 to ${exports.MAX_BOX_QUANTITY}.`,
    cutoff: `Choose a cut-off day from 1 to ${exports.MAX_CUTOFF_DAY}.`,
});
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/;
/** A plan's box, cleaned, or the problem. `undefined` or `null` (no box) gives null. Pure. */
function cleanBox(raw) {
    if (raw === undefined || raw === null || raw === false)
        return { box: null };
    const b = typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const items = [];
    for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, exports.MAX_BOX_ITEMS)) {
        const x = it && typeof it === "object" ? it : {};
        const bookId = typeof x.bookId === "string" && DOC_ID.test(x.bookId) ? x.bookId : "";
        if (!bookId)
            continue;
        const variantId = typeof x.variantId === "string" && DOC_ID.test(x.variantId) ? x.variantId : "";
        const quantity = x.quantity === undefined || x.quantity === "" ? 1 : Number(x.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > exports.MAX_BOX_QUANTITY)
            return { problem: exports.PLAN_MESSAGES.boxQuantity };
        const same = items.find((i) => i.bookId === bookId && (i.variantId || "") === variantId);
        if (same) {
            same.quantity = Math.min(exports.MAX_BOX_QUANTITY, same.quantity + quantity);
            continue;
        }
        items.push({ bookId, ...(variantId ? { variantId } : {}), quantity });
    }
    if (!items.length)
        return { problem: exports.PLAN_MESSAGES.boxItems };
    const cutoffDay = Number(b.cutoffDay);
    if (!Number.isInteger(cutoffDay) || cutoffDay < 1 || cutoffDay > exports.MAX_CUTOFF_DAY)
        return { problem: exports.PLAN_MESSAGES.cutoff };
    return { box: { items, cutoffDay } };
}
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** The owner's plan, cleaned, or the first problem with the field it is about. Prices are whole cents. Pure. */
function cleanPlan(raw) {
    const p = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const name = text(p.name, exports.MAX_PLAN_NAME);
    if (!name)
        return { problem: exports.PLAN_MESSAGES.name, field: "name" };
    const interval = p.interval === "year" ? "year" : p.interval === "month" ? "month" : null;
    if (!interval)
        return { problem: exports.PLAN_MESSAGES.interval, field: "interval" };
    const priceMinor = Number(p.priceMinor);
    if (!Number.isInteger(priceMinor) || priceMinor < exports.MIN_PLAN_MINOR || priceMinor > exports.MAX_PLAN_MINOR) {
        return { problem: exports.PLAN_MESSAGES.price(`$${(exports.MIN_PLAN_MINOR / 100).toFixed(2)}`, `$${(exports.MAX_PLAN_MINOR / 100).toLocaleString("en-CA")}`), field: "price" };
    }
    const trialDays = p.trialDays === undefined || p.trialDays === "" || p.trialDays === null ? 0 : Number(p.trialDays);
    if (!Number.isInteger(trialDays) || trialDays < 0 || trialDays > exports.MAX_TRIAL_DAYS)
        return { problem: exports.PLAN_MESSAGES.trial, field: "trial" };
    const memberPercent = p.memberPercent === undefined || p.memberPercent === "" || p.memberPercent === null ? 0 : Number(p.memberPercent);
    if (!Number.isInteger(memberPercent) || memberPercent < 0 || memberPercent > exports.MAX_MEMBER_PERCENT)
        return { problem: exports.PLAN_MESSAGES.percent, field: "percent" };
    const bookingPercent = p.bookingPercent === undefined || p.bookingPercent === "" || p.bookingPercent === null ? 0 : Number(p.bookingPercent);
    if (!Number.isInteger(bookingPercent) || bookingPercent < 0 || bookingPercent > exports.MAX_MEMBER_PERCENT)
        return { problem: exports.PLAN_MESSAGES.percent, field: "percent" };
    const includedVisits = p.includedVisits === undefined || p.includedVisits === "" || p.includedVisits === null ? 0 : Number(p.includedVisits);
    if (!Number.isInteger(includedVisits) || includedVisits < 0 || includedVisits > exports.MAX_INCLUDED_VISITS)
        return { problem: `Included visits can be 0 to ${exports.MAX_INCLUDED_VISITS} per month.`, field: "percent" };
    const includedServiceIds = [...new Set((Array.isArray(p.includedServiceIds) ? p.includedServiceIds : []).map((x) => text(x, 60)).filter(Boolean))].slice(0, 30);
    const perks = (Array.isArray(p.perks) ? p.perks : []).map((x) => text(x, exports.MAX_PERK)).filter(Boolean).slice(0, exports.MAX_PERKS);
    const boxed = cleanBox(p.box);
    if ("problem" in boxed)
        return { problem: boxed.problem, field: "box" };
    return {
        plan: {
            name,
            description: String(p.description ?? "").replace(/\r\n?/g, "\n").trim().slice(0, exports.MAX_PLAN_DESCRIPTION),
            perks,
            interval,
            priceMinor,
            trialDays,
            hidden: p.hidden === true,
            memberPercent,
            ...(bookingPercent > 0 ? { bookingPercent } : {}),
            ...(includedVisits > 0 ? { includedVisits } : {}),
            ...(includedServiceIds.length ? { includedServiceIds } : {}),
            ...(boxed.box ? { box: boxed.box } : p.gifts === true ? { gifts: true } : {}),
        },
    };
}
// ── Gift memberships (M5) ─────────────────────────────────────────────────────────────────────────────────────────
/** How many months a gift can be for. */
exports.GIFT_MONTHS = Object.freeze([3, 6, 12]);
exports.MAX_GIFT_MESSAGE = 300;
exports.MAX_GIFT_NAME = 100;
const EMAIL = /^[^\s@<>",;]{1,64}@[^\s@<>",;]{1,190}\.[A-Za-z]{2,24}$/;
/** What a gift of `months` costs, paid once: the plan's monthly price that many times (a yearly plan by twelfths). Pure. */
function giftPriceMinor(plan, months) {
    if (!exports.GIFT_MONTHS.includes(months) || !Number.isInteger(plan?.priceMinor) || plan.priceMinor <= 0)
        return 0;
    return plan.interval === "year" ? Math.round((plan.priceMinor * months) / 12) : plan.priceMinor * months;
}
exports.GIFT_MESSAGES = Object.freeze({
    months: "Choose 3, 6 or 12 months.",
    email: "Enter the email address of the person the gift is for.",
    self: "A gift is for someone else. To join yourself, choose Join.",
});
/** A gift as the buyer typed it, cleaned, or the first problem. `buyerEmail` keeps a gift from going to the buyer. Pure. */
function cleanGift(raw, buyerEmail = "") {
    const g = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});
    const months = Number(g.months);
    if (!exports.GIFT_MONTHS.includes(months))
        return { problem: exports.GIFT_MESSAGES.months, field: "months" };
    const email = String(g.email ?? "").trim().toLowerCase().slice(0, 254);
    if (!EMAIL.test(email))
        return { problem: exports.GIFT_MESSAGES.email, field: "email" };
    if (buyerEmail && email === String(buyerEmail).trim().toLowerCase())
        return { problem: exports.GIFT_MESSAGES.self, field: "email" };
    const name = text(g.name, exports.MAX_GIFT_NAME);
    const message = String(g.message ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, exports.MAX_GIFT_MESSAGE);
    return { gift: { months, to: { email, name }, message } };
}
/** The day a gift of `months` from `startIso` ends: the same day of the month, clamped to the month's last day. Pure. */
function giftEnd(startIso, months) {
    const start = new Date(startIso);
    if (!Number.isFinite(start.getTime()) || !Number.isInteger(months) || months <= 0)
        return "";
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1, start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds()));
    const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    end.setUTCDate(Math.min(start.getUTCDate(), last));
    return end.toISOString();
}
/** A member's state from the provider's subscription status (Stripe's words). Pure. */
function memberState(status, cancelAtPeriodEnd = false, pausedForever = false) {
    // Paused by the member (M3c): payments held with no end date. A skipped month has an end date and stays active.
    if (pausedForever && !cancelAtPeriodEnd && (status === "active" || status === "trialing"))
        return "paused";
    switch (String(status || "")) {
        case "trialing": return cancelAtPeriodEnd ? "ending" : "trial";
        case "active": return cancelAtPeriodEnd ? "ending" : "active";
        case "past_due":
        case "unpaid":
        case "paused": return "pastDue";
        case "incomplete": return "pending";
        case "incomplete_expired":
        case "canceled": return "ended";
        default: return "pending";
    }
}
/** Whether a member gets their perks now: a trial, paid up, ending later, or a failed payment still being retried. */
const hasPerks = (state) => state === "trial" || state === "active" || state === "ending" || state === "pastDue";
exports.hasPerks = hasPerks;
/** Whether this person may join again: only once their last membership has ended (or never started). */
const mayJoin = (states) => states.every((s) => s === "ended" || s === "pending");
exports.mayJoin = mayJoin;
/** "$15.00 a month", "$150.00 a year" (English) or "15,00 $ par mois" (French). Pure. */
function planPriceWords(priceMinor, interval, currency = "CAD", locale = "en-CA") {
    const fr = /^fr/i.test(locale);
    const money = new Intl.NumberFormat(fr ? "fr-CA" : "en-CA", { style: "currency", currency: String(currency || "CAD").toUpperCase() }).format(priceMinor / 100);
    if (fr)
        return `${money} par ${interval === "year" ? "année" : "mois"}`;
    return `${money} a ${interval}`;
}
/**
 * A product's member price: the shop's unit price less the plan's percent, to the cent (rounded half up), never below
 * zero. 0 percent, or a price that isn't a number, gives the price back. Pure; the server uses it in priceOrder (M2a).
 */
function memberUnitPrice(price, percent) {
    if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(percent) || percent <= 0)
        return price;
    const cents = Math.round(price * 100);
    return Math.max(0, Math.round(cents * (100 - Math.min(percent, exports.MAX_MEMBER_PERCENT)) / 100)) / 100;
}
const DIGITAL_FORMAT = /digital|e-book|ebook|epub|pdf|audiobook/i;
/**
 * Free for members (Memberships M2b): a download the owner gives to members at no cost. Only downloads count: the
 * chosen edition must be digital, or, with none chosen, the product itself. The server prices it; the page only says so.
 */
function memberFreeProduct(book, variant) {
    if (!book || book.memberFree !== true)
        return false;
    if (variant)
        return variant.digital === true || variant.isDigital === true;
    return book.digital === true || book.isDigital === true || DIGITAL_FORMAT.test(String(book.format || ""));
}
function cleanBoxAddress(raw) {
    const a = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const field = (v, max) => text(v, max);
    const country = field(a.country, 2).toUpperCase();
    const out = { name: field(a.name, 100), line1: field(a.line1, 120), line2: field(a.line2, 120), city: field(a.city, 80), state: field(a.state, 40).toUpperCase(), postalCode: field(a.postalCode ?? a.postal_code, 12).toUpperCase(), country };
    if (!out.name || !out.line1 || !out.city || !out.postalCode || !exports.BOX_COUNTRIES.includes(country))
        return null;
    return out;
}
/** "2026-12": the month a box belongs to, on the shop's clock. Pure. */
function boxMonth(nowMs, zone) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit" }).formatToParts(new Date(nowMs));
    const get = (t) => parts.find((p) => p.type === t)?.value || "";
    return `${get("year")}-${get("month")}`;
}
/** The day of the month on the shop's clock (1 to 31). Pure. */
function shopDayOfMonth(nowMs, zone) {
    return Number(new Intl.DateTimeFormat("en-CA", { timeZone: zone, day: "numeric" }).format(new Date(nowMs)));
}
/** Who gets this month's box: paid members only (not a free trial, not a payment being retried). */
const getsBox = (state) => state === "active" || state === "ending";
exports.getsBox = getsBox;
/** The shop-clock hour (0 to 23). Pure. */
function shopHour(nowMs, zone) {
    return Number(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(new Date(nowMs))) % 24;
}
/**
 * Whether a member was paid up by this month's cut-off: their paid time (the trial's end, else the start) is before the
 * cut-off day's end in `month`. Someone who started paying after the cut-off gets next month's box. Pure.
 */
function paidByCutoff(m, month, cutoffDay, zone) {
    const from = Date.parse(m.trialEnd || m.startedAt || "");
    if (!Number.isFinite(from))
        return true;
    const fromMonth = boxMonth(from, zone);
    if (fromMonth < month)
        return true;
    if (fromMonth > month)
        return false;
    return shopDayOfMonth(from, zone) <= cutoffDay;
}
/** The days the owner hears about short stock: the three days before the cut-off. Pure. */
const inStockWarning = (day, cutoffDay) => day < cutoffDay && day >= cutoffDay - 3;
exports.inStockWarning = inStockWarning;
/**
 * What this month's boxes need that the shelf doesn't have: for each box line, members × quantity against the counted
 * stock. A product not counted (stock not tracked, or backorders allowed) is never short; a missing one has 0. Pure.
 */
function boxShortfall(items, members, getBook) {
    if (!(members > 0))
        return [];
    const need = new Map();
    for (const item of items) {
        const key = `${item.bookId}|${item.variantId || ""}`;
        const book = getBook(item.bookId);
        const variant = item.variantId ? (book?.variants || []).find((v) => v.id === item.variantId) : null;
        const title = [book?.title || "A product that was removed", variant?.name].filter(Boolean).join(", ");
        const counted = !book || (book.trackInventory === true && book.allowBackorder !== true);
        if (!counted)
            continue;
        const have = !book ? 0 : item.variantId ? Math.max(0, Number(variant ? (variant.stockLevel ?? variant.stock) : 0) || 0) : Math.max(0, Number(book.stockLevel) || 0);
        const line = need.get(key) || { bookId: item.bookId, variantId: item.variantId || "", title, need: 0, have };
        line.need += members * item.quantity;
        need.set(key, line);
    }
    return [...need.values()].filter((l) => l.need > l.have);
}
/** "15th": a day of the month in words. Pure. */
const dayOrdinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
exports.dayOrdinal = dayOrdinal;
/**
 * The box month a "Skip next box" applies to (M3c): this month while its cut-off is still to come (shop time), else
 * next month. Pure.
 */
function nextBoxMonth(nowMs, cutoffDay, zone) {
    const month = boxMonth(nowMs, zone);
    if (shopDayOfMonth(nowMs, zone) < cutoffDay)
        return month;
    const [y, m] = month.split("-").map(Number);
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}
/** Whether a member may skip or pause now (M3c): only while paid up and not set to end. */
const mayPause = (state) => state === "active";
exports.mayPause = mayPause;
// ── Members' posts (M5b) ──────────────────────────────────────────────────────────────────────────────────────────
// The owner writes to members: a title and words, for every plan or only some. Members read them in their account.
exports.MAX_POSTS = 100;
exports.MAX_POST_TITLE = 120;
exports.MAX_POST_BODY = 5000;
exports.POST_MESSAGES = Object.freeze({
    title: "Give the post a title.",
    body: "Write something for your members.",
});
/** A post as the owner typed it, cleaned, or the first problem. `planIds` empty means every plan. Pure. */
function cleanPost(raw) {
    const p = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});
    const title = text(p.title, exports.MAX_POST_TITLE);
    if (!title)
        return { problem: exports.POST_MESSAGES.title, field: "title" };
    const body = String(p.body ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, exports.MAX_POST_BODY);
    if (!body)
        return { problem: exports.POST_MESSAGES.body, field: "body" };
    const planIds = [...new Set((Array.isArray(p.planIds) ? p.planIds : []).map((x) => String(x)).filter((x) => /^[A-Za-z0-9_-]{6,40}$/.test(x)))].slice(0, exports.MAX_PLANS);
    return { post: { title, body, planIds, email: p.email === true } };
}
/** Whether a member of `planId` sees a post for `planIds` (empty: every plan). Pure. */
const postFor = (planIds, planId) => !planIds?.length || planIds.includes(planId);
exports.postFor = postFor;
/** Computes a member's booking benefit for a specific service and current monthly usage. Pure. */
function memberBookingBenefit(plan, serviceId, usedThisMonth) {
    const visits = plan.includedVisits || 0;
    const eligibleForIncluded = visits > 0 && (!plan.includedServiceIds?.length || plan.includedServiceIds.includes(serviceId));
    const includedLeft = eligibleForIncluded ? Math.max(0, visits - Math.max(0, usedThisMonth)) : 0;
    const discountPercent = Math.max(0, plan.bookingPercent || 0);
    return {
        planName: plan.name,
        includedLeft,
        discountPercent,
        eligibleForIncluded,
    };
}
