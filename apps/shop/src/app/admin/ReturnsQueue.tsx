import "./fulfillment.css";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { useMemo, useState } from "react";
import { gridOrders } from "./shipStation";
import type { CatalogSearchIndex } from "./orderSearch";
import { SearchField, SelectField, SecondaryButton } from "./riso/components";

const stages = {
  requested: ["Decide", "Décision"],
  approved: ["Awaiting parcel", "Colis attendu"],
  received: ["Inspect", "Inspection"],
  inspected: ["Refund or exchange", "Remboursement ou échange"],
  refund_pending: ["Provider processing", "Traitement en cours"],
  completed: ["Refunded", "Remboursé"],
  exchanged: ["Exchanged", "Échangé"],
  rejected: ["Declined", "Refusé"],
  closed: ["Closed", "Fermé"],
};
type Stage = keyof typeof stages;
const stageKeys = Object.keys(stages) as Stage[];
const actionable = new Set(["requested", "received", "inspected"]);

export function returnStage(order: any): Stage | null {
  const state = order.returnProgress?.state;
  if (state === "completed" && (order.returnProgress.exchanged || order.exchanges?.length)) return "exchanged";
  if (stageKeys.includes(state)) return state;
  if (order.customerRequest?.type !== "return") return null;
  return order.customerRequest.status === "open" ? "requested" : "closed";
}

export function returnQueue(orders: any[], showTest: boolean, query = "", catalog?: CatalogSearchIndex | null) {
  return gridOrders(orders.filter(o => o && returnStage(o)), "all", query, "oldest", showTest, catalog)
    .map(order => {
      const stage = returnStage(order)!;
      const time = Date.parse(order.returnProgress?.updatedAt || order.customerRequest?.createdAt || "");
      return { order, stage, time: Number.isFinite(time) ? time : null };
    })
    .sort((a, b) => Number(actionable.has(b.stage)) - Number(actionable.has(a.stage)) ||
      (a.time ?? Infinity) - (b.time ?? Infinity));
}

export function ReturnsQueue({ orders, showTest, catalog, onOpen }: {
  orders: any[]; showTest: boolean; catalog?: CatalogSearchIndex | null; onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [limit, setLimit] = useState(12);
  const [expanded, setExpanded] = useState(false);
  const all = useMemo(() => returnQueue(orders, showTest), [orders, showTest]);
  const matches = useMemo(() => query ? returnQueue(orders, showTest, query, catalog) : all, [orders, showTest, query, catalog, all]);
  if (!all.length) return null;
  const fr = /^fr(-|$)/i.test(document.documentElement.lang);
  const label = (s: Stage) => stages[s][fr ? 1 : 0];
  const rows = matches.filter(row => stage === "all" || (stage === "action" ? actionable.has(row.stage) : row.stage === stage));
  const dates = new Intl.DateTimeFormat(fr ? "fr-CA" : "en-CA", { dateStyle: "medium", timeZone: shopTimeZone() });
  const actionLabel = fr ? "À traiter" : "Needs action";
  return <details className="od-returns" onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>{fr ? "Retours" : "Returns"} ({all.length}) · {actionLabel} ({all.filter(row => actionable.has(row.stage)).length})</summary>
    {expanded && <div className="rp-stack">
      <div className="od-return-controls">
        <SearchField label={fr ? "Rechercher un retour" : "Search returns"} value={query}
          placeholder={fr ? "Commande, client ou article" : "Order, customer or item"}
          onChange={e => { setQuery(e.target.value); setLimit(12); }} />
        <SelectField label={fr ? "Étape" : "Stage"} value={stage} onChange={e => { setStage(e.target.value); setLimit(12); }}>
          <option value="all">{fr ? "Tous les retours" : "All returns"}</option>
          <option value="action">{actionLabel}</option>
          {stageKeys.map(key => <option key={key} value={key}>{label(key)} ({matches.filter(row => row.stage === key).length})</option>)}
        </SelectField>
      </div>
      <p role="status">{rows.length ? (fr ? "Retours affichés" : "Returns shown") + " · " + Math.min(limit, rows.length) + " / " + rows.length : fr ? "Aucun retour trouvé." : "No matching returns."}</p>
      {(query || stage !== "all") && <SecondaryButton onClick={() => { setQuery(""); setStage("all"); setLimit(12); }}>{fr ? "Effacer les filtres" : "Clear filters"}</SecondaryButton>}
      {rows.slice(0, limit).map(({ order, stage, time }) => <button key={order.id} type="button" className="od-return-link" onClick={() => onOpen(order.id)}>
        <span><strong>{order.orderId || order.id}</strong> {order.isTest && "(Test)"} · {order.customer?.name || order.customer?.email}</span>
        <span>{label(stage)} {time !== null && " · " + dates.format(time)}</span>
      </button>)}
      {rows.length > limit && <SecondaryButton onClick={() => setLimit(n => n + 12)}>{fr ? "Afficher plus de retours" : "Show more returns"}</SecondaryButton>}
    </div>}
  </details>;
}
