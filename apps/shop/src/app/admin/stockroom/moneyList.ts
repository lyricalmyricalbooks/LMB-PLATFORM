// Tax & Bookkeeping › Money in and out: the ledger as people read a statement. One entry per thing that happened: a day's
// sales on one channel are one line that opens to each sale; every cost, booking day and maker payment is its own. Pure.
import { roundCents as cents } from "@stockroom/money.js";
import { dateFormat } from "../../../shared/dateFormats";
import { channelLabel } from "./sales";
import type { StockroomRecords } from "./stockroomData";

type Row = Record<string, any>;
export type Dot = "mint" | "apricot" | "sky" | "lilac";
export type EntryItem = { key: string; title: string; note: string; amount: number; bookId?: string; voided?: boolean };
export type MoneyEntry = {
  key: string; day: string; way: "in" | "out" | "move"; title: string; note: string; cat: string; dot: Dot;
  /** In the shop's own currency, always above zero. */ amount: number;
  /** The money as it was paid, when that was another currency. */ orig?: { amount: number; code: string };
  /** Products to picture. */ pics: Array<{ id: string; title: string }>;
  /** What kind of line it is, for the icon when there is no product. */ source: string;
  /** More than one thing inside: it opens. */ items?: EntryItem[];
  /** The ledger's own line, for a cost that can be changed. */ row?: Row; voided?: boolean;
};

export type SaleLook = { titleOf: (bookId: string) => string; whoOf: (bookId: string) => string; channelOf: (bookId: string, itemId: string) => string };
/** Finds a sale's channel and a title's words, from the shop's own records. */
export function saleLook(records: Pick<StockroomRecords, "books" | "states">): SaleLook {
  const books = new Map((records.books as Row[]).map((b) => [String(b.id), b]));
  const channels = new Map<string, Map<string, string>>();
  const read = (bookId: string) => {
    let by = channels.get(bookId);
    if (!by) {
      by = new Map(((records.states as Record<string, Row>)[bookId]?.hist || []).map((h: Row): [string, string] => [String(h.sheetsId || h.id || h.num), h.gratuity && !h.webRefunded ? "Gift" : channelLabel(h.chan)]));
      channels.set(bookId, by!);
    }
    return by!;
  };
  return {
    titleOf: (id) => String(books.get(id)?.title || ""), whoOf: (id) => String(books.get(id)?.author || ""),
    channelOf: (bookId, itemId) => read(bookId).get(itemId) || "Website",
  };
}

