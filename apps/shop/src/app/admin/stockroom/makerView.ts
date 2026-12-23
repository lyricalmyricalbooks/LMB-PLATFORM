// A maker's private page (improvements plan, item 27): what one author or maker has sold this year, what the shop owes
// them and what it has paid. The one source of its figures, worked out by the stockroom's own settle-up rules: the admin
// reads it here and the server from functions/makerRules.js, bundled from this file by scripts/build-maker-rules.mjs
// (run it after changing this file or those rules). Nothing about buyers, costs or other makers is ever in the answer.
import { planArtistSettlement } from "@stockroom/artist-settlement.js";
import { calcArtistEarnings } from "@stockroom/earnings.js";
import { assembleParts, stitchState } from "@stockroom/merge-state.js";
import { getBookCurrencyCode, roundCents } from "@stockroom/money.js";

type Row = Record<string, any>;
export type MakerMoney = { currency: string; amount: number };
export type MakerTitle = { title: string; copies: number; earned: number; currency: string; cover: string };
export type MakerView = {
  year: number;
  copies: number;
  /** Copies sold each month, January first. */
  months: number[];
  titles: MakerTitle[];
  /** What the shop owes, per currency; a minus means the maker owes the shop. */
  owed: MakerMoney[];
  /** This year's payments, newest first. */
  paid: (MakerMoney & { date: string })[];
  /** The records need the shop's look (or some didn't load), so what is owed is left out. */
  checking: boolean;
};

/** How a maker's name is matched: letters and numbers only, so a stray space or capital makes no second maker. */
export const makerKey = (name: unknown): string => String(name ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const list = (v: unknown): Row[] => (Array.isArray(v) ? v : []);
const sharesMoney = (book: Row) => list(book.profitTiers).length > 0;
/** A copy sold, by the settle-up's own test. */
const isSale = (h: Row) => !h.voided && !h.gratuity && h.qty > 0 && h.price > 0;
const byDay = (rows: Row[], until: string) => rows.filter((r) => String(r.date || "") < until);
const httpsOnly = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "");

/** Every maker with a share set, by name. */
export function makersOf(books: Row[]): { key: string; name: string; titles: string[] }[] {
  const out = new Map<string, { key: string; name: string; titles: string[] }>();
  for (const book of books) {
    const key = makerKey(book.author);
    if (!key || !sharesMoney(book)) continue;
    const maker = out.get(key) || { key, name: String(book.author).trim().replace(/\s+/g, " "), titles: [] };
    maker.titles.push(String(book.title || book.id));
    out.set(key, maker);
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The maker's own books, out of the whole catalogue. */
export const booksOf = (books: Row[], key: string): Row[] => books.filter((b) => key && makerKey(b.author) === key && sharesMoney(b));

/** `today` is the shop's own day (YYYY-MM-DD); `missing` names books whose records didn't load. */
export function makerView(books: Row[], states: Record<string, Row>, { today, currency, missing = [] }: { today: string; currency: string; missing?: string[] }): MakerView {
  const year = Number(today.slice(0, 4));
  const from = `${year}-01-01`;
  const until = `${year + 1}-01-01`;
  const months = Array<number>(12).fill(0);
  const titles: MakerTitle[] = [];
  const owed = new Map<string, number>();
  const paid: MakerView["paid"] = [];
  let checking = missing.length > 0;
  for (const raw of books) {
    const book = raw.currency ? raw : { ...raw, currency };
    const state: Row = { hist: [], ...states[book.id] };
    const code = getBookCurrencyCode(book);
    const hist = list(state.hist);
    // The share can change once a book has earned enough, so a year's earnings are the running total's growth.
    const earnedBy = (day: string) => {
      const earned = calcArtistEarnings(book, { hist: byDay(hist, day) });
      return (typeof earned === "object" && earned?.totalArtistEarned) || 0;
    };
    let copies = 0;
    for (const h of hist) {
      const day = String(h.date || "");
      if (!isSale(h) || day < from || day >= until) continue;
      copies += Number(h.qty);
      const month = Number(day.slice(5, 7)) - 1;
      if (month >= 0 && month < 12) months[month] += Number(h.qty);
    }
    titles.push({ title: String(book.title || "Untitled"), copies, earned: roundCents(earnedBy(until) - earnedBy(from)), currency: code, cover: httpsOnly(book.coverUrl) });
    for (const p of list(state.artistPayouts)) {
      const day = String(p.date || "");
      if (p.voided || day < from || day >= until) continue;
      const balance = p.settlement?.balance;
      const amount = roundCents(Number(balance ? (balance.direction === "to-artist" ? balance.amount : 0) : p.amount) || 0);
      if (amount > 0) paid.push({ date: day, amount, currency: code });
    }
    const plan = planArtistSettlement(book, state);
    if (!plan || plan.error) { checking = true; continue; }
    const amount = plan.balance.direction === "to-artist" ? plan.balance.amount : plan.balance.direction === "to-publisher" ? -plan.balance.amount : 0;
    owed.set(code, roundCents((owed.get(code) || 0) + amount));
  }
  titles.sort((a, b) => b.copies - a.copies || a.title.localeCompare(b.title));
  paid.sort((a, b) => b.date.localeCompare(a.date));
  return {
    year, copies: titles.reduce((n, t) => n + t.copies, 0), months, titles, paid, checking,
    owed: checking ? [] : [...owed].map(([c, amount]) => ({ currency: c, amount })),
  };
}

/** One book's records from the stockroom's saved parts, or null when none are saved. */
export function stateFromParts(raw: Record<string, unknown>): Row | null {
  const { parts, present } = assembleParts(raw);
  return present.length ? (stitchState(parts) as Row) : null;
}

// The stockist's page uses the same bundle on the server (functions/stockistPages.js).
export { countShelf, shelfOf, stockistKey } from "./stockistShelf";
