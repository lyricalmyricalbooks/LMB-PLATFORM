// What a card can finish with the shops that sell for the owner (functions/shopDo/stockists.js): the Stockists page's
// own saves. A move can be undone: its row stays in the records, crossed out, and every count goes back.
import { roundCents } from "@stockroom/money.js";
import { itemStock, money } from "../stockroom/stock";
import type { StockBook, StockroomRecords } from "../stockroom/stockroomData";
import { fileCountLine, recordStoreSale, sendCopies, storeFormOf, storeIn, takeReturn, withStore, type StoreForm } from "../stockroom/stockistMoves";
import { stockistPagesApi } from "../stockroom/stockistPagesApi";
import { buildStockists, moneyText, type Stockist } from "../stockroom/stockists";
import type { Finisher } from "./finish";
import { before } from "./finishStockroom";
import { bookIn, card, dayText, load, moveId, n, one, type Rec, type Row, saveBook, showing, stateOf, stop, today, UNDO } from "./stockroomFind";

const shops = (records: StockroomRecords) => buildStockists(records).stockists;
const shopIn = (records: StockroomRecords, said: string): Stockist => one(shops(records), said, (s) => s.name, `I can't find a stockist called ${said}. Ask me to add them first.`);
const held = (records: StockroomRecords, shop: Stockist, book: StockBook): Rec | null => { try { return storeIn(stateOf(records, book.id), shop.name); } catch { return null; } };
/** The stockist's own details, from any product they hold. */
const details = (records: StockroomRecords, shop: Stockist): StoreForm => storeFormOf(shop.titles.map((t) => held(records, shop, { id: t.bookId, title: t.bookTitle })).find(Boolean));

async function pair({ stockist, product }: Rec) {
  const records = await load(), shop = shopIn(records, stockist), book = bookIn(records, product);
  return { records, shop, book, store: held(records, shop, book) };
}

/** Undo one move: what the old stockroom does when a row is crossed out. The writer works the stock out again. */
export const takeBack = (id: number) => (s: Rec): Rec => {
  const e = (s.ledger || []).find((row: Rec) => row?.id === id), st = e && (s.stores || []).find((x: Rec) => x.id === e.storeId);
  if (!e || !st) throw new Error("It isn't in the records any more.");
  if (e.voided) return s;
  if (e.invoiceId) throw new Error("It's on an invoice now. Take it off the invoice first.");
  const less = (key: string) => { st[key] = Math.max(0, (st[key] || 0) - e.qty); };
  if (e.type === "Shipment") {
    if ((st.outstanding || 0) < e.qty) throw new Error("Some of these were sold or came back since, so it stays as it is.");
    less("sent"); less("outstanding");
  } else {
    less(e.type === "Sale" ? "sold" : "returned");
    st.outstanding = (st.outstanding || 0) + e.qty;
    if (e.type === "Sale" && e.paid === "pending") st.amountOwed = roundCents(Math.max(0, (st.amountOwed || 0) - e.amountDue));
  }
  e.voided = true; e.voidedAt = Date.now();
  const mirror = e.type === "Sale" && (s.hist || []).find((h: Rec) => h.consignmentLink && h.sheetsId === e.sheetsId);
  if (mirror) { mirror.voided = true; mirror.voidedAt = e.voidedAt; }
  return s;
};
const undo = async (args: Rec, id: string) => { const { book } = await pair(args); await saveBook(book.id, takeBack(moveId(id))); return "Put back as it was."; };

const stockistSend: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { records, shop, book, store } = await pair(args), on = itemStock(book, records.states[book.id]).onHand;
    if (args.qty > on) return { stop: on ? `Only ${on} of ${book.title} are on hand.` : `None of ${book.title} are on hand.` };
    const theirs = store?.outstanding || 0, rate = args.rate ?? store?.rate ?? shop.rate;
    return { yes: `Send ${args.qty}`, rows: [["Stockist", shop.name], ["Product", String(book.title)], ["On your shelf", `${on} → ${on - args.qty}`], ["With them", `${theirs} → ${theirs + args.qty}`], ["They keep", `${rate}% of each sale`], ["The parcel", "Is yours to pack and send. This writes it down."], UNDO] };
  },
  async run(args, id) {
    const { records, shop, book, store } = await pair(args), move = sendCopies(book, shop.name, { qty: args.qty, ...(args.rate === null ? {} : { rate: args.rate }), date: args.day || today(), notes: args.note, id: moveId(id) });
    const join = store ? (s: Rec) => s : withStore(null, details(records, shop));
    await saveBook(book.id, (s) => move(join(s)));
    return `Written down. ${shop.name} has ${(store?.outstanding || 0) + args.qty} now.`;
  },
  undo,
});

