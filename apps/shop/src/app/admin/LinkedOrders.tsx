import { useEffect, useMemo, useState } from "react";
import { packingStatus } from "./packingStatus";
import { orderMatches, type CatalogSearchIndex } from "./orderSearch";
import { SearchField, SelectField, SecondaryButton } from "./riso/components";

const reasons = {
  late: ["Original already sent", "Commande initiale déjà envoyée"],
  missing: ["Original unavailable", "Commande initiale introuvable"],
  parent: ["Check original order", "Vérifier la commande initiale"],
  hold: ["Check added order", "Vérifier la commande ajoutée"],
  expired: ["Payment link expired", "Lien de paiement expiré"],
  waiting: ["Waiting for payment", "Paiement en attente"],
  ready: ["Pack together", "Emballer ensemble"],
};
type Reason = keyof typeof reasons;

function reasonFor(child: any, parent: any, now: number): Reason | null {
  const status = packingStatus(child, now);
  if (["closed", "sent", "empty"].includes(status)) return null;
  if (!parent || parent.shipsWith) return "missing";
  const original = packingStatus(parent, now);
  if (status === "ready" && original === "sent") return "late";
  if (status === "waiting" || status === "expired") return status;
  if (status !== "ready") return "hold";
  return original === "ready" ? "ready" : "parent";
}

export function linkedOrders(orders: any[], showTest: boolean, now = Date.now()) {
  const byId = new Map(orders.filter(Boolean).map(o => [o.id, o]));
  const priority = Object.keys(reasons);
  return orders.flatMap(child => {
    if (!child?.shipsWith || (child.isTest && !showTest)) return [];
    const candidate = byId.get(child.shipsWith);
    const parent = candidate && !!candidate.isTest === !!child.isTest && !candidate.shipsWith ? candidate : null;
    const reason = reasonFor(child, parent, now);
    return reason ? [{ child, parent, reason }] : [];
  }).sort((a, b) => priority.indexOf(a.reason) - priority.indexOf(b.reason) ||
    String(a.child.createdAt || "").localeCompare(String(b.child.createdAt || "")));
}

export function LinkedOrders({ orders, showTest, catalog, onOpen }: {
  orders: any[]; showTest: boolean; catalog?: CatalogSearchIndex | null; onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(10);
  const [opened, setOpened] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!opened) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [opened]);
  const all = useMemo(() => linkedOrders(orders, showTest, Math.max(opened, now)), [orders, showTest, opened, now]);
  if (!all.length) return null;
  const fr = /^fr/i.test(document.documentElement.lang);
  const review = (reason: Reason) => reason !== "ready" && reason !== "waiting";
  const rows = all.filter(({ child, parent, reason }) =>
    (filter === "all" || (filter === "review" ? review(reason) : filter === reason)) &&
    (!query || orderMatches(child, query, catalog) || (parent && orderMatches(parent, query, catalog))));
  const label = fr ? "À vérifier" : "Needs review";
  return <details className="od-returns" onToggle={e => setOpened(e.currentTarget.open ? Date.now() : 0)}>
    <summary>{fr ? "Commandes groupées" : "Linked orders"} ({all.length}) · {label} ({all.filter(row => review(row.reason)).length})</summary>
    {opened > 0 && <div className="rp-stack">
      <p>{fr ? "Imprimez le bon à partir de la commande initiale. Vérifiez les ajouts avant tout nouvel envoi." : "Print from the original order. Check additions before sending another parcel."}</p>
      <div className="od-return-controls">
        <SearchField label={fr ? "Rechercher dans les deux commandes" : "Search either order"} value={query}
          placeholder={fr ? "Commande, client ou article" : "Order, customer or item"}
          onChange={e => { setQuery(e.target.value); setLimit(10); }} />
        <SelectField label={fr ? "État" : "Status"} value={filter} onChange={e => { setFilter(e.target.value); setLimit(10); }}>
          <option value="all">{fr ? "Toutes" : "All"}</option>
          <option value="review">{label}</option>
          {Object.entries(reasons).map(([key, names]) => <option key={key} value={key}>{names[fr ? 1 : 0]} ({all.filter(row => row.reason === key).length})</option>)}
        </SelectField>
      </div>
      <p role="status">{fr ? "Résultats" : "Results"} · {Math.min(limit, rows.length)} / {rows.length}</p>
      {rows.slice(0, limit).map(({ child, parent, reason }) => <div key={child.id} className="od-linked-row">
        <strong>{child.isTest && "(Test) "}{reasons[reason][fr ? 1 : 0]}</strong>
        <span>{child.customer?.name}</span>
        <div>
          <SecondaryButton onClick={() => onOpen(child.id)}>{fr ? "Ajout" : "Addition"} · {child.orderId || child.id}</SecondaryButton>
          {parent && <SecondaryButton onClick={() => onOpen(parent.id)}>{fr ? "Commande initiale" : "Original"} · {parent.orderId || parent.id}</SecondaryButton>}
        </div>
      </div>)}
      {rows.length > limit && <SecondaryButton onClick={() => setLimit(n => n + 10)}>{fr ? "Afficher plus" : "Show more"}</SecondaryButton>}
    </div>}
  </details>;
}
