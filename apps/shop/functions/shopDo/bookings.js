// The helper and bookings (overnight round, step 12, 23 December 2026): services, opening hours, days off and the away
// reply. Bookings people already have are bookingMoves.js; the team, the rules and time kept free are bookingSetup.js.
// Nothing here takes or changes a payment.
"use strict";
const { cleanService, cleanBookingSettings, isDay, addDays, dayOf } = require("../shared/bookingTimes");
const { shopTimeZone } = require("../shared/shopTimeZone");
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, same, listed, plural, money, count, day, yes, dayWords, lineAt } = require("./common");

const SETTINGS = "bookingSettings/main";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const GROUPS = { "every day": [0, 1, 2, 3, 4, 5, 6], weekdays: [1, 2, 3, 4, 5], weekend: [0, 6], weekends: [0, 6] };
const MAX_SERVICES = 30, MAX_DAYS = 60;
const lower = (value) => String(value ?? "").trim().toLowerCase();
const dollars = (minor) => (minor ? `$${(minor / 100).toFixed(2)}` : "Free");

const dollarsOr = (none) => (minor) => (minor ? dollars(minor) : none);
const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
/** "Tuesday 18:00, Thursday 18:00" as a class's weekly times. */
const classTimes = (value) => String(value ?? "").split(",").filter((t) => t.trim()).map((t) => {
  const [on, ...rest] = t.trim().split(/\s+/), weekday = WEEK.indexOf(lower(on).slice(0, 3));
  if (weekday < 0 || !rest.length) refuse("Give class times like Tuesday 18:00.");
  return { weekday, time: clock(rest.join(" ")) };
});
const classWords = (value) => (value?.length ? listed(value.map((t) => `${DAYS[t.weekday]} ${t.time}`)) : "Any free time");
const PAID = { free: "Free", full: "When they book", atShop: "At the visit", deposit: "A deposit when they book" };

const cost = (value, words) => Math.round(money(value, words) * 100);
/** What a service takes before, instead of or for missing the visit, as the owner said it: a deposit, a missed-visit fee, a pack, a first-visit price. */
function moneyRules(request, next) {
  if (given(request.deposit)) {
    const said = text(request.deposit, 20), share = /%|percent/.test(said), n = money(said.replace(/[%$]|percent/g, "").trim(), "Say how much the deposit is, like 20 or 25%.");
    if (n) Object.assign(next, { payment: "deposit", depositMinor: share ? 0 : Math.round(n * 100), depositPercent: share ? n : 0 });
    else if (next.payment === "deposit") Object.assign(next, { payment: "atShop", depositMinor: 0, depositPercent: 0 });
  }
  if (given(request.no_show_fee)) {
    const fee = cost(request.no_show_fee, "Say what missing a visit costs.");
    if (fee && next.payment === "full") refuse("It's paid in full when they book, so there's nothing left to charge someone who misses it.");
    Object.assign(next, { holdCard: fee > 0, lateFeeMinor: fee });
  }
  if (given(request.pack_visits)) {
    const visits = count(request.pack_visits, "Say how many visits are in the pack.");
    if (visits && !given(request.pack_price) && !next.packPriceMinor) refuse("Say what the pack costs.");
    Object.assign(next, { packVisits: visits, ...(visits ? {} : { packPriceMinor: 0, packDays: 0 }) });
  }
  if (given(request.pack_price)) { if (!next.packVisits) refuse("Say how many visits are in the pack."); next.packPriceMinor = cost(request.pack_price, "Say what the pack costs."); }
  if (given(request.pack_days)) { if (!next.packVisits) refuse("Say how many visits are in the pack."); next.packDays = count(request.pack_days, "Say how many days the pack lasts."); }
  if (given(request.first_price)) next.introPriceMinor = cost(request.first_price, "Say what a first visit costs.");
  return next;
}
const depositWords = (s) => (s.payment !== "deposit" ? "" : s.depositMinor ? dollars(s.depositMinor) : `${s.depositPercent}% of the price`);
const packWords = (s) => (s.packVisits ? `${s.packVisits} visits for ${dollars(s.packPriceMinor)}${s.packDays ? `, good for ${s.packDays} days` : ""}` : "None");

/** The Bookings page writes its settings whole; until it has once, there is nothing to change one part of. */
async function settings(ctx) {
  const { exists, data } = await ctx.read(SETTINGS);
  if (!exists || !Array.isArray(data.hours)) refuse("Set your opening hours once on the Bookings page. After that I can change them.");
  return data;
}
async function services(ctx) {
  const snap = await ctx.get(ctx.db.collection("bookingServices").limit(MAX_SERVICES + 1));
  return Promise.all(snap.docs.map(async (d) => ({ id: d.id, ...(await ctx.read(`bookingServices/${d.id}`)).data })));
}

