import { useState } from "react";
import { GhostButton, PrimaryButton, SecondaryButton, SelectField, TextField } from "./riso/components";
import { inspectedSummary, type InspectionRow, type ReturnLine } from "../../shared/returnReview";

type Draft = { quantity: string; condition: string; restockQuantity?: string };
type Drafts = Record<number, Draft>;
const whole = (value?: string) => value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;

export function inspectLine(line: ReturnLine, draft?: Draft): InspectionRow | null {
  const quantity = whole(draft?.quantity);
  if (quantity === null || quantity > Number(line.quantity)) return null;
  const condition = quantity ? draft?.condition || "" : "not_returned";
  if (quantity && !["damaged", "resellable", "mixed"].includes(condition)) return null;
  const restockQuantity = condition === "mixed" ? whole(draft?.restockQuantity) : condition === "resellable" ? quantity : 0;
  if (restockQuantity === null || restockQuantity > quantity) return null;
  return { index: line.index, quantity, condition, restockQuantity };
}

export function InspectionSummary({ lines, rows, fr }: { lines: ReturnLine[]; rows: InspectionRow[]; fr: boolean }) {
  const totals = inspectedSummary(lines, rows);
  if (!totals) return null;
  return <dl className="rt-metrics">
    {[[fr ? "Reçus" : "Received", totals.received], [fr ? "Non retournés" : "Not returned", totals.missing],
      [fr ? "Revendables" : "Resellable", totals.restock], [fr ? "Endommagés" : "Damaged", totals.damaged]].map(([label, count]) =>
        <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
  </dl>;
}

export function ReturnDifferences({ lines, rows, requested, fr }: {
  lines: ReturnLine[]; rows: InspectionRow[]; requested: Map<number, number> | null; fr: boolean;
}) {
  if (!requested) return null;
  const differences = rows.filter(row => (requested.get(row.index) || 0) !== row.quantity);
  if (!differences.length) return null;
  return <div className="rt-line" role="status">
    <strong>{fr ? "Écarts par rapport à la demande" : "Differences from the request"}</strong>
    <ul>{differences.map(row => {
      const line = lines.find(item => item.index === row.index);
      const expected = requested.get(row.index) || 0;
      const delta = row.quantity - expected;
      return <li key={row.index}>
        {[line?.title || line?.id, line?.variantName].filter(Boolean).join(" · ")}
        {" · "}{fr ? "Quantité demandée" : "Requested"} {expected}
        {" · "}{fr ? "Quantité reçue" : "Received"} {row.quantity}
        {" ("}{delta > 0 ? "+" : ""}{delta})
      </li>;
    })}</ul>
  </div>;
}

export function ReturnInspection({ lines, fr, busy, review, requested = null }: {
  requested?: Map<number, number> | null;
  lines: ReturnLine[]; fr: boolean; busy: boolean; review: (rows: InspectionRow[]) => void;
}) {
  const [drafts, update] = useState<Drafts>({});
  const [undo, setUndo] = useState<Drafts | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const rows = lines.map(line => inspectLine(line, drafts[line.index])).filter((row): row is InspectionRow => !!row);
  const pending = lines.length - rows.length;
  const complete = inspectedSummary(lines, rows);
  const set = (index: number, change: Partial<Draft>) => {
    setUndo(null);
    update(old => ({ ...old, [index]: { ...(old[index] || { quantity: "", condition: "" }), ...change } }));
  };
  function fillBlanks() {
    const next = { ...drafts };
    for (const line of lines) {
      if (!drafts[line.index]?.quantity && !drafts[line.index]?.condition) {
        // A request is not evidence of receipt. For itemized requests the only shortcut is an explicit zero.
        if (!requested) next[line.index] = { quantity: String(line.quantity), condition: "resellable" };
        else if (!requested.has(line.index)) next[line.index] = { quantity: "0", condition: "" };
      }
    }
    setUndo(drafts);
    update(next);
    setHidden([]);
  }
  return <fieldset className="rt-inspection rp-stack" disabled={busy}>
    <legend>{fr ? "Inspection du colis" : "Parcel inspection"}</legend>
    <p className="rp-hint">{fr ? "Inscrivez zéro pour chaque article absent. Vérifiez les quantités avant d’enregistrer." : "Enter zero for items that did not come back. Check each quantity before saving."}</p>
    <div className="rt-actions">
      <SecondaryButton disabled={!lines.some(l => !requested?.has(l.index) && !drafts[l.index]?.quantity && !drafts[l.index]?.condition)} onClick={fillBlanks}>
        {requested ? (fr ? "Inscrire zéro pour les articles non demandés sans saisie" : "Set blank unrequested items to zero") : fr ? "Lignes vides → tout reçu et revendable" : "Mark blank lines received and resellable"}
      </SecondaryButton>
      {undo && <GhostButton onClick={() => { update(undo); setUndo(null); setHidden([]); }}>{fr ? "Annuler le remplissage" : "Undo fill"}</GhostButton>}
      {lines.length > 1 && <label><input type="checkbox" checked={!!hidden.length} disabled={!hidden.length && (!rows.length || !pending)} onChange={e => setHidden(e.target.checked ? rows.map(row => row.index) : [])} /> {fr ? "À vérifier seulement" : "Incomplete only"}</label>}
    </div>
    <p role="status">{fr ? "Lignes vérifiées" : "Lines checked"} · {rows.length} / {lines.length}</p>
    {lines.map(line => {
      const draft = drafts[line.index];
      const qty = whole(draft?.quantity);
      const good = whole(draft?.restockQuantity);
      const mixed = draft?.condition === "mixed" && qty !== 0;
      if (hidden.includes(line.index)) return null;
      return <fieldset key={line.index} className="rt-line">
        <legend>{line.title || line.id}{line.variantName && " · " + line.variantName}</legend>
        <div className="rt-fields">
          <TextField label={fr ? "Quantité reçue" : "Quantity received"} inputMode="numeric" value={draft?.quantity ?? ""}
            hint={(fr ? "Quantité commandée" : "Ordered") + " · " + line.quantity + (requested ? (fr ? " · Quantité demandée " : " · Requested ") + (requested.get(line.index) || 0) : "")}
            error={draft?.quantity && (qty === null || qty > line.quantity) ? (fr ? "Nombre entier de 0 à " : "Whole number from 0 to ") + line.quantity : undefined}
            onChange={e => set(line.index, { quantity: e.target.value, ...(e.target.value === "0" ? { condition: "", restockQuantity: "" } : {}) })} />
          {qty !== 0 && <SelectField label={fr ? "État" : "Condition"} value={draft?.condition || ""} onChange={e => set(line.index, { condition: e.target.value, restockQuantity: "" })}>
            <option value="">{fr ? "Choisir" : "Select"}</option>
            <option value="resellable">{fr ? "Revendable" : "Resellable"}</option>
            <option value="damaged">{fr ? "Endommagé" : "Damaged"}</option>
            <option value="mixed">{fr ? "État variable" : "Mixed condition"}</option>
          </SelectField>}
          {mixed && <TextField label={fr ? "Quantité revendable" : "Resellable quantity"} inputMode="numeric" value={draft?.restockQuantity ?? ""}
            error={qty !== null && (good === null || good > qty) ? (fr ? "Nombre entier de 0 à " : "Whole number from 0 to ") + qty : undefined}
            onChange={e => set(line.index, { restockQuantity: e.target.value })} />}
        </div>
      </fieldset>;
    })}
    <ReturnDifferences lines={lines} rows={rows} requested={requested} fr={fr} />
    {complete && <InspectionSummary lines={lines} rows={rows} fr={fr} />}
    {!pending && !complete && <p role="status">{fr ? "Aucun article reçu. Vous pouvez fermer le retour sans remboursement." : "No items received. You can close this return without a refund."}</p>}
    <PrimaryButton disabled={!complete || busy} onClick={() => review(rows)}>{fr ? "Vérifier l’inspection" : "Review inspection"}</PrimaryButton>
  </fieldset>;
}
