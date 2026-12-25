// The features that came to the shop on 24 December 2026, as the helper sets them up: the extra features' own switches,
// checkout questions, rules, points, the birthday treat, the welcome offer, campaign links, prices by country, trade
// prices, filters and notes on a day. Each saves exactly what its own page saves, so the page, the shop and Undo agree.
// Anything with a person in it (a repeat delivery, a shop asking for trade prices) is found in the owner's browser
// (admin/helper/finishExtras.ts), and nothing about them comes back to the AI.
"use strict";
const { refuse, text, given, listed, plural, money, count, day, yes, idFrom, dayWords, lineAt, same } = require("./common");
const { lower, emailOf } = require("./people");
const { findOrder } = require("./orders");
const { EXTRA_FEATURES } = require("../shared/extraFeatures");
const { featureOn } = require("../shared/featureSwitches");
const { cleanQuestion, cleanQuestions, MAX_QUESTIONS } = require("../shared/checkoutQuestions");
const { cleanOwnerRules } = require("../shared/ownerRules");
const { cleanLoyalty, cleanBonusWeeks, MAX_BONUS_WEEKS } = require("../shared/loyalty");
const { birthdayChoice, BIRTHDAY_DAYS } = require("../shared/birthdayTreat");
const { welcomeChoice, welcomeOnWebsite, welcomeWords, LONGEST_WELCOME_DAYS } = require("../shared/welcomeOffer");
const { CAMPAIGN_PLACES, CAMPAIGN_NAME_MAX, campaignPath, campaignSlug } = require("../shared/campaignLinks");
const { cleanCountryPrice, COUNTRY_CURRENCIES, MIN_PERCENT, MAX_PERCENT, MAX_OWN_PRICES, ownKey } = require("../shared/countryPrices");
const { cleanTradeRules, tradeLadder, MAX_TRADE_PERCENT, MAX_TRADE_STEPS, MAX_TRADE_QTY } = require("../shared/tradeRules");
const { shopCurrencyOf } = require("../shared/shopCurrency");
const { shopDate } = require("../shared/preorder");
const { shopConfig } = require("../shopConfig");

const WEBSITE = "settings/website", EMAILS = "settings/notifications", BOOKING = "bookingSettings/main";
const state = (on) => (on ? "On" : "Off");
const none = (value) => ["none", "no", "off", "0", "remove", "clear"].includes(lower(value));
const oneOf = (list, value, words) => { const said = lower(value).replace(/[\s-]+/g, "_"); return list.find((id) => id.toLowerCase() === said) || refuse(words); };
const percent = (value, low, high, words) => { const n = Number(String(value).replace("%", "").trim()); return Number.isInteger(n) && n >= low && n <= high ? n : refuse(words); };
/** One saved thing changed as a whole, only when it really is different. */
const whole = (path, data, at, now, next, words, on, label = on) => (same(now, next) ? [] : [lineAt(path, data, at, next, { on, label, show: { from: words(now), to: words(next) } })]);

// ── The extra features' switches (Settings › Your shop › Extra features) ──
const EXTRA_IDS = EXTRA_FEATURES.map((f) => f.id);
async function featureSwitch(ctx, request) {
  const id = oneOf(EXTRA_IDS, request.feature, `Say which: ${listed(EXTRA_FEATURES.map((f) => f.label.toLowerCase()), 12)}.`), to = yes(request.on);
  const { label, kept } = EXTRA_FEATURES.find((f) => f.id === id);
  const platform = (await ctx.read("platform/features")).data;
  if ((Array.isArray(platform.off) ? platform.off : []).includes(id)) refuse(`Your shop doesn't have ${label.toLowerCase()} just now.`);
  const { data } = await ctx.read(WEBSITE);
  if (!featureOn(data, id)) refuse(`Your shop doesn't have ${label.toLowerCase()} just now.`);
  const lines = [], was = data.extras?.[id];
  if (was !== to) lines.push(lineAt(WEBSITE, data, ["extras", id], to, { on: label, label: "In your shop", show: { from: typeof was === "boolean" ? state(was) : "Not chosen yet", to: to ? "On" : `Off. ${kept}` } }));
  // Points earn by their own switch: the two always move together (functions/pointsDesk.js flip).
  if (id === "points") {
    const { data: booking } = await ctx.read(BOOKING), now = cleanLoyalty(booking.loyalty);
    if (now.on !== to) lines.push(lineAt(BOOKING, booking, ["loyalty"], { ...now, on: to }, { on: label, label: "Customers earn points", show: { from: state(now.on), to: state(to) } }));
  }
  return { lines, label, on: to };
}

