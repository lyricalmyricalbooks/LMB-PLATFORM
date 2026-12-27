// One shipping profile (design approved 27 December 2026): the same page for a new one and for one you have, with one
// Save. What people pay in every place sits beside the prices as they are typed, worked out by checkout's own rules.
// Every edit is a draft (shipDrafts.ts) until Save.
import { useEffect, useState } from "react";
import { ArrowRight, Copy, CreditCard, MapPin, Plus, Scale, Trash2, Truck, TriangleAlert, Unlink, X } from "lucide-react";
import { ActionMenu, IconButton, PageHead, PrimaryButton, SecondaryButton, SelectField } from "../riso/components";
import { StatusBar } from "../riso/FormKit";
import { Stepper } from "../riso/popup";
import { useShopWords } from "../shopWords";
import { Amount, GoodsPhoto, Pile, focusOn, goodsOptions, whenDrawn } from "./shipParts";
import { goesLive } from "./ShipOverview";
import { ShipPick } from "./ShipPick";
import { ShipPlaces } from "./ShipPlaces";
import { ShipWay } from "./ShipWay";
import { asIf, freeBecause, gapsIn, isBlank, isChanged, isPlain, isRest, isStale, listed, many, money, nameOf, newRate, num, placesLine, price, quoteBag, rateLine, reasonOf, restZone, ruleLine, somewhereIn, usualOf, usualPriceFor, weightWords, wrongWith, zoneName, type Draft, type Goods } from "./shipWork";

const FIRST_GOODS = 8;
type Win = { type: "pick" } | { type: "places"; zone?: any } | { type: "way"; zoneId: string; rate?: any } | null;
/** Moves to a box and brings it into view; the page may draw it first. */
export const goTo = (id: string) => whenDrawn(id, (el) => { el.focus({ preventScroll: true }); el.scrollIntoView?.({ block: "center" }); });

