// Tax & Bookkeeping › closed months (round two, step 2, 24 December 2026). Closing a month locks its money: the write
// layer (stockroomWrite.ts) refuses any save from a page that would add, remove or change a sale, a cost, a maker's
// payment or a drive dated in it, whichever page asks. Receipts, notes and words can still be added. Opening it again is
// one yes or no, and both are noted with who did it. Pure; nothing here saves.
//
// Kept in the Tax centre: `closedMonths` [{ id: "2026-11", at, by, in, out }] (what it added up to, so a change that came
// in another way can be shown) and `monthLog` [{ id, month, did, at, by }]. Both are lists with ids, so two devices merge.
//
// Three writers pass `evenClosed`, because refusing them would lose something real: paid website orders arriving, the
// day's exchange rates being filled in, and putting a backup back. The month then says what changed since it was closed.
type Row = Record<string, any>;
export type ClosedMonth = { id: string; at: string; by: string; in: number; out: number };
export type MonthNote = { id: string; month: string; did: "closed" | "opened"; at: string; by: string };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-11" -> "November 2026". */
export const monthWords = (key: string) => `${LONG[Number(key.slice(5, 7)) - 1] || key} ${key.slice(0, 4)}`.trim();

const listOf = (tc: Row | null | undefined, key: string): Row[] => (Array.isArray(tc?.[key]) ? tc![key].filter((x: unknown) => x && typeof x === "object") : []);
export const closedMonthsOf = (tc: Row | null | undefined): ClosedMonth[] =>
  listOf(tc, "closedMonths").filter((m) => MONTH.test(String(m.id))) as ClosedMonth[];
/** Who closed or opened a month, newest first. */
export const monthNotes = (tc: Row | null | undefined, month: string): MonthNote[] =>
  (listOf(tc, "monthLog").filter((n) => n.month === month) as MonthNote[]).sort((a, b) => b.at.localeCompare(a.at));

const noted = (tc: Row | null, month: string, did: MonthNote["did"], by: string, now: Date) =>
  [...listOf(tc, "monthLog"), { id: `${month}-${did}-${now.getTime()}`, month, did, at: now.toISOString(), by }];

/** The Tax centre with a month closed. A month that isn't over, or is closed already, is left as it is. */
export function closeMonth(tc: Row | null, month: string, figures: { in: number; out: number }, by: string, now: Date, today: string): Row {
  if (!MONTH.test(month) || month >= today.slice(0, 7) || closedMonthsOf(tc).some((m) => m.id === month)) return tc || {};
  return { ...(tc || {}), closedMonths: [...listOf(tc, "closedMonths"), { id: month, at: now.toISOString(), by, in: figures.in, out: figures.out }], monthLog: noted(tc, month, "closed", by, now) };
}
export function openMonth(tc: Row | null, month: string, by: string, now: Date): Row {
  if (!closedMonthsOf(tc).some((m) => m.id === month)) return tc || {};
  return { ...(tc || {}), closedMonths: listOf(tc, "closedMonths").filter((m) => m.id !== month), monthLog: noted(tc, month, "opened", by, now) };
}

// ── What counts as changing a month ──────────────────────────────────────────────────────────────────────────────────

// Per list, the fields its figures come from (the ledger's own, @stockroom/tax-ledger.js; drives: mileage.ts). Words, notes,
// receipts, links and worked-out values are left out, so tidying a closed month still works.
const MONEY_FIELDS: Record<string, string[]> = {
  hist: ["date", "qty", "price", "unitPrice", "cur", "voided", "artistPending", "gratuity", "chan", "shippingPaid", "shippingCurrency"],
  expenses: ["date", "amount", "currency", "origAmount", "origCurrency", "cat", "voided"],
  artistPayouts: ["date", "amount", "voided"],
  businessExpenses: ["date", "amount", "currency", "origAmount", "origCurrency", "cat", "voided", "affectsCashFlow", "amountUnknown"],
  drives: ["date", "distance", "unit", "roundTrip", "voided"],
};
const print = (row: Row, fields: string[]) => fields.map((f) => { const v = row[f]; return v === undefined || v === null || v === false || v === "" ? "" : String(v); }).join("|");

/** The months whose money differs between two versions of a book's records or of the Tax centre, oldest first. */
export function changedMonths(before: Row | null | undefined, after: Row | null | undefined): string[] {
  const months = new Set<string>();
  for (const [list, fields] of Object.entries(MONEY_FIELDS)) {
    const a = listOf(before, list), b = listOf(after, list);
    if (!a.length && !b.length) continue;
    const count = new Map<string, { n: number; month: string }>();
    const add = (rows: Row[], by: number) => {
      for (const r of rows) {
        const month = String(r.date || "").slice(0, 7);
        if (!MONTH.test(month)) continue;
        const key = print(r, fields), was = count.get(key);
        if (was) was.n += by; else count.set(key, { n: by, month });
      }
    };
    add(a, -1); add(b, 1);
    for (const { n, month } of count.values()) if (n) months.add(month);
  }
  return [...months].sort();
}

/** Why a save can't go through: it would change a month closed both before and after it. "" when it can. */
export function closedRefusal(changed: string[], closed: string[]): string {
  const hit = changed.filter((m) => closed.includes(m));
  if (!hit.length) return "";
  const names = hit.length > 3 ? `${hit.length} closed months` : hit.map(monthWords).join(" and ");
  return hit.length === 1
    ? `${names} is closed, so its sales and costs can't change. Open it again under Tax & Bookkeeping, then try once more. Nothing was changed.`
    : `This would change ${names}, which ${hit.length > 3 ? "can't change" : "are closed"}. Open them again under Tax & Bookkeeping, then try once more. Nothing was changed.`;
}