const wordsOf = (name) => lower(name).split(/[^\p{L}]+/u).map((word) => word.replace(/s$/, "")).filter((word) => word.length > 2 && !["pack", "bundle", "visit", "session", "service", "test", "the", "for", "and", "off"].includes(word));
/** The one service a pack's name is about: "Pack of 5 haircuts" is for "Test cut". Null when none fits, or two fit as well. */
function packFor(all, name) {
  const said = wordsOf(name);
  const scored = all.map((s) => ({ s, fits: (lower(name).includes(lower(s.name)) ? 100 + s.name.length : 0) + wordsOf(s.name).filter((word) => said.some((w) => w.includes(word) || word.includes(w))).length })).sort((a, b) => b.fits - a.fits);
  return scored[0]?.fits && scored[0].fits !== scored[1]?.fits ? scored[0].s : null;
}

async function serviceAdd(ctx, request) {
  const all = await services(ctx);
  // The first service also switches the website's "Book a time" link on, which is the Bookings page's to do.
  if (!all.length) refuse("Add your first service on the Bookings page. After that I can add more.");
  if (all.length >= MAX_SERVICES) refuse(`A shop can have up to ${MAX_SERVICES} services.`);
  const name = text(request.name, 80);
  // A pack is part of its service: "Cut, pack of 5" beside "Cut" goes on Cut, or a client would find two of them.
  const pack = given(request.pack_visits) && /\b(pack|bundle)\b/i.test(name);
  const visits = given(request.pack_visits) && (all.find((s) => lower(name) === lower(s.name)) || (pack && packFor(all, name)));
  if (pack && !visits) refuse(`Which service is the pack for? You have ${listed(all.map((s) => text(s.name, 80)))}.`);
  if (visits) return serviceChange(ctx, { service: visits.id, pack_visits: request.pack_visits, pack_price: given(request.pack_price) ? request.pack_price : request.price, pack_days: request.pack_days });
  if (all.some((s) => lower(s.name) === lower(name))) refuse(`You already have a service called ${name}.`);
  const price = given(request.price) ? money(request.price) : null;
  const pay = lower(request.pay);
  if (price === null && pay !== "free") refuse("Say what it costs, or that it's free.");
  const payment = !price ? "free" : pay === "now" ? "full" : "atShop";
  const made = cleanService(moneyRules(request, { name, description: text(request.description, 600), minutes: count(request.minutes, "Say how many minutes it lasts."), payment, priceMinor: Math.round((price || 0) * 100), ...(given(request.places) ? { places: count(request.places, "Say how many people fit.") } : {}), ...(given(request.class_times) ? { classTimes: classTimes(request.class_times) } : {}), order: Math.min(999, Math.max(...all.map((s) => Number(s.order) || 0)) + 1) }));
  if (made.problem) refuse(made.problem);
  const { id: _none, ...data } = made;
  return {
    lines: [], name,
    make: { type: "service", data, rows: [["Service", name], ["Lasts", `${data.minutes} minutes`], ["Price", dollars(data.priceMinor)], ...(price ? [["Paid", PAID[data.payment]], ...(data.payment === "deposit" ? [["Deposit", depositWords(data)]] : [])] : []), ...(data.lateFeeMinor ? [["For a missed visit", dollars(data.lateFeeMinor)]] : []), ...(data.packVisits ? [["Pack", packWords(data)]] : []), ...(data.introPriceMinor ? [["First visit", dollars(data.introPriceMinor)]] : []), ...(data.places > 1 ? [["Places", String(data.places)], ["Times", classWords(data.classTimes)]] : []), ...(data.description ? [["Words", data.description]] : []), ["On your booking page", "As soon as you say yes"]] },
  };
}

