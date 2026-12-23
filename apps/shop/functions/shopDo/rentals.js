// The helper and rentals (step 5 of "the Helper does everything", 23 December 2026). Each job is the owner's own press
// through the Rentals page's own function (admin/helper/finishWays.ts). A renter is never named back to the AI.
"use strict";
const { cleanRentalItem } = require("../shared/rentalRules");
const { refuse, text, given, same, plural, money, count, day, yes, idFrom } = require("./common");
const { lower, theirs, onDay, whenOf, onlyOne, minor, dollars } = require("./people");

const card = (plan) => ({ tab: "rentals", button: "Open Rentals", prefill: {}, rows: [], ...plan });
const all = async (ctx, query) => (await ctx.get(query)).docs.map((d) => ({ ...d.data(), id: d.id }));
const itemsOf = (ctx) => all(ctx, ctx.db.collection("rentalItems").limit(200));
async function itemFor(ctx, said) {
  if (!given(said)) refuse("Say which thing you rent out.");
  const want = lower(said);
  return onlyOne((await itemsOf(ctx)).filter((i) => i.id === said || lower(i.name) === want), { none: "You don't rent out anything called that." });
}

// What the owner may say about an item, the field it is, its name on the card, how it is read and how it reads.
const price = (v) => minor(money(v)), cost = (v) => (v ? dollars(v) : "Not offered"), whole = (v) => count(v, "Give a whole number."), words = (v) => v || "Nothing", asIs = (v) => text(v, 4000);
const FIELDS = {
  name: ["name", "Name", (v) => text(v, 100), words], description: ["description", "Words", asIs, words],
  by_hour: ["hourMinor", "An hour", price, cost], by_day: ["dayMinor", "A day", price, cost], by_week: ["weekMinor", "A week", price, cost],
  units: ["units", "How many you have", whole, String], shortest: ["minLength", "Shortest rental", whole, String], longest: ["maxLength", "Longest rental", whole, String],
  opens: ["opens", "Picked up from", (v) => text(v, 5).padStart(5, "0"), words], closes: ["closes", "Back by", (v) => text(v, 5).padStart(5, "0"), words],
  clean_minutes: ["cleanMinutes", "Kept free after each one", whole, (v) => `${v || 0} minutes`], days_ahead: ["daysAhead", "Can be booked", whole, (v) => `${v} days ahead`],
  deposit: ["depositMinor", "Most you may charge the card", price, (v) => (v ? dollars(v) : "No card kept")], late_fee: ["lateFeeMinor", "Late fee", price, (v) => (v ? dollars(v) : "None")],
  live: ["status", "On your website", (v) => (yes(v) ? "live" : "draft"), (v) => (v === "draft" ? "No" : "Yes")],
};
const checked = (item, id) => { const made = cleanRentalItem(item, id); return made.problem ? refuse(made.problem) : made; };