// ── Checkout questions (Settings › Checkout questions) ──
const QUESTION_WORDS = { date: "A day", text: "A short answer", long: "A longer answer", pick: "One of a list", yes: "Yes or no", other: "Something else" };
const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const namesOf = (list) => String(Array.isArray(list) ? list.join(",") : list ?? "").split(/[,;]/).map((v) => text(v, 60)).filter(Boolean);
const weekdays = (value) => {
  if (/every ?day|any day|all days/i.test(String(value))) return [0, 1, 2, 3, 4, 5, 6];
  if (/^weekdays$/i.test(String(value).trim())) return [1, 2, 3, 4, 5];
  if (/^weekends?$/i.test(String(value).trim())) return [0, 6];
  return namesOf(value).map((w) => { const i = WEEK.findIndex((d) => d.startsWith(lower(w).slice(0, 3)) && w.length >= 3); return i < 0 ? refuse("Give the days of the week by name.") : i; });
};
async function questionFields(ctx, request, was = {}) {
  const next = { ...was };
  if (given(request.words)) next.label = text(request.words, 120);
  if (given(request.kind)) next.kind = oneOf(Object.keys(QUESTION_WORDS), request.kind, "A question can ask for a day, a short answer, a longer answer, one of a list, yes or no, or something else.");
  if (given(request.choices)) next.choices = namesOf(request.choices).map((label) => (was.choices || []).find((c) => lower(c.label) === lower(label)) || { id: idFrom("choice", lower(label)), label });
  if (given(request.help)) next.help = none(request.help) ? "" : text(request.help, 200);
  if (given(request.must)) next.required = yes(request.must);
  if (given(request.products)) next.only = none(request.products) || /^(all|any|every)/i.test(String(request.products)) ? [] : (await ctx.products(request.products, { max: 50 })).map((p) => p.id);
  if (given(request.notice)) next.notice = count(request.notice, "Give the notice in days.");
  if (given(request.days)) next.weekdays = weekdays(request.days);
  if (next.kind === "pick" && !(next.choices || []).length) refuse("Say what they can pick from.");
  if (next.kind === "pick" && next.choices.length > 12) refuse("A list holds up to 12 choices.");
  return cleanQuestion(next) || refuse("Say what the question asks.");
}
const questionSaid = (q) => (!q ? "Not asked" : [`“${q.label}”`, `${QUESTION_WORDS[q.kind]}${q.kind === "pick" ? `: ${listed(q.choices.map((c) => c.label), 12)}` : ""}`, q.required ? "Must be answered" : "Can be skipped", q.only.length ? `Only with ${plural(q.only.length, "product")}` : "Every order",
  ...(q.kind === "date" ? [`${plural(q.notice, "day")}' notice`.replace("1 day'", "1 day's"), listed(q.weekdays.map((d) => WEEK[d].replace(/^./, (c) => c.toUpperCase())), 7)] : [])].join(". "));
async function questionAdd(ctx, request) {
  const { data } = await ctx.read(WEBSITE), all = cleanQuestions(data.checkoutQuestions);
  if (all.length >= MAX_QUESTIONS) refuse(`You ask ${MAX_QUESTIONS} questions already, which is the most. Take one away first.`);
  if (!given(request.words)) refuse("Say what the question asks.");
  const id = idFrom("question", lower(request.words));
  if (all.some((q) => q.id === id || lower(q.label) === lower(request.words))) refuse("You ask that already.");
  const q = await questionFields(ctx, { ...request, kind: request.kind || (given(request.choices) ? "pick" : "text") }, { id, help: "", required: false, only: [], choices: [] });
  return { lines: [lineAt(WEBSITE, data, ["checkoutQuestions", `#${id}`], q, { on: "Checkout", label: "New question", show: { from: "Not asked", to: questionSaid(q) } })] };
}
async function questionNow(ctx, wanted) {
  const { data } = await ctx.read(WEBSITE), all = cleanQuestions(data.checkoutQuestions), said = lower(wanted);
  if (!all.length) refuse("Your checkout asks no questions of your own yet.");
  const found = !said && all.length === 1 ? all : all.filter((q) => lower(q.label) === said), near = found.length ? found : all.filter((q) => said && lower(q.label).includes(said));
  return near.length === 1 ? { data, q: near[0] } : refuse(`Which question: ${listed(all.map((q) => `“${q.label}”`), 8)}?`);
}
async function questionChange(ctx, request) {
  const { data, q } = await questionNow(ctx, request.question);
  if (given(request.ask) && !yes(request.ask)) return { lines: [lineAt(WEBSITE, data, ["checkoutQuestions", `#${q.id}`], null, { on: "Checkout", label: "Question", show: { from: questionSaid(q), to: "Not asked any more. Old orders keep their answers." } })] };
  const next = await questionFields(ctx, request, q);
  return { lines: whole(WEBSITE, data, ["checkoutQuestions", `#${q.id}`], q, next, questionSaid, "Checkout", "Question") };
}

