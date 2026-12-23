// The helper and the calendar (step 5 of "the Helper does everything", 23 December 2026): the bookings people already
// have, the waiting list, packs, points, the team's week. Clients are told, or money moves, so every one of these is the
// owner's own press through the Bookings page's own function (admin/helper/finishBookings.ts). A client is found by
// what the owner typed; nothing here says who back to the AI, only the service, the day and the time.
"use strict";
const { addDays, cardTaken, feeChargeable, isDay } = require("../shared/bookingTimes");
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, money, count, day, yes, plural, dayWords, whenAt } = require("./common");
const { kept, lower, emailOf, theirs, onDay, clockOf, whenOf, onlyOne, minor, dollars } = require("./people");

const card = ({ on = "", ...plan }) => ({ tab: "bookings", button: "Open the calendar", prefill: on ? { calendar: { day: on } } : {}, rows: [], ...plan });
const person = (b) => ({ name: b.customer?.name, email: b.customer?.email });
const row = (p) => ({ name: p.name, email: p.email });
const all = async (ctx, query) => (await ctx.get(query)).docs.map((d) => ({ ...d.data(), id: d.id }));

async function serviceFor(ctx, said, { active = true } = {}) {
  const list = await all(ctx, ctx.db.collection("bookingServices").limit(40));
  const found = list.find((s) => s.id === said) || list.find((s) => lower(s.name) === lower(said)) || refuse("Say which service.");
  if (active && found.active === false) refuse(`${text(found.name, 80)} is hidden, so nobody can be booked for it.`);
  return found;
}
async function staffFor(ctx, said) {
  if (!given(said)) return null;
  const { data } = await ctx.read("bookingSettings/main");
  const team = (data.staff || []).filter((p) => p.active !== false), want = lower(said);
  if (["anyone", "any"].includes(want)) return { id: "", name: "Anyone free" };
  const found = team.filter((p) => p.id === said || lower(p.name) === want);
  return onlyOne(found.length ? found : team.filter((p) => lower(p.name).split(" ")[0] === want), { none: "There's nobody on your team with that name." });
}
/** Day and time, both said: a booking never lands on a time that was only guessed. */
function startAt(ctx, request, what = "Say the day and the time.") {
  if (!given(request.day) || !given(request.time)) refuse(what);
  return whenAt(ctx, request);
}

/** The one booking the owner means. `ahead`: the coming ones count first; otherwise the ones that have been. */
async function bookingFor(ctx, request, { statuses = ["confirmed", "requested"], ahead = true } = {}) {
  const on = day(request.day), today = shopDate(ctx.now), now = ctx.now.toISOString();
  if (!on && !given(request.client) && !given(request.service)) refuse("Say which booking: its day and time, or who it's for.");
  const from = on ? addDays(on, -1) : addDays(today, -60), to = on ? addDays(on, 2) : addDays(today, 366);
  let rows = (await all(ctx, ctx.db.collection("bookings").where("start", ">=", from).where("start", "<", to).limit(3000))).filter((b) => statuses.includes(b.status));
  if (on) rows = rows.filter((b) => onDay(b.start) === on);
  if (given(request.time)) rows = rows.filter((b) => clockOf(b.start) === text(request.time, 5).padStart(5, "0"));
  if (given(request.service)) rows = rows.filter((b) => b.serviceId === request.service || lower(b.serviceName) === lower(request.service));
  rows = theirs(rows, request.client, person).sort((a, b) => a.start.localeCompare(b.start));
  if (!on) {
    const near = rows.filter((b) => (ahead ? b.start >= now : b.start <= now));
    if (near.length) rows = near;
    if (!ahead && rows.length > 1) rows = rows.slice(-1);
  }
  return onlyOne(rows, { none: "I can't find that booking. Give me its day and time.", many: "There's more than one booking like that.", when: (b) => `${text(b.serviceName, 60)}, ${whenOf(b.start)}` });
}
const named = (b) => `${text(b.serviceName, 80)} on ${whenOf(b.start)}`;
const which = (b) => ({ id: b.id, start: b.start, was: b.status });
const taker = (b) => (b.staffName ? [["With", text(b.staffName, 60)]] : []);

