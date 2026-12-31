// Pickup & local delivery on the redesigned Shipping pages (control room switch `newshipping`): one switch, a check of what a
// postal code gets, and every spot and area as a short row that opens in a window. Nothing waits for a Save button.
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Bike, Store, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { quoteLocalFulfillment, type DeliveryZone, type LocalFulfillmentConfig, type PickupLocation } from "../../../shared/localFulfillment";
import { adminApi } from "../api";
import { WORDS } from "../localFields";
import { localProblems } from "../localProblems";
import type { useLocalFulfillmentDraft } from "../LocalFulfillmentSettings";
import { newPickup, newZone, pickupOnHere } from "../pickupHome";
import { ActionMenu, ErrorState, LoadingState, SecondaryButton, Toggle, useConfirm } from "../riso/components";
import { BoardTile, RowPic } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { useSettingsDirty } from "../settingsDirty";
import { friendlyError } from "../settingsLayout";
import { LocalWindow, type LocalKind } from "./LocalWindow";
import { Amount, OpenRow } from "./shipParts";
import { listed, many, price } from "./shipWork";

type Entry = PickupLocation | DeliveryZone;
type Change = (c: LocalFulfillmentConfig) => LocalFulfillmentConfig;
const where = (r: PickupLocation) => [r.address.street, r.address.city].map((x) => x.trim()).filter(Boolean).join(", ") || "No address yet";
const areas = (r: DeliveryZone) => { const all = [...r.postalPrefixes, ...r.postalCodes]; return `${all.slice(0, 3).join(", ")}${all.length > 3 ? ` and ${all.length - 3} more` : ""}${r.minimumSubtotal > 0 ? `, orders from ${price(r.minimumSubtotal)}` : ""}`; };