// ── Rules (Settings › Rules) ──
const RULES = {
  big: ["Big orders", (r) => `Over $${r.amount}: marked “${r.mark}”${r.email ? ", and you get an email" : ""}`],
  first: ["A first order", (r) => `Your to-do says “${r.todo}”`],
  regular: ["A regular customer", (r) => `After ${plural(r.times, "order")}: joins the group “${r.group}”`],
  sold_out: ["Something sells out", () => "It's hidden, and comes back when there is stock"],
  late: ["An order waits too long", (r) => `After ${plural(r.days, "day")}: it needs your attention`],
  abroad: ["An order going abroad", () => "It's held until you have looked at it"],
};
async function ruleSet(ctx, request) {
  const which = oneOf(Object.keys(RULES), request.rule, `Say which: ${listed(Object.values(RULES).map(([name]) => name.toLowerCase()), 8)}.`), id = which === "sold_out" ? "soldOut" : which;
  const { data } = await ctx.read("ruleBook/main"), now = cleanOwnerRules(data)[id], next = { ...now, on: given(request.on) ? yes(request.on) : true }, [name, does] = RULES[which];
  const only = (field, ids) => { if (given(request[field]) && !ids.includes(id)) refuse(`“${name}” doesn't have that. Change it on the Rules page.`); return given(request[field]); };
  if (only("amount", ["big"])) next.amount = money(request.amount, "Say over how much.");
  if (only("times", ["regular"])) next.times = count(request.times, "Say after how many orders.");
  if (only("days", ["late"])) next.days = count(request.days, "Say after how many days.");
  if (only("words", ["big", "first", "regular"])) next[{ big: "mark", first: "todo", regular: "group" }[id]] = text(request.words, 60);
  if (only("email", ["big"])) next.email = yes(request.email);
  const clean = cleanOwnerRules({ [id]: next })[id];
  if (!same(clean, next)) refuse({ regular: "A regular is someone with 2 to 50 orders, and the group's name can have 40 letters.", late: "An order can wait 1 to 14 days.", big: "Give an amount above 0, and a mark of up to 24 letters." }[id] || "Keep it under 60 letters.");
  return { name, lines: whole("ruleBook/main", data, [id], now, clean, (r) => (r.on ? `On. ${does(r)}` : "Off"), name, "Rule") };
}

// ── Points and the birthday treat (Customers › Points) ──
const span = (w) => `${dayWords(w.from)}${w.to === w.from ? "" : ` to ${dayWords(w.to)}`}`;
const loyaltySaid = (l) => [`${plural(l.perDollar, "point")} for each dollar`, ...(l.perVisit ? [`${plural(l.perVisit, "point")} a visit`] : []), l.onOrders ? "Orders count" : "Only visits count", `$${l.rewardMinor / 100} off at ${plural(l.rewardPoints, "point")}`, `A reward works for ${plural(l.rewardDays, "day")}`,
  ...l.bonusWeeks.map((w) => `${w.times === 3 ? "Triple" : "Double"} points ${span(w)}`)].join(". ");
async function pointsRules(ctx, request) {
  const { data } = await ctx.read(BOOKING), now = cleanLoyalty(data.loyalty), next = { ...now };
  if (given(request.per_dollar)) next.perDollar = count(request.per_dollar, "Say how many points for each dollar.");
  if (given(request.per_visit)) next.perVisit = count(request.per_visit, "Say how many points for a visit.");
  if (given(request.on_orders)) next.onOrders = yes(request.on_orders);
  if (given(request.reward_at)) next.rewardPoints = count(request.reward_at, "Say how many points a reward costs.");
  if (given(request.reward)) next.rewardMinor = Math.round(money(request.reward, "Say how much a reward takes off.") * 100);
  if (given(request.reward_days)) next.rewardDays = count(request.reward_days, "Say how many days a reward works for.");
  if (given(request.bonus_from) || given(request.bonus_to)) {
    if (none(request.bonus_from)) next.bonusWeeks = [];
    else {
      const from = day(request.bonus_from || request.bonus_to), to = day(request.bonus_to || request.bonus_from), times = given(request.bonus_times) ? count(request.bonus_times) : 2;
      if (to < shopDate(ctx.now)) refuse("Those days have passed.");
      if (![2, 3].includes(times)) refuse("Bonus days count points double or triple.");
      const ahead = now.bonusWeeks.filter((w) => w.to >= shopDate(ctx.now));
      if (ahead.length >= MAX_BONUS_WEEKS) refuse(`You have ${MAX_BONUS_WEEKS} bonus stretches planned already.`);
      next.bonusWeeks = cleanBonusWeeks([...ahead, { from, to, times }]);
      if (next.bonusWeeks.length !== ahead.length + 1) refuse("A bonus stretch starts before it ends, and lasts up to two months.");
    }
  }
  const clean = { ...cleanLoyalty(next), on: now.on };
  if (!same(clean, next)) refuse("One of those is outside what points allow: up to 20 for each dollar and up to 1,000 a visit. See the Points page for the rest.");
  return { lines: whole(BOOKING, data, ["loyalty"], now, clean, loyaltySaid, "Points", "How points work") };
}
async function birthday(ctx, request) {
  const { data } = await ctx.read(EMAILS), was = data.birthday_treat || {}, now = birthdayChoice(was), next = { ...now, enabled: given(request.on) ? yes(request.on) : true };
  if (given(request.amount)) { next.value = money(request.amount, "Say how much they get off."); if (next.value < 1 || next.value > 500) refuse("A birthday treat takes $1 to $500 off."); }
  if (given(request.days)) next.days = BIRTHDAY_DAYS.includes(Number(request.days)) ? Number(request.days) : refuse("The code can work for 7, 14, 30 or 60 days.");
  if (given(request.send)) next.send = oneOf(["day", "week"], request.send, "It goes on the day itself, or at the start of that week.");
  const said = (c) => (c.enabled ? `On: $${c.value} off, sent ${c.send === "day" ? "on the day" : "at the start of the week"}, works for ${c.days} days` : "Off");
  return { lines: same(now, next) ? [] : Object.keys(next).filter((k) => !same(now[k], next[k])).map((k, i) => lineAt(EMAILS, data, ["birthday_treat", k], next[k], { on: "Birthday treat", label: { enabled: "Sent", value: "They get", days: "The code works for", send: "Goes" }[k], show: { from: i ? partOf(now, k) : said(now), to: i ? partOf(next, k) : said(next) } })) };
}
const partOf = (c, k) => ({ enabled: state(c.enabled), value: `$${c.value} off`, days: `${c.days} days`, send: c.send === "day" ? "On the day" : "At the start of the week" })[k];

