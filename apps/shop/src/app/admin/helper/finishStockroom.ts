// What a card can finish on the stockroom's shelves (functions/shopDo/stockroom.js): each is the Stock, Record a sale
// or Reorder page's own save, on the records as they are now.
import { deriveStockBreakdown } from "@stockroom/inventory.js";
import { fmt, fmtD } from "@stockroom/money.js";
import { placeCounts } from "@stockroom/stock-places.js";
import { adminApi } from "../api";
import { inventoryApi } from "../inventoryApi";
import { homeCurrency, SHOP_CURRENCY } from "../moneySign";
import { moveAuthorCopies } from "../stockroom/authorCopies";
import { detailsFormOf, detailsProblem, withDetails, withNewItem, type DetailsForm } from "../stockroom/catalogEdit";
import { cleanInvoiceSettings } from "../stockroom/invoiceMake";
import { addSale, checkSale, priceOf, voidBlock, voidSale as voidRow } from "../stockroom/recordSale";
import { buildSalesRows, type SaleRow } from "../stockroom/sales";
import { catalogueStock, itemStock, money } from "../stockroom/stock";
import { stockistReceiptApi } from "../stockroom/stockistReceipt";
import { stockroomApi, type StockroomRecords } from "../stockroom/stockroomData";
import { closePlace as closeIt, moveCopies } from "../stockroom/stockPlaces";
import { addOrder, closeOrder, deliveryId, draftLine, left, likelySupplier, nextNumber, openOrders, orderables, orderTotal, readDesk, recordDelivery, splitDelivery, stockDelivery, supplierProblem, SUPPLIER_ORDERS_KEY, type Orderable, type SupplierOrder } from "../stockroom/supplierOrders";
import { shopProfile } from "../../../lib/shopProfile";
import type { Finisher } from "./finish";
import { bookIn, card, dayText, eventId, load, matches, n, one, publishersOnly, type Rec, type Row, saveBook, saveSetting, showing, stateOf, stop, today, UNDO } from "./stockroomFind";

const isHome = (currency: unknown) => homeCurrency(currency) === SHOP_CURRENCY;
const price = (minor: number, book: Rec) => money(minor, String(book.currency || "$"));

// ── Copies ──
/** The stockroom's products and, by name, those only the website counts. */
async function everything() {
  const [records, shop] = await Promise.all([load(), adminApi.getAllBooks({ includePrivate: false })]);
  return { records, all: orderables(records, shop, isHome) };
}
const product = (all: Orderable[], said: string, size = "") => one(all, `${said} ${size}`.trim(), (o) => o.title, `I can't find ${size ? `${said}, ${size}` : said} among what you count.`);
/** Add copies to the count, in the stockroom or on the website, as an arrived delivery does. The same `id` counts once. */
async function putAway(records: StockroomRecords, id: string, lines: { key: string; title: string; qty: number; cost: number | null }[], note: string) {
  const parts = splitDelivery(lines), cost = new Map(lines.map((l) => [l.key, l.cost]));
  if (parts.stockroom.length) await saveSetting("catalog", stockDelivery(id, parts.stockroom.map((p) => ({ id: p.id, qty: p.qty, cost: cost.get(p.key) ?? null })), records.states));
  for (const p of parts.website) {
    const [bookId, variantId] = p.id.split("::"), { title } = lines.find((l) => l.key === p.key)!;
    const done = await inventoryApi.adjustStock(bookId, variantId || null, { kind: "delta", delta: p.qty }, { reason: "Received", note, title, once: `delivery-${id}-${p.id}` });
    if (!done.ok) throw new Error(`${title} couldn't be added to the count. Everything before it was.`);
  }
}