async function add(_ctx, request) {
  const typed = Object.fromEntries(Object.entries(FIELDS).filter(([k]) => given(request[k])).map(([k, [field, , read]]) => [field, read(request[k])]));
  if (!typed.name) refuse("Say what it is.");
  const item = checked({ basis: typed.hourMinor ? "hour" : "day", ...typed }, idFrom("rental", lower(typed.name)));
  const unit = item.basis === "hour" ? "hour" : "day";
  return card({
    title: `Rent out ${item.name}`, finish: { run: "addRental", args: { item }, also: item.status === "live" ? ["publish"] : [] },
    rows: [...["hourMinor", "dayMinor", "weekMinor"].filter((f) => item[f]).map((f) => [{ hourMinor: "An hour", dayMinor: "A day", weekMinor: "A week" }[f], dollars(item[f])]), ["How many you have", String(item.units)], ["Rented for", `${plural(item.minLength, unit)} to ${plural(item.maxLength, unit)}`], ["Picked up and brought back", `${item.opens} to ${item.closes}`], ["Card kept", item.depositMinor ? `Up to ${dollars(item.depositMinor)}` : "No"], ["On your website", item.status === "live" ? "As soon as you say yes" : "Not yet"]],
  });
}
async function change(ctx, request) {
  const item = await itemFor(ctx, request.item), patch = {}, was = {}, rows = [];
  for (const [said, [field, label, read, show]] of Object.entries(FIELDS)) {
    const key = said === "name" ? "to_name" : said;
    if (!given(request[key])) continue;
    const to = read(request[key]);
    if (same(item[field] ?? null, to)) continue;
    patch[field] = to; was[field] = item[field] ?? null; rows.push([`${label}, now`, show(item[field])], [`${label}, after`, show(to)]);
  }
  if (!rows.length) refuse("Say what to change about it.");
  const next = checked({ ...item, ...patch }, item.id), off = Object.keys(patch).find((f) => !same(next[f], patch[f]));
  if (off) refuse(`That can't be set for ${text(item.name, 100)}. Look at it on the Rentals page.`);
  return card({ title: `Change ${text(item.name, 100)}`, finish: { run: "changeRental", args: { id: item.id, patch, was }, also: patch.status === "live" ? ["publish"] : [] }, rows: [...rows, ["Rentals already made", "Keep their price"]] });
}
async function remove(ctx, request) {
  const item = await itemFor(ctx, request.item);
  return card({ title: `Stop renting out ${text(item.name, 100)} and delete it`, finish: { run: "deleteRental", args: { id: item.id }, also: ["remove"] }, rows: [["You could also", "Take it off your website, which can be undone"]] });
}
async function unit(ctx, request) {
  const item = await itemFor(ctx, request.item), n = count(request.unit || (item.units === 1 ? 1 : ""), "Say which one, by its number.");
  const state = { ok: "ok", working: "ok", back: "ok", repair: "repair", sold: "gone", gone: "gone", written_off: "gone" }[lower(request.state).replace(/\s/g, "_")] || refuse("Say whether it's in repair, back, sold or gone.");
  if (n < 1 || n > item.units) refuse(`${text(item.name, 100)} has ${plural(item.units, "unit")}.`);
  if (state === "ok" && item.gone?.includes(n)) refuse("One that was sold or written off can't come back. Add one instead.");
  const was = item.gone?.includes(n) ? "gone" : item.repair?.includes(n) ? "repair" : "ok";
  if (was === state) refuse("It's marked that way already.");
  const said = { ok: "Can be rented", repair: "In repair", gone: lower(request.state) === "sold" ? "Sold" : "Written off" };
  return card({ title: `${text(item.name, 100)}, number ${n}: ${said[state].toLowerCase()}`, finish: { run: "rentalUnit", args: { itemId: item.id, unit: n, state, was, why: lower(request.state) === "sold" ? "sold" : "writtenOff" } }, rows: [["Now", said[was]], ["After", said[state]], ...(state === "ok" ? [] : [["Rentals already booked on it", "Move to another one"]])] });
}