// ── The welcome offer (Marketing › Newsletter › Welcome offer) ──
async function welcome(ctx, request) {
  const { data } = await ctx.read(EMAILS), { data: site } = await ctx.read(WEBSITE);
  const now = welcomeChoice(data.welcome_offer), next = { ...now, enabled: given(request.on) ? yes(request.on) : true };
  if (given(request.gives)) {
    const said = lower(request.gives), n = Number(said.replace(/[^0-9.]/g, ""));
    const offer = /ship/.test(said) ? { type: "freeship", value: 0 } : /%|percent/.test(said) ? { type: "percentage", value: n } : { type: "fixed", value: n };
    if (offer.type !== "freeship" && !(n > 0 && (offer.type === "fixed" || n <= 100))) refuse("Say what they get: 10%, $5 or free shipping.");
    next.offer = offer;
  }
  if (given(request.days)) next.days = none(request.days) || /any/i.test(String(request.days)) ? null : percent(request.days, 1, LONGEST_WELCOME_DAYS, "The code can work for 1 to 365 days, or any time.");
  const said = (c) => (c.enabled ? `On: ${welcomeWords(c.offer)}, ${c.days ? `works for ${plural(c.days, "day")}` : "works any time"}` : "Off");
  if (same(now, next)) return { lines: [] };
  const lines = [];
  // "Any time" is a saved null, and a line that ends in null takes its field out (which reads as 14 days), so the
  // offer is then written as one piece, both ways.
  const whole = now.days === null || next.days === null;
  if (whole && !same(now, next)) lines.push(lineAt(EMAILS, data, ["welcome_offer"], { ...data.welcome_offer, ...next }, { on: "Welcome offer", label: "For people who join your newsletter", show: { from: said(now), to: said(next) } }));
  if (!whole && now.enabled !== next.enabled) lines.push(lineAt(EMAILS, data, ["welcome_offer", "enabled"], next.enabled, { on: "Welcome offer", label: "For people who join your newsletter", show: { from: said(now), to: said(next) } }));
  if (!whole && !same(now.offer, next.offer)) lines.push(lineAt(EMAILS, data, ["welcome_offer", "offer"], next.offer, { on: "Welcome offer", label: "They get", show: { from: welcomeWords(now.offer), to: welcomeWords(next.offer) } }));
  if (!whole && now.days !== next.days) lines.push(lineAt(EMAILS, data, ["welcome_offer", "days"], next.days, { on: "Welcome offer", label: "The code works for", show: { from: now.days ? plural(now.days, "day") : "Any time", to: next.days ? plural(next.days, "day") : "Any time" } }));
  // What the sign-up box may promise, in the settings shoppers can read (adminApi tellWebsiteOfWelcome).
  const told = welcomeOnWebsite(next), wasTold = site.welcomeOffer ?? null;
  if (!same(wasTold, told)) lines.push(lineAt(WEBSITE, site, ["welcomeOffer"], told, { on: "Welcome offer", label: "Your sign-up box says", show: { from: wasTold ? welcomeWords(wasTold) : "Nothing about it", to: told ? welcomeWords(told) : "Nothing about it" } }));
  return { lines };
}

