// Tax & Bookkeeping › Overview › Needs you (plan v3, 5 December 2026; its own name, not needsYou.ts, because Windows reads NeedsYou.tsx and needsYou.ts as one file): one list of everything that waits for the owner,
// gathered from the cards that already find it (bank lines, costs that may be missing, receipts, noted costs, bills,
// category checks). Pure: the card in NeedsYou.tsx draws it and does each row's one action.
import type { BankLine } from "./bankFeedApi";
import type { ExpenseLine } from "./moneyReports";
import type { MoneyDueRow } from "./moneyDue";

type Row = Record<string, any>;
export type NeedKind = "bank" | "receipt" | "cost" | "bill" | "tax";
export type Need = {
  id: string; kind: NeedKind; title: string; detail: string;
  /** Signed in the shop's currency: above 0 money in, below 0 money out; null when there is no amount. */ amount: number | null;
  currency: string;
  /** What the row carries for its action. */ ref: Row;
};

export const NEED_TAGS: Array<{ id: NeedKind; label: string }> = [
  { id: "bank", label: "Bank lines" }, { id: "receipt", label: "Receipts" }, { id: "cost", label: "Costs" },
  { id: "bill", label: "Bills" }, { id: "tax", label: "Tax" },
];

const day = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-CA", { day: "numeric", month: "short" });
};
const join = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" · ");

export function needsYouItems(input: {
  bank: BankLine[]; receipts: ExpenseLine[]; gaps: Array<{ id: string; title: string; category: string; detail: string; estimate: number | null }>;
  checks: Array<Row>; noted: Array<{ item: Row; due: { state: string; label: string } }>; bills: MoneyDueRow[]; currency: string;
}): Need[] {
  const cur = input.currency;
  const out: Need[] = [];
  // Bills that are late come first: they cost money if they wait.
  for (const b of input.bills.filter((x) => x.direction === "out")) out.push({ id: `bill:${b.id}`, kind: "bill", title: b.who || "A bill",
    detail: join(b.ref && `Bill ${b.ref}`, b.dueDate ? `${b.late ? "Was due" : "Due"} ${day(b.dueDate)}` : "No due date"), amount: -Math.abs(b.amount), currency: b.code || cur, ref: { ...b } });
  for (const l of input.bank.filter((x) => !x.pending)) out.push({ id: `bank:${l.id}`, kind: "bank", title: l.name || "Bank line",
    detail: join(day(l.date), l.account), amount: l.cents / 100, currency: l.currency || cur, ref: { ...l } });
  for (const r of input.receipts) out.push({ id: `receipt:${r.key}`, kind: "receipt", title: r.desc || "An expense",
    detail: join(day(r.date), r.cat, "no receipt yet"), amount: -Math.abs(r.baseAmount ?? r.amount), currency: r.baseAmount != null ? cur : r.currency, ref: { ...r } });
  for (const n of input.noted) out.push({ id: `noted:${n.item.id}`, kind: "cost", title: n.item.desc || "A cost you noted",
    detail: join(n.item.cat, n.due.label), amount: n.item.estAmount ? -Math.abs(Number(n.item.estAmount)) : null, currency: n.item.currency || cur, ref: { ...n.item, noted: true } });
  for (const g of input.gaps) out.push({ id: `gap:${g.id}`, kind: "cost", title: g.title, detail: join(g.category, g.estimate != null && "about this much"),
    amount: g.estimate != null ? -Math.abs(g.estimate) : null, currency: cur, ref: { ...g, gap: true } });
  for (const c of input.checks) out.push({ id: `tax:${c.id}`, kind: "tax", title: c.title, detail: join(c.currentCategory && `Filed under ${c.currentCategory}`, c.canMove && c.suggestedCategory && `maybe ${c.suggestedCategory}`),
    amount: c.amount != null ? -Math.abs(Number(c.amount)) : null, currency: cur, ref: { ...c } });
  return out;
}

/** "Bank lines 7": the tags that have something, in a fixed order. */
export function needTags(items: Need[]): Array<{ id: NeedKind; label: string; count: number }> {
  return NEED_TAGS.map((t) => ({ ...t, count: items.filter((i) => i.kind === t.id).length })).filter((t) => t.count > 0);
}

/** Questions for the bookkeeper (Ask my bookkeeper on a row): kept on the Tax centre record, newest first, one per row. */
export function withBookkeeperQuestion(tc: Row | null, need: Pick<Need, "id" | "title" | "detail">, at: string): Row {
  const list: Row[] = Array.isArray(tc?.bookkeeperQuestions) ? tc!.bookkeeperQuestions : [];
  if (list.some((q) => q.id === need.id && !q.answered)) return { ...(tc || {}) };
  return { ...(tc || {}), bookkeeperQuestions: [{ id: need.id, title: need.title, detail: need.detail, askedAt: at }, ...list].slice(0, 200) };
}
export const askedIds = (tc: Row | null): Set<string> =>
  new Set((Array.isArray(tc?.bookkeeperQuestions) ? tc!.bookkeeperQuestions : []).filter((q: Row) => !q.answered).map((q: Row) => String(q.id)));
