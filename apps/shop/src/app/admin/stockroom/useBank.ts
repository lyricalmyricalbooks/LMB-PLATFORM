// Tax & Bookkeeping › Money in and out: the bank side of the page, and what each answer to "What is this?" does. A line is
// written into the books first and marked sorted second; every write carries an id fixed on the first try, so a retry after
// a lost connection never books anything twice.
import { useCallback, useEffect, useRef, useState } from "react";

import { withBillPaid, withCosts, withoutRefund, withRefund, type CostPart } from "./bankSort";
import { bankFeedApi, EMPTY_BANK_VIEW, type BankFeedApi, type BankLine, type BankMatch, type BankView, type MatchKind } from "./bankFeedApi";
import { withPayment } from "./salesTaxReturns";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { markInvoicePaid } from "./stockists";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { baseCurrencyOf } from "./taxExpense";
import { removeExpense } from "./taxLedger";
import { taxRatesApi } from "./taxRates";

type Row = Record<string, any>;
const TRY_AGAIN = "That didn't work just now. Try again in a minute.";
const plain = (error: unknown) => (error instanceof Error && error.message ? error.message : TRY_AGAIN);
/** What can be taken back in one press. A bill, an invoice or a tax return is changed on its own page. */
const CAN_UNDO: MatchKind[] = ["payout", "expense", "maker", "transfer", "personal", "own", "other", "skipped", "added", "refund"];
export const canUndo = (kind: string) => (CAN_UNDO as string[]).includes(kind);

export type BankDeps = { api?: BankFeedApi; save?: typeof saveTaxCenter; saveBook?: typeof stockroomWriteApi.saveBookState };
export type Bank = ReturnType<typeof useBank>;

