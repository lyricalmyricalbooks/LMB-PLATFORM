// Settings › Shipping › Profiles › a zone's "More rates and rules" (Julian's shipping handoff, frame 1d): one rate in a
// dialog. How it's priced, its price, when checkout offers it, and a live line of what a customer pays. Saving puts the
// rate back into the profile's draft; nothing is written until the workspace's Save.
import { MONEY_SIGN } from "../moneySign";
import { useEffect, useState } from "react";
import { Dialog, Toggle } from "../riso/components";
import { useShopWords } from "../shopWords";
import { conditionCount, normalizeRate, ratePreview } from "./profilesWorkspace";

type Kind = "flat" | "order" | "weight" | "percent" | "free" | "pickup";
const KINDS: { id: Kind; label: string }[] = [
  { id: "flat", label: "First + each extra" },
  { id: "order", label: "Per order" },
  { id: "weight", label: "By weight" },
  { id: "percent", label: "% of order" },
  { id: "free", label: "Free" },
];

export const blankRate = (id: string) => ({ id, name: "", type: "flat", enabled: true, base: "", additional: "", deliveryDays: "", minPrice: null, maxPrice: null });

export function RateEditor({ open, rate, zoneName, otherNames, canDelete, onSave, onDelete, onClose }: {
  open: boolean;
  rate: any | null;
  zoneName: string;
  /** Names of the zone's other rates: two rates with one name show only once at checkout. */
  otherNames: string[];
  canDelete: boolean;
  onSave: (rate: any) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const w = useShopWords();
  const [r, setR] = useState<any>(rate || {});
  const [rules, setRules] = useState(false);
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open && rate) { setR({ ...rate }); setRules(conditionCount(rate) > 0 || rate.enabled === false); setTried(false); } }, [open, rate]);
  if (!open || !rate) return null;

  const kind: Kind = (r.type || "flat") as Kind;
  const kinds = kind === "pickup" ? [...KINDS, { id: "pickup" as Kind, label: "Pickup" }] : KINDS;
  const set = (k: string, v: unknown) => setR((x: any) => ({ ...x, [k]: v }));
  const name = String(r.name || "").trim();
  const nameErr = !name ? "Give the rate a name shoppers will see." : otherNames.some((n) => n.trim().toLowerCase() === name.toLowerCase()) ? `This zone already has “${name}”.` : "";
  const priceErr = (kind === "flat" || kind === "order") && String(r.base ?? "").trim() === "" ? w("Enter the first-book price (0 for free).") : "";
  const preview = ratePreview(r, 2);
  const rulesCount = conditionCount(r);

  const field = (k: string, label: string, opts: { placeholder?: string; decimal?: boolean } = {}) => (
    <label className="spw-field" key={k}>{label}
      <input inputMode={opts.decimal === false ? undefined : "decimal"} placeholder={opts.placeholder} value={r[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  const days = field("deliveryDays", kind === "pickup" ? "Ready in (days)" : "Delivery days", { placeholder: "e.g. 3–5", decimal: false });
  const save = () => {
    if (nameErr || priceErr) { setTried(true); return; }
    onSave(normalizeRate(r));
  };

  return (
    <Dialog open={open} onClose={onClose} title={`Rate · ${zoneName || "Zone"}`}
      footerStart={canDelete ? <button type="button" className="spw-del" onClick={onDelete}>Delete rate</button> : undefined}
      footer={<>
        <button type="button" className="spw-pill soft" onClick={onClose}>Cancel</button>
        <button type="button" className="spw-pill ink" onClick={save}>Save rate</button>
      </>}>
      <div className="spw-rate">
        <label className="spw-field">Name shoppers see
          <input autoFocus value={r.name ?? ""} placeholder="Standard shipping" onChange={(e) => set("name", e.target.value)} />
        </label>
        {tried && nameErr && <p className="spw-bad">{nameErr}</p>}

        <div className="spw-field" role="group" aria-label="How it's priced">How it's priced
          <div className="spw-seg">
            {kinds.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => set("type", k.id)}>{w(k.label)}</button>
            ))}
          </div>
        </div>

        <div className="spw-prices">
          {kind === "flat" && <>{field("base", w(`First book (${MONEY_SIGN})`))}{field("additional", w(`Each extra book (${MONEY_SIGN})`))}</>}
          {kind === "order" && field("base", `Price per order (${MONEY_SIGN})`)}
          {kind === "weight" && <>{field("base", `Base (${MONEY_SIGN})`)}{field("perKg", `Per kg (${MONEY_SIGN})`)}</>}
          {kind === "percent" && <>{field("base", `Base (${MONEY_SIGN})`)}{field("percent", "Share of the order (%)")}</>}
          {days}
        </div>
        {tried && priceErr && <p className="spw-bad">{priceErr}</p>}

        <div className="spw-rules">
          <button type="button" className="spw-rules-head" aria-expanded={rules} onClick={() => setRules((o) => !o)}>
            <b>Only offer when…</b>
            <span>{r.enabled === false ? "Switched off" : rulesCount ? `${rulesCount} rule${rulesCount === 1 ? "" : "s"}` : "order, weight or item count"} {rules ? "▴" : "▾"}</span>
          </button>
          {rules && (
            <div className="spw-rules-body">
              <Toggle label="Offer this rate at checkout" checked={r.enabled !== false} onChange={(v) => set("enabled", v)} />
              <div className="spw-pair">{field("minPrice", `Order at least (${MONEY_SIGN})`)}{field("maxPrice", `Order at most (${MONEY_SIGN})`)}</div>
              <div className="spw-pair">{field("minWeight", "Parcel at least (g)")}{field("maxWeight", "Parcel at most (g)")}</div>
              <div className="spw-pair">{field("minItems", "Items at least")}{field("maxItems", "Items at most")}</div>
              {kind !== "free" && kind !== "pickup" && (
                <div className="spw-pair">{field("freeOver", `Free over (${MONEY_SIGN})`, { placeholder: "None" })}{field("handlingFee", `Handling fee (${MONEY_SIGN})`, { placeholder: "0.00" })}</div>
              )}
              {field("note", "Note for you", { placeholder: "e.g. Tracked, for signed copies", decimal: false })}
            </div>
          )}
        </div>

        <p className="spw-preview" role="status">
          {preview === null
            ? w(`A customer in ${zoneName || "this zone"} with 2 books wouldn't see this rate: its rules leave that order out.`)
            : <>{w(`A customer in ${zoneName || "this zone"} with 2 books pays `)}<b>{preview === 0 ? "nothing" : `${MONEY_SIGN}${preview.toFixed(2)}`}</b>.</>}
        </p>
      </div>
    </Dialog>
  );
}
