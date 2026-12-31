// Stockroom › Bookkeeping › Payments (v4 mockup): three tiles (paid out in the last 30 days, on its way, payment links
// waiting), the payouts table and Pay by QR and links. Read-only; figures from paymentsModel.ts. A payout row opens
// Reconcile payouts, where its orders are; the list's button opens QR codes.
import { useEffect, useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";
import { shopShortDay } from "../shopMoments";
import { FileText } from "lucide-react";
import { usePhotoFinder } from "../productPhotos";
import { BigFigure, Bars, Board, BoardTile, Photo, RowBar } from "../riso/board";
import { EmptyState, ErrorState, GhostButton, LoadingState, StatusBadge } from "../riso/components";
import { getOrdersCached, invalidateOrders } from "../ordersCache";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { stockroomApi, type StockroomRecords } from "./stockroomData";
import { moneyText } from "./stockists";
import { paymentsModel, type PayLink } from "./paymentsModel";
import "./stockroom.css";
import "./sales.css";
import "./boards.css";

const LINK_CHIP = { active: { label: "Active", tone: "success" }, unpaid: { label: "Unpaid", tone: "warning" }, paid: { label: "Paid", tone: "neutral" } } as const;

export function PaymentsView({ orders, records, onOpen, now = Date.now() }: { orders: Record<string, any>[]; records: StockroomRecords; onOpen?: NativePageProps["onOpen"]; now?: number }) {
  const m = useMemo(() => paymentsModel({ orders, records, now }), [orders, records, now]);
  const money = (cents: number) => fmt(cents / 100, m.currency);
  const photoOf = usePhotoFinder();
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const sent = m.payouts.filter((p) => p.date).slice(0, 10).reverse();
  const top = sent.reduce((best, p, i, all) => (p.netCents > all[best].netCents ? i : best), 0);
  const largest = Math.max(...m.payouts.map((p) => p.salesCents), 0);
  const day = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  return (
    <div className="rp-sr">
      <Board stack label="Card money">
        <BoardTile title="Paid into your bank" aside="Last 30 days" tone="mint">
          <BigFigure text={money(m.paidOut30Cents)} />
          <p className="rp-btile-note">{plural(m.paidOut30Count, "payout", "payouts")}</p>
          {sent.length > 1 && <Bars tone="ink" ends label="Your latest payouts" bars={sent.map((p, i) => ({ key: p.payoutId, value: Math.max(0, p.netCents), strong: i === top, tip: `${day(p.date)}: ${money(p.netCents)}`, axis: i === 0 || i === sent.length - 1 ? day(p.date) : undefined }))} />}
        </BoardTile>
        <BoardTile title="On its way" art="bank" tone={m.onWayCents ? "sky" : undefined}>
          <p className="rp-btile-big" data-size="money">{money(m.onWayCents)}</p>
          <p className="rp-btile-note">{m.waiting ? `${plural(m.waiting, "sale", "sales")} not in a payout yet` : m.onWayCount ? "On its way to your bank" : "Nothing on its way"}</p>
        </BoardTile>
        <BoardTile title="Payment links" art="link" tone={m.unpaidLinks ? "apricot" : undefined}>
          <p className="rp-btile-big" data-size={m.unpaidLinks ? "money" : "words"}>{m.unpaidLinks ? moneyText(m.unpaidOwed) : "All paid"}</p>
          <p className="rp-btile-note">{m.unpaidLinks ? `${plural(m.unpaidLinks, "link", "links")} still to be paid` : "Nothing waiting"}</p>
        </BoardTile>
      </Board>
      <section className="rp-listcard" aria-labelledby="pay-payouts">
        <div className="sb-listhead"><h2 id="pay-payouts">Payouts</h2></div>
        {m.payouts.length ? (
          <table className="rp-listtable">
            <caption className="rp-sr-only">Payouts, newest first</caption>
            <thead><tr><th scope="col">Date</th><th scope="col" className="rp-wide sb-split">Sales it covers</th><th scope="col">Status</th><th scope="col" className="rp-num">Paid to you</th></tr></thead>
            <tbody>
              {m.payouts.map((p) => (
                <tr key={p.payoutId} data-open={onOpen ? "" : undefined} onClick={onOpen ? () => onOpen("reconcile") : undefined}>
                  <td>{onOpen ? <button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); onOpen("reconcile"); }}>{p.date ? shopShortDay(p.date) : "On its way"}</button> : <span className="rp-row-name">{p.date ? shopShortDay(p.date) : "On its way"}</span>}</td>
                  <td className="rp-wide sb-split"><RowBar value={p.salesCents} max={largest} tone="mint" />
                    <span className="rp-row-sub">{money(p.salesCents)} sold, {money(p.feesCents)} in fees</span></td>
                  <td>{p.date ? <span className="rp-allgood">Paid out</span> : <StatusBadge glyph={false} tone="info">Pending</StatusBadge>}</td>
                  <td className="rp-num">{money(p.netCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState inline icon="🏦" title="No payouts yet" description="Card sales show here once they reach your bank." />}
      </section>
      <section className="rp-listcard" aria-labelledby="pay-links">
        <div className="sb-listhead"><h2 id="pay-links">Pay by QR and links</h2>{onOpen ? <GhostButton size="sm" onClick={() => onOpen("qrcodes")}>QR codes</GhostButton> : null}</div>
        {m.links.length ? (
          <table className="rp-listtable">
            <caption className="rp-sr-only">Payment links, unpaid first</caption>
            <tbody>
              {m.links.map((l: PayLink) => (
                <tr key={l.id}>
                  <td className="sb-pic">{l.id.startsWith("item-") ? <Photo src={photoOf({ id: l.id.slice(5), title: l.name })} name={l.name} size={44} /> : <span className="sb-jobpic" data-tone="lilac" style={{ width: 44, height: 44 }} aria-hidden="true"><FileText size={20} /></span>}</td>
                  <td><span className="rp-row-name">{l.name}</span><span className="rp-row-sub">{l.sub}</span></td>
                  <td><StatusBadge glyph={false} tone={LINK_CHIP[l.state].tone}>{LINK_CHIP[l.state].label}</StatusBadge></td>
                  <td className="rp-num rp-wide">{l.amount != null ? fmt(l.amount, l.code || m.currency) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState inline title="No pay links yet" description="Card payment links on your items and invoices show here." />}
      </section>
    </div>
  );
}

export function PaymentsPage({ onOpen, load = stockroomApi.load }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  const [orders, setOrders] = useState<Record<string, any>[] | "loading" | "failed">("loading");
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    setOrders("loading");
    getOrdersCached().then((o) => { if (alive) setOrders(o as Record<string, any>[]); }).catch(() => { if (alive) setOrders("failed"); });
    return () => { alive = false; };
  }, [round]);
  if (orders === "loading") return <LoadingState label="Reading your payouts…" />;
  if (orders === "failed") return <ErrorState title="Couldn't read your payouts" onRetry={() => { invalidateOrders(); setRound((n) => n + 1); }} />;
  return <RecordsGate load={load} what="your payments">{(records) => <PaymentsView orders={orders} records={records} onOpen={onOpen} />}</RecordsGate>;
}