// ── Campaign links (Marketing › Campaign links) ──
const PLACE_WORDS = { poster: "A poster", parcel: "A card in a parcel", market: "A market stall", window: "The window", instagram: "Instagram", email: "An email", other: "Somewhere else" };
async function campaignMake(ctx, request) {
  const name = text(request.name, CAMPAIGN_NAME_MAX);
  if (!name) refuse("Give the link a name, like Winter market poster.");
  const said = lower(request.place), place = CAMPAIGN_PLACES.includes(said) ? said : "other", placeName = place === "other" ? text(request.place, 40) : "";
  const { data: site } = await ctx.read(WEBSITE);
  let goes = { opens: "home", path: "/", opensName: "" };
  if (given(request.product)) {
    const [{ book }] = await ctx.products(request.product, { max: 1 });
    if (book.status !== "published" || !book.slug) refuse(`${text(book.title, 120)} isn't in your shop yet, so a link can't open it.`);
    goes = { opens: "product", path: `/products/${book.slug}`, opensName: text(book.title, 120) };
  } else if (given(request.collection)) {
    const c = (site.collections || []).find((x) => x?.id === request.collection || lower(x?.name) === lower(request.collection)) || refuse(`There's no collection called ${text(request.collection, 80)}.`);
    if (c.hidden || !c.slug) refuse(`${text(c.name, 80)} is hidden, so a link can't open it.`);
    goes = { opens: "collection", path: `/collections/${c.slug}`, opensName: text(c.name, 120) };
  } else if (given(request.page)) {
    const path = campaignPath(String(request.page).replace(/^https?:\/\/[^/]+/i, "") || "/") || refuse("Give a page of your own website, like /about.");
    if (path !== "/") goes = { opens: "own", path, opensName: "" };
  }
  let discount = "";
  if (given(request.code) && !none(request.code)) {
    discount = text(request.code, 32).toUpperCase();
    const found = (await ctx.get(ctx.db.collection("discounts").where("code", "==", discount))).docs.map((d) => d.data()).find((d) => d.isActive !== false);
    if (!found) refuse(`There's no working code ${discount}. Make it first, then the link.`);
  }
  let slug = campaignSlug(name);
  for (let n = 2; (await ctx.get(ctx.db.collection("campaignLinks").doc(slug))).exists; n += 1) slug = `${campaignSlug(name)}-${n}`;
  return { lines: [], make: { type: "campaignLink", id: slug, data: { name, place, placeName, ...goes, discount },
    rows: [["The link", `Your web address, then /go/${slug}`], ["Opens", goes.opensName || (goes.path === "/" ? "Your home page" : goes.path)], ["Goes on", placeName || PLACE_WORDS[place]], ...(discount ? [["Fills in the code", discount]] : [])] } };
}

// ── Prices by country (Products › Prices by country) ──
const CURRENCY_WORDS = { USD: "US dollars", EUR: "euros", GBP: "pounds", AUD: "Australian dollars", CAD: "Canadian dollars" };
const ENDINGS = { whole: "end in a whole number", 99: "end in .99", 90: "end in .90", none: "end as they come out" };
async function countryPrice(ctx, request) {
  const code = oneOf(COUNTRY_CURRENCIES, request.money, `Say which: ${listed(Object.values(CURRENCY_WORDS), 6)}.`), name = CURRENCY_WORDS[code];
  if (code === shopCurrencyOf(shopConfig.currency)) refuse(`Your shop's own prices are in ${name} already.`);
  const { data } = await ctx.read(WEBSITE), now = cleanCountryPrice(data.countryPrices?.[code]), next = { ...now, on: given(request.on) ? yes(request.on) : true, own: { ...now.own } };
  if (given(request.percent)) next.percent = percent(request.percent, MIN_PERCENT, MAX_PERCENT, `Give a percentage from ${MIN_PERCENT} to ${MAX_PERCENT}. A minus makes it lower.`);
  if (given(request.ending)) next.ending = Object.keys(ENDINGS).find((e) => e === lower(request.ending).replace(/^0?\./, "")) || refuse("Prices can end in a whole number, .99, .90, or as they come out.");
  const lines = [];
  if (given(request.product)) {
    const [{ id, book }] = await ctx.products(request.product, { max: 1 }), key = ownKey(id);
    if (!given(request.price)) refuse("Say its price there.");
    if (none(request.price)) delete next.own[key]; else next.own[key] = money(request.price);
    if (next.own[key] === 0) refuse("Give a price above 0.");
    if (Object.keys(next.own).length > MAX_OWN_PRICES) refuse(`One country holds up to ${MAX_OWN_PRICES} prices of its own.`);
    if (!same(now.own[key], next.own[key])) lines.push({ own: text(book.title, 200), from: now.own[key], to: next.own[key] });
  }
  const said = (c) => (c.on ? [`On: ${c.percent ? `${Math.abs(c.percent)}% ${c.percent > 0 ? "more" : "less"} than at home` : "the same as at home, at the day's rate"}, and prices ${ENDINGS[c.ending]}`, ...lines.map((l) => { const p = c === next ? l.to : l.from; return `${l.own}: ${p === undefined ? "worked out from your price" : p}`; })].join(". ") : "Off: they pay your home prices at the day's rate");
  return { name, lines: whole(WEBSITE, data, ["countryPrices", code], now, next, said, `Prices in ${name}`, "What people pay") };
}

