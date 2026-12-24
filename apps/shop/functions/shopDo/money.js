// The helper and the shop's books (step 8 of "the Helper does everything", 23 December 2026): costs, bills, repeating
// costs, trips and drives, sales tax returns, an author's share, and how the shop is doing. Like stockroom.js this only
// checks what was asked: the records are found, shown and saved in the owner's browser (admin/helper/finishMoney.ts,
// showMoney.ts), so the shop's figures never come back to the AI. It writes down what happened; it never pays, files or
// moves money, and never touches bank details.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, money, day, yes, dayWords } = require("./common");
const { lower } = require("./people");
const { need, some, past, ahead, dayRow } = require("./stockroom");

const NAMED = {
  "stockroom/expenses": "Open Expenses and receipts", "stockroom/taxcenter": "Open Tax centre", "stockroom/books": "Open Tax & Bookkeeping", "stockroom/artists": "Open Shares and royalties", "stockroom/bkreports": "Open Reports",
};
const card = (tab, title, run, args, rows = [], also) => ({ tab: `stockroom/${tab}`, title, button: NAMED[`stockroom/${tab}`], prefill: {}, rows, finish: { run, args, ...(also ? { also } : {}) } });

// The same list as admin/stockroom/taxExpense.ts EXPENSE_CATEGORIES (areas.test.js compares them).
const EXPENSES = [
  "Software & Subscriptions", "Marketing & Advertising", "Printing & Production", "Editorial & Proofreading", "Illustration & Photography", "Rights & Permissions",
  "ISBN, Barcodes & Cataloging", "Shipping & Postage", "Warehousing & Fulfillment", "Packaging Materials", "Office Supplies", "Home Office", "Travel", "Meals & Entertainment",
  "Professional Services", "Sales Processing Fees", "Books, Research & Reference", "Events & Exhibitions",
  "Rent & Utilities", "Insurance", "Materials & Supplies", "Equipment & Tools", "Bank Charges", "Other",
];
/** One of the kinds, "" when none was said: the owner's sorting rules, else Other, are for the browser. */
const kindOf = (value) => (given(value) ? EXPENSES.find((c) => c.toLowerCase() === lower(value)) || "Other" : "");
const code = (value) => { const said = text(value, 10).toUpperCase(); return !said ? "" : /^[A-Z]{3}$/.test(said) ? said : refuse("Give the currency as three letters, like USD."); };
const paid = (value, message = "Say how much it was.") => { const n = money(value, message); return n > 0 ? n : refuse(message); };
const maybe = (value) => (given(value) ? paid(value) : null);
/** A tax of 0 takes the tax off again. */
/** "Tax included" says there is some, not how much: the card leaves it for the owner. */
const taxOf = (value) => (given(value) && !/^(yes|true|incl|included|inc)\b/i.test(String(value).trim()) ? money(value, "Give the tax as an amount.") : null);
const at = (amount, currency) => `${amount.toFixed(2)}${currency ? ` ${currency}` : ""}`;
const upper = (words) => words.replace(/^./, (c) => c.toUpperCase());

/** The picture or PDF it was read from: the browser holds it under this name (admin/helper/heldFiles.ts). */
const paper = (request) => (given(request.file) ? { file: text(request.file, 160) } : {});