const SALES: Record<string, [string, string]> = {
  Website: ["website sale", "website sales"], "In person": ["sale in person", "sales in person"], "Fairs and markets": ["fair sale", "fair sales"], Stockists: ["stockist sale", "stockist sales"],
};
const saleWords = (n: number, channel: string) => (SALES[channel] ? `${n} ${SALES[channel][n === 1 ? 0 : 1]}` : `${n} ${n === 1 ? "sale" : "sales"}, ${channel}`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const INCOME: Record<string, { one: string; many: string; cat: string; dot: Dot }> = {
  booking: { one: "booking", many: "bookings", cat: "Bookings", dot: "lilac" }, bookingTip: { one: "tip", many: "tips", cat: "Tips", dot: "mint" },
  gift: { one: "gift", many: "gifts", cat: "Gifts", dot: "mint" }, membership: { one: "membership payment", many: "membership payments", cat: "Memberships", dot: "sky" },
  ticket: { one: "ticket order", many: "ticket orders", cat: "Event tickets", dot: "sky" }, rental: { one: "rental payment", many: "rental payments", cat: "Rentals", dot: "lilac" },
};
const plain = (desc: string) => desc.replace(/ \((booking|membership|tickets|rental)\)$/i, "").replace(/^(?:Tip|Gift) \((.+)\)$/, "$1");
const base = (r: Row) => Number(r.baseAmount) || 0;
/** "Stoneware mug, Linen napkins and 7 more" */
export function namesWords(names: string[], shown = 2): string {
  const own = [...new Set(names.filter(Boolean))];
  if (own.length <= shown + 1 && own.length <= 3) return own.length > 1 ? `${own.slice(0, -1).join(", ")} and ${own.at(-1)}` : own[0] || "";
  return `${own.slice(0, shown).join(", ")} and ${own.length - shown} more`;
}

export function moneyEntries(rows: Row[], look: SaleLook, homeCode: string): MoneyEntry[] {
  const out: MoneyEntry[] = [];
  const groups = new Map<string, Row[]>();
  const put = (g: string, r: Row) => { const own = groups.get(g); if (own) own.push(r); else groups.set(g, [r]); };
  const single = (r: Row): Pick<MoneyEntry, "orig"> => (r.origCurrency && r.origCurrency !== homeCode && r.origAmount ? { orig: { amount: Number(r.origAmount), code: String(r.origCurrency) } } : {});
  rows.forEach((r, i) => {
    const day = String(r.date || "").slice(0, 10), source = String(r.sourceType || "");
    const key = `${source}:${r.sourceId || ""}:${r.itemId ?? i}:${i}`;
    if (source === "sale" || source === "shippingIncome") {
      const channel = look.channelOf(String(r.sourceId), String(r.saleKey ?? r.itemId).replace(source === "shippingIncome" ? /-shipping-income$/ : /$^/, ""));
      const g = `${day}|sale|${channel}`;
      put(g, r);
    } else if (INCOME[source] && r.refund) {
      // Money given back on a ticket or a rental: money out, on the day it went back.
      out.push({ key, day, way: "out", title: plain(String(r.desc || "Refund")), note: "Money given back", cat: INCOME[source].cat, dot: INCOME[source].dot, amount: -base(r), pics: [], source });
    } else if (INCOME[source]) {
      const g = `${day}|${source}`;
      put(g, r);
    } else if (source === "artistPayout") {
      const title = look.titleOf(String(r.sourceId)), who = look.whoOf(String(r.sourceId));
      out.push({ key, day, way: "out", title: who ? `Paid ${who}` : "Paid a maker", note: [title, r.ref && r.ref !== "Other" ? String(r.ref) : ""].filter(Boolean).join(", "), cat: "Makers", dot: "lilac", amount: base(r), pics: title ? [{ id: String(r.sourceId), title }] : [], source, ...single(r) });
    } else if (r.type === "Transfer") {
      out.push({ key, day, way: "move", title: String(r.desc || "Moved"), note: "", cat: "Moved", dot: "sky", amount: base(r), pics: [], source: "transfer", ...single(r) });
    } else {
      const title = source === "bookExpense" ? look.titleOf(String(r.sourceId)) : "";
      const desc = title ? String(r.desc || "").replace(` (${title})`, "") : String(r.desc || "");
      const kept = !!r.receipt || (Array.isArray(r.receiptFiles) && r.receiptFiles.length > 0);
      const note = [title, String(r.trip || ""), kept ? "receipt kept" : source === "businessExpense" && !r.receiptExempt ? "no receipt yet" : "", r.affectsCashFlow === false ? "no money moved" : ""].filter(Boolean).join(", ");
      out.push({ key, day, way: r.isIncome ? "in" : "out", title: desc || (r.isIncome ? "Money in" : "A cost"), note: capital(note), cat: String(r.cat || "No category"), dot: r.isIncome ? "mint" : /fair|event|exhibit/i.test(String(r.cat)) ? "sky" : "apricot",
        amount: base(r), pics: [], source: source || "cost", row: r, voided: !!r.voided, ...single(r) });
    }
  });
  for (const [g, list] of groups) {
    const [day, kind, channel = ""] = g.split("|");
    const real = list.filter((r) => !r.voided);
    const things = kind === "sale" ? real.filter((r) => r.sourceType === "sale") : real;
    // "Tip (Colour class)" reads as a tip, with what it was for under it; "Colour class (booking)" already says booking below.
    const aside = kind === "sale" ? null : /^(Tip|Gift) \((.+)\)$/.exec(String(things[0]?.desc || ""));
    const names = things.map((r) => (kind === "sale" ? look.titleOf(String(r.sourceId)) : plain(String(r.desc || ""))));
    const words = INCOME[kind], one = list.length === 1 || (things.length === 1 && list.every((r) => !r.voided));
    const title = !real.length ? "Voided sale" : one && kind === "sale" && names[0] ? names[0] : one && aside ? aside[1] : one && words && names[0] ? names[0] : words ? `${things.length} ${things.length === 1 ? words.one : words.many}` : things.length ? saleWords(things.length, channel) : "Postage customers paid";
    const num = (r: Row) => (r.ref ? `Order ${r.ref}` : "");
    const note = !real.length ? namesWords(list.map((r) => look.titleOf(String(r.sourceId)))) : one ? (kind === "sale" ? [capital(saleWords(1, channel).replace(/^1 /, "")), num(real[0])].filter(Boolean).join(", ").replace(", Order", ", order") : aside ? aside[2] : capital(words?.one || "")) : namesWords(names);
    const amount = cents(real.reduce((t, r) => t + base(r), 0));
    const fair = channel === "Fairs and markets";
    out.push({
      key: g, day, way: "in", title, note, cat: words?.cat || (fair ? "Fairs" : "Sales"), dot: words?.dot || (fair ? "sky" : "mint"), amount, source: kind, voided: !real.length,
      pics: kind === "sale" ? [...new Map((things.length ? things : list).map((r) => [String(r.sourceId), { id: String(r.sourceId), title: look.titleOf(String(r.sourceId)) }])).values()] : [],
      ...(list.length === 1 ? single(list[0]) : {
        items: list.map((r, i) => ({ key: `${g}:${i}`, title: r.sourceType === "shippingIncome" ? "Postage the customer paid" : kind === "sale" ? look.titleOf(String(r.sourceId)) || String(r.desc) : plain(String(r.desc || "")),
          note: [num(r), Number(r.qty) > 1 ? `${r.qty} sold` : "", r.voided ? "voided" : ""].filter(Boolean).join(", "), amount: base(r), ...(kind === "sale" ? { bookId: String(r.sourceId) } : {}), voided: !!r.voided })),
      }),
    });
  }
  const order = (e: MoneyEntry) => (e.way === "in" ? 0 : 1);
  return out.sort((a, b) => b.day.localeCompare(a.day) || order(a) - order(b) || b.amount - a.amount);
}

export type DayGroup<T> = { day: string; list: T[] };
export type MonthGroup<T> = { month: string; days: DayGroup<T>[] };
/** Entries under their month and day, newest first. A line with no day goes last, under "". */
export function byMonth<T extends { day: string }>(list: T[]): MonthGroup<T>[] {
  const months: MonthGroup<T>[] = [];
  for (const e of [...list].sort((a, b) => b.day.localeCompare(a.day))) {
    const month = e.day.slice(0, 7);
    let m = months.at(-1);
    if (!m || m.month !== month) months.push(m = { month, days: [] });
    let d = m.days.at(-1);
    if (!d || d.day !== e.day) m.days.push(d = { day: e.day, list: [] });
    d.list.push(e);
  }
  return months;
}
export const monthName = (month: string, year = false) => (/^\d{4}-\d{2}$/.test(month) ? dateFormat("en-US", { month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)) : "No date");
export const weekday = (day: string) => (day ? dateFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)) : "");
