// Receipt finder (28 December 2026): what the shop's server read out of forwarded emails, sorted against the costs already
// in the books into new costs, receipts that fit a cost still missing one, ones a person should look at, and ones left out,
// each with one plain reason. Also the searches and the ready-made rule for the owner's own email. All pure: nothing here
// saves, and nothing is added until the owner says so.
import { closedMonthsOf, monthWords } from "./closedMonths";
import type { CostLine } from "./costLines";
import { senderName, type WaitingReceipt } from "./receiptInboxApi";
import { receiptPatch } from "./receiptRead";
import { EXPENSE_CATEGORIES, blankExpense, type ExpenseForm } from "./taxExpense";
import { categoryFromRules, normalizeRuleText } from "./taxRules";

type Row = Record<string, any>;
export type FoundGroup = "new" | "match" | "check" | "out";
export type Found = {
  r: WaitingReceipt; group: FoundGroup; form: ExpenseForm; /** Who was paid, as it is shown. */ name: string;
  /** Why it is to be checked or left out: two or three words, and a sentence. */ why: { title: string; text: string } | null;
  /** The cost it fits: attached to it when `match`, only named when `check`. */ line?: CostLine;
};
export type SortInput = {
  waiting: WaitingReceipt[]; /** Every year's costs, not only the ones on screen. */ lines: CostLine[]; taxCenter: Row | null;
  base: string; currencies: string[]; today: string; /** The shop gets the sales tax on its costs back. */ claims: boolean; money: (n: number, currency: string) => string;
};

const cents = (v: unknown) => Math.round((Number(v) || 0) * 100);
const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const apart = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000;
const NOISE = new Set(["the", "and", "inc", "ltd", "llc", "co", "com", "shop", "store", "company", "canada", "your", "receipt", "invoice", "order"]);
const wordsOf = (text: string) => normalizeRuleText(text).split(" ").filter((x) => x.length >= 3 && !/^\d+$/.test(x) && !NOISE.has(x));
const share = (a: string, b: string) => { const x = new Set(wordsOf(a)); return wordsOf(b).some((w) => x.has(w)); };
const refOf = (text: unknown) => normalizeRuleText(text).replace(/ /g, "");

/** The category: the owner's own sorting rules, then what this seller was filed under last, then the reader's idea. */
function categoryFor(taxCenter: Row | null, vendor: string, what: string, lines: CostLine[], kind: string): string {
  const ruled = categoryFromRules(taxCenter, `${vendor} ${what}`, EXPENSE_CATEGORIES);
  if (ruled) return ruled;
  const key = normalizeRuleText(vendor);
  const before = key ? lines.filter((l) => l.scope === "business" && (normalizeRuleText(l.vendor) === key || (!l.vendor && ` ${normalizeRuleText(l.desc)} `.includes(` ${key} `))) && EXPENSE_CATEGORIES.includes(l.cat)).sort((a, b) => b.date.localeCompare(a.date))[0] : undefined;
  return before?.cat || (EXPENSE_CATEGORIES.includes(kind) ? kind : "Other");
}

function formOf(r: WaitingReceipt, input: SortInput): { form: ExpenseForm; name: string } {
  const f = r.facts || {}, sent = r.receivedAt.slice(0, 10);
  const name = String(f.vendor || "").trim() || senderName(r.from) || "Unknown sender";
  const what = String(f.what || "").trim();
  const form = { ...blankExpense(input.base, isDay(sent) ? sent : input.today), ...receiptPatch(f, input.currencies), vendor: name, desc: what || (f.total ? r.subject.trim().slice(0, 120) : "") || name };
  form.cat = categoryFor(input.taxCenter, name, what, input.lines, String(f.kind || ""));
  return { form, name };
}

/** What a person should look at before this is added, or null. The first that applies. */
function doubt(r: WaitingReceipt, form: ExpenseForm, input: SortInput): Found["why"] {
  const f = r.facts || {}, total = Number(f.total) || 0, tax = Number(f.tax) || 0;
  const currency = String(f.currency || "").toUpperCase();
  const show = (n: number) => input.money(n, currency || input.base);
  const other = [r.orderTotal, r.said].map(Number).find((n) => n > 0 && cents(n) !== cents(total));
  if (other) return { title: "Two totals", text: `The email says ${show(other)}. The receipt says ${show(total)}, so we used that.` };
  if (tax > 0 && tax >= total) return { title: "The tax doesn’t add up", text: `It reads ${show(tax)} of tax in a total of ${show(total)}.` };
  if (currency && !input.currencies.includes(currency)) return { title: `Paid in ${currency}`, text: "Your books don’t keep that currency. Enter what left your account instead." };
  if (isDay(f.date) && (f.date > input.today || apart(f.date, input.today) > 366 * 7)) return { title: "Odd date", text: "The date on it looks wrong. Check it against the receipt." };
  if (closedMonthsOf(input.taxCenter).some((m) => m.id === form.date.slice(0, 7))) return { title: "A closed month", text: `${monthWords(form.date.slice(0, 7))} is closed. Open it again on Overview, or give this another date.` };
  if (input.claims && (currency || input.base) === "CAD" && tax > 0 && total >= 100 && f.taxNumber === "") return { title: "No tax number", text: "To get the tax back on $100 or more, the receipt needs the seller’s GST/HST number. Look for it, or ask them for a receipt that has it." };
  return null;
}