export function LocalDesk({ draft }: { draft: ReturnType<typeof useLocalFulfillmentDraft> }) {
  const { config, setConfig, saved, setSaved, loaded, notice, busy, setBusy, home, reload } = draft;
  const [open, setOpen] = useState<{ kind: LocalKind; record: Entry; isNew: boolean; broken: boolean } | null>(null);
  const [code, setCode] = useState<string | null>(null), [total, setTotal] = useState("50");
  const [ask, confirmNode] = useConfirm();
  // Every save writes the whole page, so changes wait their turn and each starts from what the one before it left.
  const latest = useRef(config), base = useRef(saved), line = useRef<Promise<unknown>>(Promise.resolve());
  if (!busy) { latest.current = config; base.current = saved; }
  // Something is held here, not saved: only when another spot or area still needs fixing first.
  useSettingsDirty("local-fulfillment", loaded && !!saved && JSON.stringify(saved) !== JSON.stringify(config));
  if (!loaded) return notice ? <ErrorState title="Couldn't load pickup and delivery" description="Check your connection and try again." onRetry={reload} /> : <LoadingState label="Reading your pickup and delivery…" />;

  const L = WORDS[home.country], check = (c: LocalFulfillmentConfig) => localProblems(c, { region: L.region, code: L.code });
  const wrong = check(config), spots = config.pickupLocations.filter((r) => r.enabled), zones = config.deliveryZones.filter((r) => r.enabled);
  const some = spots.length + zones.length > 0, on = config.enabled && some, live = on && !wrong.length;

  /** Saves, or keeps it here while something else on the page can't be saved yet. Gives back why it failed. */
  const keep = (change: Change, said: string): Promise<string> => {
    setBusy(true);
    const turn = line.current.then(async () => {
      let next = change(latest.current);
      try {
        if (!check(next).length) { next = await adminApi.updateLocalFulfillment(next, base.current); base.current = next; setSaved(next); toast.success(said); }
        latest.current = next; setConfig(next); return "";
      } catch (error) { return friendlyError(error, "save pickup & local delivery"); }
      finally { if (line.current === turn) setBusy(false); }
    });
    line.current = turn;
    return turn;
  };
  const now = async (change: Change, said: string) => { const why = await keep(change, said); if (why) toast.error(why); };
  const offer = (yes: boolean) => {
    if (!yes) return void now((c) => ({ ...c, enabled: false }), "Pickup and delivery are off");
    if (some) return void now((c) => ({ ...c, enabled: true }), "Pickup and delivery are on");
    // Nothing to offer yet: the first one is switched on, or a free pickup is made from the shop's own address.
    if (!config.pickupLocations.length && config.deliveryZones.length) return void now((c) => ({ ...c, enabled: true, deliveryZones: c.deliveryZones.map((z, i) => (i ? z : { ...z, enabled: true })) }), "Local delivery is on");
    const next = pickupOnHere(config, home), first = next.pickupLocations[0];
    // The province or state sets the tax on a pickup order, so a shop that hasn't said where it is says so first.
    if (check({ ...next, pickupLocations: [first], deliveryZones: [] }).length) return setOpen({ kind: "pickupLocations", record: first, isNew: !config.pickupLocations.length, broken: true });
    void now((c) => pickupOnHere(c, home), "Pickup is on");
  };
  const put = (kind: LocalKind, record: Entry): Change => (c) => {
    const list: Entry[] = c[kind], had = list.find((r) => r.id === record.id);
    // Switching on the only one there is means offering it. One that was on already may be paused on purpose, so it stays so.
    const first = record.enabled && !had?.enabled && ![...c.pickupLocations, ...c.deliveryZones].some((r) => r.enabled);
    return { ...c, enabled: c.enabled || first, [kind]: had ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record] };
  };
  const move = (kind: LocalKind, id: string, by: number) => void now((c) => {
    const list: Entry[] = [...c[kind]], from = list.findIndex((r) => r.id === id);
    if (list[from] && list[from + by]) [list[from], list[from + by]] = [list[from + by], list[from]];
    return { ...c, [kind]: list };
  }, "Order saved");
  const remove = async (kind: LocalKind, record: Entry) => {
    const what = kind === "pickupLocations" ? "pickup spot" : "delivery area";
    if (!(await ask({ title: `Remove this ${what}?`, message: `${record.name ? `“${record.name}”` : `This ${what}`} goes from checkout straight away. To hide it for a while, switch it off instead.`, confirmLabel: "Remove" }))) return;
    setOpen(null);
    void now((c) => ({ ...c, [kind]: (c[kind] as Entry[]).filter((r) => r.id !== record.id) }), "Removed");
  };

  const rows = (kind: LocalKind) => (config[kind] as Entry[]).map((r, i, all) => {
    const bad = wrong.find((p) => p.id === r.id), name = r.name || (kind === "pickupLocations" ? "Pickup spot" : "Delivery area");
    return <li key={r.id}>
      <OpenRow media={<RowPic icon={kind === "pickupLocations" ? Store : Bike} tone={bad || !r.enabled ? undefined : kind === "pickupLocations" ? "mint" : "apricot"} />} name={name}
        note={bad ? <span className="shn-needs">{bad.text}</span> : kind === "pickupLocations" ? where(r as PickupLocation) : areas(r as DeliveryZone)}
        value={bad ? "Fix" : r.enabled ? price(r.price) : "Off"} onOpen={() => setOpen({ kind, record: r, isNew: false, broken: !!bad })} />
      {all.length > 1 && <ActionMenu label={`More for ${name}`} actions={[
        ...(i ? [{ label: "Move up", icon: <ArrowUp size={16} aria-hidden />, onSelect: () => move(kind, r.id, -1) }] : []),
        ...(i < all.length - 1 ? [{ label: "Move down", icon: <ArrowDown size={16} aria-hidden />, onSelect: () => move(kind, r.id, 1) }] : []),
        { label: "Remove", icon: <Trash2 size={16} aria-hidden />, tone: "danger" as const, onSelect: () => void remove(kind, r) },
      ]} />}
    </li>;
  });
  const card = (kind: LocalKind, title: string, add: string, none: string, fresh: () => Entry) => (
    <section className="shn-card" aria-label={title}>
      <div className="shn-cardtop"><h2>{title}</h2><SecondaryButton size="sm" disabled={busy} onClick={() => setOpen({ kind, record: { ...fresh(), enabled: true }, isNew: true, broken: false })}>{add}</SecondaryButton></div>
      {config[kind].length ? <ul className="shn-list" data-menus={config[kind].length > 1 || undefined}>{rows(kind)}</ul> : <p className="shn-blank">{none}</p>}
    </section>
  );

  const typed = code ?? home.zip, quotes = quoteLocalFulfillment(config, { country: home.country, zip: typed }, total.trim() === "" ? NaN : Number(total), [{ quantity: 1 }]);
  const offered = listed([spots.length && `collect from ${many(spots.length, "spot")}`, zones.length && `have it brought to ${many(zones.length, "area")} nearby`].filter(Boolean) as string[], "or");
  return (
    <div className="shn">
      <div className="shn-local">
        <BoardTile title="At checkout" media={<TileArt name="store" />} tone={wrong.length ? "apricot" : on ? "mint" : "sky"}>
          <p className="rp-btile-big" data-size="words">{wrong.length ? "Hidden until this is fixed" : !on ? "Pickup and local delivery are off" : spots.length && zones.length ? "Pickup and local delivery are on" : spots.length ? "Pickup is on" : "Local delivery is on"}</p>
          <p className="rp-btile-line" role="status">{wrong.length ? `${wrong[0].line}${wrong.length > 1 ? ` There ${wrong.length === 2 ? "is 1 more thing" : `are ${wrong.length - 1} more things`} to fix.` : ""}`
            : live ? `Shoppers can ${offered}.` : some ? "Your spots and areas are kept. Switch them back on any time." : home.city ? `Start with free pickup in ${home.city}. You can change the rest later.` : "Start with free pickup at your shop. You can change the rest later."}</p>
          <div className="rp-btile-foot"><Toggle label={some || config.deliveryZones.length ? "Offer them at checkout" : "Offer pickup at checkout"} checked={on} disabled={busy} onChange={offer} /></div>
        </BoardTile>
        {card("pickupLocations", "Pickup spots", "Add a spot", "Nowhere to collect from yet.", () => newPickup(home, true))}
        {card("deliveryZones", "Local delivery", "Add an area", "Deliver by hand near you? Add the areas you go to.", newZone)}
        <BoardTile title={L.tryTitle} phone>
          <div className="shn-try"><Amount wide unit="words" label={L.tryLabel} value={typed} placeholder={L.sample} onChange={setCode} /><Amount wide label="Order total" value={total} onChange={setTotal} /></div>
          <div role="status">{quotes.length ? <ul className="shn-offers">{quotes.map((q) => <li key={q.method + q.id}><span>{q.name}</span><b>{price(q.price)}</b></li>)}</ul>
            : <p className="shn-small">{!typed.trim() ? L.ask : !live ? "Nothing is offered at checkout right now." : L.none}</p>}</div>
        </BoardTile>
      </div>
      {open && <LocalWindow key={open.record.id} {...open} home={home} onClose={() => setOpen(null)} onRemove={() => void remove(open.kind, open.record)}
        onSave={async (r) => { const why = await keep(put(open.kind, r), "Saved"); if (!why) setOpen(null); return why; }} />}
      {confirmNode}
    </div>
  );
}
