import { useEffect, useState } from "react";
import { Dialog, StatusBadge } from "../riso/components";
import { shopActionsApi, type HelperChange, type HelperLine } from "../shopHelper";
import { money } from "../overview/OverviewParts";
import "./changes.css";

// What a change from the helper looks like (shop helper plan, step 3): each value as it is and as it would be, and
// the record of past changes. Nothing in this file changes the shop: the server does, and only what it showed.


const PRICES = ["retailPrice", "price", "salePrice"];
/** "2026-12-27" as "27 Dec", read as a plain calendar day. */
export const dayText = (value: string) => {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return day ? new Date(+day[1], +day[2] - 1, +day[3]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : value;
};
function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return field.startsWith("sale") ? "None" : "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (PRICES.includes(field)) return money(Number(value));
  return /At$|Date$/.test(field) ? dayText(String(value)) : String(value);
}
const LONG = ["description", "metaDescription"];

/** What a new draft or code will hold, as label and value. */
function madeRows(make: NonNullable<HelperChange["make"]>): [string, string][] {
  const d = make.data;
  if (make.type === "product") {
    return [["Name", d.title], ["Price", money(d.retailPrice)], ["Stock", String(d.stockLevel)], ...(d.description ? [["Description", d.description] as [string, string]] : []), ["Shown in your shop", "Not until you publish it"]];
  }
  return [["Code", d.code], ["Takes off", d.type === "percentage" ? `${d.value}%` : money(d.value)], ["Starts", d.startDate ? dayText(d.startDate) : "Right away"], ["Ends", d.expiryDate ? dayText(d.expiryDate) : "No end date"], ...(d.usageLimit ? [["Uses", `${d.usageLimit} in all`] as [string, string]] : [])];
}

const byProduct = (lines: HelperLine[]) => {
  const groups = new Map<string, HelperLine[]>();
  for (const line of lines) groups.set(line.product, [...(groups.get(line.product) || []), line]);
  return [...groups];
};

export function PlanLines({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) {
    return (
      <dl className="rp-ask-made">
        {madeRows(change.make).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    );
  }
  return (
    <ul className="rp-ask-products">
      {byProduct(change.changes).map(([product, lines]) => (
        <li key={product}>
          <strong>{product}</strong>
          <ul>
            {lines.map((line) => (
              <li key={`${line.variantId}-${line.field}`} data-long={LONG.includes(line.field) || undefined}>
                <span className="rp-ask-label">{line.label}</span>
                <span className="rp-ask-from"><span className="rp-sr-only">was </span>{valueText(line.field, line.from)}</span>
                <span className="rp-ask-arrow" aria-hidden>→</span>
                <span className="rp-ask-to"><span className="rp-sr-only">becomes </span>{valueText(line.field, line.to)}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function Skipped({ change }: { change: HelperChange }) {
  if (!change.skipped.length) return null;
  return (
    <ul className="rp-ask-skipped">
      {change.skipped.map((s, i) => <li key={i}>Left as it is: {s.product}, {s.label.toLowerCase()}. {s.reason}</li>)}
    </ul>
  );
}

const STATUS_WORDS: Record<HelperChange["status"], string> = { proposed: "Waiting for your yes", done: "Done", partly: "Partly done", undone: "Undone", dismissed: "Not done" };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function PastChanges({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [changes, setChanges] = useState<HelperChange[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Read afresh each time the list is opened, so a change made a moment ago is in it.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setChanges(null);
    shopActionsApi.call({ op: "list" }).then(
      (r) => { if (current) setChanges((r.changes || []).filter((c) => c.status !== "proposed")); },
      (e) => { if (current) setError(messageOf(e)); },
    );
    return () => { current = false; };
  }, [open, attempt]);
  const undo = async (id: string) => {
    setBusy(id); setError("");
    try {
      const { change } = await shopActionsApi.call({ op: "undo", id });
      if (change) setChanges((list) => (list || []).map((c) => (c.id === id ? change : c)));
    } catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  return (
    <Dialog open={open} onClose={onClose} title="Past changes" description="What the helper has changed, newest first.">
      {error && <p className="rp-ask-error" role="alert">{error} {!changes && <button type="button" className="rp-home-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!changes && !error && <p className="rp-hint" role="status">Loading…</p>}
      {changes && !changes.length && <p className="rp-hint">Nothing yet. Changes you say yes to are listed here.</p>}
      <ul className="rp-ask-past">
        {(changes || []).map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.summary}</strong>
              <span className="rp-hint">{new Date(c.appliedAt || c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              <Skipped change={c} />
            </div>
            <StatusBadge tone={c.status === "done" ? "success" : c.status === "partly" ? "warning" : "neutral"}>{STATUS_WORDS[c.status]}</StatusBadge>
            {(c.status === "done" || c.status === "partly") && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy === c.id} onClick={() => undo(c.id)}>{busy === c.id ? "Undoing…" : "Undo"}</button>}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
