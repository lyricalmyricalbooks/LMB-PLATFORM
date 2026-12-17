// Order page › Added items (code plan 24.6, part B). Items added to a paid order are a second order the customer pays from
// a link (`shipsWith` names the first). On the first order this lists what was added and whether it's paid; on the added
// order it says which order to pack it with. Both go in one parcel.
import "./fulfillment.css";
import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { itemsToPack } from "./fulfillment";
import { packingStatus } from "./packingStatus";
import { SecondaryButton, SectionCard, StatusBadge } from "./riso/components";

const states = {
  ready: ["Pack together", "Emballer ensemble"],
  waiting: ["Waiting for payment", "Paiement en attente"],
  expired: ["Link expired", "Lien expiré"],
  closed: ["Closed", "Fermée"],
  sent: ["Already sent", "Déjà envoyée"],
  request: ["Customer request", "Demande du client"],
  hold: ["On hold", "En attente"],
  empty: ["Nothing left to pack", "Rien à emballer"],
  review: ["Check payment", "Vérifier le paiement"],
};

export function AddedItemsCard({ order, onOpen }: { order: any; onOpen?: (id: string) => void }) {
  const fr = /^fr/i.test(document.documentElement.lang);
  const text = (en: string, french: string) => fr ? french : en;
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; rows?: any[]; failed?: boolean }>();
  const id = order?.id;
  const parent = order?.shipsWith;
  const test = !!order?.isTest;
  const key = JSON.stringify([id, parent, test, order?.updatedAt, refresh]);
  useEffect(() => {
    if (!id || parent) return;
    let alive = true;
    adminApi.getPackingAdditions([id]).then(list => {
      if (alive) setResult({ key, rows: list.filter(row => row.shipsWith === id && !!row.isTest === test) });
    }).catch(() => { if (alive) setResult({ key, failed: true }); });
    return () => { alive = false; };
  }, [key, id, parent, test]);

  if (!id) return null;
  if (parent) return (
    <SectionCard title={text("Ships with another order", "Envoi groupé")}>
      <p className="fw-summary">{text("Check the original order before packing. Print one slip from that order.", "Vérifiez la commande initiale avant de préparer le colis. Imprimez un seul bon à partir de cette commande.")}</p>
      {onOpen && <SecondaryButton size="sm" onClick={() => onOpen(parent)}>{text("Open the first order", "Ouvrir la commande initiale")}</SecondaryButton>}
    </SectionCard>
  );

  const title = text("Items added later", "Articles ajoutés");
  if (result?.key !== key) return <p role="status">{text("Checking added items…", "Vérification des ajouts…")}</p>;
  const retry = <SecondaryButton size="sm" onClick={() => setRefresh(n => n + 1)}>{text("Refresh", "Actualiser")}</SecondaryButton>;
  if (result.failed) return <SectionCard title={title}>
    <p role="alert">{text("Could not check added items. Try again before packing.", "Impossible de vérifier les ajouts. Réessayez avant de préparer le colis.")}</p>
    {retry}
  </SectionCard>;
  if (!result.rows?.length) return null;

  const canPack = packingStatus(order) === "ready";
  const rows = result.rows.map(row => {
    const status = packingStatus(row);
    return { row, status: status === "ready" && !canPack ? "hold" : status } as const;
  });
  const ready = rows.filter(entry => entry.status === "ready").length;
  return <SectionCard title={title}>
    <p className="fw-summary" role="status">{text("Orders to pack together", "Commandes à emballer ensemble")} · {ready} / {rows.length}</p>
    {!canPack && <p>{text("Check the original order before packing any additions.", "Vérifiez la commande initiale avant d’emballer les ajouts.")}</p>}
    <ul className="rp-stack" style={{ gap: 12, listStyle: "none", padding: 0 }}>
      {rows.map(({ row, status }) => <li key={row.id} style={{ overflowWrap: "anywhere" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <strong>{row.orderId || row.id}</strong>
          <StatusBadge tone={status === "ready" ? "success" : ["sent", "empty", "closed"].includes(status) ? "neutral" : "warning"}>{states[status][fr ? 1 : 0]}</StatusBadge>
          {onOpen && <SecondaryButton size="sm" onClick={() => onOpen(row.id)}>{text("Open", "Ouvrir")}</SecondaryButton>}
        </div>
        {status === "ready" && itemsToPack(row).map((line: any, i: number) =>
          <p key={i}>{line.quantity} × {[line.title, line.variantName, line.sku].filter(Boolean).join(" · ")}</p>)}
      </li>)}
    </ul>
    {retry}
  </SectionCard>;
}