// ── Trade prices (Customers › Trade accounts) ──
async function tradePrices(ctx, request) {
  const { data } = await ctx.read("tradeRules/main"), now = cleanTradeRules(data), next = { ...now, steps: [...now.steps] };
  const off = (value) => percent(value, 0, MAX_TRADE_PERCENT, `Give a percentage from 0 to ${MAX_TRADE_PERCENT}.`);
  if (given(request.percent)) next.percentOff = off(request.percent);
  if (given(request.more_from) || given(request.more_percent)) {
    if (none(request.more_from)) next.steps = [];
    else {
      const minQty = count(request.more_from, "Say from how many."), percentOff = off(request.more_percent);
      if (minQty < 2 || minQty > MAX_TRADE_QTY) refuse(`More off can start from 2 to ${MAX_TRADE_QTY} of one product.`);
      next.steps = [...next.steps.filter((s) => s.minQty !== minQty), { minQty, percentOff }].sort((a, b) => a.minQty - b.minQty);
      if (next.steps.length > MAX_TRADE_STEPS) refuse(`There can be ${MAX_TRADE_STEPS} steps. Take one away on the Trade accounts page first.`);
    }
  }
  if (given(request.first_order)) next.minFirst = none(request.first_order) ? 0 : money(request.first_order, "Say the smallest first order.");
  if (given(request.later_orders)) next.minNext = none(request.later_orders) ? 0 : money(request.later_orders, "Say the smallest order after that.");
  if (given(request.can_ask)) next.asks = yes(request.can_ask);
  const clean = cleanTradeRules(next);
  if (!same(clean, next)) refuse("Buying more has to save more than buying fewer. Give the bigger amount the bigger percentage.");
  const said = (r) => [tradeLadder(r).length ? tradeLadder(r).map((s) => `${s.percentOff}% off${s.minQty > 1 ? ` from ${s.minQty}` : ""}`).join(", then ") : "Only products with their own trade price cost less", `Smallest first order ${r.minFirst ? `$${r.minFirst}` : "none"}, after that ${r.minNext ? `$${r.minNext}` : "none"}`, r.asks ? "Shops can ask from your website" : "You add shops yourself"].join(". ");
  return { lines: Object.keys(clean).filter((k) => !same(now[k], clean[k])).map((k, i) => lineAt("tradeRules/main", data, [k], clean[k], { on: "Trade prices", label: i ? { steps: "More off for more", minFirst: "Smallest first order", minNext: "Smallest order after that", asks: "Shops can ask" }[k] || "Trade prices" : "Trade prices",
    show: i ? { from: tradeWords(k, now), to: tradeWords(k, clean) } : { from: said(now), to: said(clean) } })) };
}
const tradeWords = (k, r) => ({ percentOff: `${r.percentOff}%`, steps: r.steps.map((s) => `${s.percentOff}% from ${s.minQty}`).join(", ") || "None", minFirst: r.minFirst ? `$${r.minFirst}` : "None", minNext: r.minNext ? `$${r.minNext}` : "None", asks: state(r.asks) })[k];

// ── Notes on a day (Analytics › Notes) ──
const NOTE_KINDS = { newsletter: "Newsletter", offer: "Offer", post: "Post or ad", event: "Market or event", closed: "Closed", other: "Something else" };
async function noteDay(ctx, request) {
  const title = text(request.words, 80), from = day(request.day) || shopDate(ctx.now), until = day(request.until), said = lower(request.kind);
  if (!title) refuse("Say what happened.");
  if (until && until < from) refuse("The last day must be on or after the first.");
  const kind = Object.hasOwn(NOTE_KINDS, said) ? said : "other", path = "adminPrefs/dayNotes";
  const { data } = await ctx.read(path), id = idFrom("day", from, lower(title));
  const list = Array.isArray(data.data) ? data.data : [];
  if (list.some((n) => n?.id === id || (n?.day === from && lower(n?.title) === lower(title)))) refuse("That note is there already.");
  if (list.length >= 400) refuse("Your notes are full. Take an old one away on the Notes page first.");
  return { lines: [lineAt(path, data, ["data", `#${id}`], { id, kind, title, day: from, ...(until && until > from ? { until } : {}) }, { on: NOTE_KINDS[kind], label: "Note", show: { from: "Not there", to: `${title}, ${dayWords(from)}${until && until > from ? ` to ${dayWords(until)}` : ""}` } })] };
}

