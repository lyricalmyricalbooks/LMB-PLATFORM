// The helper and the stockroom's shelves (step 7 of "the Helper does everything", 23 December 2026): copies that came
// in, places, sales made elsewhere, orders to suppliers. The stockroom's records are read and saved only in the owner's
// browser, so this checks what was asked and no more: the finisher (admin/helper/finishStockroom.ts) finds the product,
// shows it as it is now and saves it with the page's own rules.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, money, count, day, yes, dayWords } = require("./common");
const { lower, emailOf } = require("./people");

const NAMED = { "stockroom/dashboard": "Open Stock and sales", "stockroom/manual": "Open Record a sale", "stockroom/history": "Open Sales history", reorder: "Open Reorder" };
const card = (tab, title, run, args, rows = [], also) => ({ tab, title, button: NAMED[tab], prefill: {}, rows, finish: { run, args, ...(also ? { also } : {}) } });

/** Words the owner has to have said. */
const need = (value, max, message) => text(value, max) || refuse(message);
const some = (value, message = "Say how many.") => { const n = count(value, message); return n > 0 ? n : refuse(message); };
const price = (value, message) => (given(value) ? money(value, message) : null);
/** A day that has been, "" for today: the page fills today in, so a card left overnight stays true. */
function past(ctx, value) {
  const on = day(value);
  if (on > shopDate(ctx.now)) refuse("That day hasn't come yet.");
  return on;
}
function ahead(ctx, value) {
  const on = day(value);
  if (on && on < shopDate(ctx.now)) refuse("That day has passed.");
  return on;
}
const dayRow = (label, on) => (on ? [[label, dayWords(on)]] : []);
/** "3 x Mug at 12; 2 x Zine" as { qty, what, price }: null when no price was said. */
function linesOf(value, what = "Say what is on it, like: 3 x Mug at 12.") {
  const parts = (Array.isArray(value) ? value : String(value ?? "").split(/[;\n]/)).map((p) => text(p, 300)).filter(Boolean);
  if (!parts.length || parts.length > 40) refuse(what);
  return parts.map((part) => {
    const [, qty, name, , each] = /^(?:(\d+)\s*(?:x|×)?\s+)?(.+?)(\s+(?:at|@)\s*\$?\s*(\d[\d.,]*)(?:\s*each)?)?$/i.exec(part) || refuse(what);
    return { qty: some(qty || 1, what), what: text(name, 200), price: price(each) };
  });
}

const product = (request) => need(request.product, 200, "Say which product.");

function received(_ctx, request) {
  const args = { product: product(request), qty: some(request.how_many), size: text(request.size, 80) };
  return card("stockroom/dashboard", `Add ${args.qty} of ${args.product} to your stock`, "addStock", args);
}
function movePlace(_ctx, request) {
  const from = text(request.from, 40) || "Main", to = text(request.to, 40) || "Main";
  if (lower(from) === lower(to)) refuse("Say where they are now and where they go.");
  const args = { product: product(request), qty: some(request.how_many), from, to };
  return card("stockroom/dashboard", `Move ${args.qty} of ${args.product} to ${to}`, "movePlace", args);
}
const closePlace = (_ctx, request) => {
  const args = { product: product(request), place: need(request.place, 40, "Say which place.") };
  return card("stockroom/dashboard", `Stop keeping ${args.product} at ${args.place}`, "closePlace", args);
};
function authorCopies(_ctx, request) {
  const back = given(request.back) && yes(request.back), args = { product: product(request), qty: some(request.how_many), back };
  return card("stockroom/dashboard", back ? `Take back ${args.qty} of ${args.product} from the author` : `Give ${args.qty} of ${args.product} to the author`, "authorCopies", args);
}

const channel = (value) => lower(value).split(" ").map((word) => CHANNELS[word]).find(Boolean) || "";
const CHANNELS = { direct: "Direct", person: "POS", till: "POS", shop: "POS", fair: "Book Fair", market: "Book Fair", website: "Website", online: "Website" };
function recordSale(ctx, request) {
  const args = { product: product(request), qty: some(request.how_many ?? 1), price: price(request.price), chan: channel(request.where) || "Direct", day: past(ctx, request.day), num: text(request.order_number, 60), note: text(request.note, 500) };
  return card("stockroom/manual", `Record a sale: ${args.qty} of ${args.product}`, "recordSale", args, dayRow("Day", args.day));
}
function voidSale(ctx, request) {
  const args = { product: text(request.product, 200), qty: given(request.how_many) ? some(request.how_many) : null, day: past(ctx, request.day), num: text(request.order_number, 60), chan: channel(request.where) };
  return card("stockroom/history", `Take back a recorded sale${args.product ? ` of ${args.product}` : ""}`, "voidSale", args, [], ["remove"]);
}