// ── Costs ──
function expenseLog(ctx, request) {
  const what = need(request.what, 200, "Say what it was for."), amount = paid(request.amount), currency = code(request.currency), said = taxOf(request.tax_paid);
  const tax = said === amount ? null : said; // "$84, tax included": the tax is in there, but not how much
  if (tax !== null && tax >= amount) refuse("The tax is part of the amount, so it must be less.");
  const args = { what, amount, day: past(ctx, request.day), cat: kindOf(request.category), currency, tax, trip: text(request.trip, 80), big: given(request.kept_for_years) && yes(request.kept_for_years), ...paper(request) };
  return card("expenses", "Write down a cost", "addExpense", args, [["For", what], ["Amount", at(amount, currency)], ["Day", dayWords(args.day || shopDate(ctx.now))], ...(args.cat ? [["Kind", args.cat]] : [])]);
}
/** "2026-12-20, Canva, 16.99; Tape, 8": the day may be left out. */
function expenseSeveral(ctx, request) {
  const lines = (Array.isArray(request.lines) ? request.lines : String(request.lines ?? "").split(/[;\n]/)).map((l) => text(l, 300)).filter(Boolean);
  if (!lines.length || lines.length > 60) refuse("Give each cost as: the day, what it was, the amount.");
  for (const line of lines) { const on = /^\d{4}-\d{2}-\d{2}/.exec(line); if (on) past(ctx, on[0]); }
  return card("expenses", `Write down ${lines.length === 1 ? "a cost" : `${lines.length} costs`}`, "addExpenses", { lines });
}
/** Which cost: words from it, and its amount or day when the owner said them. */
const which = (request, noun = "cost") => ({ what: need(request.what, 200, `Say which ${noun}.`), amount: maybe(request.amount), day: day(request.day) });
const calledIt = ({ what, amount }) => `${what}${amount ? `, ${amount.toFixed(2)}` : ""}`;
function expenseChange(ctx, request) {
  const find = which(request), set = {};
  if (given(request.to_what)) set.desc = text(request.to_what, 200);
  if (given(request.to_amount)) set.amount = String(paid(request.to_amount));
  if (given(request.to_day)) set.date = past(ctx, request.to_day);
  if (given(request.to_category)) set.cat = kindOf(request.to_category);
  if (given(request.to_trip)) set.trip = text(request.to_trip, 80);
  const tax = taxOf(request.tax_paid), noReceipt = given(request.no_receipt) ? yes(request.no_receipt) : null;
  if (!Object.keys(set).length && tax === null && noReceipt === null) refuse("Say what to change about it.");
  return card("expenses", `Change the cost "${calledIt(find)}"`, "changeExpense", { find, set, tax, noReceipt });
}
/** A receipt for a cost already written down. Said in words, the card asks for the picture. */
const expenseReceipt = (_ctx, request) => { const find = which(request); return card("expenses", `Put a receipt on "${calledIt(find)}"`, "addReceipt", { find, ...paper(request) }); };
const expenseDelete = (_ctx, request) => { const find = which(request); return card("expenses", `Delete the cost "${calledIt(find)}"`, "deleteExpense", { find }, [], ["remove"]); };

// ── Costs still to come ──
function expect(ctx, request) {
  const args = { what: need(request.what, 200, "Say what the cost is for."), amount: maybe(request.about), day: ahead(ctx, request.day), remind: ahead(ctx, request.remind), cat: kindOf(request.category), currency: code(request.currency), note: text(request.note, 500) };
  return card("expenses", `Expect a cost for ${args.what}`, "expectCost", args, [...(args.amount ? [["About", at(args.amount, args.currency)]] : []), ...dayRow("Expected", args.day), ...dayRow("Remind you", args.remind)]);
}
function expectChange(ctx, request) {
  const what = need(request.what, 200, "Say which expected cost."), did = lower(request.do);
  if (did === "came") return card("expenses", `${upper(what)} came: write it down`, "expectedCame", { what, amount: maybe(request.amount), day: past(ctx, request.day) });
  if (did === "delete") return card("expenses", `Delete the expected cost for ${what}`, "deleteExpected", { what }, [], ["remove"]);
  if (did === "remind") { const on = ahead(ctx, request.day) || refuse("Say which day to remind you."); return card("expenses", `Remind you about ${what} on ${dayWords(on)}`, "expectedRemind", { what, on }); }
  return refuse("Say whether it came, to remind you, or to delete it.");
}