/** A client's address: as typed, or from the bookings they had. */
async function clientOf(ctx, request) {
  const typed = emailOf(request.email), said = lower(request.client);
  if (typed) return { email: typed, name: text(request.client, 120).includes("@") ? "" : text(request.client, 120) };
  if (!said) refuse("Say who it's for.");
  if (said.includes("@")) return { email: emailOf(said), name: "" };
  const rows = await all(ctx, ctx.db.collection("bookings").where("start", ">=", addDays(shopDate(ctx.now), -730)).limit(3000));
  const people = new Map(theirs(rows.filter((b) => b.customer?.email), said, person).map((b) => [lower(b.customer.email), b.customer]));
  if (people.size > 1) refuse("More than one client has that name. Give me their email address.");
  if (!people.size) for (const n of theirs(await kept(ctx), said, (k) => k)) people.set(n.email, n);
  if (people.size > 1) refuse("More than one client has that name. Give me their email address.");
  const [found] = people.values();
  return found ? { email: lower(found.email), name: text(found.name, 120), phone: text(found.phone, 40) } : refuse("I don't know that client yet. Give me their name and their email address.");
}

// ── One booking ──
async function book(ctx, request) {
  const service = await serviceFor(ctx, request.service), start = startAt(ctx, request), staff = await staffFor(ctx, request.with), who = await clientOf(ctx, request);
  if (!who.name) refuse("Tell me their name too.");
  const visits = given(request.visits) ? count(request.visits, "Say how many visits.") : 0, every = given(request.every_weeks) ? count(request.every_weeks, "Say how many weeks between visits.") : 1;
  const note = text(request.note, 500), tell = !given(request.tell) || yes(request.tell);
  return card({
    on: onDay(start), title: `Book ${text(service.name, 80)} on ${whenOf(start)}`,
    finish: { run: "bookVisit", args: { serviceId: service.id, start, ...who, note, staffId: staff?.id || "", run: visits > 1 ? { everyWeeks: every, visits } : null, tell } },
    rows: [["Lasts", `${service.minutes} minutes`], ["Price", Number(service.priceMinor) ? `${dollars(service.priceMinor)}, paid at the visit` : "Free"], ...(staff ? [["With", text(staff.name, 60)]] : []), ...(visits > 1 ? [["Repeats", `${visits} visits, ${every === 1 ? "every week" : `every ${every} weeks`}`]] : []), ...(note ? [["Note", note]] : [])],
  });
}

async function move(ctx, request) {
  const b = await bookingFor(ctx, { ...request, time: request.time }, { statuses: ["confirmed"] });
  if (b.course) refuse("A course is one sign-up for all of its dates, so it can't be moved. Cancel it and sign them up again.");
  const start = startAt(ctx, { day: given(request.to_day) ? request.to_day : given(request.to_time) ? onDay(b.start) : "", time: given(request.to_time) ? request.to_time : given(request.to_day) ? clockOf(b.start) : "" }, "Say the new day or time.");
  const staff = await staffFor(ctx, request.with);
  if (Date.parse(start) === Date.parse(b.start) && (!staff || staff.id === (b.staffId || ""))) refuse("It's at that time already.");
  const tell = !given(request.tell) || yes(request.tell);
  return card({
    on: onDay(start), title: `Move ${named(b)}`,
    finish: { run: "moveVisit", args: { ...which(b), to: start, staffId: staff ? staff.id : null, wasStaff: b.staffId || "", tell } },
    rows: [["Now", whenOf(b.start)], ["After", whenOf(start)], ...(staff ? [["With", text(staff.name, 60)]] : taker(b))],
  });
}