const ITEM = { to_name: "title", price: "listPrice", made: "maxPrint", low_at: "threshold", total_cost: "productionCost", maker: "author" };
function itemFields(request) {
  const set = {};
  for (const [said, field] of Object.entries(ITEM)) if (given(request[said])) set[field] = field === "title" || field === "author" ? text(request[said], 200) : String(field === "maxPrint" || field === "threshold" ? count(request[said], "Give a whole number.") : money(request[said]));
  return set;
}
function addItem(_ctx, request) {
  const set = itemFields({ ...request, to_name: request.name });
  if (!set.title) refuse("Say what it's called.");
  return card("stockroom/dashboard", `Add ${set.title} to your stockroom`, "addStockItem", { set });
}
function changeItem(_ctx, request) {
  const set = itemFields(request), name = product(request);
  if (!Object.keys(set).length) refuse("Say what to change about it.");
  return card("stockroom/dashboard", `Change ${name} in your stockroom`, "changeStockItem", { product: name, set });
}
const showStock = (_ctx, request) => {
  const name = text(request.product, 200);
  return card("stockroom/dashboard", name ? `Where your ${name} are` : "What you have", "showStock", { product: name });
};

function supplierOrder(ctx, request) {
  const email = emailOf(request.email), self = given(request.email_it) && !yes(request.email_it);
  const args = { supplier: text(request.supplier, 100), email, lines: linesOf(request.lines, "Say what to order, like: 20 x Mug at 6."), dueBy: ahead(ctx, request.needed_by), note: text(request.note, 1000), send: !self };
  return card("reorder", args.supplier ? `Order from ${args.supplier}` : "Order from your supplier", self ? "keepSupplierOrder" : "sendSupplierOrder", args, dayRow("Needed by", args.dueBy), self ? [] : ["send"]);
}
function supplierArrived(_ctx, asked) {
  // "Everything from order 4" is the whole order, not a line of it.
  const whole = /^(everything|all|the lot)\b(?:.*\border\s*#?(\d+))?/i.exec(text(asked.lines, 200));
  const request = whole ? { ...asked, lines: "", number: given(asked.number) ? asked.number : whole[2] } : asked;
  const args = { number: given(request.number) ? some(request.number, "Give the order's number.") : null, supplier: text(request.supplier, 100), lines: given(request.lines) ? linesOf(request.lines, "Say what came, like: 20 x Mug.") : [] };
  return card("reorder", args.number ? `Order ${args.number} arrived` : "A supplier's order arrived", "supplierArrived", args);
}
function supplierClose(_ctx, request) {
  const args = { number: given(request.number) ? some(request.number, "Give the order's number.") : null, supplier: text(request.supplier, 100) };
  return card("reorder", args.number ? `Close supplier order ${args.number}` : "Close a supplier's order", "closeSupplierOrder", args);
}

const COPIES = "product (its name as the owner said it)";
module.exports = {
  linesOf, need, some, price, past, ahead, dayRow,
  opens: {
    "stock.show": { ai: "product?: show what is on hand, at each place, with stockists and sold, for a question about copies in the stockroom. You don't see these figures yourself", plan: showStock },
    "stock.received": { kind: "stock", ai: `${COPIES}, how_many, size?: add copies that came in to what is there (a delivery, a reprint). For a supplier order the owner placed here use stock.order_arrived`, plan: received },
    "stock.move_place": { kind: "stock", ai: `${COPIES}, how_many, from? (a place, "Main" for the usual one), to (a place, new or not): move copies between the owner's own places, like a studio and a market stall`, plan: movePlace },
    "stock.close_place": { kind: "stock", ai: `${COPIES}, place: stop using a place; what is there goes back to Main`, plan: closePlace },
    "stock.author_copies": { kind: "stock", ai: `${COPIES}, how_many, back? (yes when the author gives them back): hand copies to a book's author or take them back`, plan: authorCopies },
    "stock.item_add": { kind: "stock", ai: "name, price?, made? (how many were made), low_at?, total_cost? (what they all cost to make), maker?: add something to the stockroom only, not to the website", plan: addItem },
    "stock.item_change": { kind: "stock", ai: `${COPIES}, any of to_name?, price?, made?, low_at?, total_cost?, maker?: correct the stockroom's own card for a product. For the website's price or words use the usual changes`, plan: changeItem },
    "sale.record": { kind: "stock", ai: `${COPIES}, how_many?, price? (each), where? (in person, fair, website or direct), day?, order_number?, note?: write down a sale already made and paid somewhere else. A sale by a stockist is stockist.sold`, plan: recordSale },
    "sale.void": { kind: "stock", ai: "product?, how_many?, where? (in person or fair), day?, order_number? (nothing said: the newest one): take back a sale recorded by hand or rung up by mistake; the copies come back. Website orders are refunded or cancelled instead", plan: voidSale },
    "stock.order": { kind: "stock", ai: `supplier? (who from; left out: the usual one), lines ("20 x Mug at 6; 10 x Bowl", the price only if said), email? (theirs, if said), needed_by?, note?, email_it? (no to only write it down): order more from a supplier`, plan: supplierOrder },
    "stock.order_arrived": { kind: "stock", ai: `number? or supplier?, lines? (only when part of it came: "10 x Mug"): a supplier's order came; its copies join the stock. Only when they say it is from a supplier: an order of the shop's own customers is order.handed`, plan: supplierArrived },
    "stock.order_close": { kind: "stock", ai: "number? or supplier?: nothing more is coming on a supplier's order, or it is cancelled", plan: supplierClose },
  },
  actions: {},
};
