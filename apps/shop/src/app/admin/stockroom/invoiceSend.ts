// Creating and sending an invoice, one step after another: save it, make its card pay link, email it, mark it sent. The
// invoice stays a draft until its link is made and its email has gone, so nobody is ever owed for (or chased about) an
// invoice the customer never got, and nothing goes out without the Pay button it was meant to carry.
import { normalizeCurrencyCode } from "@stockroom/money.js";

import { SHOP_CURRENCY } from "../moneySign";
import { cardLinkOf, cardUrlOf } from "./cardLinkQueue";
import { attachCardLinkChange, cardLinkRefusal, invoiceCardPayApi } from "./invoiceCardPay";
import { invoiceMail, markEmailedChange, markSentChange, saveInvoiceChange, type InvoiceForm, type InvoiceSettings, type ShopMail } from "./invoiceMake";
import { markQuoteSentChange, quoteEmail, saveQuoteChange } from "./quoteMake";
import type { StockBook } from "./stockroomData";

type Rec = Record<string, any>;
type Notice = { tone: "ok" | "warn" | "error"; lines: string[] };
/** One save of a book's records: the new state, or why not. */
export type SaveStep = (bookId: string, change: (s: Rec) => Rec) => Promise<{ ok: boolean; state?: Rec; notice?: Notice }>;

/** `none`: this invoice takes no link (too small, or the control room has links off). `unconnected`: no card account yet. */
export type CardLinkResult = { status: "made"; state: Rec; inv: Rec; url: string } | { status: "none" | "unconnected" } | { status: "failed"; message: string };

const words = (e: unknown, other: string) => (e instanceof Error && e.message ? e.message : other);
const findIn = (state: Rec | undefined, id: string): Rec | null => ((state?.invoices as Rec[]) || []).find((i) => i && String(i.id) === id) || null;
const codeOf = (inv: Rec) => normalizeCurrencyCode(inv.currencyCode || inv.currency, SHOP_CURRENCY);
const labelOf = (inv: Rec) => `Invoice ${inv.num || ""}`.trim();

/** Make a card link for exactly this invoice's total and keep it on the invoice. */
export async function addCardLink(bookId: string, inv: Rec, save: SaveStep, now: () => number = Date.now): Promise<CardLinkResult> {
  if (cardLinkRefusal(inv)) return { status: "none" };
  const id = String(inv.id);
  let link: { url: string; token: string };
  try {
    link = await invoiceCardPayApi.make({ ref: `${bookId}:${id}`.slice(0, 160), kind: "invoice", label: labelOf(inv), amount: Number(inv.total) || 0, currency: codeOf(inv), email: String(inv.storeEmail || "").trim(), due: String(inv.dueDate || "") });
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "switched_off") return { status: "none" };
    if (code === "not_available") return { status: "unconnected" };
    return { status: "failed", message: words(e, "The card payment account couldn't be reached.") };
  }
  const kept = await save(bookId, attachCardLinkChange(id, link, now()));
  const saved = kept.ok ? findIn(kept.state, id) : null;
  if (saved) return { status: "made", state: kept.state!, inv: saved, url: link.url };
  // Nothing on file points at it, so it must not take money.
  await invoiceCardPayApi.close(link.token).catch(() => undefined);
  return { status: "failed", message: kept.notice?.lines[0] || "It couldn't be kept on the invoice." };
}

export type SendDeps = { save: SaveStep; send: (mail: ShopMail) => Promise<unknown>; now?: () => number };
/** `open`: show the invoice next, because something on it still needs the owner (or its new link is there to copy). */
export type Sent = { ok: boolean; state?: Rec; notice: Notice; open?: boolean };

const CONNECT = "It has no card pay link: connect Stripe under Settings › Payments first.";

/** An invoice on file goes out: its link first when it wants one, then the email, then "sent". `email` off only marks it sent. */
export async function sendInvoice(bookId: string, inv: Rec, settings: InvoiceSettings, email: boolean, deps: SendDeps, last?: Rec): Promise<Sent> {
  const now = deps.now || Date.now, id = String(inv.id), name = inv.num || "Invoice", draft = (inv.status || "draft") === "draft";
  const extra: string[] = [];
  let state = last, current = inv, made = false;
  if (inv.cardPay && !cardUrlOf(inv)) {
    const link = await addCardLink(bookId, inv, deps.save, now);
    if (link.status === "failed") return { ok: false, state, open: true, notice: { tone: "error", lines: [`The card pay link couldn't be made. ${link.message}`, `${name} ${draft ? "is kept as a draft and " : ""}${email ? "wasn't emailed" : "wasn't sent"}. Try the link again.`] } };
    if (link.status === "made") { state = link.state; current = link.inv; made = true; }
    if (link.status === "unconnected") extra.push(CONNECT);
  }
  const mail = email ? invoiceMail(current, settings, codeOf(current)) : null;
  if (mail) {
    try { await deps.send(mail); }
    catch (e) { return { ok: false, state, open: true, notice: { tone: "error", lines: [`${name} wasn't emailed: ${words(e, "try again in a minute.")}`, ...(draft ? ["It is kept as a draft."] : [])] } }; }
  }
  const done = mail ? `${name} emailed to ${mail.to}${cardUrlOf(current) ? ", with a Pay button" : ""}.` : made ? `${name} is created and its card pay link is ready.` : `${name} is created.`;
  const marked = await deps.save(bookId, mail ? markEmailedChange(id, now(), mail.to) : markSentChange(id, now()));
  if (!marked.ok) return { ok: false, state, open: true, notice: { tone: "warn", lines: [mail ? `${name} was emailed to ${mail.to}, but couldn't be ${draft ? "marked sent" : "noted on the invoice"}.` : `${name} is saved, but couldn't be marked sent.`, ...(marked.notice?.lines || [])] } };
  return { ok: true, state: marked.state, open: !mail && made, notice: { tone: extra.length ? "warn" : "ok", lines: [done, ...extra, ...(marked.notice?.tone === "warn" ? marked.notice.lines : [])] } };
}