async function serviceChange(ctx, request) {
  const all = await services(ctx);
  const said = lower(request.service);
  const service = all.find((s) => s.id === request.service) || all.find((s) => lower(s.name) === said) || refuse("There's no such service.");
  const path = `bookingServices/${service.id}`, on = text(service.name, 80);
  const { id: _id, ...data } = service;
  const next = { ...data };
  if (given(request.name)) next.name = text(request.name, 80);
  if (given(request.description)) next.description = text(request.description, 600);
  if (given(request.minutes)) next.minutes = count(request.minutes, "Say how many minutes it lasts.");
  if (given(request.price)) {
    if (Array.isArray(data.lengths) && data.lengths.length) refuse(`${on} has a price for each length. Change those on the Bookings page.`);
    if (data.payment === "free" || !data.payment) refuse(`${on} is free. Choose how it's paid on the Bookings page first.`);
    next.priceMinor = Math.round(money(request.price) * 100);
  }
  if (given(request.pay)) {
    const pay = { now: "full", visit: "atShop" }[lower(request.pay)] || refuse("Say whether they pay when they book, or at the visit.");
    if (data.payment === "free" || !data.payment) refuse(`${on} is free. Choose how it's paid on the Bookings page first.`);
    next.payment = pay;
  }
  if (given(request.places)) next.places = count(request.places, "Say how many people fit.");
  if (given(request.class_times)) { if (!(Number(next.places) > 1)) refuse("Say how many people fit in the class too."); next.classTimes = classTimes(request.class_times); }
  if (given(request.gap_after)) next.gapAfter = count(request.gap_after, "Say how many minutes to keep free after it.");
  if (given(request.group)) next.group = text(request.group, 40);
  if (given(request.location)) next.location = text(request.location, 160);
  if (given(request.approval)) next.approval = yes(request.approval);
  if (given(request.shown)) {
    next.active = yes(request.shown);
    if (!next.active && !all.some((s) => s.id !== service.id && s.active !== false)) refuse("It's the only service people can book. Close bookings on the Bookings page instead.");
    if (next.active && !all.some((s) => s.active !== false)) refuse("Nothing can be booked right now. Switch the first service on yourself on the Bookings page.");
  }
  moneyRules(request, next);
  // Checked as a whole, the way the page checks it: a deposit can't be more than a new, lower price.
  const checked = cleanService(next, service.id);
  if (checked.problem) refuse(checked.problem);
  const shown = { name: (v) => v, description: (v) => v || "Nothing", minutes: (v) => `${v} minutes`, priceMinor: dollars, active: (v) => (v === false ? "Hidden" : "Shown"),
    payment: (v) => PAID[v] || PAID.free, places: (v) => String(v || 1), classTimes: classWords, gapAfter: (v) => `${v || 0} minutes`, group: (v) => v || "None", location: (v) => v || "Nothing", approval: (v) => (v === true ? "Wait for your yes" : "Are booked at once"),
    depositMinor: dollarsOr("None"), depositPercent: (v) => (v ? `${v}% of the price` : "None"), holdCard: (v) => (v === true ? "Yes, nothing is taken for it" : "No"), lateFeeMinor: dollarsOr("Nothing"),
    packVisits: (v) => (v ? `${v} visits` : "None"), packPriceMinor: dollarsOr("None"), packDays: (v) => (v ? `${v} days` : "It never runs out"), introPriceMinor: dollarsOr("The usual price") };
  const LABELS = { name: "Name", description: "Description", minutes: "Lasts", priceMinor: "Price", active: "On your booking page", payment: "Paid", places: "Places", classTimes: "Class times", gapAfter: "Kept free after it", group: "Listed under", location: "Where", approval: "New bookings",
    depositMinor: "Deposit", depositPercent: "Deposit, as a share", holdCard: "Keeps a card when they book", lateFeeMinor: "For a missed visit", packVisits: "Pack of visits", packPriceMinor: "The pack costs", packDays: "The pack lasts", introPriceMinor: "First visit" };
  const lines = Object.keys(LABELS).filter((f) => next[f] !== undefined && !same(checked[f] ?? next[f], data[f]))
    .map((f) => lineAt(path, data, [f], checked[f] ?? next[f], { on, label: LABELS[f], show: { from: shown[f](data[f]), to: shown[f](checked[f] ?? next[f]) } }));
  return { name: on, lines };
}

/** "10:00" from "10:00", "10am", "5:30 pm". */
function clock(value) {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i.exec(value.trim());
  const hour = m && Number(m[1]), half = m?.[3]?.[0].toLowerCase();
  if (!m || Number(m[2] || 0) > 59 || (half ? hour < 1 || hour > 12 : hour > 23)) refuse("Give hours like 10:00 to 17:00.");
  const h = half === "p" ? (hour % 12) + 12 : half === "a" ? hour % 12 : hour;
  return `${String(h).padStart(2, "0")}:${m[2] || "00"}`;
}
function windows(value) {
  if (lower(value) === "closed") return [];
  const out = String(value ?? "").split(",").filter((w) => w.trim()).map((w) => {
    const [start, end, more] = w.split(/\s*(?:-|–|to|until)\s*/i).filter(Boolean);
    if (!start || !end || more) refuse("Give hours like 10:00 to 17:00.");
    return { start: clock(start), end: clock(end) };
  }).sort((a, b) => a.start.localeCompare(b.start));
  if (!out.length || out.some((w, i) => w.end <= w.start || (i && w.start < out[i - 1].end))) refuse("Give hours like 10:00 to 17:00, each ending after it starts.");
  return out;
}
const hourWords = (value) => (!value?.length ? "Closed" : listed(value.map((w) => `${w.start} to ${w.end}`)));