export function ShipProfilePage({ draft, profiles, goods, home, sentFrom, live, focus, saving, error, onChange, onSave, onLater, onUndo, onBack, onCopy, onDelete, onAddress }: {
  draft: Draft; profiles: any[]; goods: Goods[]; home: string; sentFrom: string; live: string[]; focus?: string; saving: boolean; error: string;
  onChange: (fn: (d: Draft) => Draft) => void; onSave: () => void; onLater: () => void; onUndo: () => void; onBack: () => void; onCopy: () => void; onDelete: () => void; onAddress: () => void;
}) {
  const w = useShopWords();
  const things = (n: number) => w(many(n, "book"));
  const [win, setWin] = useState<Win>(null), [tried, setTried] = useState(false), [all, setAll] = useState(false);
  const { p } = draft, saved = profiles.find((x) => x.id === p.id), usual = usualOf(profiles), isUsual = !usual || p.id === usual.id, reason = reasonOf(draft.reason);
  const mine = goods.filter((g) => draft.picks.includes(g.id)), zones: any[] = p.zones || [], rest = zones.find(isRest), gaps = gapsIn(zones);
  const left = wrongWith(draft, profiles), bad = (id: string) => tried && left.some((x) => x.at === id), changed = isChanged(draft);
  const hint = reason?.suggest && !isUsual ? goods.filter((g) => reason.suggest!(g) && !draft.picks.includes(g.id) && g.on === usual?.id) : [];
  const from = isUsual ? [] : profiles.filter((x) => x.id !== p.id && x.id !== usual?.id).map((x) => ({ p: x, goods: mine.filter((g) => g.on === x.id) })).filter((x) => x.goods.length);
  useEffect(() => { if (focus) goTo(focus); else focusOn("shn-page"); }, []);

  const edit = (fn: (p: any) => any) => onChange((d) => ({ ...d, touched: true, p: fn(d.p) }));
  const setZones = (fn: (z: any[]) => any[]) => edit((x) => ({ ...x, zones: fn(x.zones || []) }));
  const setRate = (zoneId: string, patch: Record<string, unknown>) => setZones((zs) => zs.map((z) => (z.id === zoneId ? { ...z, rates: [{ ...(z.rates?.[0] || newRate()), ...patch }, ...(z.rates || []).slice(1)] } : z)));
  const setPicks = (picks: string[]) => onChange((d) => ({ ...d, touched: true, picks }));
  const addRest = () => { const z = restZone(draft, profiles); setZones((zs) => [...zs, z]); goTo(`shn-${z.id}-base`); };
  const takeOut = (z: any) => { setZones((zs) => zs.filter((x) => x.id !== z.id)); goTo(isRest(z) ? "shn-rest" : "shn-addplace"); };
  const blocked = () => { setTried(true); if (left[0]) goTo(left[0].at); };
  const beside = (z: any) => {
    const r = z.rates?.[0];
    if (isUsual) { const was = saved?.zones?.find((x: any) => x.id === z.id)?.rates?.[0]; return was && !isBlank(was.base) && !isBlank(r?.base) && num(was.base) !== num(r.base) ? `was ${money(num(was.base))}` : ""; }
    const u = usualPriceFor(z, zones, profiles, home);
    return u === null ? "" : !isBlank(r?.base) && num(r.base) === u ? "same as usual" : `usually ${money(u)}`;
  };
  const firstPlain = zones.find((z) => isPlain(z.rates?.[0]));

  return (
    <>
    <div className="shn" data-page id="shn-page" tabIndex={-1} role="group" aria-label={draft.isNew ? "New profile" : nameOf(saved || p)}>
      <PageHead title={draft.isNew ? "New profile" : nameOf(saved || p)} back={{ label: "Profiles", onClick: onBack }} />
      {isStale(draft, saved) && <p className="shn-stale" role="status"><TriangleAlert size={18} aria-hidden /><span>This profile was changed somewhere else after you started. Saving replaces it with what you see here.</span></p>}
      <div className="shn-cols" inert={saving || undefined}>
        <div className="shn-main">
          <section className="shn-card" aria-label="Name">
            <div className="shn-namerow">
              <label className="shn-name"><span>Name, only you see it</span><input id="shn-name" value={p.name || ""} placeholder="Such as Heavy and large" autoComplete="off" aria-invalid={bad("shn-name") || undefined} onChange={(e) => edit((x) => ({ ...x, name: e.target.value }))} /></label>
              {!draft.isNew && <ActionMenu label="More for this profile" actions={[{ label: "Make a copy", icon: <Copy size={16} aria-hidden />, onSelect: onCopy }, ...(isUsual ? [] : [{ label: "Delete", icon: <Trash2 size={16} aria-hidden />, tone: "danger" as const, onSelect: onDelete }])]} />}
            </div>
          </section>

          <section className="shn-card" aria-labelledby="shn-goods">
            <div className="shn-cardtop"><h2 id="shn-goods">{w("Books")}</h2>{!isUsual && <SecondaryButton id="shn-pick" onClick={() => setWin({ type: "pick" })}>{w("Choose books")}</SecondaryButton>}</div>
            {isUsual && <p className="shn-lead">{profiles.length < 2 ? "Everything you sell uses these prices." : `${things(mine.length)}. Everything you haven't put on another profile, and anything new you add.`}</p>}
            {hint.length > 0 && <div className="shn-hint"><Pile goods={hint} size={36} /><p><b>{hint.length > 3 ? things(hint.length) : listed(hint.map((g) => g.name))}</b> {hint.length === 1 ? "weighs" : "weigh"} {reason!.why}.</p><PrimaryButton size="sm" onClick={() => setPicks([...draft.picks, ...hint.map((g) => g.id)])}>{hint.length === 1 ? "Add it" : `Add all ${hint.length}`}</PrimaryButton></div>}
            {mine.length > 0 ? <ul className="shn-goods">{(all ? mine : mine.slice(0, FIRST_GOODS)).map((g) => (
              <li key={g.id}><GoodsPhoto goods={g} size={44} /><span><b>{g.name}</b><small>{weightWords(g.grams) || "No weight given"}</small></span>{!isUsual && <IconButton label={`Take ${g.name} off`} onClick={() => setPicks(draft.picks.filter((x) => x !== g.id))}><X size={16} aria-hidden /></IconButton>}</li>
            ))}{mine.length > FIRST_GOODS && !all && <li><button type="button" className="shn-link" onClick={() => setAll(true)}>See all {mine.length}</button></li>}</ul>
              : !hint.length && !isUsual && <p className="shn-blank">{w("No books yet. You can save it now and add them later.")}</p>}
            {from.map((x) => <p key={x.p.id} className="shn-moves"><ArrowRight size={16} aria-hidden /><span>{x.goods.length > 3 ? things(x.goods.length) : listed(x.goods.map((g) => g.name))} {x.goods.length === 1 ? "moves" : "move"} here from {nameOf(x.p)} when you save.</span></p>)}
          </section>

          <section className="shn-card" aria-labelledby="shn-where">
            <div className="shn-cardtop"><h2 id="shn-where">Where it goes, and the price</h2></div>
            <p className="shn-lead">{sentFrom ? `Sent from ${sentFrom}. ` : ""}<button type="button" className="shn-link" onClick={onAddress}>{sentFrom ? "Change" : "Add your address"}</button>
              {draft.isNew && !draft.touched && reason && reason.id !== "other" ? ` ${reason.only ? "It starts with your own country only." : reason.free ? "Your own country starts as free." : "The prices are a first guess, worked out from your usual ones."}` : ""}</p>
            <ul className="shn-zones">
              {zones.map((z) => {
                const r = z.rates?.[0], flat = isPlain(r) || !r, others = (z.rates || []).slice(1), carrier = goesLive(live, somewhereIn(z, zones, home)), name = zoneName(z), line = placesLine(z);
                return (
                  <li key={z.id} className="shn-zone" id={`shn-${z.id}-row`} tabIndex={-1} data-lab={z === firstPlain || !flat || undefined} aria-invalid={bad(`shn-${z.id}-row`) || undefined}>
                    <div className="shn-zn"><b>{name}</b>{line && <small>{line}</small>}</div>
                    {flat ? <div className="shn-zp" role="group" aria-label={`Price for ${name}`}>
                      <Amount id={`shn-${z.id}-base`} label="First one" value={r?.base} placeholder="0.00" note={beside(z)} invalid={bad(`shn-${z.id}-base`)} onChange={(v) => setRate(z.id, { base: v })} />
                      <Amount label="Each one after" value={r?.additional} placeholder="0.00" onChange={(v) => setRate(z.id, { additional: v })} />
                      <Amount label="Days" unit="words" value={r?.deliveryDays} placeholder="3–7" onChange={(v) => setRate(z.id, { deliveryDays: v })} />
                    </div> : <div className="shn-zp"><WayLine r={r} onOpen={() => setWin({ type: "way", zoneId: z.id, rate: r })} /></div>}
                    <ActionMenu label={`More for ${name}`} actions={[
                      { label: "Add a way to deliver", icon: <Plus size={16} aria-hidden />, onSelect: () => setWin({ type: "way", zoneId: z.id }) },
                      ...(isRest(z) ? [] : [{ label: "Change the places", icon: <MapPin size={16} aria-hidden />, onSelect: () => setWin({ type: "places", zone: z }) }]),
                      { label: "Price it another way", icon: <Scale size={16} aria-hidden />, onSelect: () => setWin({ type: "way", zoneId: z.id, rate: r || newRate() }) },
                      { label: isRest(z) ? "Stop sending there" : "Take this place out", icon: <Unlink size={16} aria-hidden />, tone: "danger", onSelect: () => takeOut(z) },
                    ]} />
                    {(others.length > 0 || carrier) && <div className="shn-zx">{others.map((x: any) => <WayLine key={x.id} r={x} onOpen={() => setWin({ type: "way", zoneId: z.id, rate: x })} />)}
                      {carrier && <p className="shn-moves"><Truck size={16} aria-hidden /><span>The carrier's live price shows first here. Yours is used if the carrier doesn't answer.</span></p>}</div>}
                  </li>
                );
              })}
              {gaps.length > 0 && <li className="shn-gap"><TriangleAlert size={18} aria-hidden /><p>{gaps.length > 3 ? `${gaps.slice(0, 2).join(", ")} and ${gaps.length - 2} more` : listed(gaps)} can't buy these.</p></li>}
              {!rest && <li className="shn-nowhere" id="shn-rest" tabIndex={-1}><span><b>Everywhere else</b><small>Not sent there. People there can't buy {mine.length === 1 ? "this" : "these"}.</small></span><SecondaryButton onClick={addRest}>Send there too</SecondaryButton></li>}
            </ul>
            <div className="shn-acts"><SecondaryButton id="shn-addplace" icon={<Plus size={18} aria-hidden />} aria-describedby={bad("shn-addplace") ? "shn-noplace" : undefined} onClick={() => setWin({ type: "places" })}>Add a place</SecondaryButton>
              {zones.length > 0 && <SecondaryButton icon={<Truck size={18} aria-hidden />} onClick={() => setWin({ type: "way", zoneId: zones[0].id })}>Add a way to deliver</SecondaryButton>}</div>
            {bad("shn-addplace") && <p className="shn-bad" id="shn-noplace" role="alert">Add at least one place it goes to.</p>}
          </section>

          <section className="shn-card" aria-labelledby="shn-order"><div className="shn-cardtop"><h2 id="shn-order">For the whole order</h2></div>
            <div className="shn-three">
              <Amount label="Free over" value={p.freeShippingOver} placeholder="Never" note="Counts everything in the bag." onChange={(v) => edit((x) => ({ ...x, freeShippingOver: v }))} />
              <Amount label="Packing fee" value={p.handlingFee} placeholder="0.00" note="Added once to each order." onChange={(v) => edit((x) => ({ ...x, handlingFee: v }))} />
              <Amount label="Weight if you gave none" unit="g" value={p.defaultItemWeightG} placeholder="350" note={w("For books with no weight.")} onChange={(v) => edit((x) => ({ ...x, defaultItemWeightG: v }))} />
            </div></section>
        </div>

        <aside className="shn-side" aria-label="What people pay">
          <Pays draft={draft} profiles={profiles} goods={goods} home={home} live={live} isUsual={isUsual} />
          {left.length > 0 && <section className="shn-tile" data-tone="apricot" aria-labelledby="shn-todo"><h2 id="shn-todo">Still to do</h2><ul className="shn-todo">{left.map((x) => <li key={x.text}><button type="button" onClick={() => { setTried(true); goTo(x.at); }}><Plus size={16} aria-hidden /> {x.text}</button></li>)}</ul></section>}
        </aside>
      </div>

      <StatusBar quiet={!changed && !error}
        status={error ? { tone: "warn", text: error } : left.length ? { tone: "warn", text: left.length === 1 ? left[0].text : `${left.length} things still to do` } : { tone: "good", text: "Customers see these prices as soon as you save", short: "Ready to save" }}
        primaryLabel={error ? "Try again" : draft.isNew ? "Save profile" : "Save"} onPrimary={onSave} busy={saving} blocked={left.length > 0} onBlocked={blocked}
        cancelLabel={draft.isNew ? "Finish later" : "Undo changes"} onCancel={draft.isNew ? onLater : onUndo} />
    </div>

      {win?.type === "pick" && <ShipPick draft={draft} goods={goods} profiles={profiles} sort={reason?.sort} onClose={() => setWin(null)} onUse={(picks) => { setPicks(picks); setWin(null); }} />}
      {win?.type === "places" && <ShipPlaces draft={draft} zone={win.zone} profiles={profiles} home={home} onClose={() => setWin(null)} onUse={(next, id) => { setZones(() => next); setWin(null); goTo(`shn-${id}-base`); }} />}
      {win?.type === "way" && <ShipWay draft={draft} zoneId={win.zoneId} rate={win.rate} goods={mine.length ? mine : goods} home={home} onClose={() => setWin(null)}
        onUse={(zoneId, rate) => { setZones((zs) => zs.map((z) => { if (z.id !== zoneId) return z; const rs = z.rates || [], at = rs.findIndex((x: any) => x.id === rate.id); return { ...z, rates: at < 0 ? [...rs, rate] : rs.map((x: any, i: number) => (i === at ? rate : x)) }; })); setWin(null); }}
        onDelete={(zoneId, id) => { setZones((zs) => zs.map((z) => (z.id === zoneId ? { ...z, rates: z.rates.filter((x: any) => x.id !== id) } : z))); setWin(null); goTo(`shn-${zoneId}-row`); }} />}
    </>
  );
}

function WayLine({ r, onOpen }: { r: any; onOpen: () => void }) {
  const off = r.enabled === false;
  return <button type="button" className="shn-openrow" data-way data-off={off || undefined} onClick={onOpen}><CreditCard size={16} aria-hidden /><span><b>{String(r.name || "").trim() || "Price"}</b><small>{off ? "Switched off" : [String(r.deliveryDays || "").trim() && `${String(r.deliveryDays).replace(/\s*days?$/i, "")} days`, ruleLine(r)].filter(Boolean).join(", ")}</small></span><em>{rateLine(r)}</em></button>;
}

/** Every place at once for one of these products, then the same with one of the usual ones in the bag. */
function Pays({ draft, profiles, goods, home, live, isUsual }: { draft: Draft; profiles: any[]; goods: Goods[]; home: string; live: string[]; isUsual: boolean }) {
  const [pick, setPick] = useState(""), [qty, setQty] = useState("1");
  const { p } = draft, usual = usualOf(profiles), mine = goods.filter((g) => draft.picks.includes(g.id)), pool = mine.length ? mine : goods, like = reasonOf(draft.reason)?.suggest;
  const item = pool.find((g) => g.id === pick) || (!mine.length && like && pool.find((g) => like(g) && g.on === usual?.id)) || pool[0];
  if (!item) return null;
  const n = Math.min(999, Math.max(1, Math.floor(Number(qty)) || 1)), bag = [{ goods: item, qty: n, on: p.id }], now = asIf(profiles, draft), zones: any[] = now.find((x) => x.id === p.id)!.zones;
  const free = freeBecause(bag, now), other = isUsual ? null : goods.find((g) => !draft.picks.includes(g.id) && g.id !== item.id && g.on === usual?.id), at = zones[0] ? somewhereIn(zones[0], zones, home) : "";
  const both = other ? [...bag, { goods: other, qty: 1, on: other.on }] : [], mix = other && at ? quoteBag(both, at, now)[0] : undefined, mixFree = mix ? freeBecause(both, now) : 0;
  return (
    <section className="shn-tile" data-tone="sky" aria-labelledby="shn-pays">
      <h2 id="shn-pays">What people pay</h2>
      <div className="shn-ask"><div><GoodsPhoto goods={item} size={44} /><SelectField label="Try it with" hideLabel value={item.id} onChange={(e) => setPick(e.target.value)}>{goodsOptions(pool)}</SelectField><Stepper of={item.name} value={qty} onChange={setQty} max={999} /></div></div>
      <ul className="shn-pays" role="status">
        {zones.map((z) => { const dest = somewhereIn(z, zones, home), qs = quoteBag(bag, dest, now), q = qs[0]; return (
          <li key={z.id}><span><b>{zoneName(z)}</b><small>{!q ? "No price yet" : goesLive(live, dest) ? "If the carrier doesn't answer" : [q.deliveryDays && `${q.deliveryDays} days`, free ? `over ${money(free)}` : "", qs[1] && !free ? `${qs[1].name} ${price(qs[1].price)}` : ""].filter(Boolean).join(", ") || q.name}</small></span><em>{q ? price(q.price) : "Can't buy it"}</em></li>); })}
        {!zones.some(isRest) && <li data-no><span><b>Everywhere else</b></span><em>Can't buy it</em></li>}
      </ul>
      {num(p.handlingFee) > 0 && <p className="shn-small">With your {money(num(p.handlingFee))} packing fee in it.</p>}
      {mix && other && <div className="shn-mix"><p><b>{other.name} in the same bag</b><em>{price(mix.price)}</em></p><small>{mixFree ? `Free, because ${mixFree === num(p.freeShippingOver) ? "this profile is" : "your usual prices are"} free over ${money(mixFree)} and that counts the whole bag.` : `To ${zoneName(zones[0])}. The dearer first price is charged once, then the smaller price for the rest.`}</small></div>}
    </section>
  );
}