const addStock: Finisher = card({
  busy: "Adding…",
  async check({ product: said, qty, size }) {
    const { all } = await everything(), item = product(all, said, size);
    return { yes: `Add ${qty.toLocaleString()}`, rows: [["Product", item.title], ["On hand", `${item.onHand.toLocaleString()} → ${(item.onHand + qty).toLocaleString()}`], UNDO] };
  },
  async run({ product: said, qty, size }, id) {
    const { records, all } = await everything(), item = product(all, said, size);
    await putAway(records, `helper-${id}`, [{ ...item, qty, cost: null }], "Added in the Helper");
    return `${qty.toLocaleString()} added. ${item.title} is at ${(item.onHand + qty).toLocaleString()} now.`;
  },
  async undo({ product: said, qty, size }, id) {
    const { records, all } = await everything(), item = product(all, said, size);
    if (item.onHand < qty) throw new Error("Some of them have been sold since, so the count stays as it is.");
    const [kind, key] = [item.key.slice(0, 1), item.key.slice(2)];
    if (kind === "s") await saveSetting("catalog", stockDelivery(`helper-${id}`, [{ id: key, qty: 0, cost: null }], records.states));
    else {
      const [bookId, variantId] = key.split("::");
      const done = await inventoryApi.adjustStock(bookId, variantId || null, { kind: "delta", delta: -qty }, { reason: "Undo", note: "Undone in the Helper", title: item.title, once: `undo-helper-${id}` });
      if (!done.ok) throw new Error("The count couldn't be put back. Change it under Stock.");
    }
    return "Taken off the count again.";
  },
});

const where = (records: StockroomRecords, book: Rec) => placeCounts(stateOf(records, book.id), book);
const placeOf = (records: StockroomRecords, book: Rec, name: string) => where(records, book).find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
const movePlace: Finisher = card({
  busy: "Moving…",
  async check({ product: said, qty, from, to }) {
    const records = await load(), book = bookIn(records, said), here = placeOf(records, book, from), there = placeOf(records, book, to);
    if (!here) return { stop: `You don't keep any at ${from}. You have: ${where(records, book).map((p) => p.name).join(", ")}.` };
    if (here.qty < qty) return { stop: `There are only ${here.qty} at ${here.name}.` };
    return { yes: `Move ${qty}`, rows: [["Product", String(book.title)], [here.name, `${here.qty} → ${here.qty - qty}`], [there?.name || to, there ? `${there.qty} → ${there.qty + qty}` : `${qty}, a new place`], UNDO] };
  },
  async run({ product: said, qty, from, to }) { const book = bookIn(await load(), said); await saveBook(book.id, moveCopies(book, { from, to, qty })); return `Moved. Your total stays the same.`; },
  async undo({ product: said, qty, from, to }) { const book = bookIn(await load(), said); await saveBook(book.id, moveCopies(book, { from: to, to: from, qty })); return "Moved back."; },
});

const closePlace: Finisher = card({
  busy: "Closing…",
  async check({ product: said, place }) {
    const records = await load(), book = bookIn(records, said), at = placeOf(records, book, place), main = placeOf(records, book, "Main");
    if (!at || at.name === "Main") return { stop: `${book.title} has no place called ${place}.` };
    return { yes: `Close ${at.name}`, rows: [["Product", String(book.title)], ["At this place", `${at.qty}, back to Main`], ["Main", `${main?.qty ?? 0} → ${(main?.qty ?? 0) + at.qty}`]] };
  },
  async run({ product: said, place }) { const book = bookIn(await load(), said); await saveBook(book.id, closeIt(book, place)); return "Closed. What was there is at Main now."; },
});