/** Which weekdays, 0 for Sunday, from "Monday, Tuesday" or "weekdays". */
function weekdays(value) {
  const wanted = [...new Set(String(value ?? "").split(",").flatMap((d) => GROUPS[lower(d)] ?? DAYS.findIndex((name) => lower(name) === lower(d).replace(/s$/, ""))))];
  return !wanted.length || wanted.includes(-1) ? refuse("Say which days of the week.") : wanted;
}

async function hours(ctx, request) {
  const data = await settings(ctx);
  const wanted = weekdays(request.days);
  const to = windows(request.hours);
  const weekOrder = (n) => (n + 6) % 7;
  return { lines: wanted.sort((a, b) => weekOrder(a) - weekOrder(b)).filter((n) => hourWords(data.hours[n]) !== hourWords(to)).map((n) => lineAt(SETTINGS, data, ["hours", `@${n}`], to, { on: "Opening hours", label: DAYS[n], show: { from: hourWords(data.hours[n]), to: hourWords(to) } })) };
}

/** The visits already booked from `from` to `to`, by day. */
async function bookedOn(ctx, from, to) {
  const zone = shopTimeZone();
  const snap = await ctx.get(ctx.db.collection("bookings").where("start", ">=", addDays(from, -1)).where("start", "<=", addDays(to, 2)).limit(500));
  return snap.docs.map((d) => d.data()).filter((b) => ["confirmed", "requested", "pending"].includes(b.status)).map((b) => dayOf(Date.parse(b.start), zone)).filter((d) => d >= from && d <= to);
}

async function daysOff(ctx, request) {
  const data = await settings(ctx);
  const from = day(request.from), to = day(request.to) || from;
  if (!from) refuse("Say which day.");
  if (from < shopDate(ctx.now)) refuse("That day has passed.");
  if (to < from) refuse("The last day must be on or after the first.");
  const span = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { span.push(d); if (span.length > MAX_DAYS) refuse(`Close up to ${MAX_DAYS} days at a time.`); }
  const open = lower(request.closed || "yes") === "no";
  const had = Array.isArray(data.daysOff) ? data.daysOff : [];
  const next = (open ? had.filter((d) => !span.includes(d)) : [...new Set([...had, ...span])]).sort();
  if (next.length === had.length) refuse(open ? "You're open on those days already." : "You're closed on those days already.");
  const booked = open ? [] : await bookedOn(ctx, from, to);
  const when = from === to ? dayWords(from) : `${dayWords(from)} to ${dayWords(to)}`;
  return { when, open, lines: [lineAt(SETTINGS, data, ["daysOff"], next, { on: "Days off", label: when, show: { from: open ? "Closed" : "Your usual hours", to: open ? "Your usual hours" : booked.length ? `Closed. ${plural(booked.length, "booking")} already made then ${booked.length === 1 ? "stays" : "stay"}: move or cancel ${booked.length === 1 ? "it" : "them"} in the Calendar.` : "Closed" } })] };
}

async function away(ctx, request) {
  const data = await settings(ctx);
  const on = yes(request.on ?? "yes"), words = given(request.words) ? cleanBookingSettings({ awayWords: request.words }).awayWords : undefined;
  return {
    on,
    lines: [
      ...((data.awayReply === true) !== on ? [lineAt(SETTINGS, data, ["awayReply"], on, { on: "Away reply", label: "Answers when you're closed", show: { from: on ? "Off" : "On", to: on ? "On" : "Off" } })] : []),
      ...(words && words !== data.awayWords ? [lineAt(SETTINGS, data, ["awayWords"], words, { on: "Away reply", label: "What it says", show: { from: data.awayWords || "The usual words", to: words } })] : []),
    ],
  };
}

async function calendarOpen(_ctx, request) {
  const on = given(request.day) ? day(request.day) : "";
  return {
    tab: "bookings", title: on ? `Your calendar on ${dayWords(on)}` : "Your calendar", button: "Open the calendar",
    prefill: on ? { calendar: { day: on } } : {}, rows: [],
  };
}

