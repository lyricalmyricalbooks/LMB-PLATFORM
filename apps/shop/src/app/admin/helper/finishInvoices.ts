// What a card can finish on invoices, quotes and repeating invoices (functions/shopDo/stockists.js): the Invoices
// page's own saves and emails. Who it's for is found and shown only here, in the owner's browser.
import { fmt } from "@stockroom/money.js";
import { shopProfile } from "../../../lib/shopProfile";
import { adminApi } from "../api";
import { attachCardLinkChange, cardLinkOf, cardLinkRefusal, invoiceCardPayApi } from "../stockroom/invoiceCardPay";
import { createInvoice, sendInvoice, type SaveStep } from "../stockroom/invoiceSend";
import { blankForm, blankLine, cleanInvoiceSettings, copyForm, currencyFor, deleteInvoiceChange, formBookIds, formFromInvoice, formTotals, invoiceEmail, invoiceList, invoiceProblem, markSentChange, nextNumber, ownerChoices, pendingSaleLines, saveInvoiceChange, stockistNames, stockistRecord, type InvoiceForm, type InvoiceRow, type InvoiceSettings } from "../stockroom/invoiceMake";
import { logReminder, promiseUntil, reminderMail, remindRefusal } from "../stockroom/invoiceRemind";
import { invoiceTaxFor, resaleCertificate } from "../stockroom/invoiceTax";
import { acceptQuoteChange, blankQuote, declineQuoteChange, deleteQuoteChange, invoiceNumberFor, markQuoteSentChange, quoteEmail, quoteList, quoteProblem, reopenQuoteChange, saveQuoteChange, type QuoteRow } from "../stockroom/quoteMake";
import { deleteRepeatChange, pauseRepeatChange, repeatFromInvoice, repeatList, saveRepeatChange, scheduleProblem, type RepeatRow, type Schedule } from "../stockroom/recurringInvoices";
import { markInvoicePaid, moneyText, addMoney, type Owed } from "../stockroom/stockists";
import { stockistReceiptApi } from "../stockroom/stockistReceipt";
import type { StockroomRecords } from "../stockroom/stockroomData";
import type { FinishCheck, Finisher } from "./finish";
import { card, dayText, GONE, load, matches, n, one, type Rec, type Row, saveBook, showing, stop, today, UNDO } from "./stockroomFind";

const settingsOf = (records: StockroomRecords): InvoiceSettings => cleanInvoiceSettings(records.invoiceSettings, shopProfile.name || "");
const due = (iso: string): Row => ["Due", iso ? dayText(iso) : "No day given"];
const EMAILED: Row = ["After", "An email can't be taken back"];