const OUT: Record<string, { title: string; text: string }> = {
  sender: { title: "From a sender you leave out", text: "You asked us to leave these out." },
  notice: { title: "Just a notice", text: "The receipt for it usually comes in an email of its own." },
  "no-amount": { title: "No amount in it", text: "Nothing in the email says what was paid." },
};

/** A file that came with the email and couldn't be kept, or null. */
function missedFile(r: WaitingReceipt): Found["why"] {
  const file = r.missed?.[0];
  if (!file) return null;
  const name = `“${file.name}”`, same = r.missed!.filter((f) => f.why === file.why).length - 1, also = same ? ` The same goes for ${same} more.` : "";
  if (file.why === "more") return same
    ? { title: "More than one receipt", text: `${name} and ${same} more came in the same email and weren’t kept. If they are other costs, send each on its own or add them in Expenses.` }
    : { title: "More than one receipt", text: `${name} came in the same email and wasn’t kept. If it is another cost, send it on its own or add it in Expenses.` };
  return file.why === "big"
    ? { title: "The file is too big", text: `${name} is over 5 MB, so we couldn’t keep it.${also} Send a smaller copy, or add the cost here and put the file on it in Expenses.` }
    : { title: "A file we can’t open", text: `We can’t open ${name}.${also} Send it again as a PDF or a JPG photo.` };
}

/** Every waiting email in its group, newest first. */
export function sortReceipts(input: SortInput): Found[] {
  const costs = input.lines.filter((l) => l.scope !== "auto" && l.amount > 0 && isDay(l.date));
  const byAmount = new Map<string, CostLine[]>();
  for (const l of costs) { const k = `${l.currency}:${cents(l.amount)}`; byAmount.set(k, [...(byAmount.get(k) || []), l]); }
  const used = new Set<string>(), seen = new Set<string>();
  return [...input.waiting].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).map((r): Found => {
    const { form, name } = formOf(r, input);
    const as = (group: FoundGroup, why: Found["why"] = null, line?: CostLine): Found => ({ r, group, form, name, why, ...(line ? { line } : {}) });
    const total = Number(r.facts?.total) || 0;
    if (r.drive && !total) return as("check", { title: "Too much in one email", text: "It was too big to open here. Send them again, fewer at a time." });
    const missed = r.skip === "sender" ? null : missedFile(r);
    if (missed && r.missed![0].why !== "more" && (r.skip || !r.facts || !total)) return as("check", missed);
    if (r.skip === "no-amount" && r.link) return as("check", { title: "Behind a link", text: "The email only links to its receipt. Open it to see the amount." });
    if (r.skip) return as("out", OUT[r.skip] || OUT["no-amount"]);
    if (!r.looksLike) return as("out", { title: "Not a receipt", text: "It reads like something else." });
    if (!r.facts) return as("check", { title: "Couldn’t be read", text: "Fill in what the receipt says." });
    if (!total) return as("check", r.link ? { title: "Behind a link", text: "The email only links to its receipt. Open it to see the amount." } : { title: "No total found", text: "Fill in what was paid." });

    // Two copies of one receipt count once, whether the first was new or found its cost. Without a number, two alike on one
    // day may be two buys, so the second still gets to look for a cost of its own first.
    // The currency on the receipt, not the form's: one the books don't keep has no cost to compare with, and goes to be checked.
    const paidIn = String(r.facts.currency || form.currency).toUpperCase();
    const number = refOf(form.ref), twin = `${normalizeRuleText(name)}|${paidIn}${cents(total)}|${number || form.date}`, again = seen.has(twin);
    // Its own cost is counted, but another receipt that came with it isn't: the owner still has to hear about that one.
    const besides = (where: string) => (missed && r.missed![0].why === "more" ? as("check", { title: missed.title, text: `The one shown is already ${where}, so don’t add it again. ${missed.text}` }) : null);
    const twice = () => besides("in this list") || as("out", { title: "The same receipt twice", text: "Another copy of it is in this list." });
    if (again && number) return twice();
    seen.add(twin);
    const same = (byAmount.get(`${paidIn}:${cents(total)}`) || []).filter((l) => !used.has(l.key));
    const near = (l: CostLine) => apart(l.date, form.date);
    const fits = (l: CostLine) => (refOf(form.ref) && refOf(l.ref) === refOf(form.ref) && near(l) <= 62) || (near(l) <= 5 && share(`${l.desc} ${l.vendor}`, `${name} ${r.facts?.what || ""}`));
    const line = same.filter(fits).sort((a, b) => Number(b.receipt === "missing") - Number(a.receipt === "missing") || near(a) - near(b))[0];
    if (line) {
      used.add(line.key);
      const bare = line.receipt === "missing" && line.scope === "business";
      return bare ? as(missed ? "check" : "match", missed, line) : besides("in your costs") || as("out", { title: "Already in your costs", text: line.itemTitle ? `It is kept with ${line.itemTitle}.` : "The same shop, amount and day." }, line);
    }
    if (again) return twice();
    const maybe = same.filter((l) => near(l) <= 3);
    if (maybe.length === 1) return as("check", { title: "Maybe already in your costs", text: `“${maybe[0].desc || maybe[0].vendor}” is the same amount, ${near(maybe[0]) < 1 ? "on the same day" : "a day or so apart"}.${missed ? ` ${missed.text}` : ""}` }, maybe[0]);
    // A file that wasn't kept never hides another reason to look, nor the other way round.
    const odd = doubt(r, form, input);
    const why = missed && odd ? { title: missed.title, text: `${missed.text} ${odd.text}` } : missed || odd;
    return as(why ? "check" : "new", why);
  });
}