async function cancel(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["confirmed", "requested", "held"] });
  const paid = cardTaken(b), said = lower(request.refund);
  const refundMinor = !given(request.refund) || said === "all" || said === "yes" ? paid : ["none", "no", "0"].includes(said) ? 0 : minor(money(request.refund, "Say how much to give back."));
  if (refundMinor > paid) refuse(paid ? `At most ${dollars(paid)} can be given back: that's what they paid by card.` : "They haven't paid by card, so there's nothing to give back.");
  const later = given(request.later) && yes(request.later) && !!b.series, tell = !given(request.tell) || yes(request.tell);
  return card({
    on: onDay(b.start), title: `Cancel ${named(b)}`,
    finish: { run: "cancelVisit", args: { ...which(b), refundMinor, paidMinor: paid, later, tell }, also: refundMinor ? ["refund"] : [] },
    rows: [...taker(b), ["Paid by card", paid ? dollars(paid) : "Nothing"], ...(paid ? [["Goes back", refundMinor ? dollars(refundMinor) : "Nothing"]] : []), ...(b.series ? [["Later visits", later ? "Are cancelled too" : "Stay"]] : [])],
  });
}

async function answer(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["requested"] }), accept = yes(request.accept, "Say yes to accept it, or no to turn it down.");
  const reason = accept ? "" : text(request.reason, 300);
  return card({ on: onDay(b.start), title: `${accept ? "Accept" : "Turn down"} ${named(b)}`, finish: { run: "answerVisit", args: { ...which(b), accept, reason } }, rows: [...taker(b), ...(reason ? [["You say", reason]] : [])] });
}

const MARKS = {
  arrived: { field: "checkedInAt", yes: "Mark as here", title: "arrived" },
  no_show: { field: "noShow", yes: "Mark as missed", title: "missed" },
  paid: { field: "paid", yes: "Mark as paid", title: "paid at the shop" },
};
async function mark(ctx, request) {
  const as = lower(request.as).replace(/[\s-]/g, "_"), on = !given(request.on) || yes(request.on);
  if (!Object.hasOwn(MARKS, as)) refuse("Say whether they arrived, missed it or paid.");
  const b = await bookingFor(ctx, request, { statuses: ["confirmed"], ahead: as === "arrived" });
  const { field, title } = MARKS[as];
  if (!!b[field] === on) refuse(on ? "It's marked that way already." : "It isn't marked that way.");
  return card({ on: onDay(b.start), title: `Mark ${named(b)} as ${on ? "" : "not "}${title}`, finish: { run: "markVisit", args: { ...which(b), as, on } }, rows: [...taker(b), ...(as === "paid" ? [["Price", dollars(b.priceMinor)]] : [])] });
}

async function change(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["confirmed"] });
  if (b.course || b.parts?.length) refuse("That one is a course or has several services in it, so it can't be changed. Cancel it and book it again.");
  const patch = {}, was = {}, rows = [];
  const put = (key, now, to, label, words = (v) => v || "Nothing") => { if (to === now) return; patch[key] = to; was[key] = now; rows.push([`${label} now`, words(now)], [`${label} after`, words(to)]); };
  if (given(request.to_service)) { const s = await serviceFor(ctx, request.to_service); if (s.id !== b.serviceId) { patch.serviceId = s.id; was.serviceId = b.serviceId; rows.push(["Service now", text(b.serviceName, 80)], ["Service after", text(s.name, 80)]); if (!given(request.price)) put("priceMinor", Number(b.priceMinor) || 0, Number(s.priceMinor) || 0, "Price", dollars); } }
  if (given(request.price)) put("priceMinor", Number(b.priceMinor) || 0, minor(money(request.price)), "Price", dollars);
  if (given(request.minutes)) put("minutes", b.minutes, count(request.minutes, "Say how many minutes."), "Lasts", (v) => `${v} minutes`);
  if (given(request.note)) put("note", b.note || "", text(request.note, 500), "Note");
  if (given(request.to_with)) { const p = await staffFor(ctx, request.to_with); if (p.id !== (b.staffId || "")) { patch.staffId = p.id; was.staffId = b.staffId || ""; rows.push(["With, now", text(b.staffName, 60) || "Nobody named"], ["With, after", text(p.name, 60)]); } }
  if (given(request.phone)) put("customerPhone", b.customer?.phone || "", text(request.phone, 40), "Phone", (v) => (v ? "Their number" : "Nothing"));
  if (given(request.name)) put("customerName", b.customer?.name || "", text(request.name, 120), "Name", () => "Their name");
  if (!Object.keys(patch).length) refuse("Say what to change: the service, the price, how long, who with, or the note.");
  return card({ on: onDay(b.start), title: `Change ${named(b)}`, finish: { run: "changeVisit", args: { ...which(b), patch, before: was } }, rows: rows.filter(([label]) => !/^(Phone|Name) /.test(label)) });
}