const entries = (value) => (Array.isArray(value) ? value : []);
async function facts(ctx) {
  const { engineOn } = require("../bookings");
  if (!await engineOn(ctx.db)) return {};
  const [all, { data }] = await Promise.all([services(ctx), ctx.read(SETTINGS)]);
  const today = shopDate(ctx.now);
  return {
    "booking services": all.slice(0, MAX_SERVICES).map((s) => ({ id: s.id, name: text(s.name, 80), minutes: s.minutes, price: (Number(s.priceMinor) || 0) / 100, ...(s.active === false ? { hidden: true } : {}) })),
    ...(Array.isArray(data.hours) ? { "opening hours": Object.fromEntries(DAYS.map((name, n) => [name, hourWords(data.hours[n])])) } : {}),
    ...(entries(data.staff).length ? { "booking team": data.staff.filter((p) => p?.name).slice(0, 30).map((p) => ({ name: text(p.name, 60), ...(p.active === false ? { off: true } : {}), does: p.serviceIds?.length ? p.serviceIds.slice(0, 30) : "every service",
      works: p.ownHours && Array.isArray(p.hours) ? Object.fromEntries(DAYS.flatMap((name, n) => (p.hours[n]?.length ? [[name, hourWords(p.hours[n])]] : []))) : "the opening hours", ...(p.daysOff?.some((d) => d >= today) ? { daysOff: p.daysOff.filter((d) => d >= today).slice(0, 20) } : {}) })) } : {}),
    ...(entries(data.blocks).length ? { "time kept free": data.blocks.filter((b) => b.weekly || (b.to || b.day) >= today).slice(0, 30).map((b) => ({ day: b.day, hours: `${b.start} to ${b.end}`, ...(b.weekly ? { weekly: true } : {}), ...(b.days?.length ? { on: b.days.map((d) => DAYS[d]).join(", ") } : {}), ...(b.to ? { lastDay: b.to } : {}), what: text(b.title, 60) })) } : {}),
    "days off": (Array.isArray(data.daysOff) ? data.daysOff : []).filter((d) => isDay(d) && d >= today).slice(0, 40),
  };
}

const booking = (action) => ({ kind: "booking", needs: "bookings", log: "settings", ...action });
module.exports = {
  serviceChange,
  actions: {
    "booking.service_add": booking({ ai: "name, minutes, price (0 when free), pay? (\"now\" to pay when booking, \"visit\" to pay at the visit), deposit? (20 or 25%: what they pay when booking; 0 for none), no_show_fee? (0 for none), pack_visits? and pack_price? (a pack of visits is part of its service, never a service of its own), pack_days?, first_price? (what a first visit costs), description?, places? (more than 1 makes it a class), class_times? (like \"Tuesday 18:00, Thursday 18:00\"): add a service or a class people can book", plan: serviceAdd, summary: (p) => (p.make ? `Add the service “${p.name}”` : `Change the service “${p.name}”`) }),
    "booking.service_change": booking({ ai: "service (its id), and any of name?, minutes?, price?, description?, shown? (\"yes\" or \"no\"), pay? (now: all of it when booking, or visit), deposit? (20 or 25%: what they pay when booking; 0 for none), no_show_fee? (0 for none), pack_visits? and pack_price? (a pack of visits is part of its service, never a service of its own; 0 visits stops it), pack_days?, first_price? (what a first visit costs), places?, class_times?, gap_after? (minutes kept free), group?, location?, approval? (yes: each booking waits for the owner's yes): change one service; bookings already made keep their price and length", plan: serviceChange, summary: (p) => `Change the service “${p.name}”` }),
    "booking.hours": booking({ ai: "days (Monday, Tuesday and so on with commas, or \"weekdays\", \"weekend\", \"every day\"), hours (like \"10:00 to 17:00\", two stretches with a comma between, or \"closed\"): change the usual weekly opening hours", plan: hours, summary: () => "Change your opening hours" }),
    "booking.days_off": booking({ ai: "from, to? (dates), closed? (\"no\" to open again): close bookings on certain days, or open them again", plan: daysOff, summary: (p) => `${p.open ? "Open" : "Close"} bookings on ${p.when}` }),
    "booking.away_reply": booking({ ai: "on (\"yes\" or \"no\"), words? (what it says): the automatic answer to messages while bookings are closed", plan: away, summary: (p) => `${p.on ? "Set" : "Switch off"} the away reply` }),
  },
  opens: {
    "booking.calendar": { needs: "bookings", ai: "day?: only open the calendar to look at it", plan: calendarOpen },
  },
  makes: {
    service: { collection: "bookingServices", log: "settings", document: ({ data }, { at, id }) => ({ data: { ...data, id, updatedAt: at } }), undo: () => ({ patch: { active: false } }) },
  },
  facts,
  // For bookingSetup.js.
  settings, services, windows, hourWords, weekdays, DAYS, SETTINGS,
};
