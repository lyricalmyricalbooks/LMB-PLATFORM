// One way to deliver to a place: what it is called, how it is priced, and when it shows, with what people would pay as it
// is typed. Used for a new one (Faster, Free over an amount, Heavier parcels, Something else) and for the price itself.
import { useState } from "react";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, SelectField, Toggle } from "../riso/components";
import { Chips } from "../riso/popup";
import { useShopWords } from "../shopWords";
import { FoldSection } from "../riso/FormKit";
import { Amount, onEnter } from "./shipParts";
import { clone, isBlank, price, startWay, tryWay, wayProblem, weightWords, zoneName, type Draft, type Goods, type WayKind } from "./shipWork";

const KINDS: { value: WayKind; label: string }[] = [{ value: "fast", label: "Faster" }, { value: "free", label: "Free over an amount" }, { value: "weight", label: "Heavier parcels" }, { value: "own", label: "Something else" }];
const WAYS = [{ value: "flat", label: "First one, then each after" }, { value: "order", label: "One price an order" }, { value: "weight", label: "By weight" }, { value: "percent", label: "Share of the order" }, { value: "free", label: "Free" }];

const LIMITS = ["minPrice", "maxPrice", "minWeight", "maxWeight", "minItems", "maxItems", "freeOver", "handlingFee", "note"];

export function ShipWay({ draft, zoneId, rate, goods, home, onUse, onDelete, onClose }: {
  draft: Draft; zoneId: string; /** None for a new one. */ rate?: any; goods: Goods[]; home: string;
  onUse: (zoneId: string, rate: any) => void; onDelete: (zoneId: string, rateId: string) => void; onClose: () => void;
}) {
  const w = useShopWords();
  const zones: any[] = draft.p.zones || [], isNew = !rate;
  const [at, setAt] = useState(zoneId), [kind, setKind] = useState<WayKind>("fast"), [r, setR] = useState<any>(() => (rate ? { type: "flat", ...clone(rate) } : startWay(zones.find((z) => z.id === zoneId), "fast"))), [tried, setTried] = useState(false);
  const [start, setStart] = useState(r), begin = (z: any, k: WayKind) => { const x = startWay(z, k); setR(x); setStart(x); };
  const zone = zones.find((z) => z.id === at) || zones[0], set = (patch: any) => setR((x: any) => ({ ...x, ...patch }));
  const type = r.type || "flat", paid = type !== "free" && type !== "pickup", wrong = wayProblem(r, zone), err = tried ? wrong : null;
  const box = (key: string, label: string, unit: "money" | "g" | "%" | "count" | "words" = "money", placeholder = "0.00", error?: string) => <Amount key={key} label={label} unit={unit} value={r[key]} placeholder={placeholder} error={error} onChange={(v) => set({ [key]: v })} />;
  const base = (label: string) => box("base", label, "money", "0.00", err?.at === "base" ? err.text : undefined);
  const item = goods[0], weights = [500, 1000, 2000, 5000];
  const tries: [string, number | null][] = !item ? [] : type === "weight"
    ? weights.map((g) => [weightWords(g), tryWay(r, zone, draft, { ...item, grams: g }, 1, home)])
    : [1, 2, 5].map((n) => [`${n} × ${item.name}`, tryWay(r, zone, draft, item, n, home)]);
  const use = () => { if (wrong) return setTried(true); onUse(zone.id, { ...r, name: String(r.name).trim() }); };
  // The limits are for a few shops, so they stay folded until one is set (the ready-made ones set their own).
  const limited = LIMITS.some((k) => !isBlank(r[k])) || r.enabled === false;
  const unpriced = paid && isBlank(r.base) && (type === "flat" || type === "order");

  return (
    <Dialog open onClose={onClose} title={isNew ? "Add a way to deliver" : `Price for ${zoneName(zone)}`} unsaved={JSON.stringify(r) !== JSON.stringify(start)}
      footerStart={!isNew && (zone.rates || []).length > 1 ? <GhostButton className="shn-remove" onClick={() => onDelete(zone.id, r.id)}>Delete</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={use}>Use this</PrimaryButton></>}>
      <div className="shn-win" onKeyDown={onEnter(use)}>
        {isNew && <><Chips label="Start from" hideLabel options={KINDS} value={kind} onChange={(k) => { setKind(k); begin(zone, k); setTried(false); }} />
          <SelectField label="Where" value={at} onChange={(e) => { setAt(e.target.value); if (kind !== "own") begin(zones.find((z) => z.id === e.target.value), kind); }}>{zones.map((z) => <option key={z.id} value={z.id}>{zoneName(z)}</option>)}</SelectField></>}
        <Amount wide unit="words" label="Name people see at checkout" value={r.name} placeholder="Such as Express" error={err?.at === "name" ? err.text : undefined} onChange={(v) => set({ name: v })} />
        <Chips label="How it's priced" options={type === "pickup" ? [...WAYS, { value: "pickup", label: "They collect it" }] : WAYS} value={type} onChange={(t) => set({ type: t })} />
        <div className="shn-three">
          {type === "flat" && [base("First one"), box("additional", "Each one after")]}
          {type === "order" && base("Price an order")}
          {type === "weight" && [base("Starts at"), box("perKg", "Plus, for each kg")]}
          {type === "percent" && [base("Starts at"), box("percent", "Plus this share of the order", "%", "10")]}
          {box("deliveryDays", type === "pickup" ? "Ready in, days" : "Days", "words", "3–7")}
        </div>
        {tries.length > 0 && <section className="shn-tile" data-tone="sky" aria-label="What people pay"><h3>People in {zoneName(zone)} pay</h3><ul className="shn-steps" role="status">{tries.map(([label, n]) => <li key={label}><span>{label}</span><b>{unpriced ? "…" : n === null ? "Not offered" : price(n)}</b></li>)}</ul></section>}
        <FoldSection key={kind} title="Limits and extras" summary="Optional. Only for some orders, free over an amount, a handling fee, or hidden for now." needs={limited || err?.at === "rules"}>
          <div className="shn-win"><h3>Only show it when</h3>
          <div className="shn-two">{box("minPrice", "The order is at least", "money", "Any")}{box("maxPrice", "and at most", "money", "Any")}{box("minWeight", "The parcel is at least", "g", "Any")}{box("maxWeight", "and at most", "g", "Any")}{box("minItems", "They buy at least", "count", "Any")}{box("maxItems", "and at most", "count", "Any")}
            {paid && [box("freeOver", "Free over", "money", "Never"), box("handlingFee", "Handling fee")]}</div>
          {err?.at === "rules" && <p className="shn-bad" role="alert">{err.text}</p>}
          <Amount wide unit="words" label={w("Note to yourself")} value={r.note} placeholder="Such as Tracked" onChange={(v) => set({ note: v })} />
          <Toggle label="Show it at checkout" checked={r.enabled !== false} onChange={(v) => set({ enabled: v })} />
          </div>
        </FoldSection>
      </div>
    </Dialog>
  );
}