const authorCopies: Finisher = card({
  busy: "Saving…",
  async check({ product: said, qty, back }) {
    await publishersOnly();
    const records = await load(), book = bookIn(records, said), split = deriveStockBreakdown(stateOf(records, book.id), book);
    const [from, to] = back ? [split.authorHeld, split.publisherOnHand] : [split.publisherOnHand, split.authorHeld];
    if (from < qty) return { stop: back ? `The author has ${from} of them.` : `You have ${from} of them.` };
    return { yes: back ? `Take back ${qty}` : `Hand over ${qty}`, rows: [["Title", String(book.title)], ["With you", `${split.publisherOnHand} → ${back ? to + qty : from - qty}`], ["With the author", `${split.authorHeld} → ${back ? from - qty : to + qty}`], UNDO] };
  },
  async run({ product: said, qty, back }) { const book = bookIn(await load(), said); await saveBook(book.id, moveAuthorCopies(book, back ? -qty : qty, "Written down in the Helper")); return "Written down."; },
  async undo({ product: said, qty, back }) { const book = bookIn(await load(), said); await saveBook(book.id, moveAuthorCopies(book, back ? qty : -qty, "Undone in the Helper")); return "Put back as it was."; },
});

const showStock: Finisher = showing(async ({ product: said }) => {
  const records = await load();
  if (!said) {
    const all = catalogueStock(records), short = all.filter((i) => i.level === "soldout" || i.level === "low");
    if (!all.length) stop("There's nothing in your stockroom yet.");
    return [["In all", `${n(all.length, "product")}, ${all.reduce((sum, i) => sum + i.onHand, 0).toLocaleString()} on hand`], ["With stockists", all.reduce((sum, i) => sum + i.onConsignment, 0).toLocaleString()],
      ...short.slice(0, 8).map((i): Row => [i.title, i.onHand > 0 ? `${i.onHand} left` : "None left"]), ...(short.length > 8 ? [["And", `${short.length - 8} more running low`] as Row] : [])];
  }
  const { all } = await everything(), item = product(all, said);
  if (!item.key.startsWith("s:")) return [["Product", item.title], ["On hand", item.onHand.toLocaleString()]];
  const book = records.books.find((b) => `s:${b.id}` === item.key)!, s = itemStock(book, records.states[book.id]), places = where(records, book);
  return [["Product", s.title], ["On hand", s.onHand.toLocaleString()], ...(places.length > 1 ? places.filter((p) => p.qty).map((p): Row => [`At ${p.name}`, String(p.qty)]) : []), ...(s.authorHeld ? [["With the author", String(s.authorHeld)] as Row] : []),
    ...s.stores.filter((st) => st.outstanding).slice(0, 8).map((st): Row => [`At ${st.name}`, String(st.outstanding)]), ["Sold", s.sold.toLocaleString()], ...(s.revenue ? [["Brought in", money(s.revenue, s.currency)] as Row] : [])];
});

