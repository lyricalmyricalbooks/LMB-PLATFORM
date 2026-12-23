// The helper and the shops that sell for the owner, their invoices, quotes and repeating invoices (step 7). Like
// stockroom.js, this only checks what was asked: who and how much is found and shown in the owner's browser
// (admin/helper/finishStockists.ts, finishInvoices.ts), and nothing about them comes back to the AI.
"use strict";
const { refuse, text, given, day, yes, dayWords } = require("./common");
const { lower, emailOf } = require("./people");
const { linesOf, need, some, price, past, ahead, dayRow } = require("./stockroom");

const NAMED = { "stockroom/consignment": "Open Stockists", "stockroom/invoices": "Open Invoices", "stockroom/quotes": "Open Quotes", "stockroom/recurring": "Open Repeating invoices" };
const card = (tab, title, run, args, rows = [], also) => ({ tab: `stockroom/${tab}`, title, button: NAMED[`stockroom/${tab}`], prefill: {}, rows, finish: { run, args, ...(also ? { also } : {}) } });

const percent = (value) => { if (!given(value)) return null; const n = Number(String(value).replace("%", "")); return n >= 0 && n <= 100 ? n : refuse("Give a percentage from 0 to 100."); };
const shop = (request) => need(request.stockist, 100, "Say which stockist.");
const move = (ctx, request) => ({ stockist: shop(request), product: need(request.product, 200, "Say which product."), qty: some(request.how_many), day: past(ctx, request.day), note: text(request.note, 500) });

function send(ctx, request) {
  const args = { ...move(ctx, request), rate: percent(request.commission) };
  return card("consignment", `Send ${args.qty} of ${args.product} to ${args.stockist}`, "stockistSend", args, dayRow("Day", args.day));
}
function sold(ctx, request) {
  const args = { ...move(ctx, request), price: price(request.price), paid: given(request.paid) && yes(request.paid) };
  return card("consignment", `${args.stockist} sold ${args.qty} of ${args.product}`, "stockistSold", args, [...dayRow("Day", args.day), ["Paid", args.paid ? "They have paid you" : "They owe you"]]);
}
function back(ctx, request) {
  const args = { ...move(ctx, request), good: !(given(request.damaged) && yes(request.damaged)) };
  return card("consignment", `${args.stockist} returned ${args.qty} of ${args.product}`, "stockistReturn", args, [...dayRow("Day", args.day), ["Condition", args.good ? "Good, back in stock" : "Damaged, written off"]]);
}

const FIELDS = { contact: 120, phone: 60, address: 200, city: 100, region: 100, postal: 20, country: 60, website: 200, terms: 300, notes: 1000 };
function fields(request) {
  const set = Object.fromEntries(Object.entries(FIELDS).filter(([k]) => given(request[k])).map(([k, max]) => [k, text(request[k], max)]));
  if (given(request.email)) set.email = emailOf(request.email);
  if (given(request.commission)) set.rate = String(percent(request.commission));
  return set;
}
function add(_ctx, request) {
  const set = { ...fields(request), name: shop(request) };
  const products = (Array.isArray(request.products) ? request.products : String(request.products ?? request.product ?? "").split(/[;,]/)).map((p) => text(p, 200)).filter(Boolean);
  return card("consignment", `Add ${set.name} as a stockist`, "stockistAdd", { set, products });
}
function change(_ctx, request) {
  const set = fields(request), name = shop(request);
  if (given(request.to_name)) set.name = text(request.to_name, 100);
  if (!Object.keys(set).length) refuse("Say what to change about them.");
  return card("consignment", `Change ${name}'s details`, "stockistChange", { stockist: name, set });
}
const page = (_ctx, request) => {
  const name = shop(request), on = !given(request.on) || yes(request.on);
  return card("consignment", on ? `Give ${name} their own page` : `Close ${name}'s page`, on ? "stockistPageOpen" : "stockistPageClose", { stockist: name });
};
const counted = (_ctx, request) => {
  const name = shop(request);
  return card("consignment", `Add ${name}'s count to your records`, "stockistCount", { stockist: name });
};
const show = (_ctx, request) => {
  const name = text(request.stockist, 100);
  return card("consignment", name ? `How things stand with ${name}` : "How your stockists stand", "showStockists", { stockist: name });
};

// ── Invoices and quotes ──
/** Which one: its number, else who it is for (found in the owner's browser). */
function which(request, noun) {
  const args = { number: text(request.number, 40), who: text(request.who, 120) };
  return args.number || args.who ? args : refuse(`Say which ${noun}: its number, or who it's for.`);
}
const named = (args, noun) => (args.number ? `${noun} ${args.number}` : `the ${noun.toLowerCase()} for ${args.who}`);
const upper = (words) => words.replace(/^./, (c) => c.toUpperCase());