// ── Which one ──
type Named = { id: string; num: string; billedTo: string; total: number; code: string };
/** By its number (all of it, or how it ends), else the only open one for a name. */
function pick<T extends Named>(rows: T[], { number, who }: Rec, noun: string, open: (r: T) => boolean): T {
  const list = (found: T[]) => found.slice(0, 5).map((r) => `${r.num}, ${fmt(r.total, r.code)}`).join("; ");
  if (number) {
    const want = number.toLowerCase().replace(/^#/, ""), digits = /^\d+$/.test(want) ? Number(want) : null;
    const exact = rows.filter((r) => r.num.toLowerCase() === want), found = exact.length ? exact : rows.filter((r) => digits !== null && Number(/(\d+)$/.exec(r.num)?.[1]) === digits);
    return found.length === 1 ? found[0] : stop(found.length ? `Which ${noun}: ${list(found)}?` : `I can't find ${noun} ${number}.`);
  }
  const theirs = matches(rows, who, (r) => r.billedTo), names = new Set(theirs.map((r) => r.billedTo));
  if (names.size > 1) stop(`Who do you mean: ${[...names].slice(0, 5).join(" or ")}?`);
  const found = theirs.filter(open);
  return found.length === 1 ? found[0] : stop(found.length ? `There's more than one: ${list(found)}. Tell me its number.` : theirs.length ? `None of the ${noun}s for ${theirs[0].billedTo} fit that.` : `I can't find ${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun} for ${who}.`);
}
const about = (r: Named & { person?: boolean }, noun: string): Row[] => [[noun, `${r.num || "No number"}, ${fmt(r.total, r.code)}`], ["For", r.billedTo]];
const invoiceNow = async (args: Rec, open: (r: InvoiceRow) => boolean) => { const records = await load(); return { records, r: pick(invoiceList(records), args, "invoice", open) }; };
const unpaid = (r: InvoiceRow) => r.status === "sent" || r.status === "draft", owed = (r: InvoiceRow) => r.status === "sent";
const STATUS: Record<string, string> = { draft: "draft", sent: "sent", paid: "paid", cancelled: "cancelled" };

/** A simple change to one invoice: what stops it, what the card says, the save. */
function toInvoice(busy: string, open: (r: InvoiceRow) => boolean, see: (r: InvoiceRow, args: Rec) => FinishCheck, save: (r: InvoiceRow, args: Rec) => (s: Rec) => Rec, said: string): Finisher {
  return card({
    busy,
    async check(args) { const { r } = await invoiceNow(args, open), out = see(r, args); return out.stop !== undefined ? out : { ...out, rows: [...about(r, "Invoice"), ...out.rows] }; },
    async run(args) { const { r } = await invoiceNow(args, open); await saveBook(r.ownerBookId, save(r, args)); return said; },
  });
}

// ── Making one ──
type Paper = { stockist: string; person: Rec | null; lines: { qty: number; what: string; price: number | null }[]; unpaid: boolean; due: string; discount: number | null; tax: number | null; note: string };
/** The filled-in invoice or quote: one, or one for each product when a stockist's unpaid sales are billed. */
async function filled(records: StockroomRecords, asked: Paper, quote = false): Promise<InvoiceForm[]> {
  // "Bill Corner Books": the AI can't see who is a stockist, so a person with a stockist's exact name is that stockist.
  const known = !asked.stockist && asked.person && !asked.person.email ? stockistNames(records).find((s) => s.toLowerCase() === String(asked.person!.name || "").trim().toLowerCase()) : "";
  const p = known ? { ...asked, stockist: known, person: null } : asked;
  const settings = settingsOf(records), blank = quote ? blankQuote : blankForm;
  const stockist = p.stockist ? one(stockistNames(records), p.stockist, (s) => s, `I can't find a stockist called ${p.stockist}. Ask me to add them, or say it's for a person.`) : "";
  if (!records.books.length) stop("Add something to your stockroom first.");
  const base = { ...blank(records, settings, stockist ? { stockist } : { person: true }), notes: p.note, ...(p.due ? { dueDate: p.due } : {}), discountValue: p.discount ? String(p.discount) : "" };
  if (p.person) base.person = { ...base.person, ...p.person } as InvoiceForm["person"];
  const store = stockist ? stockistRecord(records, stockist) : null, cert = resaleCertificate(store, today()).state;
  const shop: any = p.tax === null ? await adminApi.getSettings() : null;
  base.taxRate = p.tax !== null ? (p.tax ? String(p.tax) : "") : cert === "valid" || cert === "soon" ? "" : invoiceTaxFor(shop, p.person?.country || "", p.person?.region || "").rate;

  const owners = ownerChoices(records, base), theirs = owners.length ? owners : records.books;
  const items = p.lines.map((l) => {
    const found = matches(records.books, l.what, (b) => String(b.title || b.id));
    if (found.length > 1) stop(`Which one do you mean: ${found.slice(0, 5).map((b) => b.title).join(" or ")}?`);
    const book = found[0], full = Number(book?.listPrice) || 0, each = l.price ?? (stockist ? Math.round(full * (100 - (Number(store?.rate) || 0))) / 100 : full);
    if (!(each > 0)) stop(`Tell me the price of one ${l.what}.`);
    return { ...blankLine(book?.id || ""), description: String(book?.title || l.what), qty: String(l.qty), unitPrice: String(each) };
  });
  const file = (bookId: string, lines: InvoiceForm["items"]): InvoiceForm => ({ ...base, ownerBookId: bookId, currencyCode: currencyFor(records, bookId), items: lines });
  const forms: InvoiceForm[] = [];
  if (p.unpaid) for (const b of owners) { const { lines } = pendingSaleLines(records, file(b.id, [])); if (lines.length) forms.push(file(b.id, lines)); }
  if (p.unpaid && !forms.length && !items.length) stop(`${stockist} has no unpaid sales waiting for an invoice.`);
  if (forms.length) forms[0].items = [...forms[0].items, ...items];
  else forms.push(file(theirs.find((b) => items.some((i) => i.bookId === b.id))?.id || theirs[0].id, items));
  for (const f of forms) {
    if (!quote) f.num = f.autoNum = nextNumber(records, f.ownerBookId, formBookIds(f, records.books), settings.name, new Date().getFullYear());
    const problem = invoiceProblem(f, records);
    if (problem) stop(quote ? quoteProblem(problem)! : problem);
  }
  return forms;
}
/** A line's words; the same words twice are told apart, as a card shows each name once. */
function lineName(items: InvoiceForm["items"], at: number) {
  const words = (i: InvoiceForm["items"][number]) => (i.ledgerId == null ? i.description : i.description.replace(/ \(qty .*$/, "")), nth = items.slice(0, at + 1).filter((i) => words(i) === words(items[at])).length;
  return nth > 1 ? `${words(items[at])} (${nth})` : words(items[at]);
}
function paperRows(records: StockroomRecords, f: InvoiceForm, dayName: string): Row[] {
  const t = formTotals(f) as Rec, code = f.currencyCode, email = f.billTo === "person" ? f.person.email : String(stockistRecord(records, f.stockist)?.email || "");
  return [["For", [f.billTo === "person" ? f.person.name : f.stockist, email].filter(Boolean).join(", ")], ...f.items.map((i, at): Row => [lineName(f.items, at), `${i.qty} at ${fmt(Number(i.unitPrice), code)}`]),
    ...(f.discountValue ? [["Discount", `${f.discountValue}%`] as Row] : []), ["Tax", f.taxRate ? `${fmt(Number(t.tax) || 0, code)}, ${f.taxRate}%` : "None"], ["Total", fmt(t.total, code)], [dayName, f.dueDate ? dayText(f.dueDate) : "No day given"]];
}
const emailOf = (records: StockroomRecords, f: InvoiceForm) => (f.billTo === "person" ? f.person.email : String(stockistRecord(records, f.stockist)?.email || "")).trim();
const noEmail = "There's no email address for them. Tell me it, or ask me to only make it.";

const invoiceId = (id: string, at = 0) => `inv-helper-${id}${at ? `-${at}` : ""}`;
const made = (records: StockroomRecords, id: string) => invoiceList(records).filter((r) => r.id === invoiceId(id) || r.id.startsWith(`${invoiceId(id)}-`));
const takeAway = async (id: string) => {
  const rows = made(await load(), id);
  if (!rows.length) throw new Error("It isn't there any more.");
  if (rows.some((r) => r.status !== "draft")) throw new Error("It was sent or paid since, so it stays.");
  for (const r of rows) await saveBook(r.ownerBookId, deleteInvoiceChange(r.id));
  return "Taken away again.";
};
const step: SaveStep = async (bookId, change) => {
  try { return { ok: true, state: await saveBook(bookId, change) }; }
  catch (e) { return { ok: false, notice: { tone: "error", lines: [e instanceof Error ? e.message : "That didn't save."] } }; }
};
/** Email one that is saved (with its card pay link, made first when it wants one), then mark it sent. */
async function mailInvoice(r: InvoiceRow, settings: InvoiceSettings) {
  const out = await sendInvoice(r.ownerBookId, r.inv, settings, true, { save: step, send: stockistReceiptApi.sendNote });
  if (!out.ok) throw new Error(out.notice.lines.join(" "));
}
const makeInvoice: Finisher = card({
  busy: "Making it…",
  async check(args) {
    const records = await load(), forms = await filled(records, args);
    if (args.send && !emailOf(records, forms[0])) return { stop: noEmail };
    const rows: Row[] = forms.length === 1 ? paperRows(records, forms[0], "Due")
      : [["For", forms[0].stockist], ["Invoices", `${forms.length}, one for each product`], ...forms.map((f): Row => [f.num, `${records.books.find((b) => b.id === f.ownerBookId)?.title}, ${fmt((formTotals(f) as Rec).total, f.currencyCode)}`]), due(forms[0].dueDate)];
    const all = forms.length > 1 ? "them" : "it";
    return { yes: args.send ? `Make and email ${all}` : `Make the invoice${forms.length > 1 ? "s" : ""}`, rows: [...rows, ...(args.send ? [EMAILED] : [["It stays", "A draft until you send it"] as Row, UNDO])] };
  },
  async run(args, id) {
    const records = await load(), forms = await filled(records, args), books = records.books;
    for (const [at, form] of forms.entries()) await saveBook(form.ownerBookId, saveInvoiceChange(form, "draft", { books, id: invoiceId(id, at), now: Date.now() }));
    const nums = forms.map((f) => f.num).join(", ");
    if (!args.send) return `${nums} is made. Ask me to send it when you're ready.`.replace(/, (.*) is made\. Ask me to send it/, ", $1 are made. Ask me to send them");
    const now = await load();
    for (const r of made(now, id)) await mailInvoice(r, settingsOf(now));
    return `${nums} sent.`;
  },
  undo: (_args, id) => takeAway(id),
  undoIf: (args) => !args.send,
});
const copyInvoice: Finisher = card({
  busy: "Copying…",
  async check(args) { const { records, r } = await invoiceNow(args, () => true), f = copyForm(records, settingsOf(records), r); return { yes: "Make the copy", rows: [["Like", r.num], ...paperRows(records, f, "Due"), ["It stays", "A draft until you send it"], UNDO] }; },
  async run(args, id) { const { records, r } = await invoiceNow(args, () => true), f = copyForm(records, settingsOf(records), r); await saveBook(f.ownerBookId, saveInvoiceChange(f, "draft", { books: records.books, id: invoiceId(id), now: Date.now() })); return `${f.num} is made, as a draft.`; },
  undo: (_args, id) => takeAway(id),
});

async function changed(args: Rec) {
  const { records, r } = await invoiceNow(args, unpaid);
  if (!unpaid(r)) stop(`${r.num} is ${STATUS[r.status] || r.status}, so it stays as it is.`);
  const was = formFromInvoice(records, r), [extra] = args.lines.length ? await filled(records, { stockist: was.stockist, person: was.billTo === "person" ? was.person : null, lines: args.lines, unpaid: false, due: "", discount: null, tax: 0, note: "" }) : [];
  const form: InvoiceForm = { ...was, ...args.set, ...(args.set.discountValue === undefined ? {} : { discountType: "percent" as const }), items: [...was.items, ...(extra?.items || [])] };
  const problem = invoiceProblem(form, records);
  if (problem) stop(problem);
  return { records, r, was, form, extra: extra?.items || [] };
}
const changeInvoice: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { r, was, form, extra } = await changed(args), { set } = args, code = r.code, total = (f: InvoiceForm) => fmt((formTotals(f) as Rec).total, code);
    return { yes: "Change it", rows: [...about(r, "Invoice"), ...(set.dueDate ? [["Due", `${dayText(was.dueDate)} → ${dayText(set.dueDate)}`] as Row] : []), ...(set.discountValue !== undefined ? [["Discount", `${set.discountValue}%`] as Row] : []), ...(set.taxRate !== undefined ? [["Tax", `${set.taxRate}%`] as Row] : []), ...(set.notes ? [["Note", set.notes] as Row] : []),
      ...extra.map((i): Row => [i.description, `${i.qty} at ${fmt(Number(i.unitPrice), code)}`]), ["Total", total(was) === total(form) ? `Stays ${total(form)}` : `${total(was)} → ${total(form)}`], ...(r.status === "sent" ? [["They have", "The old one. Send it again after this."] as Row] : [])] };
  },
  async run(args) { 
    const { records, r, form } = await changed(args);
    // A new total means a new card pay link, as on the invoice's own page.
    const out = await createInvoice(form, { id: r.id, books: records.books, settings: settingsOf(records), as: "draft", email: false }, { save: step, send: stockistReceiptApi.sendNote });
    if (!out.state) throw new Error(out.notice.lines.join(" "));
    return out.notice.lines.length > 1 || out.notice.tone !== "ok" ? out.notice.lines.join(" ") : "Changed.";
  },
});