export type Usual = { id: string; name: string; last: string };
/** Sellers that sent a cost about once a month at least three times running, and then nothing for over five weeks. */
export function usualMissing(lines: CostLine[], today: string, taxCenter: Row | null = null): Usual[] {
  const stopped = new Map((Array.isArray(taxCenter?.usualStopped) ? taxCenter!.usualStopped as Row[] : []).map((x) => [String(x?.id), String(x?.last)]));
  const by = new Map<string, CostLine[]>();
  for (const l of lines) { const k = normalizeRuleText(l.vendor); if (k && l.scope === "business" && isDay(l.date) && l.made !== "repeat") by.set(k, [...(by.get(k) || []), l]); }
  const out: Usual[] = [];
  for (const [id, group] of by) {
    const days = [...new Set(group.map((l) => l.date))].sort().reverse();
    if (days.length < 3 || days[0] > today) continue;
    const monthly = [0, 1].every((i) => { const gap = apart(days[i], days[i + 1]); return gap >= 24 && gap <= 37; });
    const quiet = apart(days[0], today);
    if (monthly && quiet > 37 && quiet <= 100 && stopped.get(id) !== days[0]) out.push({ id, name: group[0].vendor, last: days[0] });
  }
  return out.sort((a, b) => a.last.localeCompare(b.last)).slice(0, 3);
}

/** The owner says a usual one has stopped: not asked about again unless that seller sends another. */
export function stopUsual(tc: Row | null, u: Usual): Row {
  const list = (Array.isArray(tc?.usualStopped) ? tc!.usualStopped as Row[] : []).filter((x) => String(x?.id) !== u.id);
  return { ...(tc || {}), usualStopped: [...list, { id: u.id, last: u.last }] };
}

// ── The owner's own email ─────────────────────────────────────────────────────────────────────────────────────────

const LOOKS_LIKE = '(category:purchases OR subject:(receipt OR invoice OR bill OR statement OR "order confirmation" OR "payment confirmation" OR "payment received") OR (has:attachment filename:pdf (invoice OR receipt)))';
const slash = (day: string) => day.replace(/-/g, "/");
const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** The Gmail search for a stretch of days, both included. */
export const gmailSearch = (from: string, to: string) => `${LOOKS_LIKE} -from:me -subject:"received a new order" -in:trash -in:spam${isDay(from) ? ` after:${slash(from)}` : ""}${isDay(to) ? ` before:${slash(nextDay(to))}` : ""}`;
export const gmailLink = (query: string) => `https://mail.google.com/mail/#search/${encodeURIComponent(query)}`;
export const GMAIL_FORWARDING = "https://mail.google.com/mail/#settings/fwdandpop";
export const GMAIL_FILTERS = "https://mail.google.com/mail/#settings/filters";

/** The rule Gmail brings in under Filters › Import filters: new receipts are sent on to the shop's address by themselves. */
export function gmailRule(address: string): string {
  const x = (v: string) => v.replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" })[c]!);
  // A filter runs as mail arrives, before Gmail has sorted it, so it goes by the words and the attachment alone.
  const words = 'subject:(receipt OR invoice OR "order confirmation" OR "payment confirmation" OR "payment received") OR (has:attachment filename:pdf (invoice OR receipt))';
  const set = (name: string, value: string) => `\n    <apps:property name='${name}' value='${x(value)}'/>`;
  return `<?xml version='1.0' encoding='UTF-8'?>\n<feed xmlns='http://www.w3.org/2005/Atom' xmlns:apps='http://schemas.google.com/apps/2006'>\n  <title>Mail Filters</title>\n  <entry>\n    <category term='filter'></category>\n    <title>Mail Filter</title>\n    <content></content>${set("hasTheWord", words)}${set("doesNotHaveTheWord", 'from:me OR subject:"received a new order"')}${set("forwardTo", address)}\n  </entry>\n</feed>\n`;
}