async function fee(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["confirmed", "cancelled"], ahead: false });
  if (!feeChargeable(b, ctx.now.getTime())) refuse(b.fee ? "The fee for that booking is already charged." : b.card ? "The fee can be charged once the booking has started, or when they cancelled too late." : "No card is kept for that booking, so there's nothing to charge.");
  const amount = given(request.amount) ? minor(money(request.amount)) : b.lateFeeMinor;
  if (amount < 50 || amount > b.lateFeeMinor) refuse(`The fee is between $0.50 and ${dollars(b.lateFeeMinor)}, what they agreed to.`);
  return card({ on: onDay(b.start), title: `Charge ${dollars(amount)} for ${named(b)}`, finish: { run: "chargeVisitFee", args: { ...which(b), amountMinor: amount }, also: ["refund"] }, rows: [["Taken from", "The card they saved when they booked"]] });
}
async function payLink(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["confirmed"], ahead: false });
  return card({ on: onDay(b.start), title: `Ask for what's left to pay on ${named(b)}`, finish: { run: "visitPayLink", args: which(b), also: ["send"] } });
}
async function visitNote(ctx, request) {
  const b = await bookingFor(ctx, request, { statuses: ["confirmed"], ahead: false }), note = text(request.note, 2000);
  if (!note) refuse("Say what to write down.");
  return card({ on: onDay(b.start), title: `Keep a note on ${named(b)}`, finish: { run: "visitNote", args: { ...which(b), note } }, rows: [["Note", note], ["Who sees it", "Only you and your team"]] });
}
async function walkIn(ctx, request) {
  const service = await serviceFor(ctx, request.service), name = text(request.client, 100), email = emailOf(request.email);
  if (!name) refuse("Say who it is.");
  const priceMinor = given(request.price) ? minor(money(request.price)) : Number(service.priceMinor) || 0;
  if (priceMinor < 50) refuse("That one is free, so there's nothing to take.");
  return card({ title: `Take ${dollars(priceMinor)} for ${text(service.name, 80)}, without a booking`, finish: { run: "walkIn", args: { serviceId: service.id, name, email, priceMinor } }, rows: [["You get", "A page they can pay on, to show or send them"]] });
}

// ── The switch, services, the waiting list ──
async function live(ctx, request) {
  const { exists, data } = await ctx.read("bookingSettings/main"), on = yes(request.on);
  if (!exists) refuse("Set your opening hours once on the Bookings page first.");
  if ((data.live === true) === on) refuse(on ? "Bookings are open already." : "Bookings are closed already.");
  return card({ title: on ? "Open bookings on your website" : "Close bookings on your website", button: "Open Bookings", finish: { run: "bookingsLive", args: { on } }, rows: [["Now", on ? "Closed" : "Open"], ["After", on ? "People can book" : "Nobody new can book. Bookings already made stay."]] });
}
async function serviceDelete(ctx, request) {
  const s = await serviceFor(ctx, request.service, { active: false });
  const ahead = (await all(ctx, ctx.db.collection("bookings").where("start", ">=", ctx.now.toISOString()).limit(3000))).filter((b) => b.serviceId === s.id && ["confirmed", "requested"].includes(b.status)).length;
  return card({ title: `Delete the service ${text(s.name, 80)}`, button: "Open Bookings", finish: { run: "deleteService", args: { id: s.id }, also: ["remove"] }, rows: [["Bookings still to come", ahead ? `${plural(ahead, "booking")}: ${ahead === 1 ? "it stays" : "they stay"}` : "None"], ["You could also", "Hide it, which can be undone"]] });
}