const EVERY = { month: "monthly", monthly: "monthly", quarter: "quarterly", quarterly: "quarterly", "3 months": "quarterly", "6 months": "semiannual", "half year": "semiannual", "twice a year": "semiannual", year: "annual", yearly: "annual", annual: "annual" };
const SAY = { monthly: "Every month", quarterly: "Every 3 months", semiannual: "Twice a year", annual: "Every year" };
const often = (value) => EVERY[lower(value).replace(/^(every|each) /, "")] || refuse("Say how often: every month, quarter, 6 months or year.");
function repeat(_ctx, request) {
  const currency = code(request.currency);
  const args = { what: need(request.what, 200, "Say what the cost is for."), amount: paid(request.amount), every: often(given(request.every) ? request.every : "month"), first: day(request.first_day), last: day(request.last_day), who: text(request.paid_to, 120), cat: kindOf(request.category), currency };
  if (args.first && args.last && args.last < args.first) refuse("The last day is before the first.");
  return card("expenses", `Add ${args.what} as a repeating cost`, "addRepeatCost", args, [["Amount", at(args.amount, currency)], ["How often", SAY[args.every]], ...dayRow("First one", args.first), ...dayRow("Last day", args.last)]);
}
function repeatChange(_ctx, request) {
  const what = need(request.what, 200, "Say which repeating cost."), did = lower(request.do);
  if (did === "pause" || did === "resume") return card("expenses", `${did === "pause" ? "Pause" : "Start again"}: ${what}`, "pauseRepeatCost", { what, on: did === "pause" });
  if (did === "delete") return card("expenses", `Delete the repeating cost for ${what}`, "deleteRepeatCost", { what }, [], ["remove"]);
  const set = {};
  if (given(request.amount)) set.amount = String(paid(request.amount));
  if (given(request.every)) set.frequency = often(request.every);
  if (given(request.last_day)) set.endDate = day(request.last_day);
  if (given(request.category)) set.cat = kindOf(request.category);
  if (!Object.keys(set).length) refuse("Say what to change: the amount, how often, its last day, or whether to pause, start again or delete it.");
  return card("expenses", `Change the repeating cost for ${what}`, "changeRepeatCost", { what, set });
}

// ── Suppliers' bills ──
const bill = (request) => { const args = { who: text(request.supplier, 120), number: text(request.number, 60) }; return args.who || args.number ? args : refuse("Say which bill: who it's from, or its number."); };
const theBill = ({ who, number }) => (number ? `bill ${number}` : `the bill from ${who}`);
function billAdd(ctx, request) {
  const args = {
    supplier: need(request.supplier, 120, "Say who the bill is from."), amount: paid(request.amount), due: day(request.due) || refuse("Say the day it has to be paid by."), what: text(request.what, 200),
    number: text(request.number, 60), day: past(ctx, request.bill_day), cat: kindOf(request.category), currency: code(request.currency), note: text(request.note, 500), ...paper(request),
  };
  return card("expenses", `Add a bill from ${args.supplier}`, "addBill", args, [["Amount", at(args.amount, args.currency)], ["Pay by", dayWords(args.due)], ...(args.what ? [["For", args.what]] : []), ...(args.number ? [["Number", args.number]] : [])]);
}
function billPaid(ctx, request) {
  const args = { ...bill(request), day: past(ctx, request.day) };
  return card("expenses", `You paid ${theBill(args)}`, "billPaid", args, dayRow("Paid on", args.day));
}
function billChange(_ctx, request) {
  const args = bill(request), set = {};
  if (given(request.to_amount)) set.amount = String(paid(request.to_amount));
  if (given(request.to_due)) set.dueDate = day(request.to_due);
  if (given(request.to_what)) set.desc = text(request.to_what, 200);
  if (given(request.note)) set.note = text(request.note, 500);
  if (!Object.keys(set).length) refuse("Say what to change: the amount, the day to pay by, what it's for or the note.");
  return card("expenses", `Change ${theBill(args)}`, "changeBill", { ...args, set });
}
const billDelete = (_ctx, request) => { const args = bill(request); return card("expenses", `Delete ${theBill(args)}`, "deleteBill", args, [], ["remove"]); };