/** The one rental the owner means. */
async function rentalFor(ctx, request, statuses) {
  if (!given(request.renter) && !given(request.item)) refuse("Say who rented it, or what it is.");
  let rows = (await all(ctx, ctx.db.collection("rentals").where("status", "in", statuses).limit(1000)));
  if (given(request.item)) rows = rows.filter((r) => r.itemId === request.item || lower(r.itemName) === lower(request.item));
  if (given(request.day)) rows = rows.filter((r) => onDay(r.startMs) <= day(request.day) && onDay(r.endMs) >= day(request.day));
  return onlyOne(theirs(rows, request.renter, (r) => ({ name: r.customer?.name, email: r.customer?.email })), { none: "I can't find a rental like that.", many: "There's more than one rental like that.", when: (r) => `${text(r.itemName, 60)} from ${whenOf(r.startMs)}` });
}
const named = (r) => `${text(r.itemName, 80)} from ${whenOf(r.startMs)}`;
const step = (run, title, statuses, extra = () => ({})) => async (ctx, request) => {
  const r = await rentalFor(ctx, request, statuses), more = extra(r, request);
  return card({ title: `${more.title || title} ${named(r)}`, finish: { run, args: { id: r.id, was: r.status, ...more.args }, also: more.also || [] }, rows: [["Number", String(r.unit)], ["Back by", whenOf(r.endMs)], ...(more.rows || [])] });
};
const handOver = step("rentalOut", "Hand over", ["paid"]);
const back = step("rentalBack", "Mark as back:", ["out"]);
const cancel = step("cancelRental", "Cancel", ["paid"], (r, request) => {
  const refund = !given(request.refund) || yes(request.refund);
  return { args: { refund }, also: refund ? ["refund"] : [], rows: [["They paid", dollars(r.chargedMinor)], ["Goes back", refund ? "All of it" : "Nothing"]] };
});
const amountOf = (request) => { const amount = minor(money(request.amount, "Say how much.")); return amount < 50 ? refuse("Ask for at least $0.50.") : amount; };
const PAID = ["paid", "out", "returned"];
const fee = step("rentalFee", "Charge a fee for", PAID, (r, request) => {
  if (!r.card) refuse("No card was kept for that rental. I can send them a link to pay instead.");
  const amountMinor = amountOf(request), reason = ["late", "damage"].includes(lower(request.reason)) ? lower(request.reason) : "other", note = text(request.note, 300);
  return { title: `Charge ${dollars(amountMinor)} for`, args: { amountMinor, reason, note }, also: ["refund"], rows: [["Why", { late: "Brought back late", damage: "Damaged", other: "Something else" }[reason]], ...(note ? [["Note", note]] : []), ["Taken from", "The card kept for it"]] };
});
const ask = step("rentalPayLink", "Ask for money for", PAID, (_r, request) => {
  const amountMinor = amountOf(request), note = text(request.note, 300);
  return { title: `Ask for ${dollars(amountMinor)} for`, args: { amountMinor, note }, also: ["send"], rows: note ? [["What for", note]] : [] };
});

async function facts(ctx) {
  const out = await all(ctx, ctx.db.collection("rentals").where("status", "in", ["paid", "out"]).limit(500));
  return {
    "things you rent out": (await itemsOf(ctx)).slice(0, 60).map((i) => ({ id: i.id, name: text(i.name, 100), units: i.units, ...(i.hourMinor ? { hour: i.hourMinor / 100 } : {}), ...(i.dayMinor ? { day: i.dayMinor / 100 } : {}), ...(i.weekMinor ? { week: i.weekMinor / 100 } : {}), ...(i.status === "draft" ? { hidden: true } : {}), ...(i.repair?.length ? { "in repair": i.repair } : {}) })),
    "rentals open now": out.sort((a, b) => a.startMs - b.startMs).slice(0, 40).map((r) => ({ item: text(r.itemName, 80), number: r.unit, from: whenOf(r.startMs), until: whenOf(r.endMs), state: r.status === "out" ? (r.endMs < ctx.now.getTime() ? "late" : "out") : "booked" })),
  };
}

const ABOUT = "by_hour?, by_day?, by_week? (prices), units?, description?, shortest?, longest?, opens?, closes? (like 10:00), clean_minutes?, days_ahead?, deposit?, late_fee?, live? (no keeps it off the website)";
const WHICH = "renter (exactly as the owner typed it) or item, day?";
const open = (ai, plan) => ({ kind: "ways", needs: "rentals", ai, plan });
module.exports = {
  needs: "rentals", actions: {}, facts,
  opens: {
    "rental.add": open(`name, ${ABOUT}: rent out something new`, add),
    "rental.change": open(`item (its id or name), to_name?, ${ABOUT}: change something you rent out`, change),
    "rental.delete": open("item: delete something you rent out", remove),
    "rental.unit": open("item, unit (its number), state (repair, back, sold or gone): one of them goes in for repair, comes back, or is gone for good", unit),
    "rental.hand_over": open(`${WHICH}: mark a rental as picked up`, handOver),
    "rental.back": open(`${WHICH}: mark a rental as brought back`, back),
    "rental.cancel": open(`${WHICH}, refund? (no keeps the money): cancel a rental that isn't picked up yet`, cancel),
    "rental.fee": open(`${WHICH}, amount, reason (late, damage or other), note?: charge the card kept for a rental`, fee),
    "rental.ask_payment": open(`${WHICH}, amount, note?: email a renter a link to pay something more`, ask),
  },
};