// ── The product's card in the stockroom ──
const NAMES: Record<keyof DetailsForm, string> = { title: "Name", author: "Maker", maxPrint: "How many were made", listPrice: "Price", threshold: "Low at", productionCost: "Cost to make them all" };
const said = (field: keyof DetailsForm, value: string, book: Rec) => (field === "listPrice" || field === "productionCost" ? price(Number(value) || 0, book) : value || "None");
const catalogOf = (records: StockroomRecords) => Object.fromEntries(records.books.map((b) => [b.id, b]));
const addStockItem: Finisher = card({
  busy: "Adding…",
  async check({ set }) {
    const form = { title: "", author: "", maxPrint: "0", listPrice: "0", threshold: "10", productionCost: "0", ...set } as DetailsForm;
    const problem = detailsProblem(form, catalogOf(await load()), "");
    if (problem) return { stop: problem };
    return { yes: "Add it", rows: [...(Object.keys(NAMES) as (keyof DetailsForm)[]).filter((k) => k !== "productionCost" || set[k]).filter((k) => k !== "author" || set[k]).map((k): Row => [NAMES[k], said(k, form[k], {})]), ["On your website", "No, only in your stockroom"]] };
  },
  async run({ set }) { await saveSetting("catalog", withNewItem({ title: "", author: "", maxPrint: "0", listPrice: "0", threshold: "10", productionCost: "0", ...set }, SHOP_CURRENCY)); return `${set.title} is in your stockroom.`; },
});
/** What a card changed from, for its Undo while this page stays open. */
export const before = new Map<string, Rec>();
const changeStockItem: Finisher = card({
  busy: "Saving…",
  async check({ product: name, set }) {
    const records = await load(), book = bookIn(records, name), was = detailsFormOf(book), form = { ...was, ...set } as DetailsForm;
    const problem = detailsProblem(form, catalogOf(records), book.id), changed = (Object.keys(set) as (keyof DetailsForm)[]).filter((k) => form[k] !== was[k]);
    if (problem) return { stop: problem };
    if (!changed.length) return { stop: "It already says that." };
    return { yes: "Change it", rows: [["Product", String(book.title)], ...changed.map((k): Row => [NAMES[k] === "Name" ? "New name" : NAMES[k], `${said(k, was[k], book)} → ${said(k, form[k], book)}`]), UNDO] };
  },
  async run({ product: name, set }, id) {
    const book = bookIn(await load(), name), was = detailsFormOf(book);
    before.set(id, { id: book.id, set: Object.fromEntries(Object.keys(set).map((k) => [k, was[k as keyof DetailsForm]])) });
    await saveSetting("catalog", (current) => withDetails(book.id, { ...detailsFormOf(((current as Rec) || {})[book.id] || book), ...set })(current));
    return "Changed.";
  },
  async undo(_args, id) {
    const was = before.get(id);
    if (!was) throw new Error("This page was reloaded since, so change it back under Stock.");
    await saveSetting("catalog", (current) => withDetails(was.id, { ...detailsFormOf(((current as Rec) || {})[was.id]), ...was.set })(current));
    return "Changed back.";
  },
});

// ── Sales made elsewhere ──
const PLACES: Record<string, string> = { Direct: "Direct", Website: "Website", POS: "In person", "Book Fair": "Fair or market" };
const saleOf = (records: StockroomRecords, args: Rec) => {
  const book = bookIn(records, args.product), form = { bookId: book.id, qty: String(args.qty), price: args.price === null ? priceOf(book) : String(args.price), chan: args.chan, date: args.day || today(), num: args.num, notes: args.note };
  if (!form.price) stop(`Tell me what one ${book.title} sold for.`);
  const on = Number.isFinite(book.maxPrint as number) ? itemStock(book, records.states[book.id]).onHand : null;
  if (on !== null && args.qty > on) stop(on > 0 ? `Only ${on} are on hand.` : "None are on hand.");
  const checked = checkSale(form, records.books);
  return checked.ok ? { book, sale: checked.sale, on } : stop(Object.values(checked.errors)[0]!);
};
const recordSale: Finisher = card({
  busy: "Recording…",
  async check(args) {
    const { book, sale, on } = saleOf(await load(), args);
    return { yes: `Record ${price(sale.qty * sale.price, book)}`, rows: [["Product", String(book.title)], ["How many", `${sale.qty} at ${price(sale.price, book)}`], ["Where", PLACES[sale.chan]], ["Day", dayText(sale.date)], ...(on === null ? [] : [["On hand", `${on} → ${on - sale.qty}`] as Row]), ["Payment", "Already taken by you. This only writes it down."], UNDO] };
  },
  async run(args, id) { const { book, sale } = saleOf(await load(), args); await saveBook(book.id, addSale(sale, book, eventId(id)) as never); return "Recorded."; },
  async undo(args, id) { const book = bookIn(await load(), args.product); await saveBook(book.id, voidRow({ sheetsId: eventId(id) }) as never); return "Taken back. The stock is as it was."; },
});