// ── What the owner's browser finishes: it can see who, the helper can't. ──
const REPEATS = { skip: ["Skip the next delivery", "order"], pause: ["Pause a repeat delivery", "order"], resume: ["Carry on with a repeat delivery", "order"], stop: ["Stop a repeat delivery", "remove"], sooner: ["Send the next delivery now", "refund"] };
const repeatChange = (what) => (_ctx, request) => {
  const who = text(request.customer, 120), product = text(request.product_name, 200);
  if (!who && !product) refuse("Say whose delivery it is, or what's in it.");
  return { tab: "repeats", button: "Open Repeat deliveries", title: REPEATS[what][0], prefill: {}, rows: [...(who ? [["Whose", who]] : []), ...(product ? [["What's in it", product]] : [])], finish: { run: "repeatChange", args: { who, product, what } } };
};
const tradeShop = (what) => (_ctx, request) => {
  const shop = text(request.shop, 120) || refuse("Say which shop.");
  const terms = given(request.pays_in) ? percent(String(request.pays_in).replace(/ ?days?/i, ""), 0, 120, "They can pay by card, or within up to 120 days.") : null;
  return { tab: "trade", button: "Open Trade accounts", title: what === "approve" ? `Say yes to ${shop}` : what === "pause" ? `Pause ${shop}'s trade prices` : `Give ${shop} trade prices again`, prefill: {}, rows: [["Shop", shop]], finish: { run: "tradeShop", args: { shop, what, terms } } };
};
function tradeAdd(_ctx, request) {
  const name = text(request.shop, 120) || refuse("Give the shop's name."), email = emailOf(request.email);
  const terms = given(request.pays_in) ? percent(String(request.pays_in).replace(/ ?days?/i, ""), 0, 120, "They can pay by card, or within up to 120 days.") : 0;
  return { tab: "trade", button: "Open Trade accounts", title: `Add ${name} as a trade shop`, prefill: {}, rows: [["Shop", name], ["Email", email]], finish: { run: "tradeAdd", args: { name, email, terms } } };
}
function filterSet(_ctx, request) {
  const filter = text(request.filter, 60), name = text(request.name, 40), all = !filter || /^(all|filters?|every)/i.test(filter);
  if (!given(request.on) && !name) refuse("Say whether to show it, or what to call it.");
  if (all && name) refuse("Say which filter to rename.");
  const on = given(request.on) ? yes(request.on) : null;
  if (all && !on) refuse("All the filters together are turned off in the designer, under Search, sort and filters. I can hide them one at a time.");
  return { tab: "filters", button: "Open Filters", title: all ? "Turn shoppers' filters on" : "Change a filter", prefill: {}, rows: all ? [] : [["Filter", filter]], finish: all ? { run: "filtersOn", args: {} } : { run: "filterSet", args: { filter, on, name } } };
}
async function orderChange(ctx, request) {
  const { id, order } = await findOrder(ctx, request.order), number = text(order.orderId || id, 60);
  if (order.paymentStatus !== "paid") refuse(`Order ${number} isn't paid, so it can't be changed this way.`);
  const takes = given(request.take_out) ? await ctx.products(request.take_out, { max: 10 }) : [], adds = given(request.add) ? await ctx.products(request.add, { max: 10 }) : [];
  const off = given(request.money_off) ? money(request.money_off, "Say how much to take off.") : 0;
  if (!takes.length && !adds.length && !off) refuse("Say what to take out, what to add, or how much to take off.");
  const many = (value) => (given(value) ? count(value, "Say how many.") || refuse("Say how many.") : 0);
  const args = { orderId: id, take: takes.map((p) => p.id), takeMany: many(request.take_how_many), add: adds.map((p) => p.id), addMany: many(request.add_how_many) || 1, size: text(request.size, 80), off,
    extra: given(request.they_pay) ? oneOf(["link", "paid", "forgive"], request.they_pay, "They can pay by link, have paid already, or you let it go.") : "link",
    back: given(request.give_back) ? oneOf(["original", "credit", "self"], request.give_back, "It can go back the way they paid, as store credit, or by your own hand.") : "original" };
  return { tab: `orders/${id}`, button: "Open the order", title: `Change order ${number}`, prefill: {}, finish: { run: "orderChange", args, also: ["refund", "send"] },
    rows: [["Order", number], ...(takes.length ? [["Take out", listed(takes.map((p) => text(p.book.title, 120)))]] : []), ...(adds.length ? [["Add", listed(adds.map((p) => text(p.book.title, 120)))]] : []), ...(off ? [["Take off", `$${off}`]] : [])] };
}

