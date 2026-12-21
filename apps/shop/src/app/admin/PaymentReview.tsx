import { useMemo, useState } from "react";
import { disputeOpen } from "./fulfillment";
import { giftCardConflictOpen } from "./orderLines";
import { awaitingWebhook } from "./ordersDesk";
import { orderMoney } from "./orderListHelpers";
import { gridOrders } from "./shipStation";
import type { CatalogSearchIndex } from "./orderSearch";
import { SearchField, SelectField, SecondaryButton } from "./riso/components";

const reasons = {
  duplicate: ["Multiple payments recorded", "Plusieurs paiements enregistrés"],
  mismatch: ["Payment mismatch or late payment", "Écart de paiement ou paiement tardif"],
  dispute: ["Open dispute", "Contestation en cours"],
  gift: ["Gift card conflict", "Conflit de carte-cadeau"],
  confirmation: ["Awaiting payment confirmation", "En attente de confirmation du paiement"],
  refund: ["Refund pending", "Remboursement en attente"],
};
type Reason = keyof typeof reasons;
const keys = Object.keys(reasons) as Reason[];

function paymentFlags(order: any): Reason[] {
  const flags: Reason[] = [];
  if (Array.isArray(order.duplicatePayments) && order.duplicatePayments.some((p: any) => p && !p.resolvedAt && !p.refundedAt)) flags.push("duplicate");
  if (order.paymentMismatch && !order.paymentMismatch.resolvedAt && order.paymentStatus !== "paid") flags.push("mismatch");
  if (disputeOpen(order)) flags.push("dispute");
  if (giftCardConflictOpen(order)) flags.push("gift");
  if (awaitingWebhook(order) && order.paymentStatus !== "partially_refunded") flags.push("confirmation");
  if (order.paymentStatus === "refund_pending") flags.push("refund");
  return flags;
}

export function reviewPayments(orders: any[], showTest: boolean, query = "", catalog?: CatalogSearchIndex | null) {
  return gridOrders(orders.filter(o => o?.id), "all", query, "oldest", showTest, catalog)
    .map(order => ({ order, flags: paymentFlags(order) }))
    .filter(row => row.flags.length);
}

export function PaymentReview({ orders, showTest, catalog, onOpen }: {
  orders: any[]; showTest: boolean; catalog?: CatalogSearchIndex | null; onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [limit, setLimit] = useState(12);
  const [expanded, setExpanded] = useState(false);
  const all = useMemo(() => reviewPayments(orders, showTest), [orders, showTest]);
  const matches = useMemo(() => query ? reviewPayments(orders, showTest, query, catalog) : all, [query, orders, showTest, catalog, all]);
  if (!all.length) return null;
  const fr = /^fr(-|$)/i.test(document.documentElement.lang);
  const label = (key: Reason) => reasons[key][fr ? 1 : 0];
  const rows = matches.filter(row => !reason || row.flags.some(key => key === reason));
  return <details className="od-returns" onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>{fr ? "Paiements à vérifier" : "Payments to review"} ({all.length})</summary>
    {expanded && <div className="rp-stack">
      <p>{fr ? "Vérifiez le paiement auprès du fournisseur avant de relancer un débit ou un remboursement. Les montants affichés sont les totaux des commandes."
        : "Check the payment with your provider before retrying a charge or refund. Amounts shown are order totals."}</p>
      <div className="od-return-controls">
        <SearchField label={fr ? "Rechercher une commande" : "Search payment orders"} value={query}
          placeholder={fr ? "Commande, client ou article" : "Order, customer or item"}
          onChange={e => { setQuery(e.target.value); setLimit(12); }} />
        <SelectField label={fr ? "Motif" : "Reason"} value={reason} onChange={e => { setReason(e.target.value); setLimit(12); }}>
          <option value="">{fr ? "Tous les motifs" : "All reasons"}</option>
          {keys.map(key => <option key={key} value={key}>{label(key)} ({matches.filter(row => row.flags.includes(key)).length})</option>)}
        </SelectField>
      </div>
      <p role="status">{fr ? "Commandes affichées" : "Orders shown"} · {Math.min(limit, rows.length)} / {rows.length}</p>
      {(query || reason) && <SecondaryButton onClick={() => { setQuery(""); setReason(""); setLimit(12); }}>{fr ? "Effacer les filtres" : "Clear filters"}</SecondaryButton>}
      {rows.slice(0, limit).map(({ order, flags }) => <button key={order.id} type="button" className="od-return-link" onClick={() => onOpen(order.id)}>
        <span><strong>{order.orderId || order.id}</strong> {order.isTest && "(Test)"} · {orderMoney(order).text}</span>
        <span>{flags.map(label).join(" · ")}</span>
      </button>)}
      {rows.length > limit && <SecondaryButton onClick={() => setLimit(n => n + 12)}>{fr ? "Afficher plus de commandes" : "Show more orders"}</SecondaryButton>}
    </div>}
  </details>;
}