const emailInvoice: Finisher = card({
  busy: "Sending…",
  async check(args) {
    const { records, r } = await invoiceNow(args, unpaid);
    if (!unpaid(r)) return { stop: `${r.num} is already ${STATUS[r.status] || r.status}.` };
    const mail = invoiceEmail(r.inv, settingsOf(records), r.code);
    if (!mail.to.trim()) return { stop: `There's no email address on ${r.num}. Add one on its page first.` };
    return { yes: r.status === "draft" ? "Send it" : "Send it again", rows: [...about(r, "Invoice"), ["To", mail.to.trim()], due(r.dueDate), ["Subject", mail.subject], ...((r.inv.cardPay && !cardLinkRefusal(r.inv)) || cardLinkOf(r.inv) || r.inv.paymentLink ? [["They can", "Pay from the email"] as Row] : []), EMAILED] };
  },
  async run(args) { const { records, r } = await invoiceNow(args, unpaid); await mailInvoice(r, settingsOf(records)); return "Sent."; },
});
const invoiceSent = toInvoice("Saving…", (r) => r.status === "draft", (r) => (r.status === "draft" ? { yes: "Mark it sent", rows: [due(r.dueDate), ["From now", "It counts as money owed to you"], ["An email", "Isn't sent"]] } : { stop: `${r.num} is already ${STATUS[r.status] || r.status}.` }), (r) => markSentChange(r.id, Date.now()), "Marked as sent.");
const invoicePaid = toInvoice("Saving…", unpaid, (r) => {
  if (!unpaid(r)) return { stop: `${r.num} is already ${STATUS[r.status] || r.status}.` };
  return { yes: `Yes, ${fmt(r.total, r.code)} is paid`, rows: [["Their sales on it", "Are marked paid too"], ["After", "It stays paid"]] };
}, (r) => markInvoicePaid(r.id, Date.now()), "Marked as paid.");
/** One in another currency than its product needs the day's rate, which only its page asks for. */
const inOwnMoney = (f: Finisher): Finisher => card({ ...f, async check(args) { const { records, r } = await invoiceNow(args, unpaid); return r.code === currencyFor(records, r.ownerBookId) ? f.check(args) : { stop: `${r.num} is in another currency, so its page asks what it was worth. Mark it paid there.` }; } });
const deleteInvoice = toInvoice("Deleting…", unpaid, (r) => (r.status === "paid" ? { stop: "A paid invoice is part of your books, so it stays." } : { yes: `Delete ${r.num || "it"}`, rows: [["Sales on it", "Go back to waiting for an invoice"], ...(r.status === "sent" ? [["They", "Aren't told"] as Row] : []), GONE] }), (r) => deleteInvoiceChange(r.id), "Deleted.");
const invoicePromise = toInvoice("Saving…", owed, (r, { until }) => (owed(r) ? { yes: until ? "Hold the reminders" : "Remind as usual", rows: [due(r.dueDate), ["Reminders", until ? `None before ${dayText(until)}` : "As usual again"]] } : { stop: `${r.num} isn't waiting to be paid.` }), (r, { until }) => promiseUntil(r.id, until), "Saved.");

