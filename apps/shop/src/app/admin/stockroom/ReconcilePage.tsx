// Bookkeeping › Transactions' payouts (ReconcileView, drawn on TaxCenterPage.tsx): two tiles (payouts matched, payouts that
// need a look) and one table of payouts with their sales, fees and a Matched chip. Read-only, from the shop's orders
// (reconcileModel.ts); a row opens the orders in that payout.
import { useMemo, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";
import { DataTable, Drawer, EmptyState, GhostButton, SectionCard, StatusBadge, type Column } from "../riso/components";
import { payoutChip, reconcileModel, type PayoutRow } from "./reconcileModel";
import "./stockroom.css";
import "./sales.css";

const when = (p: PayoutRow) => (p.date ? fmtD(p.date) : "On its way");

export function ReconcileView({ orders, variant = "table" }: {
  orders: Record<string, any>[] | "loading" | "failed";
  /** "list": Bookkeeping › Transactions' "Payouts matched to sales" card (mockup, 5 December 2026): the newest payouts
   * as short rows with a Matched or Waiting pill and "n of m matched" in the head. */
  variant?: "table" | "list";
}) {
  if (!Array.isArray(orders)) {
    return variant === "list"
      ? <SectionCard title="Payouts matched to sales" collapsible={false}><p className="rp-money-note" role={orders === "failed" ? "alert" : "status"}>{orders === "loading" ? "Reading your payouts…" : "Couldn't read your payouts. Open the page again in a minute."}</p></SectionCard>
      : <p className="rp-money-note" role="status">{orders === "loading" ? "Reading your payouts…" : "Couldn't read your payouts."}</p>;
  }
  return <PayoutsOf orders={orders} variant={variant} />;
}

const LIST_SHOWN = 5;

function PayoutsOf({ orders, variant }: { orders: Record<string, any>[]; variant: "table" | "list" }) {
  const m = useMemo(() => reconcileModel(orders), [orders]);
  const money = (cents: number) => fmt(cents / 100, m.currency);
  const [open, setOpen] = useState<PayoutRow | null>(null);
  const columns: Column<PayoutRow>[] = [
    { key: "payout", header: "Payout", lead: true, render: (p) => <button type="button" className="rp-sr-open" onClick={() => setOpen(p)}>{when(p)}</button> },
    { key: "sales", header: "Sales", phone: "end", numeric: true, render: (p) => money(p.salesCents) },
    { key: "fees", header: "Fees", numeric: true, render: (p) => money(p.feesCents) },
    { key: "chip", header: "Status", render: (p) => { const c = payoutChip(p); return <StatusBadge glyph={false} tone={c.tone}>{c.label}</StatusBadge>; } },
  ];
  const short = m.needsLookCents;
  const [all, setAll] = useState(false);
  const drawer = (
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `Payout, ${when(open)}` : "Payout"}
        description={open ? `${money(open.netCents)} to your bank` : undefined}>
        {open && (
          <ul className="rp-sr-lines">
            {open.orders.map((o) => (
              <li key={o.id}>
                <span>Order {o.num}</span>
                <span className="rp-sr-line-meta">{money(o.salesCents)} less {money(o.feesCents)} fee{o.differenceCents ? ` · ${money(Math.abs(o.differenceCents))} ${o.differenceCents > 0 ? "refunded" : "extra"}` : ""}</span>
                <span className="rp-sr-line-amount">{money(o.netCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
  );
  if (variant === "list") {
    const rows = all ? m.payouts : m.payouts.slice(0, LIST_SHOWN);
    return (
      <SectionCard title="Payouts matched to sales" collapsible={false}
        actions={m.payouts.length ? <span className="rp-pay-count" data-all={m.matched === m.payouts.length || undefined}>{m.matched} of {m.payouts.length} matched</span> : undefined}>
        {m.payouts.length ? (
          <ul className="rp-pay-list">
            {rows.map((p) => {
              const c = payoutChip(p);
              return (
                <li key={p.payoutId}>
                  <button type="button" className="rp-pay-row" onClick={() => setOpen(p)}>
                    <span className="rp-wait-main"><strong>{p.date ? `Card payout · ${fmtD(p.date)}` : "Card sales on their way"}</strong>
                      <span className="rp-money-sub">{p.orders.length} {p.orders.length === 1 ? "order" : "orders"} · fees {money(p.feesCents)}</span></span>
                    <span className="rp-pay-amount">{money(p.netCents)}</span>
                    {p.date && c.tone === "success" ? <span className="rp-allgood">{c.label}</span> : <span className="rp-rc-tag" data-tone="apricot">{!p.date ? "Waiting" : c.label}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState inline title="No payouts yet" description="Card sales show here once they reach your bank." />}
        {m.payouts.length > LIST_SHOWN && <GhostButton size="sm" onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${m.payouts.length}`}</GhostButton>}
        {drawer}
      </SectionCard>
    );
  }
  return (
    <div className="rp-sr">
      <div className="rp-tiles">
        <div className="rp-tile" data-tone="mint">
          <span className="rp-tile-label">Payouts matched</span>
          <span className="rp-tile-value">{m.payouts.length ? `${m.matched} of ${m.payouts.length}` : "–"}</span>
          {m.waiting ? <span className="rp-tile-sub">{m.waiting} {m.waiting === 1 ? "sale" : "sales"} not paid out yet</span> : null}
        </div>
        <div className="rp-tile" data-tone="apricot">
          <span className="rp-tile-label">Needs a look</span>
          <span className="rp-tile-value">{m.needsLook}</span>
          {m.needsLook ? <span className="rp-tile-sub">{short > 0 ? `${money(short)} refund` : `${money(Math.abs(short))} to check`}</span> : null}
        </div>
      </div>
      <DataTable caption="Payouts" columns={columns} rows={m.payouts} rowKey={(p) => p.payoutId} stackOnPhone onRowClick={setOpen}
        empty={<EmptyState inline icon="🏦" title="No payouts yet" description="Card sales show here once they reach your bank." />} />
      {drawer}
    </div>
  );
}