// ── Trips, drives and sorting rules ──
function tripFields(request) {
  const set = {}, put = (key, field, max) => { if (given(request[key])) set[field] = text(request[key], max); };
  put("where", "destination", 120); put("why", "purpose", 300); put("note", "notes", 1000);
  for (const [key, field] of [["from", "startDate"], ["until", "endDate"]]) if (given(request[key])) set[field] = day(request[key]);
  if (given(request.budget)) set.budget = String(money(request.budget, "Give the budget as an amount."));
  return set;
}
const tripName = (request) => need(request.trip, 80, "Say the trip's name.");
const tripAdd = (_ctx, request) => { const name = tripName(request), set = tripFields(request); return card("expenses", `Add the trip ${name}`, "addTrip", { set: { ...set, name } }, [...dayRow("From", set.startDate), ...dayRow("Until", set.endDate), ...(set.destination ? [["Where", set.destination]] : [])]); };
function tripChange(_ctx, request) {
  const trip = tripName(request), set = tripFields(request);
  if (given(request.to_name)) set.name = text(request.to_name, 80);
  if (!Object.keys(set).length) refuse("Say what to change about the trip.");
  return card("expenses", `Change the trip ${trip}`, "changeTrip", { trip, set });
}
const tripDelete = (_ctx, request) => { const trip = tripName(request); return card("expenses", `Delete the trip ${trip}`, "deleteTrip", { trip }, [], ["remove"]); };
function driveAdd(ctx, request) {
  const far = Number(String(request.distance ?? "").replace(/,/g, "").replace(/\s*(km|kms|kilometres|kilometers|mi|miles?)$/i, ""));
  if (!(far > 0 && far <= 20000)) refuse("Say how far it was, one way.");
  const unit = /mi(les?)?$/i.test(String(request.distance ?? "").trim()) ? "mi" : /k/i.test(String(request.distance ?? "")) ? "km" : "";
  const args = { to: need(request.to, 120, "Say where you drove to."), from: text(request.from, 120), distance: far, unit, both: !given(request.both_ways) || yes(request.both_ways), day: past(ctx, request.day), why: text(request.why, 300), trip: text(request.trip, 80) };
  return card("expenses", `Write down a drive to ${args.to}`, "addDrive", args, [["Day", dayWords(args.day || shopDate(ctx.now))], ...(args.why ? [["Why", args.why]] : [])]);
}
const driveDelete = (_ctx, request) => { const args = { to: need(request.to, 120, "Say which drive: where it was to."), day: day(request.day) }; return card("expenses", `Delete the drive to ${args.to}`, "deleteDrive", args, dayRow("Day", args.day), ["remove"]); };
function sort(_ctx, request) {
  const words = need(request.words, 80, "Say which words, like a shop's name.");
  if (given(request.stop) && yes(request.stop)) return card("expenses", `Stop sorting ${words} by itself`, "deleteSortRule", { words }, [], ["remove"]);
  const cat = kindOf(request.category) || refuse("Say which kind of cost it is.");
  return card("expenses", `Always file ${words} under ${cat}`, "sortRule", { words, cat }, [["From now on", "New costs only. The ones already written down stay as they are."]]);
}

// ── Sales tax, stock value, an author's share ──
/** Which return: "" is the one the browser finds, the oldest that fits. */
function theReturn(request) {
  const said = text(request.period, 20).toUpperCase(), other = /^Q([1-4])\s+(20\d{2})$/.exec(said), period = other ? `${other[2]}-Q${other[1]}` : said;
  if (period && !/^20\d{2}(-(Q[1-4]|0[1-9]|1[0-2]))?$/.test(period)) refuse("Give the period like 2026-Q3, 2026-08 or 2026.");
  return { period, office: text(request.office, 60) };
}
const forPeriod = ({ period }) => (/^\d{4}-\d/.test(period) ? ` for ${dayWords(`${period}-01`).replace(" 1,", "")}` : period ? ` for ${period.replace("-", " ")}` : "");
function taxFiled(_ctx, request) {
  const args = { ...theReturn(request), number: text(request.confirmation, 60) };
  if (given(request.undo) && yes(request.undo)) return card("taxcenter", `Mark the sales tax return${forPeriod(args)} as not filed`, "taxUnfiled", args);
  return card("taxcenter", `You filed the sales tax return${forPeriod(args)}`, "taxFiled", args, args.number ? [["Confirmation number", args.number]] : []);
}
const taxPaid = (_ctx, request) => { const args = { ...theReturn(request), amount: maybe(request.amount) }; return card("taxcenter", `You paid the sales tax${forPeriod(args)}`, "taxPaid", args); };
function writeDown(ctx, request) {
  const gone = given(request.thrown_away) && yes(request.thrown_away), args = { product: need(request.product, 200, "Say which product."), qty: some(request.how_many), day: past(ctx, request.day), why: need(request.why, 300, "Say why, like: water damage."), proof: need(request.proof, 200, "Say what shows it, like photos or a quote.") };
  if (gone) return card("bkreports", `Write off ${args.qty} of ${args.product}`, "writeOff", args, [["Why", args.why], ["What shows it", args.proof]]);
  return card("bkreports", `Lower what ${args.qty} of ${args.product} are worth`, "writeDown", { ...args, worth: money(request.worth_each, "Say what one is worth now. 0 is fine.") }, [["Why", args.why], ["What shows it", args.proof]]);
}
function sharePaid(ctx, request) {
  const args = { who: need(request.who, 200, "Say who you paid, or for which title."), title: text(request.title, 200), amount: maybe(request.amount), day: past(ctx, request.day), how: text(request.how, 60) };
  return card("artists", `Write down that you settled up with ${args.who}`, "sharePaid", args, dayRow("Day", args.day));
}

