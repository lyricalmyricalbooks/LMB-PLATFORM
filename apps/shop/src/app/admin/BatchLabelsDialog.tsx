import "./fulfillment.css";
import "./batchLabels.css";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { plainError } from "./plainError";
import { adminApi } from "./api";
import { buyRow, cheapestForRest, labelTotals, needingService, priceRow, rateOf, readyRows, type BoxSize, type LabelRow } from "./batchLabels";
import { suggestedParcelWeightGrams } from "./fulfillment";
import { price, type ParcelPreset } from "./LabelBuyer";
import { presetsInShopUnit, SIZE_UNIT, startingBox } from "./parcelUnits";
import { parcelWeightFor } from "./useLabelPurchase";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "./riso/components";

const plural = (n: number) => (n === 1 ? "" : "s");
const orderName = (o: any) => o.orderId || o.id;
const sameBox = (a: Partial<BoxSize>, b: BoxSize) => (["length", "width", "height"] as const).every((k) => Number(a[k]) === Number(b[k]));

/** Buy a day's labels in one go: one box size, prices for each order, one button with the total on it. */
export function BatchLabelsDialog({ orders, skipped, onClose }: {
  orders: any[];
  /** Ticked orders left out (not packed, not paid, already labelled...). */
  skipped: number;
  /** `bought` = at least one label was bought, so the list should be read again. */
  onClose: (bought: boolean) => void;
}) {
  const [box, setBox] = useState<BoxSize>(() => { const { length, width, height } = startingBox(); return { length, width, height }; });
  const [presets, setPresets] = useState<ParcelPreset[]>([]);
  const [rows, setRows] = useState<LabelRow[]>([]);
  const [busy, setBusy] = useState<"" | "pricing" | "buying">("");
  const [at, setAt] = useState(0);
  const spending = useRef(false);
  const anyBought = useRef(false);

  useEffect(() => {
    let alive = true;
    adminApi.getParcelPresets().then((p) => { if (alive) setPresets(presetsInShopUnit(p)); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const changeBox = (patch: Partial<BoxSize>) => { setBox((b) => ({ ...b, ...patch })); setRows([]); };
  const valid = (["length", "width", "height"] as const).every((k) => Number(box[k]) > 0);
  const priced = rows.length > 0;
  const done = priced && rows.some((r) => r.bought) && !readyRows(rows).length;
  const ready = readyRows(rows);
  const totals = labelTotals(rows).map(price).join(" + ");

  const getPrices = async () => {
    setBusy("pricing");
    const next: LabelRow[] = [];
    for (const [i, order] of orders.entries()) { setAt(i + 1); next.push(await priceRow(order, box)); }
    setRows(next);
    setBusy("");
  };
  const buyAll = async () => {
    if (spending.current) return;
    spending.current = true;
    setBusy("buying");
    const next = [...rows];
    const todo = next.map((r, i) => i).filter((i) => readyRows([next[i]]).length);
    for (const [n, i] of todo.entries()) {
      setAt(n + 1);
      next[i] = await buyRow(next[i]);
      if (next[i].bought) anyBought.current = true;
      setRows([...next]);
    }
    setBusy("");
    spending.current = false;
  };
  const [joining, setJoining] = useState(false);
  const boughtIds = rows.filter((r) => r.bought).map((r) => r.order.id);
  const printAll = async () => {
    // Opened on the press itself, so the browser doesn't block it; filled when the file arrives.
    const tab = window.open("", "_blank");
    setJoining(true);
    try {
      const url = URL.createObjectURL(await adminApi.getCombinedLabels(boughtIds));
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      tab?.close();
      toast.error(plainError(err, "Couldn't join the labels. Print them one by one."));
    } finally {
      setJoining(false);
    }
  };

  // Money is moving: the window stays until every purchase has answered.
  const close = () => { if (!busy) onClose(anyBought.current); };

  return (
    <Dialog open onClose={close} size="lg" title={`Buy labels for ${orders.length} order${plural(orders.length)}`}
      description={skipped ? `${skipped} ticked order${plural(skipped)} left out: not packed yet, or already labelled.` : undefined}
      footer={done ? <>
        <SecondaryButton onClick={close}>Done</SecondaryButton>
        {boughtIds.length > 1 && <PrimaryButton disabled={joining} onClick={() => void printAll()}>{joining ? "Joining the labels…" : `Print all ${boughtIds.length} labels`}</PrimaryButton>}
      </> : <>
        <SecondaryButton disabled={!!busy} onClick={close}>{anyBought.current ? "Close" : "Cancel"}</SecondaryButton>
        {!priced
          ? <PrimaryButton disabled={!!busy || !valid} onClick={() => void getPrices()}>{busy ? `Getting prices ${at} of ${orders.length}…` : "Get prices"}</PrimaryButton>
          : <PrimaryButton disabled={!!busy || !ready.length} onClick={() => void buyAll()}>
              {busy === "buying" ? `Buying label ${at}…` : ready.length ? `Buy ${ready.length} label${plural(ready.length)} · ${totals}` : needingService(rows).length ? "Choose a service first" : "Nothing to buy"}
            </PrimaryButton>}
      </>}>
      <div className="bl">
        {!done && (
          <div className="ss-label-row">
            <span className="rp-label">Box for every order</span>
            {presets.length > 0 && (
              <div className="ss-chips" role="group" aria-label="Saved parcels">
                {presets.map((p) => {
                  const on = sameBox(p.parcel as BoxSize, box);
                  return (
                    <button key={p.name} type="button" className={`ss-chip${on ? " is-on" : ""}`} aria-pressed={on} disabled={!!busy}
                      onClick={() => changeBox({ length: String(p.parcel.length), width: String(p.parcel.width), height: String(p.parcel.height) })}>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="bl-dims">
              {(["length", "width", "height"] as const).map((k) => (
                <TextField key={k} label={`${k[0].toUpperCase() + k.slice(1)} (${SIZE_UNIT})`} type="number" inputMode="decimal" min="0.01" step="0.01"
                  value={box[k]} disabled={!!busy} onChange={(e) => changeBox({ [k]: e.target.value })} />
              ))}
            </div>
            <p className="rp-hint bl-note">Each parcel's weight comes from what is in the order. For a parcel in a different box, buy its label from the order.</p>
          </div>
        )}
        {needingService(rows).length > 0 && !done && (
          <div className="bl-rest">
            <span>{needingService(rows).length} order{needingService(rows).length === 1 ? " needs" : "s need"} a service chosen.</span>
            <SecondaryButton size="sm" disabled={!!busy} onClick={() => setRows(cheapestForRest(rows))}>Use the cheapest for {needingService(rows).length === 1 ? "it" : "all of them"}</SecondaryButton>
          </div>
        )}
        <ul className="bl-list" aria-label="Orders getting a label">
          {orders.map((order, i) => {
            const row = rows[i];
            const weight = parcelWeightFor(suggestedParcelWeightGrams(order));
            const rate = row && rateOf(row);
            return (
              <li key={order.id} className="bl-row">
                <div className="bl-who">
                  <strong>{orderName(order)}</strong>
                  <span className="rp-hint">{[order.customer?.name, order.customer?.address?.city, `${weight.weight} ${weight.mass_unit}`, row && !row.bought && !row.rateId && row.rates.length ? `paid for ${order.shippingMethod}` : ""].filter(Boolean).join(" · ")}</span>
                </div>
                <div className="bl-what">
                  {row?.bought ? (
                    <>
                      <span className="bl-ok">Bought</span>
                      <span className="rp-mono rp-hint">{row.bought.trackingNumber}</span>
                      <a className="bl-print" href={row.bought.labelUrl} target="_blank" rel="noreferrer">Print label</a>
                    </>
                  ) : row?.rates.length ? (
                    <select className="bl-rate" aria-label={`Service for ${orderName(order)}`} value={row.rateId} disabled={!!busy}
                      onChange={(e) => setRows((all) => all.map((r, j) => (j === i ? { ...r, rateId: e.target.value, problem: "" } : r)))}>
                      {!rate && <option value="">Choose a service</option>}
                      {row.rates.map((r) => <option key={r.id} value={r.id}>{`${r.name} · ${price(r)}`}</option>)}
                    </select>
                  ) : null}
                </div>
                {row?.problem && <p className="bl-problem" role="alert">{row.problem}</p>}
              </li>
            );
          })}
        </ul>
        {!done && priced && <p className="rp-hint bl-note">Buying charges your Shippo account. Customers are emailed only when you mark their parcel shipped.</p>}
        {done && <p className="rp-hint bl-note">Print the labels, stick each on its parcel, then tick the orders and press Mark shipped when they leave.</p>}
      </div>
    </Dialog>
  );
}