/** The newest sale that fits what was said. */
function saleSaid(records: StockroomRecords, { product: name, qty, day, num, chan }: Rec): SaleRow {
  const book = name ? bookIn(records, name) : null;
  const fit = buildSalesRows(records).filter((r) => r.kind === "sale" && !r.voided && (!book || r.bookId === book.id) && (qty === null || r.qty === qty) && (!day || r.date === day) && (!chan || r.raw.chan === chan) && (!num || r.num.toLowerCase() === num.toLowerCase()));
  const open = fit.find((r) => !voidBlock(r.raw));
  return open || stop(fit.length ? voidBlock(fit[0].raw)! : "I can't find a sale like that. Look for it in Sales history.");
}
const voidSale: Finisher = card({
  busy: "Taking it back…",
  async check(args) {
    const r = saleSaid(await load(), args);
    return { yes: "Take this sale back", rows: [["The sale", `${r.qty} × ${r.bookTitle}`], ["Day", dayText(r.date)], ["Where", r.channel], ...(r.total === null ? [] : [["Amount", fmt(r.total, r.currency)] as Row]), ...(r.num ? [["Number", r.num] as Row] : []), ["Stock", `${r.qty} back on the shelf`], ["The money", "Give it back yourself, if you took any"], ["In your records", "It stays, crossed out"]] };
  },
  async run(args) { const r = saleSaid(await load(), args); await saveBook(r.bookId, voidRow(r.raw) as never); return "Taken back. It's crossed out in Sales history."; },
});

