// The helper and events (step 5 of "the Helper does everything", 23 December 2026). Tickets are places and money, so
// each job is the owner's own press through the Events page's own function (admin/helper/finishWays.ts). A guest is found
// by what the owner typed and is never named back to the AI.
"use strict";
const { cleanEvent } = require("../shared/eventTickets");
const { refuse, text, given, same, plural, money, count, yes, idFrom, whenAt } = require("./common");
const { lower, theirs, onDay, whenOf, onlyOne, minor, dollars } = require("./people");

const card = (plan) => ({ tab: "events", button: "Open Events", prefill: {}, rows: [], ...plan });
const all = async (ctx, query) => (await ctx.get(query)).docs.map((d) => ({ ...d.data(), id: d.id }));
const eventsOf = (ctx) => all(ctx, ctx.db.collection("events").limit(200));
const cost = (v) => (v ? dollars(v) : "Free");

/** By its id, its name, or its day; an event still to come wins over one that has been. */
async function eventFor(ctx, said) {
  const want = lower(said), now = ctx.now.toISOString();
  if (!want) refuse("Say which event.");
  const list = await eventsOf(ctx), rows = list.filter((e) => e.id === said || lower(e.title) === want || onDay(e.start) === want);
  const coming = rows.filter((e) => e.start >= now && e.status !== "cancelled");
  return onlyOne(coming.length ? coming : rows, { none: "I can't find that event.", when: (e) => `${text(e.title, 60)}, ${whenOf(e.start)}` });
}
async function placesOf(ctx, id) {
  const snap = await ctx.get(ctx.db.collection("eventPlaces").doc(id));
  return (snap.exists && snap.data().sold) || {};
}
const checked = (event, id) => { const made = cleanEvent(event, id); return made.problem ? refuse(made.problem) : made; };

async function add(ctx, request) {
  if (!given(request.day) || !given(request.time)) refuse("Say the day and the time it starts.");
  const title = text(request.name, 120), start = whenAt(ctx, request);
  const price = given(request.price) ? money(request.price, "Say what a ticket costs, or 0 when it's free.") : refuse("Say what a ticket costs, or that it's free.");
  const places = count(request.places, "Say how many places there are.");
  const end = given(request.end_time) ? whenAt(ctx, { day: request.end_day || request.day, time: request.end_time }) : "", live = !given(request.live) || yes(request.live);
  const id = idFrom("event", lower(title), start);
  const event = checked({ title, start, end, description: request.description, venue: request.venue, address: request.address, onlineUrl: request.link, status: live ? "live" : "draft", tickets: [{ id: "t1", name: text(request.ticket, 60) || "Ticket", priceMinor: minor(price), places }] }, id);
  return card({
    title: `Add the event ${event.title}`, finish: { run: "addEvent", args: { event }, also: live ? ["publish"] : [] },
    rows: [["Starts", whenOf(start)], ...(end ? [["Ends", whenOf(end)]] : []), ["Tickets", `${cost(minor(price))}, ${plural(places, "place")}`], ...(event.venue || event.address ? [["Where", [event.venue, event.address].filter(Boolean).join(", ")]] : []), ...(event.description ? [["Words", event.description]] : []), ["On your website", live ? "As soon as you say yes" : "Not yet: it's kept as a draft"]],
  });
}