async function waitingFor(ctx, request) {
  let rows = await all(ctx, ctx.db.collection("bookingWaitlist").limit(1000));
  if (given(request.day)) rows = rows.filter((w) => w.day === day(request.day));
  if (given(request.service)) rows = rows.filter((w) => w.serviceId === request.service || lower(w.serviceName) === lower(request.service));
  return onlyOne(theirs(rows, request.client, row), { none: "I can't find them on the waiting list.", many: "More than one is waiting like that. Say who.", when: (w) => `${text(w.serviceName, 60)}, ${dayWords(w.day)}` });
}
async function waitAdd(ctx, request) {
  const s = await serviceFor(ctx, request.service), on = day(request.day) || refuse("Say which day they'd like."), who = await clientOf(ctx, request);
  if (!who.name) refuse("Tell me their name too.");
  if (on < shopDate(ctx.now)) refuse("That day has passed.");
  const start = given(request.time) ? startAt(ctx, request) : "";
  return card({ on, title: `Put someone on the waiting list for ${text(s.name, 80)}`, finish: { run: "addWaiting", args: { serviceId: s.id, day: on, start, ...who, note: text(request.note, 300) } }, rows: [["Day", dayWords(on)], ...(start ? [["Time", clockOf(start)]] : [])] });
}
async function waitBook(ctx, request) {
  const w = await waitingFor(ctx, request), start = given(request.to_time) ? startAt(ctx, { day: given(request.to_day) ? request.to_day : w.day, time: request.to_time }) : w.start || refuse("Say what time to book them in.");
  const staff = await staffFor(ctx, request.with);
  return card({ on: onDay(start), title: `Book someone in from the waiting list for ${text(w.serviceName, 80)}`, finish: { run: "bookWaiting", args: { id: w.id, createdAt: w.createdAt, start, staffId: staff?.id || "" } }, rows: [["When", whenOf(start)]] });
}
async function waitRemove(ctx, request) {
  const w = await waitingFor(ctx, request);
  return card({ on: w.day, title: `Take someone off the waiting list for ${text(w.serviceName, 80)}`, finish: { run: "removeWaiting", args: { id: w.id, createdAt: w.createdAt } }, rows: [["Day", dayWords(w.day)]] });
}

// ── Clients: packs, rules, points ──
async function packClose(ctx, request) {
  const packs = (await all(ctx, ctx.db.collection("bookingPacks").where("status", "==", "active").limit(1000)));
  const last4 = text(request.pack, 20).toUpperCase().slice(-4);
  if (!last4 && !given(request.client)) refuse("Say which pack: whose it is, or the last four of its code.");
  const p = onlyOne(last4 ? packs.filter((x) => String(x.last4 || "").toUpperCase() === last4) : theirs(packs, request.client, person), { none: "I can't find a pack like that in use.", many: "There's more than one. Give me the last four of its code." });
  const refundMinor = given(request.refund) && !["no", "none"].includes(lower(request.refund)) ? lower(request.refund) === "all" ? Number(p.priceMinor) || 0 : minor(money(request.refund)) : 0;
  if (refundMinor > (Number(p.priceMinor) || 0)) refuse(`They paid ${dollars(p.priceMinor)} for it, so at most that can go back.`);
  return card({ title: `End a pack of ${text(p.serviceName, 80)}`, button: "Open Bookings", finish: { run: "closePack", args: { id: p.id, refundMinor }, also: refundMinor ? ["refund"] : [] }, rows: [["Pack", `Ending ${text(p.last4, 4)}`], ["They paid", dollars(p.priceMinor)], ["Goes back", refundMinor ? dollars(refundMinor) : "Nothing"], ["Visits already booked", "Stay"]] });
}
async function clientRule(ctx, request) {
  const who = await clientOf(ctx, request), args = { email: who.email };
  if (given(request.card)) args.requireCard = yes(request.card);
  if (given(request.block)) args.blockOnline = yes(request.block);
  if (Object.keys(args).length < 2) refuse("Say whether they must leave a card, or can't book online.");
  return card({ title: "Set a rule for one client", button: "Open Bookings", finish: { run: "clientRule", args }, rows: [...("requireCard" in args ? [["Leaves a card to book", args.requireCard ? "Yes" : "No"]] : []), ...("blockOnline" in args ? [["Can book online", args.blockOnline ? "No, only through you" : "Yes"]] : []), ["They", "Aren't told"]] });
}
async function points(ctx, request) {
  const { data } = await ctx.read("bookingSettings/main");
  if (data.loyalty?.on !== true) refuse("Loyalty points are off. Switch them on in the Bookings settings first.");
  const add = given(request.add) ? count(request.add, "Say how many points.") : 0, take = given(request.take) ? count(request.take, "Say how many points.") : 0;
  if (!add === !take) refuse("Say how many points to add, or how many to take.");
  const who = await clientOf(ctx, request);
  return card({ title: add ? `Give a client ${plural(add, "point")}` : `Take ${plural(take, "point")} from a client`, button: "Open Bookings", finish: { run: "clientPoints", args: { email: who.email, points: add || -take, note: text(request.reason, 120) } } });
}
async function promo(ctx, request) {
  const words = text(request.words, 300);
  if (words.length < 10) refuse("Tell me what the text should say.");
  const group = lower(request.to) || "all";
  if (!["all", "recent", "service"].includes(group)) refuse("Say who gets it: all clients, recent ones, or those of one service.");
  const s = group === "service" ? await serviceFor(ctx, request.service, { active: false }) : null;
  return card({ title: "Text your clients", button: "Open Bookings", finish: { run: "promoText", args: { group, serviceId: s?.id || "", text: words }, also: ["send"] }, rows: [["Goes to", { all: "Clients who said yes to texts", recent: "Recent clients who said yes to texts", service: `Clients of ${text(s?.name, 80)} who said yes to texts` }[group]], ["It says", words]] });
}