// ── How it's going ──
const VIEWS = {
  year: ["How your shop is doing", "books"], costs: ["What you spent", "expenses"], worth: ["What you own and owe", "bkreports"], ahead: ["The next 90 days", "bkreports"], due: ["Who owes you, and what you have to pay", "books"],
  repeating: ["Your repeating costs", "expenses"], trips: ["Your trips and drives", "expenses"], tax: ["Your sales tax", "taxcenter"], shares: ["What you owe authors and partners", "artists"], sort_out: ["What your books still need", "books"], stock: ["What your stock is worth", "bkreports"],
};
/** "2026", "2026 Q3" or "August 2026". */
const periodWords = (period) => (/-\d\d$/.test(period) ? new Date(`${period}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : period.replace("-", " "));
function show(ctx, request) {
  const about = lower(request.about), [title, tab] = Object.hasOwn(VIEWS, about) ? VIEWS[about] : refuse("Say what to show.");
  const thisYear = shopDate(ctx.now).slice(0, 4), said = text(request.period, 10).toUpperCase() || thisYear;
  const period = /^20\d{2}(-(Q[1-4]|0[1-9]|1[0-2]))?$/.test(said) ? said : /^Q[1-4]$/.test(said) ? `${thisYear}-${said}` : refuse("Give a year, a quarter like 2026-Q3 or a month like 2026-08.");
  const dated = ["year", "costs", "trips"].includes(about), words = text(request.words, 80), cat = about === "costs" ? kindOf(request.category) : "";
  return card(tab, `${title}${words && about === "costs" ? ` on ${words}` : cat ? ` on ${cat}` : ""}${dated ? `, ${periodWords(period)}` : ""}`, "showMoney", { about, period, words, cat });
}

/** What an author, artist or partner gets of each sale. */
function share(_ctx, request) {
  const args = { product: need(request.product, 200, "Say which product it's for."), percent: given(request.percent) ? Number(String(request.percent).replace("%", "")) : NaN, maker: text(request.who, 200) };
  if (!(args.percent >= 0 && args.percent <= 100)) refuse("Give their share as a percentage, from 0 to 100.");
  return card("artists", args.percent ? `Give ${args.maker || "the maker"} ${args.percent}% of ${args.product}` : `End the share on ${args.product}`, "setShare", args);
}

const KINDS = EXPENSES.join("; "), COST = "what (words from it), amount?, day? (as it is now, to find it)";
const open = (ai, plan) => ({ kind: "money", ai, plan });
module.exports = {
  opens: {
    "money.show": { ai: `about (year = sales, costs and profit; costs = what was spent, with words? or category?; worth = what the shop owns and owes; ahead = money in and out in the next 90 days; due = unpaid invoices and bills; repeating; trips = trips and drives; tax = sales tax returns; shares = what authors or partners are owed; sort_out = missing receipts and loose ends; stock = what the stock is worth), period? (2026, 2026-Q3, or one month as 2026-08): show the owner these figures. Closing a month or a year starts here too: year, with its period. For any question about profit, spending, bills, tax or what is owed: you don't see them yourself`, plan: show },
    "share.set": open("product (its name as the owner said it), percent (of the sale price; 0 ends it), who? (the author, artist or partner): set royalties, or the share of each sale someone gets", share),
    "expense.log": open(`what, amount, day?, currency? (only when named), category? (${KINDS}), tax_paid? (the sales tax in the amount, only when the owner says how much), trip?, kept_for_years? (yes for equipment): write down something the shop paid for`, expenseLog),
    "expense.log_several": open(`lines ("2026-12-20, Canva, 16.99; 2026-12-21, Tape, 8"): write down several costs at once`, expenseSeveral),
    "expense.change": open(`${COST}, then any of to_what?, to_amount?, to_day?, to_category?, to_trip?, tax_paid?, no_receipt? (yes when it needs none): change a cost already written down`, expenseChange),
    "expense.receipt": open(`${COST}: put a receipt on a cost already written down; they add the picture or PDF in the chat`, expenseReceipt),
    "expense.delete": open(`${COST}: delete a cost already written down`, expenseDelete),
    "expense.expect": open("what, about? (amount), day?, remind? (day), category?, note?: note a cost that is coming, with no bill yet", expect),
    "expense.expected": open("what, do (came, remind, delete), amount? (when it came), day?: a cost noted earlier came, needs a reminder day, or won't come", expectChange),
    "expense.repeat": open("what, amount, every (month, quarter, 6 months, year), first_day?, last_day?, paid_to?, category?, currency?: a cost the shop pays again and again, like rent or software. \"Bill\" or \"charge\" someone every month is money coming in: that is invoice.repeat", repeat),
    "expense.repeat_change": open("what, do? (pause, resume, delete), or amount?, every?, last_day?, category?: change a repeating cost", repeatChange),
    "expense.sort": open("words (a shop's name), category, stop? (yes to end the rule): always file costs with these words under one kind (\"always put Staples under office\")", sort),
    "bill.add": open("supplier, amount, due (day to pay by), what?, number?, bill_day?, category?, currency?, note?: a supplier's bill came in and isn't paid yet", billAdd),
    "bill.paid": open("supplier? or number?, day?: the owner already paid a bill (\"I paid…\"). Only writes it down; nothing here can pay one, so asked to pay, use money.show with about due", billPaid),
    "bill.change": open("supplier? or number?, then to_amount?, to_due?, to_what?, note?: change an unpaid bill", billChange),
    "bill.delete": open("supplier? or number?: delete an unpaid bill", billDelete),
    "trip.add": open("trip (its name), where?, from?, until? (days), why?, budget?, note?: a business trip to group costs under", tripAdd),
    "trip.change": open("trip, then to_name?, where?, from?, until?, why?, budget?, note?: change a trip", tripChange),
    "trip.delete": open("trip: delete a trip; its costs stay", tripDelete),
    "drive.add": open(`to, distance (one way, "42 km"), from?, both_ways? (no for one way only), day?, why?, trip?: a business drive`, driveAdd),
    "drive.delete": open("to, day?: delete a drive", driveDelete),
    "tax.filed": open("period? (2026-Q3, 2026-08 or 2026), office?, confirmation?, undo? (yes to mark it not filed): the owner filed a sales tax return themselves. Only writes it down", taxFiled),
    "tax.paid": open("period?, office?, amount?: the owner paid the tax office. Only writes it down", taxPaid),
    "stock.write_down": open("product, how_many, why, proof (what shows it, like photos; ask if not said), worth_each (what one is worth now), or thrown_away (yes when they are gone), day?: lower what stock is worth in the books, or write off damaged copies that were thrown out", writeDown),
    "share.paid": open("who (author or partner), title?, amount?, day?, how?: the owner settled up what an author or partner was owed. Only writes it down", sharePaid),
  },
  EXPENSES,
  VIEWS: Object.keys(VIEWS),
};