/** The form's main button: a new invoice, or changes to one. `state` is missing only when nothing was saved. */
export async function createInvoice(form: InvoiceForm, ctx: { id: string; books: StockBook[]; settings: InvoiceSettings; as: "draft" | "sent"; email: boolean }, deps: SendDeps): Promise<Sent & { id: string }> {
  const now = deps.now || Date.now, id = form.editingId || ctx.id, bookId = form.ownerBookId, name = form.num || "Invoice";
  // A new invoice on its way out is kept as a draft first; the send below turns it into money owed.
  const first = form.editingId ? ctx.as : "draft";
  const saved = await deps.save(bookId, saveInvoiceChange(form, first, { books: ctx.books, id, now: now() }));
  if (!saved.ok || !saved.state) return { id, ok: false, notice: saved.notice || { tone: "error", lines: ["That didn't save. Try again."] } };
  const inv = findIn(saved.state, id), late = saved.notice?.tone === "warn" ? saved.notice.lines : [];
  const say = (lines: string[], more: Partial<Sent> = {}): Sent & { id: string } => ({ id, ok: true, state: saved.state, notice: { tone: late.length ? "warn" : "ok", lines: [...lines, ...late] }, ...more });
  if (!form.editingId) {
    if (ctx.as === "draft" || !inv) return say([`${name} saved as a draft.`]);
    return { id, ...await sendInvoice(bookId, inv, ctx.settings, ctx.email, deps, saved.state) };
  }
  if (!inv || inv.status !== "sent" || !inv.cardPay) return say([`${name} saved.`]);
  const had = cardLinkOf(inv);
  if (cardUrlOf(inv)) {
    // The same link still fits the amount: only its words may have changed.
    if (had) await invoiceCardPayApi.update(had.token, { label: labelOf(inv), due: String(inv.dueDate || "") }).catch(() => undefined);
    return say([`${name} saved.`]);
  }
  const link = await addCardLink(bookId, inv, deps.save, now);
  if (link.status === "made") return say([`${name} saved, with a new card pay link for its total.`, "Email it again so they get the new one."], { state: link.state, open: true });
  if (link.status === "failed") return say([], { open: true, notice: { tone: "warn", lines: [`${name} saved, but its new card pay link couldn't be made. ${link.message}`] } });
  return say([`${name} saved.`, ...(link.status === "unconnected" ? [CONNECT] : [])]);
}

/** A quote takes the same road: saved, emailed, then waiting for its answer. */
export async function createQuote(form: InvoiceForm, ctx: { id: string; books: StockBook[]; settings: InvoiceSettings; as: "draft" | "sent"; email: boolean }, deps: SendDeps): Promise<Sent & { id: string }> {
  const now = deps.now || Date.now, id = form.editingId || ctx.id, bookId = form.ownerBookId, name = form.num || "Quote";
  const saved = await deps.save(bookId, saveQuoteChange(form, ctx.email ? "draft" : ctx.as, { books: ctx.books, id, now: now() }));
  if (!saved.ok || !saved.state) return { id, ok: false, notice: saved.notice || { tone: "error", lines: ["That didn't save. Try again."] } };
  const quote = ((saved.state.quotes as Rec[]) || []).find((q) => q && String(q.id) === id);
  if (!ctx.email || !quote) return { id, ok: true, state: saved.state, notice: { tone: saved.notice?.tone || "ok", lines: [`${name} ${ctx.as === "draft" && !form.editingId ? "saved as a draft" : "saved"}.`, ...(saved.notice?.lines || [])] } };
  const mail = quoteEmail(quote, ctx.settings, codeOf(quote));
  try { await deps.send(mail); }
  catch (e) { return { id, ok: false, state: saved.state, notice: { tone: "error", lines: [`${name} wasn't emailed: ${words(e, "try again in a minute.")}`, "It is kept as a draft."] } }; }
  const marked = await deps.save(bookId, markQuoteSentChange(id, now(), { to: mail.to }));
  if (!marked.ok) return { id, ok: false, state: saved.state, notice: { tone: "warn", lines: [`${name} was emailed to ${mail.to}, but couldn't be marked sent.`] } };
  return { id, ok: true, state: marked.state, notice: { tone: "ok", lines: [`${name} emailed to ${mail.to}.`] } };
}