const notHeld = (shop: Stockist, book: StockBook, has: number) => ({ stop: has ? `${shop.name} only has ${has} of ${book.title}.` : `${shop.name} has none of ${book.title}. They hold: ${shop.titles.filter((t) => t.onShelf).map((t) => `${t.onShelf} ${t.bookTitle}`).join(", ") || "nothing"}.` });
const stockistSold: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { shop, book, store } = await pair(args), has = store?.outstanding || 0, each = args.price ?? (Number(book.listPrice) || 0);
    if (args.qty > has) return notHeld(shop, book, has);
    if (!(each > 0)) return { stop: `Tell me what one ${book.title} sold for.` };
    const sum = (v: number) => money(v, String(book.currency || "$")), all = roundCents(each * args.qty), yours = roundCents(all * (1 - store!.rate / 100));
    return { yes: "Write it down", rows: [["Stockist", shop.name], ["Product", String(book.title)], ["They took", `${sum(all)}, ${args.qty} at ${sum(each)}`], ["Yours", `${sum(yours)}, after their ${store!.rate}%`], ["Left with them", `${has} → ${has - args.qty}`], UNDO] };
  },
  async run(args, id) {
    const { shop, book } = await pair(args);
    await saveBook(book.id, recordStoreSale(book, shop.name, { qty: args.qty, unitPrice: args.price ?? Number(book.listPrice), date: args.day || today(), paid: args.paid ? "paid" : "pending", notes: args.note, id: moveId(id) }));
    return args.paid ? "Written down, and paid." : "Written down. Ask me to invoice them when you're ready.";
  },
  undo,
});
const stockistReturn: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { records, shop, book, store } = await pair(args), has = store?.outstanding || 0, on = itemStock(book, records.states[book.id]).onHand;
    if (args.qty > has) return notHeld(shop, book, has);
    return { yes: `Take back ${args.qty}`, rows: [["Stockist", shop.name], ["Product", String(book.title)], ["With them", `${has} → ${has - args.qty}`], ["On your shelf", args.good ? `${on} → ${on + args.qty}` : `${on}, they can't be sold`], UNDO] };
  },
  async run(args, id) { const { shop, book } = await pair(args); await saveBook(book.id, takeReturn(shop.name, { qty: args.qty, date: args.day || today(), good: args.good, notes: args.note, id: moveId(id) })); return "Written down."; },
  undo,
});

const LABELS: Record<string, string> = { name: "Name", contact: "Contact", email: "Email", phone: "Phone", address: "Address", city: "City", region: "Region", postal: "Postal code", country: "Country", website: "Website", terms: "Terms", notes: "Notes", rate: "They keep" };
const value = (key: string, v: string) => (key === "rate" ? `${v}%` : v || "None");
/** The products a new stockist starts with: those named, else the only one there is. */
function starts(records: StockroomRecords, said: string[]): StockBook[] {
  const books = said.length ? [...new Set(said.map((p) => bookIn(records, p)))] : records.books.length === 1 ? records.books : [];
  return books.length ? books : stop("Tell me which product they'll sell first.");
}
const stockistAdd: Finisher = card({
  busy: "Adding…",
  async check({ set, products }) {
    const records = await load(), same = shops(records).find((s) => s.name.toLowerCase() === set.name.toLowerCase());
    if (same) return { stop: `${same.name} is already one of your stockists.` };
    const books = starts(records, products), form = { rate: "40", ...set };
    return { yes: "Add them", rows: [...Object.entries(form).map(([k, v]): Row => [LABELS[k], value(k, String(v))]), ["Will sell", books.map((b) => b.title).join(", ")], ["Your stock", "Stays as it is until you send them some"]] };
  },
  async run({ set, products }) { for (const b of starts(await load(), products)) await saveBook(b.id, withStore(null, { ...storeFormOf(), ...set })); return `${set.name} is added. Tell me when you send them something.`; },
});
async function change(records: StockroomRecords, name: string, set: Rec) {
  const shop = shopIn(records, name);
  for (const t of shop.titles) await saveBook(t.bookId, (s) => withStore(shop.name, { ...storeFormOf(storeIn(s, shop.name)), ...set })(s));
}
const stockistChange: Finisher = card({
  busy: "Saving…",
  async check({ stockist, set }) {
    const records = await load(), shop = shopIn(records, stockist), was: Rec = details(records, shop), changed = Object.keys(set).filter((k) => String(set[k]) !== was[k]);
    if (!changed.length) return { stop: "It already says that." };
    if (set.name && shops(records).some((s) => s.key !== shop.key && s.name.toLowerCase() === set.name.toLowerCase())) return { stop: `You already have a stockist called ${set.name}.` };
    return { yes: "Change it", rows: [["Stockist", shop.name], ...changed.map((k): Row => [k === "name" ? "New name" : LABELS[k], `${value(k, was[k])} → ${value(k, String(set[k]))}`]), ...(set.rate !== undefined ? [["Sales so far", "Keep the old share"] as Row] : []), UNDO] };
  },
  async run({ stockist, set }, id) {
    const records = await load(), shop = shopIn(records, stockist), was: Rec = details(records, shop);
    before.set(id, { name: set.name || shop.name, set: Object.fromEntries(Object.keys(set).map((k) => [k, was[k]])) });
    await change(records, stockist, set);
    return "Changed.";
  },
  async undo(_args, id) {
    const was = before.get(id);
    if (!was) throw new Error("This page was reloaded since, so change it back under Stockists.");
    await change(await load(), was.name, was.set);
    return "Changed back.";
  },
});