// ── The team's week ──
async function shiftAdd(ctx, request) {
  const p = await staffFor(ctx, request.with), on = day(request.day);
  if (!p?.id || !on) refuse("Say who works, and which day.");
  if (!p.email) refuse(`Add ${text(p.name, 60)}'s email address under Bookings, Team first. Shifts go by it.`);
  const start = text(request.start, 5).padStart(5, "0"), end = text(request.end, 5).padStart(5, "0");
  if (![start, end].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) || end <= start) refuse("Give the hours like 09:00 to 17:00.");
  return card({ title: `Plan a shift for ${text(p.name, 60)}`, button: "Open Bookings", finish: { run: "addShift", args: { shift: { email: p.email, name: p.name, staffId: p.id, day: on, start, end, note: text(request.note, 200) } } }, rows: [["Day", dayWords(on)], ["Hours", `${start} to ${end}`]] });
}
async function shiftRemove(ctx, request) {
  const p = await staffFor(ctx, request.with), on = day(request.day);
  if (!p || !on) refuse("Say whose shift, and which day.");
  const rows = (await all(ctx, ctx.db.collection("rota").where("day", "==", on).limit(200))).filter((s) => s.staffId === p.id || (p.email && lower(s.email) === lower(p.email)));
  const s = onlyOne(given(request.start) ? rows.filter((r) => r.start === text(request.start, 5).padStart(5, "0")) : rows, { none: "There's no shift like that.", many: "They have more than one shift that day.", when: (r) => `${r.start} to ${r.end}` });
  const { id, email, name, staffId, day: d, start, end, note = "" } = s;
  return card({ title: `Take away ${text(p.name, 60)}'s shift`, button: "Open Bookings", finish: { run: "removeShift", args: { id, shift: { email, name, staffId: staffId || "", day: d, start, end, note } } }, rows: [["Day", dayWords(on)], ["Hours", `${start} to ${end}`]] });
}
async function shiftCopy(ctx, request) {
  const monday = (d) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
  const from = day(request.from), to = day(request.to);
  if (!isDay(from) || !isDay(to) || monday(from) === monday(to)) refuse("Say a day in the week to copy, and a day in the week to copy it to.");
  return card({ title: "Copy a week's shifts", button: "Open Bookings", finish: { run: "copyShifts", args: { from: monday(from), to: monday(to) } }, rows: [["From the week of", dayWords(monday(from))], ["To the week of", dayWords(monday(to))], ["Shifts already there", "Stay"]] });
}
async function timeOff(ctx, request) {
  const p = await staffFor(ctx, request.with), allow = yes(request.allow, "Say yes to allow it, or no.");
  const rows = (await all(ctx, ctx.db.collection("timeOff").where("status", "==", "waiting").limit(200))).filter((t) => !p || t.staffId === p.id || (p.email && lower(t.email) === lower(p.email)));
  const t = onlyOne(rows, { none: "No time off is waiting for an answer.", many: "More than one is waiting. Say whose." });
  return card({ title: `${allow ? "Allow" : "Turn down"} ${text(p?.name || t.name, 60)}'s time off`, button: "Open Bookings", finish: { run: "answerTimeOff", args: { id: t.id, yes: allow, answer: text(request.words, 200) } }, rows: [["From", dayWords(t.from)], ["To", dayWords(t.to || t.from)]] });
}