const remindInvoice: Finisher = card({
  busy: "Sending…",
  async check(args) {
    const { records, r } = await invoiceNow(args, owed), no = remindRefusal(r.inv);
    if (no) return { stop: no };
    const last = ((r.inv.reminders || []) as Rec[]).filter((x) => x.status === "sent").at(-1), mail = reminderMail(r.inv, records.invoiceSettings || {}, r.code);
    return { yes: "Send the reminder", rows: [...about(r, "Invoice"), ["To", String(r.inv.storeEmail).trim()], due(r.dueDate), ["Last reminder", last ? new Date(last.at).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "None yet"], ...(r.inv.remindAfter && r.inv.remindAfter >= today() ? [["They promised", dayText(r.inv.remindAfter)] as Row] : []), ["Subject", mail.subject], EMAILED] };
  },
  async run(args) {
    const { records, r } = await invoiceNow(args, owed), settings = { ...(records.invoiceSettings || {}), name: settingsOf(records).name }, mail = reminderMail(r.inv, settings, r.code), to = String(r.inv.storeEmail).trim();
    const log = (status: "sent" | "failed", error = "") => saveBook(r.ownerBookId, logReminder(r.id, { at: Date.now(), to, status, error }));
    try { await stockistReceiptApi.sendNote({ to, ...mail }); }
    catch (error) { await log("failed", error instanceof Error ? error.message : "").catch(() => {}); throw error; }
    await log("sent").catch(() => {});
    return "The reminder is on its way.";
  },
});
const invoiceCardLink: Finisher = card({
  busy: "Making it…",
  async check(args) {
    const { r } = await invoiceNow(args, unpaid), no = cardLinkRefusal(r.inv);
    if (no) return { stop: no };
    return { yes: "Make the link", rows: [...about(r, "Invoice"), ["The link", "Takes exactly this amount, by card"], ["When it's paid", "The invoice is marked paid by itself"], ...(cardLinkOf(r.inv) ? [["The old link", "Stops working"] as Row] : [])] };
  },
  async run(args) {
    const { r } = await invoiceNow(args, unpaid), link = await invoiceCardPayApi.make({ ref: `${r.ownerBookId}:${r.id}`.slice(0, 160), kind: "invoice", label: `Invoice ${r.num}`, amount: r.total, currency: r.code, email: String(r.inv.storeEmail || "").trim(), due: r.dueDate });
    await saveBook(r.ownerBookId, attachCardLinkChange(r.id, link, Date.now()));
    return `It's on the invoice, so the next email has it: ${link.url}`;
  },
});