// ── Suppliers ──
type Said = { qty: number; what: string; price: number | null };
async function supplierPlan(args: Rec) {
  const { all } = await everything(), desk = readDesk(await deskNow());
  const lines = (args.lines as Said[]).map((l) => { const item = product(all, l.what), line = draftLine(desk, item, l.qty, item.cost); return l.price === null ? line : { ...line, cost: String(l.price) }; });
  const known = args.supplier ? matches(desk.suppliers, args.supplier, (s) => s.name) : desk.suppliers.filter((s) => s.id === likelySupplier(desk, lines));
  if (known.length > 1) stop(`Which supplier: ${known.map((s) => s.name).join(" or ")}?`);
  if (!known.length && !args.supplier) stop("Tell me who to order from.");
  const supplier = { id: known[0]?.id || "", name: known[0]?.name || args.supplier, email: args.email || known[0]?.email || "" };
  if (supplierProblem(supplier, args.send)) stop(`What's ${supplier.name}'s email address? Or ask me to only write the order down.`);
  return { desk, lines, supplier, number: nextNumber(desk), ...orderTotal(lines) };
}
const deskNow = () => stockroomApi.setting(SUPPLIER_ORDERS_KEY);
const order = (send: boolean): Finisher => card({
  busy: send ? "Sending…" : "Saving…",
  async check(args) {
    const { lines, supplier, total, complete, number } = await supplierPlan(args);
    return { yes: send ? "Send the order" : "Keep the order", rows: [["Order", String(number)], ["To", [supplier.name, send ? supplier.email : ""].filter(Boolean).join(", ")], ...lines.map((l): Row => [l.title, `${l.qty}${l.cost ? ` at ${fmt(Number(l.cost), SHOP_CURRENCY)}` : ""}`]), ...(complete ? [["Total", fmt(total, SHOP_CURRENCY)] as Row] : []), ...(args.note ? [["Your note", args.note] as Row] : []),
      ["Your stock", "Goes up when it arrives"], ...(send ? [["After", "The email can't be taken back"] as Row] : [])] };
  },
  async run(args, id) {
    const { lines, supplier, total, complete, number } = await supplierPlan(args), records = await load();
    if (send) await stockistReceiptApi.sendOrder({
      to: supplier.email, supplier: supplier.name, from: cleanInvoiceSettings(records.invoiceSettings, shopProfile.name || "").name, number, neededBy: args.dueBy ? fmtD(args.dueBy) : "", note: args.note,
      lines: lines.map((l) => ({ title: l.title, qty: Number(l.qty), amount: l.cost ? fmt(Number(l.qty) * Number(l.cost), SHOP_CURRENCY) : "" })), total: complete ? fmt(total, SHOP_CURRENCY) : "",
    });
    try {
      await saveSetting(SUPPLIER_ORDERS_KEY, addOrder({ id: `helper-${id}`, supplier: { ...supplier, id: supplier.id || `helper-${id}` }, lines, note: args.note, currency: SHOP_CURRENCY, dueBy: args.dueBy, how: send ? "email" : "self", number, now: Date.now() }));
    } catch (error) { if (!send) throw error; throw new Error(`The email went to ${supplier.name}, but the order wasn't kept here. Write it down under Reorder as one you ordered yourself.`); }
    return send ? `Order ${number} is on its way to ${supplier.name}. Tell me when it arrives.` : `Order ${number} is written down. Tell me when it arrives.`;
  },
});
async function supplierOrder({ number, supplier }: Rec): Promise<SupplierOrder> {
  const open = openOrders(readDesk(await deskNow())), fit = open.filter((o) => (number === null || o.number === number) && (!supplier || matches([o], supplier, (x) => x.supplier).length));
  if (!open.length) stop("No supplier's order is on its way.");
  if (!fit.length) stop(`That order isn't on its way. These are: ${open.map((o) => `${o.number} from ${o.supplier}`).join(", ")}.`);
  return fit.length > 1 ? stop(`Which order: ${fit.map((o) => `${o.number} from ${o.supplier}`).join(" or ")}?`) : fit[0];
}
function came(o: SupplierOrder, lines: Said[]) {
  const waiting = o.lines.filter((l) => left(l) > 0);
  if (!lines.length) return waiting.map((l) => ({ ...l, qty: left(l), of: left(l) }));
  return lines.map((s) => { const l = one(waiting, s.what, (x) => x.title, `${s.what} isn't on order ${o.number}, or all of it came already.`); return { ...l, qty: s.qty, of: left(l) }; });
}
const supplierArrived: Finisher = card({
  busy: "Putting it away…",
  async check(args) {
    const o = await supplierOrder(args), lines = came(o, args.lines), whole = o.lines.every((l) => left(l) <= (lines.find((c) => c.key === l.key)?.qty || 0));
    return { yes: `Add ${lines.reduce((sum, l) => sum + l.qty, 0).toLocaleString()} to your stock`, rows: [["Order", `${o.number}, from ${o.supplier}`], ...lines.map((l): Row => [l.title, l.qty === l.of ? `${l.qty} came` : `${l.qty} of ${l.of} came`]), ["The order", whole ? "Is finished" : "Stays open for the rest"]] };
  },
  async run(args) {
    const o = await supplierOrder(args), lines = came(o, args.lines), id = deliveryId(o);
    await putAway(await load(), id, lines.map((l) => ({ key: l.key, title: l.title, qty: l.qty, cost: o.currency === SHOP_CURRENCY ? l.cost : null })), `Order ${o.number} from ${o.supplier}`);
    await saveSetting(SUPPLIER_ORDERS_KEY, recordDelivery(o.id, { id, at: Date.now(), lines: lines.map((l) => ({ key: l.key, qty: l.qty })) }));
    return "It's in your stock.";
  },
});
const closeSupplierOrder: Finisher = card({
  busy: "Closing…",
  async check(args) {
    const o = await supplierOrder(args), some = o.deliveries.length > 0, missing = o.lines.filter((l) => left(l) > 0);
    return { yes: some ? "Finish the order" : "Cancel the order", rows: [["Order", `${o.number}, from ${o.supplier}`], ["Not coming", missing.map((l) => `${left(l)} × ${l.title}`).join(", ")], ["The supplier", "Isn't told. Let them know yourself."]] };
  },
  async run(args) { const o = await supplierOrder(args); await saveSetting(SUPPLIER_ORDERS_KEY, closeOrder(o.id, Date.now())); return "Closed."; },
});

export const STOCKROOM: Record<string, Finisher> = { addStock, movePlace, closePlace, authorCopies, showStock, addStockItem, changeStockItem, recordSale, voidSale, sendSupplierOrder: order(true), keepSupplierOrder: order(false), supplierArrived, closeSupplierOrder };