function paper(ctx, request, noun) {
  const stockist = text(request.stockist, 100), person = text(request.person, 120), unpaid = given(request.unpaid_sales) && yes(request.unpaid_sales);
  if (!stockist && !person) refuse(`Say who the ${noun} is for.`);
  if (unpaid && !stockist) refuse("Only a stockist has unpaid sales to bill.");
  const lines = given(request.lines) ? linesOf(request.lines) : [];
  if (!lines.length && !unpaid) refuse(`Say what is on the ${noun}, like: 3 x Mug at 12.`);
  return {
    stockist, person: stockist ? null : { name: person, email: emailOf(request.email), country: text(request.country, 60), region: text(request.region, 60) }, lines, unpaid,
    due: ahead(ctx, request.due || request.until), discount: percent(request.discount), tax: percent(request.tax), note: text(request.note, 1000),
  };
}
const paperRows = (args) => (args.unpaid ? [["Bills", "Everything they sold and haven't paid for"]] : []);
function make(ctx, request) {
  const args = { ...paper(ctx, request, "invoice"), send: given(request.send) && yes(request.send) };
  return card("invoices", args.stockist ? `Invoice ${args.stockist}` : "Make an invoice", "makeInvoice", args, paperRows(args), args.send ? ["send"] : []);
}
function quote(ctx, request) {
  const args = { ...paper(ctx, { ...request, unpaid_sales: "" }, "quote"), send: given(request.send) && yes(request.send) };
  return card("quotes", args.stockist ? `Quote for ${args.stockist}` : "Make a quote", "makeQuote", args, paperRows(args), args.send ? ["send"] : []);
}
const one = (run, verb, also) => (_ctx, request) => { const args = which(request, "invoice"); return card("invoices", verb(named(args, "Invoice"), args), run, args, [], also); };
function changeInvoice(_ctx, request) {
  const args = which(request, "invoice"), set = {};
  if (given(request.due)) set.dueDate = day(request.due);
  if (given(request.note)) set.notes = text(request.note, 1000);
  if (given(request.discount)) set.discountValue = String(percent(request.discount));
  if (given(request.tax)) set.taxRate = String(percent(request.tax));
  const lines = given(request.add_lines) ? linesOf(request.add_lines) : [];
  if (!Object.keys(set).length && !lines.length) refuse("Say what to change: the due day, a discount, tax, the note, or lines to add.");
  return card("invoices", `Change ${named(args, "Invoice")}`, "changeInvoice", { ...args, set, lines });
}
function promised(ctx, request) {
  const args = { ...which(request, "invoice"), until: ahead(ctx, request.until) };
  return card("invoices", args.until ? `No reminders for ${named(args, "Invoice")} until ${dayWords(args.until)}` : `Start reminders again for ${named(args, "Invoice")}`, "invoicePromise", args);
}
const LISTS = ["overdue", "unpaid", "draft", "paid"];
function showInvoices(_ctx, request) {
  const list = LISTS.includes(lower(request.which)) ? lower(request.which) : "unpaid", who = text(request.who, 120), number = text(request.number, 40);
  return card("invoices", number ? `Invoice ${number}` : `${upper(list)} invoices${who ? ` for ${who}` : ""}`, "showInvoices", { list, who, number });
}
const ANSWERS = { sent: ["quoteSent", (n) => `Mark ${n} as sent`], accepted: ["quoteAccept", (n) => `Turn ${n} into an invoice`], declined: ["quoteDecline", (n) => `${upper(n)} was turned down`], reopen: ["quoteReopen", (n) => `Open ${n} again`] };
function answerQuote(_ctx, request) {
  const args = which(request, "quote"), [run, title] = ANSWERS[lower(request.answer)] || refuse("Say whether it was sent, accepted, declined, or should be opened again.");
  return card("quotes", title(named(args, "Quote")), run, args);
}
const emailQuote = (_ctx, request) => { const args = which(request, "quote"); return card("quotes", `Email ${named(args, "Quote")}`, "emailQuote", args, [], ["send"]); };
const deleteQuote = (_ctx, request) => { const args = which(request, "quote"); return card("quotes", `Delete ${named(args, "Quote")}`, "deleteQuote", args, [], ["remove"]); };

const EVERY = { week: "week", weekly: "week", month: "month", monthly: "month", quarter: "quarter", quarterly: "quarter", year: "year", yearly: "year" };
const SAY = { week: "Every week", month: "Every month", quarter: "Every 3 months", year: "Every year" };
function repeat(ctx, request) {
  const every = EVERY[lower(request.every).replace(/^every /, "")] || refuse("Say how often: every week, month, quarter or year.");
  const from = given(request.like_number) ? { number: text(request.like_number, 40), who: "" } : null;
  const args = { from, paper: from ? null : paper(ctx, { ...request, due: "" }, "invoice"), every, first: ahead(ctx, request.first_day), until: ahead(ctx, request.last_day), email: !given(request.email_it) || yes(request.email_it) };
  const who = args.paper?.stockist;
  return card("recurring", from ? `Repeat invoice ${from.number}` : who ? `Invoice ${who} again and again` : "Make a repeating invoice", "makeRepeat", args,
    [["How often", SAY[every]], ...dayRow("First one", args.first), ...dayRow("Last day", args.until), ["Each one", args.email ? "Emailed by itself" : "Kept as a draft for you to send"]], args.email ? ["send"] : []);
}
const REPEATS = { pause: ["pauseRepeat", "Pause"], resume: ["resumeRepeat", "Start again"], delete: ["deleteRepeat", "Delete"] };
function changeRepeat(_ctx, request) {
  const who = need(request.who, 120, "Say who the repeating invoice is for."), [run, verb] = REPEATS[lower(request.do)] || refuse("Say whether to pause it, start it again or delete it.");
  return card("recurring", `${verb} the repeating invoice for ${who}`, run, { who }, [], run === "deleteRepeat" ? ["remove"] : run === "resumeRepeat" ? ["send"] : []);
}