const WHICH = "which booking: day?, time?, service?, client? (exactly as the owner typed it)";
const open = (ai, plan, kind = "booking") => ({ kind, needs: "bookings", ai, plan });
module.exports = {
  actions: {},
  opens: {
    "booking.new": open("service, day, time (24 hour), client (the name typed), email? (when typed), with? (a team member), note?, visits? and every_weeks? (a standing appointment), tell? (no sends no email): book someone in", book),
    "booking.move": open(`${WHICH}, to_day?, to_time?, with?, tell?: move a booking. day and time are where it is now. You can do this yourself: never send the owner to the calendar for it`, move),
    "booking.cancel": open(`${WHICH}, refund? (all, none or an amount; all when not said), later? (yes cancels the rest of a standing appointment too), tell?: cancel a booking`, cancel),
    "booking.answer": open(`${WHICH}, accept (yes or no), reason?: answer a booking request that waits for a yes`, answer),
    "booking.mark": open(`${WHICH}, as (arrived, no_show or paid), on? (no takes it off again): check someone in, mark them as missed, or as paid at the shop`, mark),
    "booking.change": open(`${WHICH}, and any of to_service?, price?, minutes?, to_with?, note?, name?, phone?: change a booking that's already made, like what one visit costs (\"the cut tomorrow is only $50\")`, change),
    "booking.fee": open(`${WHICH}, amount?: charge the missed-booking fee to the card they saved`, fee),
    "booking.pay_link": open(`${WHICH}: email a client a link to pay what's left`, payLink),
    "booking.visit_note": open(`${WHICH}, note: write down how a visit went`, visitNote),
    "booking.walk_in": open("service, client (their name), email?, price?: take a payment for someone here now without a booking", walkIn),
    "booking.texts": open("switch text-message reminders on or off", () => card({ title: "Reminders by text", button: "Open Hours & rules", prefill: { calendar: { tab: "hours" } }, rows: [["What it does", "Clients who ask for it get their reminder by text as well as by email"], ["What it costs", "Shown beside the switch. It goes on your bill at cost, so the switch is yours to press"]] })),
    "booking.open": open("on (yes or no): open or close all online bookings", live),
    "booking.service_delete": open("service: delete a service for good (hiding it is booking.service_change)", serviceDelete),
    "booking.wait_add": open("service, day, time?, client, email?, note?: put someone on the waiting list", waitAdd),
    "booking.wait_book": open("client?, service?, day?, to_time?, to_day?, with?: book in someone who is on the waiting list", waitBook),
    "booking.wait_remove": open("client?, service?, day?: take someone off the waiting list", waitRemove),
    "booking.pack_end": open("client or pack (the last four of its code), refund? (all or an amount): end a pack of visits", packClose),
    "booking.client_rule": open("client or email, card? (yes: must leave a card), block? (yes: can't book online): a rule for one client", clientRule),
    "booking.points": open("client or email, add or take (a number), reason?: a client's loyalty points", points),
    "booking.text_clients": open("words, to (all, recent or service), service?: text an offer to clients; each text costs a little", promo),
    "team.shift_add": open("with (a team member), day, start, end, note?: plan a shift", shiftAdd),
    "team.shift_remove": open("with, day, start?: take a planned shift away", shiftRemove),
    "team.shifts_copy": open("from, to (a day in each week): copy one week's shifts to another", shiftCopy),
    "team.time_off": open("with?, allow (yes or no), words?: answer someone's request for time off", timeOff),
  },
};