const FITS: Record<string, (r: InvoiceRow) => boolean> = { overdue: (r) => r.overdue, unpaid: owed, draft: (r) => r.status === "draft", paid: (r) => r.status === "paid" };
const showInvoices: Finisher = showing(async ({ list, who, number }) => {
  const records = await load(), all = invoiceList(records);
  if (number) { const r = pick(all, { number }, "invoice", () => true), f = formFromInvoice(records, r); return [["Invoice", r.num], ["Now", r.overdue ? "Late" : (STATUS[r.status] || r.status).replace(/^./, (c) => c.toUpperCase())], ...paperRows(records, f, "Due")]; }
  const rows = (who ? matches(all, who, (r) => r.billedTo) : all).filter(FITS[list]), sum: Owed[] = [];
  for (const r of rows) addMoney(sum, r.code, r.total);
  if (!rows.length) return [["Invoices", "None"]];
  const sorted = [...rows].sort((a, b) => (list === "paid" ? b.date.localeCompare(a.date) : (a.dueDate || "9").localeCompare(b.dueDate || "9")));
  return [["In all", `${n(rows.length, "invoice")}, ${moneyText(sum)}`], ...sorted.slice(0, 8).map((r): Row => [r.num || "No number", `${r.billedTo}, ${fmt(r.total, r.code)}${list === "paid" || !r.dueDate ? "" : `, ${r.overdue ? "was due" : "due"} ${dayText(r.dueDate)}`}`]), ...(rows.length > 8 ? [["And", `${rows.length - 8} more`] as Row] : [])];
});