const pagesOf = (records: StockroomRecords) => stockistPagesApi.list(shops(records).map((s) => ({ name: s.name, bookIds: s.titles.map((t) => t.bookId) })));
async function pageOf(stockist: string) {
  const records = await load(), shop = shopIn(records, stockist);
  return { records, shop, page: (await pagesOf(records)).find((p) => p.key === shop.key) };
}
const stockistPageOpen: Finisher = card({
  busy: "Making it…",
  async check({ stockist }) {
    const { shop, page } = await pageOf(stockist);
    if (page) return { stop: `${shop.name} already has one: ${page.url}` };
    return { yes: "Make their page", rows: [["For", shop.name], ["They see", "What they hold, and what they owe you"], ["They can", "Send you a count, and ask for more"], ["Who can open it", "Anyone with its private link"], UNDO] };
  },
  async run({ stockist }) { const { shop } = await pageOf(stockist), page = await stockistPagesApi.open(shop.name, shop.titles.map((t) => t.bookId)); return `Their page is ready. Send them this link: ${page.url}`; },
  async undo({ stockist }) { const { shop } = await pageOf(stockist); await stockistPagesApi.close(shop.name); return "Their page is closed again."; },
});
const stockistPageClose: Finisher = card({
  busy: "Closing…",
  async check({ stockist }) { const { shop, page } = await pageOf(stockist); return page ? { yes: "Close their page", rows: [["For", shop.name], ["Their link", "Stops working"], ["What they hold", "Stays in your records"]] } : { stop: `${shop.name} has no page.` }; },
  async run({ stockist }) { const { shop } = await pageOf(stockist); await stockistPagesApi.close(shop.name); return "Closed. You can give them a new one any time."; },
});
const stockistCount: Finisher = card({
  busy: "Adding…",
  async check({ stockist }) {
    const { records, shop, page } = await pageOf(stockist), count = page?.count;
    if (!count) return { stop: `${shop.name} hasn't sent a count that's waiting.` };
    const gone = count.lines.find((l) => !records.books.some((b) => String(b.id) === l.bookId));
    if (gone) return { stop: `${gone.title} isn't in your stockroom any more. Add this count by hand.` };
    return { yes: "Add their count", rows: [["Stockist", shop.name], ["Counted", dayText(count.at)], ...count.lines.map((l): Row => [l.title, `${l.sold} sold`]), ["Paid", count.paid ? "Yes, by card" : "Not yet"], ["Yours", count.unpriced ? "One has no price yet" : moneyText(count.totals.map((t) => ({ code: t.currency, amount: t.due })))]] };
  },
  async run({ stockist }) {
    const { records, shop, page } = await pageOf(stockist), count = page?.count;
    if (!count) throw new Error("There's no count waiting any more.");
    const { paid } = await stockistPagesApi.take(shop.name, count.id);
    for (const line of count.lines) await saveBook(line.bookId, fileCountLine(records.books.find((b) => String(b.id) === line.bookId)!, shop.name, count, line, paid));
    await stockistPagesApi.done(shop.name, count.id);
    return `${n(count.copies, "sale")} added${paid ? ", and paid" : ""}.`;
  },
});

const showStockists: Finisher = showing(async ({ stockist }) => {
  const records = await load(), view = buildStockists(records);
  if (!view.stockists.length) stop("You have no stockists yet.");
  if (stockist) {
    const s = shopIn(records, stockist);
    return [["Stockist", s.name], ["They owe you", moneyText(s.owed) || "Nothing"], ...(s.overdue.length ? [["Late", `${n(s.overdue.length, "invoice")}, ${s.overdue.map((i) => i.num).join(", ")}`] as Row] : []), ["With them", n(s.onShelf, "item")],
      ...s.titles.filter((t) => t.onShelf || t.sold).slice(0, 10).map((t): Row => [t.bookTitle, `${t.onShelf} there, ${t.sold} sold`]), ["They keep", `${s.rate}%`]];
  }
  const owing = view.stockists.filter((s) => s.owed.length);
  return [["In all", `${n(view.stockists.length, "stockist")}, holding ${view.onShelf.toLocaleString()}`], ["They owe you", moneyText(view.owed) || "Nothing"], ...(view.overdueCount ? [["Late", n(view.overdueCount, "invoice")] as Row] : []),
    ...owing.slice(0, 8).map((s): Row => [s.name, moneyText(s.owed)]), ...(owing.length > 8 ? [["And", `${owing.length - 8} more`] as Row] : [])];
});

export const STOCKISTS: Record<string, Finisher> = { stockistSend, stockistSold, stockistReturn, stockistAdd, stockistChange, stockistPageOpen, stockistPageClose, stockistCount, showStockists };
