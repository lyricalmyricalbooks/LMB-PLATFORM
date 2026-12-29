// Settings › Shipping › Overview, by place (design approved 27 December 2026): can people buy, what would they pay, and
// what each place costs. A profile's own products and prices are on Profiles. Prices are checkout's (shipWork.ts).
import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, MapPin, Store, Truck, Undo2 } from "lucide-react";
import { returnSettings } from "../../../shared/returnRequests";
import { PriceChecker } from "../PriceChecker";
import { GhostButton, PrimaryButton, SecondaryButton, SelectField } from "../riso/components";
import { Board, BoardTile, RowPic } from "../riso/board";
import { Stepper } from "../riso/popup";
import { useShopWords } from "../shopWords";
import type { ShippingIssue } from "../shippingHealth";
import { GoodsPhoto, OpenRow, Pile, goodsOptions } from "./shipParts";
import { addressOf, boxFor, countryName, destChoices, destName, freeBecause, listed, many, money, nameOf, placeRows, price, quoteBag, somewhereIn, spanWords, stillFilledIn, troubles, usualOf, type Goods, type Trouble } from "./shipWork";

export type Ask = { pick: string; qty: string; dest: string };
/** Ids the desk brings the owner back to after a price is changed. */
export const placeId = (key: string) => `shn-at-${key}`;
const CHECK = "shn-check";

export function ShipOverview({ profiles, goods, home, sentFrom, settings, live, carrierNote, ask, onAsk, hit, last, unfinished, onOpen, onFix, onLeave, onLooked, onAddress, onTab, busy }: {
  profiles: any[]; goods: Goods[]; home: string; sentFrom: string; settings: any;
  /** The countries that see the carrier's own price at checkout. */ live: string[]; carrierNote?: ShippingIssue;
  /** What "What would they pay?" is asking: kept by the desk, so it answers with the new price after one is changed. */ ask: Ask; onAsk: (ask: Ask) => void;
  /** The place whose price was just changed. */ hit: string; /** The place it was opened from: still open. */ last: string; unfinished?: ReactNode;
  /** Opens a profile on what it charges at `dest`; `from` is where to come back to. */ onOpen: (id: string, dest: string, from: string) => void; onFix: (t: Trouble) => void; onLeave: (t: Trouble) => void; onLooked: () => void; onAddress: () => void;
  onTab: (tab: "carrier" | "local" | "returns") => void; busy: boolean;
}) {
  const w = useShopWords();
  const [total, setTotal] = useState(false);
  const things = (n: number) => w(many(n, "book"));
  const list = useMemo(() => troubles(profiles, goods, things), [profiles, goods, w]);
  const stops = list.filter((t) => t.stop), fresh = !stops.length && stillFilledIn(profiles, settings?.design?.showUnderConstruction !== true);
  const fixes = list.length > 0 && (
    <ul className="shn-fixes">{list.map((t) => (
      <li key={t.key}><span><b>{t.text}</b><small>{t.sub}</small></span>
        <span className="shn-do">{t.fix === "rest" && <SecondaryButton size="sm" disabled={busy} onClick={() => onLeave(t)} aria-label={`Leave it: ${t.text}`}>Leave it</SecondaryButton>}
          {t.stop ? <PrimaryButton size="sm" disabled={busy} onClick={() => onFix(t)} aria-label={`${t.act}: ${t.text}`}>{t.act}</PrimaryButton> : <SecondaryButton size="sm" disabled={busy} onClick={() => onFix(t)} aria-label={`${t.act}: ${t.text}`}>{t.act}</SecondaryButton>}</span></li>
    ))}</ul>
  );
  const from = <p className="rp-btile-line">{sentFrom ? <>Sent from {sentFrom}. </> : <>Add the address your orders leave from. </>}<button type="button" className="shn-link" onClick={onAddress}>{sentFrom ? "Change" : "Add it"}</button></p>;

  return (
    <>
    <div className="shn" id="shn-overview" tabIndex={-1} role="group" aria-label="Delivery">
      {unfinished}
      <Board label="Delivery at a glance">
        {stops.length ? (
          <BoardTile title="Can people buy?" tone="apricot">
            <p className="rp-btile-big" data-size="words">{stops.length === 1 ? "One thing stops people buying" : `${stops.length} things stop people buying`}</p>{fixes}
          </BoardTile>
        ) : fresh ? (
          <BoardTile title="Can people buy?" tone="mint" art="parcel">
            <p className="rp-btile-big" data-size="words">Delivery is filled in for you</p>
            <p className="rp-btile-line">These are usual prices for what you sell{sentFrom ? `, sent from ${sentFrom}` : ""}. Look them over before you open.</p>
            <div className="rp-btile-foot"><PrimaryButton onClick={() => onOpen(profiles[0].id, somewhereIn(profiles[0].zones?.[0], profiles[0].zones || [], home), "")}>Check the prices</PrimaryButton><SecondaryButton disabled={busy} onClick={onLooked}>They're fine</SecondaryButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Can people buy?" tone="mint" art={list.length ? undefined : "truck"}>
            <p className="rp-btile-big" data-size="words">{list.length ? "Yes, with something to look at"
              : !goods.length ? w("Your prices are ready for your first book")
                : goods.length === 1 ? w("Yes, your book has a delivery price") : w(`Yes, all ${goods.length} books have a delivery price`)}</p>
            {list.length ? fixes : from}
          </BoardTile>
        )}
        <BoardTile title="What would they pay?" tone="sky" phone>
          {goods.length && profiles.length ? <Check profiles={profiles} goods={goods} home={home} live={live} ask={ask} onAsk={onAsk} onOpen={onOpen} onTotal={() => setTotal(true)} /> : <p className="rp-btile-line">{w("Add a book and a delivery price, then try one here.")}</p>}
        </BoardTile>
      </Board>
      <div className="shn-low">
        <section className="shn-card" aria-labelledby="shn-places"><div className="shn-cardtop"><h2 id="shn-places">Where you send to</h2><small>{w("For one book")}</small></div>
          <Places profiles={profiles} goods={goods} home={home} live={live} hit={hit} last={last} onOpen={onOpen} /></section>
        <section className="shn-card" aria-labelledby="shn-also"><div className="shn-cardtop"><h2 id="shn-also">Also at checkout</h2></div>
          <ul className="shn-list">
            <li><OpenRow media={<RowPic icon={Truck} />} name="Carrier's live prices" onOpen={() => onTab("carrier")} note={carrierNote ? `${carrierNote.label}.` : live.length ? `On for ${live.length > 2 ? `${live.slice(0, 2).map(countryName).join(", ")} and ${live.length - 2} more` : listed(live.map(countryName))}` : "Off. People pay your own prices."} /></li>
            <li><OpenRow media={<RowPic icon={Store} />} name="Pickup and local delivery" onOpen={() => onTab("local")} note={nearbyNote(settings?.localFulfillment)} /></li>
            <li><OpenRow media={<RowPic icon={Undo2} />} name="Returns" onOpen={() => onTab("returns")} note={returnsNote(settings?.returns)} /></li>
          </ul></section>
      </div>
    </div>
    {total && <PriceChecker start={goods.length ? { id: (goods.find((g) => g.id === ask.pick) || goods[0]).id, quantity: Math.min(999, Math.max(1, Math.floor(Number(ask.qty)) || 1)), dest: ask.dest || home } : undefined} onClose={() => setTotal(false)} liveRates={live.length > 0} />}
    </>
  );
}