const setting = (ai, plan, summary, more = {}) => ({ kind: "setting", log: "settings", ai, plan, summary, ...more });
/** What the checkout asks now, so "make the date question required" finds it. */
async function facts(ctx) {
  const { data } = await ctx.read(WEBSITE), asked = cleanQuestions(data.checkoutQuestions);
  return asked.length ? { "questions at the checkout": asked.map((q) => q.label) } : {};
}
const areas = {
  settings: {
    facts,
    actions: {
      "feature.switch": setting(`feature (${EXTRA_FEATURES.map((f) => `${f.id} = ${f.line.replace(/\.$/, "").toLowerCase()}`).join("; ")}), on (yes or no): switch one of the shop's extra features on or off`, featureSwitch, (p) => `Turn ${p.on ? "on" : "off"}: ${p.label}`),
      "question.add": setting("words (the question, as shoppers read it), kind? (date: they pick a day; text; long; pick: one of choices; yes; other), choices? (with commas), must? (yes when it has to be answered), help?, products? (ids: only ask when one is in the order), notice? (days, for a date), days? (weekdays, for a date): ask shoppers a question at the checkout", questionAdd, () => "Ask a question at the checkout"),
      "question.change": setting("question (its words), words? (new ones), kind?, choices? (the whole list), must?, help?, products? (ids, or all), notice?, days?, ask? (no: stop asking it): change or stop a checkout question", questionChange, () => "Change a checkout question"),
      "rule.set": setting("rule (big: orders over an amount are marked; first: a first order adds a to-do; regular: a customer with enough orders joins a group; sold_out: what sells out is hidden until it's back; late: an order waiting too long; abroad: an order going abroad is held), on? (yes or no), amount? (big), times? (regular), days? (late), words? (the mark, the to-do or the group), email? (big: yes emails the owner): the shop's own rules, when this happens do that", ruleSet, (p) => `Set the rule “${p.name}”`),
    },
  },
  customers: {
    actions: {
      "points.rules": setting("any of per_dollar, per_visit, on_orders (yes or no), reward_at (points a reward costs), reward (dollars it takes off), reward_days, bonus_from and bonus_to (days when points count more; none clears them), bonus_times (2 or 3): how the shop's points work", pointsRules, () => "Change how points work", { log: "customers" }),
      "birthday.treat": setting("on?, amount? (dollars off), days? (7, 14, 30 or 60: how long the code works), send? (day or week): money off for customers on their birthday", birthday, () => "Change the birthday treat", { kind: "emails" }),
      "trade.prices": setting("percent? (off normal prices), more_from? and more_percent? (more off from this many of one product), first_order? and later_orders? (smallest order in dollars, or none), can_ask? (yes: shops can ask from the website): what other shops that resell these products pay", tradePrices, () => "Change your trade prices"),
    },
    opens: {
      "trade.approve": { kind: "customer", ai: "shop (the name the owner used), pays_in? (days they get to pay; left out: by card): say yes to a shop that asked for trade prices", plan: (c, r) => { const o = tradeShop("approve")(c, r); return { ...o, finish: { ...o.finish, also: ["send"] } }; } },
      "trade.pause": { kind: "customer", ai: "shop: stop one shop's trade prices for now", plan: tradeShop("pause") },
      "trade.resume": { kind: "customer", ai: "shop: give a paused shop its trade prices again", plan: tradeShop("resume") },
      "trade.add": { kind: "customer", ai: "shop (its name), email, pays_in? (days): add a shop that buys at trade prices", plan: (c, r) => { const o = tradeAdd(c, r); return { ...o, finish: { ...o.finish, also: ["send"] } }; } },
    },
  },
  orders: {
    opens: {
      ...Object.fromEntries(Object.entries(REPEATS).map(([what, [, kind]]) => [`repeat.${what}`, { kind, ai: `customer? (the name the owner used), product_name?: ${{ skip: "skip someone's next repeat delivery", pause: "pause someone's repeat deliveries", resume: "carry on with a paused repeat delivery", stop: "stop someone's repeat deliveries for good", sooner: "send someone's next repeat delivery now, which charges their card" }[what]}`, plan: repeatChange(what) }])),
      "order.change": { kind: "order", ai: "order (its number), take_out? (product ids) and take_how_many? (left out: all of it), add? (product ids), add_how_many?, size? (of what is added), money_off? (dollars), they_pay? (when more is owed: link, paid or forgive), give_back? (when less is owed: original, credit or self): change what is in an order that is already paid (swap, take out, add)", plan: orderChange },
    },
  },
  products: {
    actions: {
      "country.price": setting("money (USD, EUR, GBP, AUD or CAD), on?, percent? (more than at home, or less with a minus), ending? (whole, 99, 90 or none), product? (one id) and price? (its own price there, or none): what shoppers in another country pay", countryPrice, (p) => `Change your prices in ${p.name}`, { kind: "price", log: "catalog" }),
    },
    opens: { "filter.set": { kind: "group", ai: "filter? (its name, like Colour or Price; left out: all of them), on? (yes shows it), name? (what shoppers read): the filters shoppers narrow the shop with", plan: filterSet } },
  },
  marketing: {
    actions: {
      "welcome.offer": setting("on?, gives? (10%, $5 or free shipping), days? (how long the code works, or any): a code for people who join the newsletter", welcome, () => "Change the welcome offer", { log: "campaigns", kind: "code" }),
      "link.make": setting("name (like Winter market poster), place? (poster, parcel, market, window, instagram, email or the owner's own word), product? (one id) or collection? or page? (what it opens; left out: the home page), code? (a code that is there, filled in for them): a short link to print or post, to see what it brings in", campaignMake, (p) => `Make the link “${p.make.data.name}”`, { log: "campaigns" }),
      "note.day": setting("words (what happened), day? (left out: today), until?, kind? (newsletter, offer, post, event, closed or other): note what happened on a day beside the sales chart", noteDay, () => "Note what happened on a day"),
    },
    makes: { campaignLink: { collection: "campaignLinks", log: "campaigns", document: ({ data }, { at }) => ({ data: { ...data, createdAt: at, updatedAt: at, visits: 0, days: {} } }), undo: "remove" } },
  },
};
module.exports = { areas };