async function change(ctx, request) {
  const e = await eventFor(ctx, request.event), patch = {}, was = {}, rows = [];
  if (e.status === "cancelled") refuse("That event was called off, so it can't be changed.");
  const put = (key, to, label, words = (v) => v || "Nothing") => { if (same(e[key] ?? null, to)) return; patch[key] = to; was[key] = e[key] ?? null; rows.push([`${label} now`, words(e[key])], [`${label} after`, words(to)]); };
  if (given(request.name)) put("title", text(request.name, 120), "Name");
  if (given(request.description)) put("description", text(request.description, 4000), "Words");
  if (given(request.venue)) put("venue", text(request.venue, 120), "Place");
  if (given(request.address)) put("address", text(request.address, 240), "Address");
  if (given(request.link)) put("onlineUrl", text(request.link, 500), "Link");
  if (given(request.live)) put("status", yes(request.live) ? "live" : "draft", "Tickets", (v) => (v === "live" ? "On sale" : "Not on sale"));
  if (given(request.to_day) || given(request.to_time)) {
    const start = whenAt(ctx, { day: given(request.to_day) ? request.to_day : onDay(e.start), time: given(request.to_time) ? request.to_time : whenOf(e.start).slice(-5) });
    if (e.end) put("end", new Date(Date.parse(e.end) + Date.parse(start) - Date.parse(e.start)).toISOString(), "Ends", (v) => whenOf(v));
    put("start", start, "Starts", whenOf);
  }
  if (given(request.price) || given(request.places)) {
    const tickets = e.tickets || [], want = lower(request.ticket);
    const t = onlyOne(want ? tickets.filter((x) => lower(x.name) === want) : tickets, { none: "There's no ticket called that.", many: "There's more than one kind of ticket.", when: (x) => text(x.name, 60) });
    const next = { ...t, ...(given(request.price) ? { priceMinor: minor(money(request.price)) } : {}), ...(given(request.places) ? { places: count(request.places, "Say how many places there are.") } : {}) };
    const sold = (await placesOf(ctx, e.id))[t.id] || 0;
    if (next.places < sold) refuse(`${plural(sold, "ticket")} ${sold === 1 ? "is" : "are"} sold already, so it needs at least that many places.`);
    put("tickets", tickets.map((x) => (x.id === t.id ? next : x)), text(t.name, 60), () => "");
    rows.splice(rows.length - 2, 2, [`${text(t.name, 60)} now`, `${cost(t.priceMinor)}, ${plural(t.places, "place")}`], [`${text(t.name, 60)} after`, `${cost(next.priceMinor)}, ${plural(next.places, "place")}`]);
  }
  if (given(request.new_ticket)) {
    const kind = { id: idFrom("ticket", e.id, lower(request.new_ticket)).slice(0, 12), name: text(request.new_ticket, 60), priceMinor: minor(money(request.new_price, "Say what the new ticket costs.")), places: count(request.new_places, "Say how many places the new ticket has.") };
    put("tickets", [...(patch.tickets || e.tickets || []), kind], "Tickets", () => "");
    rows.splice(rows.length - 2, 2, ["New ticket", `${kind.name}: ${cost(kind.priceMinor)}, ${plural(kind.places, "place")}`]);
  }
  if (!Object.keys(patch).length) refuse("Say what to change about it.");
  checked({ ...e, ...patch }, e.id);
  const sold = Object.values(await placesOf(ctx, e.id)).reduce((sum, n) => sum + n, 0);
  return card({ title: `Change the event ${text(e.title, 120)}`, finish: { run: "changeEvent", args: { id: e.id, patch, was }, also: patch.status === "live" ? ["publish"] : [] }, rows: [...rows, ...(sold && (patch.start || patch.venue || patch.address) ? [["People with tickets", `${sold}. They aren't told by this.`]] : [])] });
}

async function callOff(ctx, request) {
  const e = await eventFor(ctx, request.event);
  if (e.status === "cancelled") refuse("That event was called off already.");
  const refund = !given(request.refund) || yes(request.refund), sold = Object.values(await placesOf(ctx, e.id)).reduce((sum, n) => sum + n, 0);
  return card({ title: `Call off ${text(e.title, 120)}`, finish: { run: "cancelEvent", args: { id: e.id, refund }, also: ["refund"] }, rows: [["When", whenOf(e.start)], ["Tickets sold", String(sold)], ["The money", !sold ? "Nothing was paid" : refund ? "All goes back" : "You keep it"], ["People with tickets", "Are told it's off"]] });
}
async function remove(ctx, request) {
  const e = await eventFor(ctx, request.event);
  if (Object.values(await placesOf(ctx, e.id)).some((n) => n > 0)) refuse("People have tickets for it, so it can't be deleted. Call it off instead.");
  return card({ title: `Delete the event ${text(e.title, 120)}`, finish: { run: "deleteEvent", args: { id: e.id }, also: ["remove"] }, rows: [["When", whenOf(e.start)], ["Tickets sold", "None"]] });
}