const on = (list: any) => Array.isArray(list) && list.some((x) => x?.enabled === true);
export function nearbyNote(local: any): string {
  const pickup = local?.enabled === true && on(local.pickupLocations), near = local?.enabled === true && on(local.deliveryZones);
  return pickup && near ? "Both are on" : pickup ? "Pickup is on" : near ? "Local delivery is on" : "Off";
}
export function returnsNote(raw: any): string { const r = returnSettings(raw); return r.enabled ? `Open for ${many(r.windowDays, "day")}` : "Off"; }
/** Whether checkout shows the carrier's own price for a place first. */
export const goesLive = (live: string[], dest: string) => live.includes(addressOf(dest).country);

function Check({ profiles, goods, home, live, ask, onAsk, onOpen, onTotal }: { profiles: any[]; goods: Goods[]; home: string; live: string[]; ask: Ask; onAsk: (ask: Ask) => void; onOpen: (id: string, dest: string, from: string) => void; onTotal: () => void }) {
  const w = useShopWords();
  const { pick, qty } = ask, dest = ask.dest || home, set = (patch: Partial<Ask>) => onAsk({ ...ask, ...patch });
  const item = goods.find((g) => g.id === pick) || goods[0], n = Math.min(999, Math.max(1, Math.floor(Number(qty)) || 1)), lines = [{ goods: item, qty: n }];
  const quotes = quoteBag(lines, dest, profiles), q = quotes[0], at = profiles.find((p) => p.id === item.on) || usualOf(profiles), carrier = goesLive(live, dest), free = q ? freeBecause(lines, profiles) : 0;
  return (
    <>
      <div className="shn-ask">
        <div><GoodsPhoto goods={item} size={44} /><SelectField label={w("Book")} hideLabel value={item.id} onChange={(e) => set({ pick: e.target.value })}>{goodsOptions(goods)}</SelectField><Stepper of={item.name} value={qty} onChange={(v) => set({ qty: v })} max={999} /></div>
        <div><span className="shn-pin" aria-hidden="true"><MapPin size={20} strokeWidth={1.8} /></span><SelectField label="Going to" hideLabel value={dest} onChange={(e) => set({ dest: e.target.value })}>
          {destChoices(home, profiles).map((g) => <optgroup key={g.label} label={g.label}>{g.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>)}
        </SelectField></div>
      </div>
      <div className="shn-answer" role="status">
        <p className="rp-btile-big" data-size="money">{!q ? "Can't buy it" : carrier ? "Carrier's price" : price(q.price)}</p>
        {!q ? <p>{nameOf(at)} isn't sent to {destName(dest, home)}.</p>
          : carrier ? <p>Worked out at checkout. If the carrier doesn't answer, {q.price ? money(q.price) : "nothing"}.</p>
            : <p>{q.name}{q.deliveryDays ? `, ${q.deliveryDays} days` : ""}{quotes[1] && !free ? `, or ${quotes[1].name} for ${quotes[1].price ? money(quotes[1].price) : "nothing"}` : ""}</p>}
        {free > 0 && !carrier && <p>Free because the order is over {money(free)}.</p>}
      </div>
      <div className="rp-btile-foot"><SecondaryButton id={CHECK} onClick={() => onOpen(at.id, dest, CHECK)}>{boxFor(at, dest) === "shn-rest" ? "Send it there" : "Change this price"}</SecondaryButton><SecondaryButton onClick={onTotal}>Add tax and total</SecondaryButton></div>
    </>
  );
}

const FIRST = 12;
/** Every place and what it costs. With one profile a place opens its price; with more, it shows whose price to change. */
function Places({ profiles, goods, home, live, hit, last, onOpen }: { profiles: any[]; goods: Goods[]; home: string; live: string[]; hit: string; last: string; onOpen: (id: string, dest: string, from: string) => void }) {
  const w = useShopWords();
  const rows = useMemo(() => placeRows(profiles, goods, home), [profiles, goods, home]), only = profiles.length === 1 ? profiles[0] : null;
  const [open, setOpen] = useState(() => (only ? "" : rows.find((r) => placeId(r.key) === last)?.key || "")), [all, setAll] = useState(() => rows.findIndex((r) => placeId(r.key) === last) >= FIRST);
  if (!rows.length) return <p className="shn-blank">No places yet. They show here once a profile has one.</p>;
  const shown = all ? rows : rows.slice(0, FIRST);
  return (
    <>
      <ul className="shn-places">{shown.map((r) => (
        <li key={r.key} data-hit={placeId(r.key) === hit || undefined}>
          <button type="button" className="shn-place" id={placeId(r.key)} aria-expanded={only ? undefined : open === r.key} onClick={() => (only ? onOpen(only.id, r.dest, placeId(r.key)) : setOpen(open === r.key ? "" : r.key))}>
            <span><b>{r.name}</b><small>{goesLive(live, r.dest) ? "Carrier's live price first" : r.days ? `${r.days} days` : "No delivery time given"}</small></span>
            <strong>{r.lo === null ? (goods.length ? "Nothing can go" : "") : spanWords(r.lo, r.hi!)}</strong>
            <span data-short={r.short || undefined}>{!r.of ? "" : r.can < r.of ? w(`${r.can} of ${r.of} books`) : r.of === 1 ? w("Your one book") : w(`All ${r.of} books`)}</span>
            {only ? <ChevronRight size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
          </button>
          {open === r.key && (r.by.length ? <ul className="shn-who">{r.by.map((x) => <li key={x.p.id}><OpenRow media={<Pile goods={goods.filter((g) => g.on === x.p.id)} size={28} />} name={nameOf(x.p)} note={w(x.can && x.can < x.n ? `${x.can} of ${x.n} books` : many(x.n, "book"))} value={x.lo && x.hi ? spanWords(x.lo.price, x.hi.price) : "Can't buy it"} onOpen={() => onOpen(x.p.id, r.dest, placeId(r.key))} /></li>)}</ul>
            : <p className="shn-blank">{w("No books to send yet.")}</p>)}
        </li>
      ))}</ul>
      {shown.length < rows.length && <GhostButton onClick={() => setAll(true)}>See all {rows.length} places</GhostButton>}
    </>
  );
}