// ── Quotes ──
const quoteId = (id: string) => `quo-helper-${id}`, waiting = (r: QuoteRow) => ["draft", "sent", "expired"].includes(r.status);
const quoteNow = async (args: Rec, open: (r: QuoteRow) => boolean) => { const records = await load(); return { records, r: pick(quoteList(records), args, "quote", open) }; };
async function mailQuote(r: QuoteRow, settings: InvoiceSettings) {
  const mail = quoteEmail(r.quote, settings, r.code);
  await stockistReceiptApi.sendNote({ to: mail.to, subject: mail.subject, text: mail.text });
  try { await saveBook(r.ownerBookId, markQuoteSentChange(r.id, Date.now(), { to: mail.to })); } catch { throw new Error(`The email for ${r.num} went out, but it couldn't be marked sent. Mark it sent under Quotes.`); }
}
const makeQuote: Finisher = card({
  busy: "Making it…",
  async check(args) {
    const records = await load(), [f] = await filled(records, args, true);
    if (args.send && !emailOf(records, f)) return { stop: noEmail };
    return { yes: args.send ? "Make and email it" : "Make the quote", rows: [...paperRows(records, f, "Good until"), ...(args.send ? [EMAILED] : [["It stays", "A draft until you send it"] as Row, UNDO])] };
  },
  async run(args, id) {
    const records = await load(), [f] = await filled(records, args, true);
    await saveBook(f.ownerBookId, saveQuoteChange(f, "draft", { books: records.books, id: quoteId(id), now: Date.now() }));
    if (!args.send) return `${f.num} is made. Ask me to send it when you're ready.`;
    const now = await load();
    await mailQuote(quoteList(now).find((r) => r.id === quoteId(id))!, settingsOf(now));
    return `${f.num} sent.`;
  },
  async undo(_args, id) {
    const r = quoteList(await load()).find((q) => q.id === quoteId(id));
    if (!r || r.status !== "draft") throw new Error("It was sent or answered since, so it stays.");
    await saveBook(r.ownerBookId, deleteQuoteChange(r.id));
    return "Taken away again.";
  },
  undoIf: (args) => !args.send,
});
function toQuote(busy: string, open: (r: QuoteRow) => boolean, closed: string, yes: (r: QuoteRow) => string, rows: (r: QuoteRow) => Row[], save: (r: QuoteRow, records: StockroomRecords, id: string) => (s: Rec) => Rec, said: string): Finisher {
  return card({
    busy,
    async check(args) { const { r } = await quoteNow(args, open); return open(r) ? { yes: yes(r), rows: [...about(r, "Quote"), ...rows(r)] } : { stop: `${r.num} ${closed}` }; },
    async run(args, id) { const { records, r } = await quoteNow(args, open); await saveBook(r.ownerBookId, save(r, records, id)); return said; },
  });
}
const answered = "was already answered.";
const quoteSent = toQuote("Saving…", (r) => r.status === "draft", "isn't a draft any more.", () => "Mark it sent", (r) => [["Good until", dayText(r.validUntil)], ["An email", "Isn't sent"]], (r) => markQuoteSentChange(r.id, Date.now()), "Marked as sent.");
const quoteAccept = toQuote("Making the invoice…", waiting, answered, () => "Make the invoice", () => [["The invoice", "The same lines and total, due in 30 days"], ["It stays", "A draft until you send it"]],
  (r, records, id) => acceptQuoteChange(records, r, { invoiceId: invoiceId(id), num: invoiceNumberFor(records, r, settingsOf(records)), now: Date.now(), today: today() }), "The invoice is made, as a draft. Ask me to send it when you're ready.");