export function useBank({ taxCenter, onTaxCenter, onState, api = bankFeedApi, save = saveTaxCenter, saveBook = stockroomWriteApi.saveBookState }: {
  taxCenter: Row | null; onTaxCenter?: (tc: Row) => void; onState?: (bookId: string, state: Record<string, unknown>) => void;
} & BankDeps) {
  const [view, setView] = useState<BankView | null>(null);
  const [note, setNote] = useState<SaveNote | null>(null);
  const [busy, setBusy] = useState("");
  /** The last answer, while it can still be taken back. */
  const [last, setLast] = useState<BankMatch[]>([]);
  const ids = useRef(new Map<string, number>());
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  /** One job at a time; its problem is shown in words, and `null` says it didn't finish. */
  const run = useCallback(async (what: string, call: () => Promise<BankView | null>, done?: string, undo: BankMatch[] = []): Promise<BankView | null> => {
    setBusy(what); setNote(null); setLast([]);
    try {
      const next = await call();
      if (!alive.current || !next) return next;
      setView(next);
      if (done) { setNote({ tone: "ok", text: done }); setLast(undo.filter((m) => canUndo(m.kind))); }
      return next;
    } catch (error) {
      if (alive.current) setNote({ tone: "error", text: plain(error) });
      return null;
    } finally { if (alive.current) setBusy(""); }
  }, []);

  // The first look: what the server holds, then (with a bank connected) a fresh collection.
  useEffect(() => {
    let stop = false;
    void (async () => {
      try {
        const first = await api.status();
        if (stop) return;
        setView(first);
        if (first.addOn.on && first.banks.length) { const fresh = await api.check().catch(() => null); if (fresh && !stop) setView(fresh); }
      } catch { if (!stop) setView(EMPTY_BANK_VIEW); }
    })();
    return () => { stop = true; };
  }, [api]);

  const idFor = (key: string) => {
    const id = ids.current.get(key) ?? Date.now() + Math.floor(Math.random() * 1000) + ids.current.size * 1000;
    ids.current.set(key, id);
    return id;
  };
  /** Changes the books; throws the save's own words when it was refused. */
  const book = async (mutate: (tc: Row | null) => Row) => {
    const saved = await save((tc) => mutate(tc), "Saved.");
    if (!saved.ok) throw new Error(saved.note.text);
    if (saved.taxCenter && alive.current) onTaxCenter?.(saved.taxCenter);
  };
  const ratesFor = (line: BankLine) => (line.currency === baseCurrencyOf(taxCenter) ? Promise.resolve(undefined) : taxRatesApi.expenseRatesFor([{ currency: line.currency, date: line.date }], taxCenter));
  const only = (lineId: string, kind: MatchKind, ref = ""): BankMatch[] => [{ lineId, kind, ref: ref.slice(0, 120) }];

  return {
    view, setView, note, setNote, busy, last, run, api, idFor, clearUndo: () => setLast([]),
    /** Lines tied to what is already there, or set aside: nothing in the books changes. */
    decide: (matches: BankMatch[], done: string) => run(matches.length > 1 && matches.some((m) => m.kind !== "transfer") ? "all" : `line:${matches[0]?.lineId}`, () => api.decide(matches), done, matches),
    addCosts: (line: BankLine, desc: string, parts: CostPart[], rule?: string) => {
      const kept = parts.filter((p) => p.cat && !p.cat.startsWith("Personal"));
      const matches = kept.length ? only(line.id, "added", kept.map((p) => p.id).join(",")) : only(line.id, "personal");
      return run(`line:${line.id}`, async () => {
        const rates = await ratesFor(line);
        if (kept.length) await book((tc) => withCosts(tc, line, desc, parts, { now: new Date(), rates, rule: rule ? { match: rule, id: `r${idFor(`rule:${line.id}`)}` } : undefined }));
        return api.decide(matches);
      }, kept.length > 1 ? `Added as ${kept.length} costs.` : kept.length ? `Added to ${kept[0].cat}.` : "Marked as personal.", matches);
    },
    payBill: (line: BankLine, billId: string) => {
      const expenseId = idFor(`bill:${line.id}`);
      return run(`line:${line.id}`, async () => {
        const rates = await ratesFor(line);
        await book((tc) => withBillPaid(tc, billId, { date: line.date, cents: Math.abs(line.cents), expenseId, now: new Date(), rates }));
        return api.decide(only(line.id, "bill", String(expenseId)));
      }, "The bill is paid and its cost is in your books.");
    },
    payInvoice: (line: BankLine, invoice: { id: string; ownerBookId: string }) => run(`line:${line.id}`, async () => {
      const saved = await saveBook(invoice.ownerBookId, markInvoicePaid(invoice.id, Date.parse(`${line.date}T12:00:00Z`), "Bank transfer") as any);
      if (saved.status !== "saved" && saved.status !== "unchanged") throw new Error(describeResult(saved).text);
      if ((saved as Row).state) onState?.(invoice.ownerBookId, (saved as Row).state);
      return api.decide(only(line.id, "invoice", invoice.id));
    }, "The invoice is marked paid."),
    payReturn: (line: BankLine, key: string, cents: number) => run(`line:${line.id}`, async () => {
      await book((tc) => withPayment(tc, key, cents, line.date, line.id));
      return api.decide(only(line.id, "taxReturn", key));
    }, cents < 0 ? "The refund is noted on the return." : "The payment is noted on the return."),
    refund: (line: BankLine, costId: string) => {
      const matches = only(line.id, "refund", costId);
      return run(`line:${line.id}`, async () => {
        await book((tc) => withRefund(tc, costId, { lineId: line.id, date: line.date, cents: line.cents }));
        return api.decide(matches);
      }, "The cost went down by the refund.", matches);
    },
    /** Puts lines back in the pile, and takes out of the books what sorting them put in. */
    undo: (matches: BankMatch[]) => run("undo", async () => {
      const gone = matches.filter((m) => m.kind === "added").flatMap((m) => m.ref.split(",")), refunds = matches.filter((m) => m.kind === "refund").map((m) => m.lineId);
      if (gone.length || refunds.length) await book((tc) => refunds.reduce<Row>((acc, id) => withoutRefund(acc, id), gone.reduce<Row>((acc, id) => removeExpense(acc, id), tc || {})));
      // A line sorted again gets new ids: the old costs are gone for good.
      for (const m of matches) for (const key of ids.current.keys()) if (key.includes(m.lineId)) ids.current.delete(key);
      return api.undecide(matches.map((m) => m.lineId));
    }, matches.length === 1 ? "Back in the pile." : `${matches.length} lines are back in the pile.`),
  };
}