const WHICH = "number? or who? (a name the owner said)";
const PAPER = `stockist (a shop that sells for them) or person (anyone else), email? country? region? (for a person), lines ("3 x Mug at 12; 2 x Zine", a price only if said)`;
const open = (ai, plan, kind = "stockroom") => ({ kind, ai, plan });
module.exports = {
  opens: {
    "stockist.show": { ai: "stockist? (always when one is named): show what stockists hold and owe. For any question about them: you don't see these figures yourself", plan: show },
    "stockist.send": open("stockist, product, how_many, commission? (percent), day?, note?: copies sent to a stockist to sell", send),
    "stockist.sold": open("stockist, product, how_many, price? (what buyers paid, each), paid? (yes when the stockist already paid the owner), day?, note?: a stockist says they sold some", sold),
    "stockist.returned": open("stockist, product, how_many, damaged? (yes or no), day?, note?: copies that came back from a stockist", back),
    "stockist.add": open("stockist (the shop's name), products? (names, separated by ;), commission?, contact?, email?, phone?, address?, city?, region?, postal?, country?, website?, terms?, notes?: a new shop that sells for the owner", add),
    "stockist.change": open("stockist, any of to_name?, commission?, contact?, email?, phone?, address?, city?, region?, postal?, country?, website?, terms?, notes?: change a stockist's details", change),
    "stockist.page": open("stockist, on? (no closes it): give a stockist their own private page to see and count what they hold", page),
    "stockist.count_add": open("stockist: add the count a stockist sent from their page to the records", counted),
    "invoice.show": { ai: "which? (overdue, unpaid, draft or paid), who?, number?: show invoices and what is owed. For any question about invoices: you don't see them yourself", plan: showInvoices },
    "invoice.make": open(`${PAPER}, unpaid_sales? (yes to bill everything a stockist sold and hasn't paid), due?, discount? (percent), tax? (percent, only if said), note?, send? (yes only when asked to send it): make an invoice, kept as a draft unless send`, make),
    "invoice.change": open(`${WHICH}, any of due?, discount?, tax?, note?, add_lines?: change an unpaid invoice`, changeInvoice),
    "invoice.send": open(`${WHICH}: email an invoice to whoever it is for`, one("emailInvoice", (n) => `Email ${n}`), "send"),
    "invoice.sent": open(`${WHICH}: the owner already gave or posted it: mark it sent, so it counts as owed`, one("invoiceSent", (n) => `Mark ${n} as sent`)),
    "invoice.paid": open(`${WHICH}: an invoice was paid`, one("invoicePaid", (n) => `${upper(n)} is paid`)),
    "invoice.remind": open(`${WHICH}: email a reminder to pay`, one("remindInvoice", (n) => `Send a reminder about ${n}`), "send"),
    "invoice.promised": open(`${WHICH}, until? (day; left out: remind as usual again): they promised to pay by a day, so no reminders before then`, promised),
    "invoice.card_link": open(`${WHICH}: make a link so an invoice can be paid by card`, one("invoiceCardLink", (n) => `Let ${n} be paid by card`)),
    "invoice.copy": open(`${WHICH}: a new draft with the same lines`, one("copyInvoice", (n) => `Make a copy of ${n}`)),
    "invoice.delete": open(`${WHICH}: delete an unpaid invoice`, one("deleteInvoice", (n) => `Delete ${n}`, ["remove"])),
    "quote.make": open(`${PAPER}, until? (good until), discount?, tax?, note?, send?: make a quote, a price offered before anything is owed`, quote),
    "quote.answer": open(`${WHICH}, answer (sent, accepted, declined or reopen): what became of a quote; accepted makes the invoice`, answerQuote),
    "quote.send": open(`${WHICH}: email a quote`, emailQuote, "send"),
    "quote.delete": open(`${WHICH}: delete a quote`, deleteQuote),
    "invoice.repeat": open(`like_number? (an invoice to repeat) or ${PAPER}; every (week, month, quarter or year), first_day?, last_day?, email_it? (no keeps each as a draft), note?: bill someone the same again and again; the owner is paid, it isn't a cost`, repeat),
    "invoice.repeat_change": open("who, do (pause, resume or delete): a repeating invoice already set up", changeRepeat),
  },
  actions: {},
};