const quoteDecline: Finisher = { ...toQuote("Saving…", waiting, answered, () => "Mark it turned down", () => [["The quote", "Stays in your records"], UNDO], (r) => declineQuoteChange(r.id, Date.now()), "Marked as turned down."),
  async undo(args) { const { r } = await quoteNow(args, (q) => q.status === "declined"); await saveBook(r.ownerBookId, reopenQuoteChange(r.id, Date.now())); return "Open again."; } };
const quoteReopen = toQuote("Saving…", (r) => r.status === "declined", "is still open.", () => "Open it again", () => [["The quote", "Waits for their answer again"]], (r) => reopenQuoteChange(r.id, Date.now()), "Open again.");
const deleteQuote = toQuote("Deleting…", (r) => r.status !== "accepted", "became an invoice, so it stays.", (r) => `Delete ${r.num}`, () => [GONE], (r) => deleteQuoteChange(r.id), "Deleted.");
const emailQuote: Finisher = card({
  busy: "Sending…",
  async check(args) {
    const { records, r } = await quoteNow(args, waiting);
    if (!waiting(r)) return { stop: `${r.num} ${answered}` };
    const mail = quoteEmail(r.quote, settingsOf(records), r.code);
    return mail.to ? { yes: r.status === "draft" ? "Send it" : "Send it again", rows: [...about(r, "Quote"), ["To", mail.to], ["Good until", dayText(r.validUntil)], ["Subject", mail.subject], EMAILED] } : { stop: `There's no email address on ${r.num}. Add one on its page first.` };
  },
  async run(args) { const { records, r } = await quoteNow(args, waiting); await mailQuote(r, settingsOf(records)); return "Sent."; },
});

