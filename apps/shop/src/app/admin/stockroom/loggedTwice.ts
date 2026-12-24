// Tax & Bookkeeping › Expenses › Logged twice? (round two, 24 December 2026): two costs that look like the same one, and a
// printing or making cost that is on the product and in the costs as well. The owner removes one (its receipt moves to the
// one that stays) or says both are right, which is kept in the Tax centre's `bothRight` so the pair is never asked about again.
import { getBookCurrencyCode } from "@stockroom/money.js";
import type { CostLine } from "./costLines";
import { receiptsOf } from "./taxLedger";

type Row = Record<string, any>;
export type Twin = { id: string; kind: "pair" | "making"; /** The one that stays (a pair) and the one Remove takes out. */ keep: CostLine | null; drop: CostLine; /** The product, when its own cost to make is the other one. */ title: string };

const DAYS = 3;
const words = (l: CostLine) => new Set(`${l.desc} ${l.vendor}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((x) => x.length >= 4 && !/^\d+$/.test(x)));
const plain = (l: CostLine) => l.desc.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const apart = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000;
const shares = (a: CostLine, b: CostLine) => { const x = words(a); return [...words(b)].some((w) => x.has(w)); };
const pairId = (a: string, b: string) => [a, b].sort().join("~");

/** Two lines for the same money, by eye: same amount, within three days, the same words (or the same invoice number within two months). */
function same(a: CostLine, b: CostLine): boolean {
  if (a.scope === "auto" || b.scope === "auto" || (a.made && b.made)) return false;
  const gap = apart(a.date, b.date);
  if (a.ref && b.ref) return a.ref.trim().toLowerCase() === b.ref.trim().toLowerCase() && gap <= 62;
  return gap <= DAYS && (plain(a) === plain(b) || shares(a, b));
}

const MAKING = /print|production|material|manufactur|making/i;
export function loggedTwice(lines: CostLine[], taxCenter: Row | null, books: Row[]): Twin[] {
  const right = new Set((Array.isArray(taxCenter?.bothRight) ? taxCenter!.bothRight : []).map((r: Row) => String(r?.id)));
  const groups = new Map<string, CostLine[]>();
  for (const l of lines) {
    if (!(l.amount > 0) || !l.date || !l.id) continue;
    const k = `${l.currency}:${l.amount.toFixed(2)}`, g = groups.get(k);
    if (g) g.push(l); else groups.set(k, [l]);
  }
  const out: Twin[] = [];
  const taken = new Set<string>();
  for (const group of groups.values()) for (let i = 0; i < group.length; i += 1) for (let j = i + 1; j < group.length; j += 1) {
    const a = group[i], b = group[j], id = pairId(a.key, b.key);
    if (taken.has(a.key) || taken.has(b.key) || right.has(id) || !same(a, b)) continue;
    // Only a cost of the shop's own can be taken out here. Of two, the later one goes, unless only it has a receipt.
    const can = [a, b].filter((l) => l.scope === "business").sort((x, y) => Number(x.receipts.length > 0) - Number(y.receipts.length > 0) || y.date.localeCompare(x.date));
    const drop = can[0], keep = drop === a ? b : a;
    if (!drop || (keep.scope !== "business" && drop.receipts.length > 0)) continue;
    taken.add(a.key); taken.add(b.key);
    out.push({ id, kind: "pair", keep, drop, title: "" });
  }
  for (const book of books) {
    const cost = Number(book?.productionCost) || 0;
    if (!(cost > 0)) continue;
    const drop = (groups.get(`${getBookCurrencyCode(book)}:${cost.toFixed(2)}`) || []).find((l) => l.scope === "business" && !l.big && MAKING.test(l.cat) && !taken.has(l.key) && !right.has(pairId(`cost:${book.id}`, l.key)));
    if (!drop) continue;
    taken.add(drop.key);
    out.push({ id: pairId(`cost:${book.id}`, drop.key), kind: "making", keep: null, drop, title: String(book.title || "This product") });
  }
  return out.sort((a, b) => b.drop.date.localeCompare(a.drop.date));
}

export const bothRight = (tc: Row | null, id: string, at: string): Row => {
  const list: Row[] = Array.isArray(tc?.bothRight) ? tc!.bothRight : [];
  return list.some((r) => r?.id === id) ? tc || {} : { ...(tc || {}), bothRight: [...list, { id, at }] };
};

const listOf = (tc: Row | null): Row[] => (Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : []);
/** The Tax centre without the second one; its receipts, sales tax and supplier move to the one that stays. */
export function removeTwin(tc: Row | null, twin: Twin): Row {
  const list = listOf(tc), gone = list.find((e) => String(e?.id) === twin.drop.id);
  if (!gone) return tc || {};
  const files = receiptsOf(gone);
  return { ...(tc || {}), businessExpenses: list.filter((e) => e !== gone).map((e) => {
    if (twin.keep?.scope !== "business" || String(e?.id) !== twin.keep.id) return e;
    const all = [...new Set([...receiptsOf(e), ...files])];
    return { ...e, ...(all.length ? { receipt: e.receipt || all[0], receiptFiles: all } : {}), ...(!e.taxPaid && gone.taxPaid ? { taxPaid: gone.taxPaid } : {}), ...(!e.vendor && gone.vendor ? { vendor: gone.vendor } : {}) };
  }) };
}
/** Undo: both rows as they were before. */
export function putBack(tc: Row | null, before: Row[]): Row {
  const list = listOf(tc), old = new Map(before.map((e) => [String(e.id), e]));
  const kept = list.map((e) => old.get(String(e?.id)) || e), here = new Set(kept.map((e) => String(e?.id)));
  return { ...(tc || {}), businessExpenses: [...before.filter((e) => !here.has(String(e.id))), ...kept] };
}
export const rowsOf = (tc: Row | null, twin: Twin): Row[] => listOf(tc).filter((e) => [twin.drop.id, twin.keep?.scope === "business" ? twin.keep.id : ""].includes(String(e?.id)));
