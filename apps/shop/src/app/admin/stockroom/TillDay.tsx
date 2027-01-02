// Sell in person › End of day: today's money, who sold it, how they paid, what sold, tips and the drawer count.
import { useMemo, useState } from "react";
import { ChevronDown, Moon, ShoppingBag } from "lucide-react";
import { fairDaySummary, registerSalesForDay } from "@stockroom/fair-mode.js";

import { dateFormat } from "../../../shared/dateFormats";
import { SHOP_CURRENCY } from "../moneySign";
import { Initials } from "../riso/board";
import { Dialog, EmptyState, PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { CashCount } from "./CashCount";
import type { StockroomRecords } from "./stockroomData";
import { ALL_METHODS, money, readTillDay, toCents, totalText, type TillDay } from "./till";
import { paidByDay, soldByDay } from "./tillCounter";
import { reconcileCashDrawer } from "./tillDrawer";

const tookMoney = (record: TillDay) => !!record.drawer?.movements.length || Object.values(record.tips).some((cents) => cents > 0);

/** Today's tips and, with a float set, the drawer count. */
function DrawerCount({ record }: { record: TillDay }) {
  const [counted, setCounted] = useState("");
  const tips = Object.entries(record.tips).filter(([, cents]) => cents > 0);
  const drawer = record.drawer;
  const amount = Number(counted);
  const result = drawer && counted.trim() !== "" && Number.isFinite(amount) && amount >= 0
    ? reconcileCashDrawer(drawer, { actualCashCents: toCents(amount), closedBy: "till", closedAt: new Date().toISOString() }) : null;
  const expected = drawer ? reconcileCashDrawer(drawer, { actualCashCents: 0, closedBy: "till", closedAt: "" }).expectedCashCents : 0;
  if (!tips.length && !drawer) return null;
  const show = (cents: number) => money(cents / 100, drawer?.currency || SHOP_CURRENCY);
  return (
    <div className="rp-till-day">
      {tips.length > 0 && <p className="rp-till-tips"><span>Tips (this device)</span><strong>{tips.map(([cur, cents]) => money(cents / 100, cur)).join(" + ")}</strong></p>}
      {drawer && (
        <>
          <h3>Cash drawer</h3>
          <CashCount label="Cash counted" value={counted} onChange={setCounted} currency={drawer.currency || SHOP_CURRENCY} />
          <div className="rp-till-change" data-tone={result ? (result.status === "balanced" ? "covered" : "short") : undefined} role="status" aria-live="polite">
            <span>Expected {show(expected)}{result ? ` · counted ${show(result.actualCashCents)}` : ""}</span>
            <strong>{!result ? "—" : result.status === "balanced" ? "Balanced" : `${show(Math.abs(result.varianceCents))} ${result.status}`}</strong>
          </div>
        </>
      )}
    </div>
  );
}

const totalsLine = (totals: Record<string, number>) => totalText(Object.entries(totals).map(([cur, amount]) => ({ cur, amount })));
const sumOf = (totals: Record<string, number>) => Object.values(totals).reduce((n, v) => n + v, 0);
const PAID_TONES: Record<string, string> = { Card: "mint", Cash: "apricot", "Store credit": "sky", "Gift card": "lilac" };
const paidName = (method: string) => (method === "Gift card" ? "Gift cards" : ALL_METHODS.find((m) => m.value === method)?.label || method);

export function EndOfDay({ open, onClose, records, states, day, fair, waiting }: {
  open: boolean; onClose: () => void; records: StockroomRecords; states: StockroomRecords["states"]; day: string; fair: string; waiting: number;
}) {
  const w = useShopWords();
  const sum = useMemo(() => {
    if (!open) return null;
    const books = records.books.map((b) => ({ id: b.id, title: b.title, currency: String(b.currency || ""), hist: (states[b.id]?.hist as unknown[]) || [] }));
    const left = Object.fromEntries(records.books.map((b) => { const n = Number(states[b.id]?.stock); return [b.id, Number.isFinite(n) ? n : null]; }));
    const sales = registerSalesForDay(books, day);
    return { ...fairDaySummary(sales, left), sellers: soldByDay(books, sales, day), paid: paidByDay(books, sales, day) };
  }, [open, records, states, day]);
  const best = Math.max(0, ...(sum?.sellers || []).map((s) => sumOf(s.totals)));
  const date = dateFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00`));
  return (
    <Dialog open={open} onClose={onClose} title="End of day" mark={{ icon: <Moon size={20} aria-hidden />, tone: "lilac" }} footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
      {sum && (sum.sales === 0
        // Till-only items never reach the stock history, so say nothing here if the drawer or tips show they sold.
        ? (tookMoney(readTillDay(day)) ? null : <EmptyState inline icon={<ShoppingBag size={20} />} title="Nothing sold today yet" description="What you sell at the till today adds up here." />)
        : <div className="rp-till-day">
          <div className="rp-till-dayhero">
            <span>{date}{fair ? ` · ${fair}` : ""}</span>
            <strong>{totalsLine(sum.totals)}</strong>
            <span>{sum.sales} {sum.sales === 1 ? "sale" : "sales"}, {w(`${sum.units} ${sum.units === 1 ? "copy" : "copies"}`)}</span>
          </div>
          {sum.sellers.length > 0 && (
            <>
              <h3>Who sold it</h3>
              <ul className="rp-till-race">
                {sum.sellers.map((s) => (
                  <li key={s.name}>
                    <Initials name={s.name || "?"} plain={!s.name} size={42} />
                    <div>
                      <p><strong>{s.name || "Nobody picked"}</strong><span>{s.sales} {s.sales === 1 ? "sale" : "sales"}</span><b>{totalsLine(s.totals)}</b></p>
                      <span className="rp-till-bar" aria-hidden="true"><i style={{ width: `${best ? Math.max(2, (sumOf(s.totals) / best) * 100) : 0}%` }} /></span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3>How they paid</h3>
          <ul className="rp-till-how">{sum.paid.map((m) => <li key={m.method} data-tone={PAID_TONES[m.method]}><span>{paidName(m.method)}</span><b>{totalsLine(m.totals)}</b></li>)}</ul>
          <details className="rp-till-items">
            <summary>{w("What sold, book by book")}<ChevronDown size={18} aria-hidden /></summary>
            <ul>{sum.titles.map((t) => <li key={t.bookId}><span>{t.title} × {t.units}{t.left != null ? ` · ${t.left} left` : ""}</span><span>{totalsLine(t.totals)}</span></li>)}</ul>
          </details>
        </div>)}
      {open && <DrawerCount record={readTillDay(day)} />}
      {waiting > 0 && <p className="rp-till-warn">{waiting} {waiting === 1 ? "sale is" : "sales are"} still waiting to upload and not counted here yet.</p>}
    </Dialog>
  );
}