// ── Invoices that make themselves again ──
async function pattern(args: Rec): Promise<{ records: StockroomRecords; form: InvoiceForm; schedule: Schedule }> {
  const records = await load(), schedule: Schedule = { every: args.every, autoEmail: args.email, endDate: args.until };
  const start = args.from ? repeatFromInvoice(records, pick(invoiceList(records), args.from, "invoice", () => true)).form : (await filled(records, args.paper))[0];
  const gap = Math.max(0, Math.round((Date.parse(start.dueDate) - Date.parse(start.date)) / 86_400_000) || 30), date = args.first || (args.from ? start.date : today());
  const form = { ...start, date, dueDate: new Date(Date.parse(`${date}T00:00:00Z`) + gap * 86_400_000).toISOString().slice(0, 10) };
  const problem = invoiceProblem(form, records) || scheduleProblem(form, schedule, today()) || (schedule.autoEmail && !emailOf(records, form) ? "There's no email address for them. Tell me it, or ask me to keep each one as a draft." : "");
  return problem ? stop(problem) : { records, form, schedule };
}
const EACH: Record<string, string> = { week: "every week", month: "every month", quarter: "every 3 months", year: "every year" };
const makeRepeat: Finisher = card({
  busy: "Setting it up…",
  async check(args) { const { records, form } = await pattern(args); return { yes: "Set it up", rows: [...paperRows(records, form, "The first is due"), ["First one", dayText(form.date)], ["You can", "Pause it or undo this"]] }; },
  async run(args, id) { const { records, form, schedule } = await pattern(args); await saveBook(form.ownerBookId, saveRepeatChange(form, schedule, { books: records.books, id: `rep-helper-${id}`, now: Date.now() })); return `Set up: ${EACH[args.every]}, from ${dayText(form.date)}.`; },
  async undo(_args, id) { const r = repeatList(await load()).find((x) => x.id === `rep-helper-${id}`); if (!r) throw new Error("It isn't there any more."); await saveBook(r.ownerBookId, deleteRepeatChange(r.id)); return "Stopped. Any invoice it already made stays."; },
});
async function repeatNow({ who }: Rec, status: string[]): Promise<RepeatRow> {
  const fit = matches(repeatList(await load()), who, (r) => r.billedTo), open = fit.filter((r) => status.includes(r.status));
  if (open.length === 1) return open[0];
  return stop(open.length ? `There's more than one for ${who}. Change it under Repeating invoices.` : fit.length ? `The one for ${fit[0].billedTo} is ${fit[0].status === "active" ? "already running" : fit[0].status}.` : `I can't find a repeating invoice for ${who}.`);
}
function toRepeat(busy: string, status: string[], yes: string, rows: (r: RepeatRow) => Row[], save: (r: RepeatRow) => (s: Rec) => Rec, said: string): Finisher {
  return card({
    busy,
    async check(args) { const r = await repeatNow(args, status); return { yes, rows: [["For", r.billedTo], ["Amount", `${fmt(r.total, r.code)}, ${EACH[r.every]}`], ...rows(r)] }; },
    async run(args) { const r = await repeatNow(args, status); await saveBook(r.ownerBookId, save(r)); return said; },
  });
}
const pause = (on: boolean) => (r: RepeatRow) => pauseRepeatChange(r.id, on, today(), Date.now());
const pauseRepeat: Finisher = { ...toRepeat("Pausing…", ["active"], "Pause it", () => [["Until you start it", "No new invoices are made"], UNDO], pause(true), "Paused."),
  async undo(args) { const r = await repeatNow(args, ["paused"]); await saveBook(r.ownerBookId, pause(false)(r)); return "Running again."; } };
const resumeRepeat = toRepeat("Starting…", ["paused"], "Start it again", (r) => [["Next one", dayText(r.nextDate < today() ? today() : r.nextDate)], ["Each one", r.autoEmail ? "Is emailed by itself" : "Stays a draft for you to send"]], pause(false), "Running again.");
const deleteRepeat = toRepeat("Deleting…", ["active", "paused", "ended"], "Delete it", () => [["Invoices it made", "Stay in your records"], GONE], (r) => deleteRepeatChange(r.id), "Deleted.");

export const INVOICES: Record<string, Finisher> = { makeInvoice, copyInvoice, changeInvoice, emailInvoice, invoiceSent, invoicePaid: inOwnMoney(invoicePaid), deleteInvoice, invoicePromise, remindInvoice, invoiceCardLink, showInvoices, makeQuote, quoteSent, quoteAccept, quoteDecline, quoteReopen, deleteQuote, emailQuote, makeRepeat, pauseRepeat, resumeRepeat, deleteRepeat };