/** One guest's order of tickets for an event. */
async function ticketsOf(ctx, request) {
  const e = await eventFor(ctx, request.event), code = String(request.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code && !given(request.guest)) refuse("Say whose tickets, or give the ticket's code.");
  const orders = (await all(ctx, ctx.db.collection("eventOrders").where("eventId", "==", e.id).limit(2000))).filter((o) => o.status === "paid");
  const bare = (t) => String(t.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const o = onlyOne(code ? orders.filter((x) => (x.tickets || []).some((t) => bare(t) === code)) : theirs(orders, request.guest, (x) => ({ name: x.customer?.name, email: x.customer?.email })), { none: "I can't find tickets like that for this event.", many: "More than one order is like that. Give me their email address, or a ticket's code." });
  return { e, o, code: code ? o.tickets.find((t) => bare(t) === code).code : "" };
}
async function refund(ctx, request) {
  const { e, o, code } = await ticketsOf(ctx, request), money_ = !given(request.money) || yes(request.money), n = code ? 1 : (o.tickets || []).length;
  return card({ title: `${money_ ? "Refund" : "Cancel"} ${plural(n, "ticket")} for ${text(e.title, 120)}`, finish: { run: "refundTickets", args: { eventId: e.id, orderId: o.id, codes: code ? [code] : [], money: money_, tickets: (o.tickets || []).length }, also: ["refund"] }, rows: [["Tickets", String(n)], ["The money", money_ ? "Goes back to the way they paid" : "You keep it"], ["The places", "Can be sold again"]] });
}
async function moveGuest(ctx, request) {
  const { e, o } = await ticketsOf(ctx, request), to = await eventFor(ctx, request.to);
  if (to.id === e.id) refuse("That's the event they have tickets for.");
  return card({ title: `Move ${plural((o.tickets || []).length, "ticket")} to ${text(to.title, 120)}`, finish: { run: "moveTickets", args: { eventId: e.id, orderId: o.id, toEventId: to.id } }, rows: [["Now", `${text(e.title, 80)}, ${whenOf(e.start)}`], ["After", `${text(to.title, 80)}, ${whenOf(to.start)}`], ["The money", "Nothing more to pay, and nothing goes back"]] });
}
async function again(ctx, request) {
  const { e, o } = await ticketsOf(ctx, request);
  return card({ title: `Send the tickets for ${text(e.title, 120)} again`, finish: { run: "resendTickets", args: { eventId: e.id, orderId: o.id }, also: ["send"] }, rows: [["Tickets", String((o.tickets || []).length)]] });
}
async function checkIn(ctx, request) {
  const { e, o, code } = await ticketsOf(ctx, request), on = !given(request.on) || yes(request.on);
  const codes = (code ? o.tickets.filter((t) => t.code === code) : o.tickets).filter((t) => !!t.usedAt !== on).map((t) => t.code);
  if (!codes.length) refuse(on ? "They're checked in already." : "They aren't checked in.");
  return card({ title: `${on ? "Check in" : "Take back the check-in of"} ${plural(codes.length, "ticket")} for ${text(e.title, 120)}`, finish: { run: "checkInTickets", args: { eventId: e.id, orderId: o.id, codes, on } } });
}

async function facts(ctx) {
  const today = ctx.now.toISOString().slice(0, 10);
  const coming = (await eventsOf(ctx)).filter((e) => e.start >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 20);
  return { events: await Promise.all(coming.map(async (e) => { const sold = await placesOf(ctx, e.id); return { id: e.id, name: text(e.title, 120), when: whenOf(e.start), status: e.status, tickets: (e.tickets || []).map((t) => ({ name: text(t.name, 60), price: (t.priceMinor || 0) / 100, places: t.places, sold: sold[t.id] || 0 })) }; })) };
}

const GUEST = "event (its id or name), guest (exactly as the owner typed it) or code (a ticket's code)";
const open = (ai, plan) => ({ kind: "ways", needs: "events", ai, plan });
module.exports = {
  needs: "events", actions: {}, facts,
  opens: {
    "event.add": open("name, day, time (24 hour), price (0 when free), places, end_time?, end_day?, venue?, address?, link? (online), description?, ticket? (what the ticket is called), live? (no keeps it a draft): add an event people buy tickets for", add),
    "event.change": open("event, and any of name?, description?, venue?, address?, link?, live? (yes or no), to_day?, to_time?, price? and places? with ticket? (which kind), new_ticket? with new_price and new_places: change an event", change),
    "event.cancel": open("event, refund? (no keeps the money): call an event off and give everyone their money back", callOff),
    "event.delete": open("event: delete an event nobody has tickets for", remove),
    "event.refund": open(`${GUEST}, money? (no keeps it): give back someone's tickets`, refund),
    "event.move_guest": open(`${GUEST}, to (another event): move someone's tickets to another event`, moveGuest),
    "event.resend": open(`${GUEST}: email someone their tickets again`, again),
    "event.check_in": open(`${GUEST}, on? (no takes it back): check someone in at the door`, checkIn),
  },
};
