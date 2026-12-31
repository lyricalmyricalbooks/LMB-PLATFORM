// Settings › Shipping › Profiles: one workspace (Julian's "Shipping Profiles v2" mockup). Pick a profile on the left;
// on the right choose its books, where it ships and the price, and try what a customer pays. Every edit is a draft until
// the Save bar publishes it.
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { adminApi } from "../api";
import { Dialog } from "../riso/components";
import { useShopWords } from "../shopWords";
import { useSettingsDirty } from "../settingsDirty";
import { MONEY_SIGN, SHOP_COUNTRY } from "../moneySign";
import { starterPrices, buildNewProfile, copyZones, type ProfileStarterId, type QuickZonePrice } from "../shippingProfileStarters";
import { describeRateConditions, describeRatePrice, isFlatPriced } from "../shippingHealth";
import { pickedChips, picksOf, takenBy, zoneFromPicks, zoneSummary, lacksEverywhereElse, uncoveredRegions, type Picks } from "./zonePlaces";
import { GENERAL, cleanProfile, nameProblem, normalizeRate, profileHasProblems, savePlan, tryIt, withRate, zoneProblems, zoneRate } from "./profilesWorkspace";
import { ZonePage, type FirstRate } from "./ZonePage";
import { RateEditor, blankRate } from "./RateEditor";
import "./profilesWorkspace.css";
import { Photo, PhotoStack } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";

/** A profile with more products than this shows the first ones and a way to see the rest. */
const GOODS_SHOWN = 23;

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null));
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const home = (SHOP_COUNTRY === "US" ? "US" : "CA") as "CA" | "US";
const bookMap = (books: any[]) => Object.fromEntries(books.map((b) => [b.id, b.shippingProfileId || GENERAL]));
const kindOf = (b: any) => String(b.format || b.kind || b.type || "item").toLowerCase().replace(/^other$/, "item");

const DESTINATIONS: [string, string][] = [
  ["CA-ON", "Canada"], ["CA-YT", "Canada · Yukon"], ["US-NY", "United States"], ["GB", "United Kingdom"],
  ["DE", "Germany"], ["AU", "Australia"], ["JP", "Japan"], ["BR", "Brazil"],
];
const SAMPLE_PRICE = 24;

export function ProfilesWorkspace({ profiles, books, refreshProfiles, reloadBooks, focusProfileId, wizardAsk = 0 }: {
  profiles: any[]; books: any[]; refreshProfiles: () => Promise<any> | void; reloadBooks: () => Promise<any> | void; focusProfileId?: string | null;
  /** Goes up each time Overview's "New profile" is pressed: the wizard opens. */
  wizardAsk?: number;
}) {
  const w = useShopWords();
  // A shop with no prices yet starts on an empty one: the first zone and Save make it, and it's then the default.
  const [starter] = useState(() => ({ id: `new-${newId()}`, name: "Standard shipping", zones: [] as any[] }));
  const base = profiles.length ? profiles : [starter];
  const [draft, setDraft] = useState<any[]>(() => clone(base));
  const [assign, setAssign] = useState<Record<string, string>>(() => bookMap(books));
  const [selected, setSelected] = useState<string>(focusProfileId || profiles[0]?.id || GENERAL);
  const [bookPicker, setBookPicker] = useState(false);
  const [bookQuery, setBookQuery] = useState("");
  const [bookFilter, setBookFilter] = useState<"all" | "general" | "here">("all");
  // The zone page (frame 1c) for a new zone or one zone's places; the rate dialog (frame 1d) for one rate of one zone.
  const [zonePage, setZonePage] = useState<{ zone: any; isNew: boolean } | null>(null);
  const [rateEdit, setRateEdit] = useState<{ zoneId: string; rate: any; isNew: boolean } | null>(null);
  const [wizard, setWizard] = useState(false);
  const [dest, setDest] = useState(DESTINATIONS[0][0]);
  const [cart, setCart] = useState(1);
  const [saving, setSaving] = useState(false);
  const [triedSave, setTriedSave] = useState(false);

  // A fresh load from the store replaces the draft (after Save, or the first time the lists arrive).
  const savedKey = JSON.stringify(profiles) + JSON.stringify(bookMap(books));
  const lastKey = useRef(savedKey);
  useEffect(() => {
    if (lastKey.current === savedKey) return;
    lastKey.current = savedKey;
    setDraft(clone(base));
    setAssign(bookMap(books));
  }, [savedKey]);
  useEffect(() => { if (focusProfileId) setSelected(focusProfileId); }, [focusProfileId]);
  useEffect(() => { if (wizardAsk > 0) setWizard(true); }, [wizardAsk]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(base) || JSON.stringify(assign) !== JSON.stringify(bookMap(books));
  useSettingsDirty("shipping-profiles", dirty);

  const profile = draft.find((p) => p.id === selected) || draft[0];
  const nameOfProfile = (id: string) => draft.find((p) => p.id === id)?.name || "General";
  const booksOn = (id: string) => books.filter((b) => assign[b.id] === (id === starter.id ? GENERAL : id));
  const isGeneral = profile?.id === GENERAL || profile?.id === starter.id;

  const select = (id: string) => { setSelected(id); setBookPicker(false); setZonePage(null); };
  const patch = (fn: (p: any) => any) => setDraft((all) => all.map((p) => (p.id === profile.id ? fn(p) : p)));
  const patchZone = (zid: string, fn: (z: any) => any) => patch((p) => ({ ...p, zones: (p.zones || []).map((z: any) => (z.id === zid ? fn(z) : z)) }));

  // A save that stopped half way: some of it is in the shop, so Discard reads the lists again to show what is there now.
  const halfSaved = useRef(false);
  const discard = () => {
    if (halfSaved.current) { halfSaved.current = false; void Promise.all([refreshProfiles(), reloadBooks()]); }
    setDraft(clone(base)); setAssign(bookMap(books)); setTriedSave(false); setZonePage(null); if (!profiles.some((p) => p.id === selected)) setSelected(GENERAL);
  };

  const save = async () => {
    if (saving) return;
    if (draft.some(profileHasProblems)) { setTriedSave(true); toast.error("Finish the zones marked in red first."); return; }
    setSaving(true);
    try {
      const plan = savePlan(profiles, draft, bookMap(books), assign);
      const ids = new Map<string, string>();
      for (const p of plan.create) {
        const { id: temp, ...rest } = cleanProfile(p);
        const { id } = await adminApi.createShippingProfile(rest);
        ids.set(temp, id);
        // It exists from here on: if a later step fails, Save again must carry on with it, not make a second one.
        setDraft((all) => all.map((x) => (x.id === temp ? { ...x, id } : x)));
        setAssign((a) => Object.fromEntries(Object.entries(a).map(([b, on]) => [b, on === temp ? id : on])));
        setSelected((was) => (was === temp ? id : was));
      }
      for (const id of plan.remove) await adminApi.deleteShippingProfile(id);
      for (const p of plan.update) await adminApi.updateShippingProfile(p.id, cleanProfile(p));
      for (const a of plan.assign) await adminApi.assignProductsToShippingProfile(ids.get(a.profileId) || a.profileId, a.add, a.removed);
      setTriedSave(false);
      halfSaved.current = false;
      await Promise.all([refreshProfiles(), reloadBooks()]);
      toast.success("Shipping saved. Customers see the new prices now.");
    } catch {
      halfSaved.current = true;
      toast.error("Couldn't save everything. Check your connection and press Save again.");
    } finally {
      setSaving(false);
    }
  };

  const duplicate = () => {
    const names = draft.map((p) => p.name);
    let name = `${profile.name} (copy)`; let n = 2;
    while (names.includes(name)) name = `${profile.name} (copy ${n++})`;
    const copy = { ...clone(profile), id: `new-${newId()}`, name, zones: copyZones(profile.zones, newId) };
    setDraft((all) => [...all, copy]);
    select(copy.id);
    toast.success(`Copied as “${name}”.`);
  };
  const remove = () => {
    if (isGeneral) return;
    const moved = booksOn(profile.id).length;
    setAssign((a) => Object.fromEntries(Object.entries(a).map(([b, p]) => [b, p === profile.id ? GENERAL : p])));
    setDraft((all) => all.filter((p) => p.id !== profile.id));
    select(GENERAL);
    toast.success(w(`Deleted. Its ${moved} book${moved === 1 ? "" : "s"} moved to General.`));
  };

  const firstRate = () => ({ id: newId(), name: "Standard shipping", type: "flat", enabled: true, base: "", additional: "", deliveryDays: "", minPrice: null, maxPrice: null });
  const addZone = (rest = false) => {
    const z = { id: newId(), name: rest ? "Everywhere else" : "", countries: [], continents: [], regions: [], restOfWorld: rest, rates: [firstRate()] };
    if (rest) patch((p) => ({ ...p, zones: [...(p.zones || []), z] }));
    else setZonePage({ zone: z, isNew: true });
  };
  const saveZonePage = (saved: any, first: FirstRate | null) => {
    const isNew = !(profile.zones || []).some((z: any) => z.id === saved.id);
    const withFirst = first ? { ...saved, rates: [normalizeRate({ ...firstRate(), ...first })] } : saved;
    patch((p) => ({ ...p, zones: isNew ? [...(p.zones || []), withFirst] : p.zones.map((z: any) => (z.id === saved.id ? withFirst : z)) }));
    setZonePage(null);
  };
  const saveRate = (rate: any) => {
    if (!rateEdit) return;
    patchZone(rateEdit.zoneId, (z) => {
      const rates = [...(z.rates || [])];
      const i = rates.findIndex((x: any) => x.id === rate.id);
      if (i > -1) rates[i] = rate; else rates.push(rate);
      return { ...z, rates };
    });
    setRateEdit(null);
  };

  const photoOf = usePhotoFinder();
  const [allGoods, setAllGoods] = useState(false);
  if (!profile) return null;
  const zones = profile.zones || [];
  const here = booksOn(profile.id);
  const q = bookQuery.trim().toLowerCase();
  const pickerBooks = books.filter((b) => (!q || String(b.title || "").toLowerCase().includes(q))
    && (bookFilter === "all" || (bookFilter === "general" ? assign[b.id] === GENERAL : assign[b.id] === profile.id)));
  const result = tryIt(profile, dest, cart, SAMPLE_PRICE);
  const uncovered = uncoveredRegions(zones);

  if (zonePage) {
    return (
      <ZonePage key={zonePage.zone.id} zone={zonePage.zone} otherZones={zones.filter((z: any) => z.id !== zonePage.zone.id)} home={home}
        isNew={zonePage.isNew} profileName={profile.name || "Profile"} onSave={saveZonePage} onCancel={() => setZonePage(null)} />
    );
  }
  const editingZone = rateEdit ? zones.find((z: any) => z.id === rateEdit.zoneId) : null;

  return (
    <div className="spw">
      <aside className="spw-rail" aria-label="Shipping profiles">
        <div className="spw-strip">
        {draft.map((p) => {
          const zs = p.zones || [];
          const n = booksOn(p.id).length;
          const flat = isFlatPriced(p, draft);
          return (
            <button key={p.id} type="button" className="spw-prof" aria-current={p.id === profile.id} onClick={() => select(p.id)}>
              <PhotoStack size={36} items={booksOn(p.id).slice(0, 3).map((b) => ({ src: photoOf(b), name: b.title }))} />
              <b>{p.name || "Untitled profile"}{!flat && (zs.length === 0 || lacksEverywhereElse(zs)) && <i className="spw-dot" aria-label="Some customers can't buy" />}</b>
              <small>{w(`${n} book${n === 1 ? "" : "s"}`)}{p.id === GENERAL ? " · default" : ""}</small>
              <span>{zs.length ? zs.slice(0, 3).map((z: any) => z.name || "Zone").join(", ") + (zs.length > 3 ? ` · +${zs.length - 3}` : "") : flat ? "Ships everywhere, one flat price" : "Ships nowhere yet"}</span>
            </button>
          );
        })}
        <button type="button" className="spw-newcard" onClick={() => setWizard(true)}><Plus size={16} aria-hidden /> New profile</button>
        </div>
        <p className="spw-foot">{w("Every book is on exactly one profile. Books you haven't moved use General.")}</p>
      </aside>

      <div className="spw-main">
        <section className="spw-card" aria-label="Profile">
          <div className="spw-head">
            <input className="spw-name" aria-label="Profile name" value={profile.name || ""} onChange={(e) => patch((p) => ({ ...p, name: e.target.value }))} />
            <button type="button" className="spw-pill soft" onClick={duplicate}>Duplicate</button>
            {!isGeneral && <button type="button" className="spw-pill danger" onClick={remove}>Delete</button>}
          </div>
        </section>

        <section className="spw-card" aria-labelledby="spw-books">
          <div className="spw-title">
            <div><h2 id="spw-books">{w("1 · Books on this profile")}</h2><p>{isGeneral ? w(`${here.length} book${here.length === 1 ? "" : "s"} use General, the default.`) : w(`${here.length} book${here.length === 1 ? "" : "s"} ship with these prices.`)}</p></div>
            <button type="button" className="spw-pill ink" aria-expanded={bookPicker} onClick={() => setBookPicker((o) => !o)}>{bookPicker ? "Done" : w("Assign books")}</button>
          </div>
          {here.length === 0 ? (
            <div className="spw-empty">{w("No books use this profile yet. Press Assign books to move some here.")}</div>
          ) : (
            <ul className="spw-goods">
              {(allGoods ? here : here.slice(0, GOODS_SHOWN)).map((b) => (
                <li key={b.id}><Photo src={photoOf(b)} name={b.title || ""} size={44} /><span>{b.title || "Untitled"}</span>
                  {!isGeneral && <button type="button" aria-label={`Move ${b.title} to General`} onClick={() => setAssign((a) => ({ ...a, [b.id]: GENERAL }))}>✕</button>}
                </li>
              ))}
              {here.length > GOODS_SHOWN && !allGoods && <li><button type="button" className="spw-goods-more" onClick={() => setAllGoods(true)}>Show all {here.length}</button></li>}
            </ul>
          )}
          {bookPicker && (
            <div className="spw-panel">
              <input type="search" aria-label={w("Find a book")} placeholder={w("Find a book")} value={bookQuery} onChange={(e) => setBookQuery(e.target.value)} />
              <div className="spw-chips" role="group" aria-label="Show">
                {([["all", w("All books")], ["general", "On General"], ["here", "On this profile"]] as const).map(([k, label]) => (
                  <button key={k} type="button" className="spw-filter" aria-pressed={bookFilter === k} onClick={() => setBookFilter(k)}>{label}</button>
                ))}
              </div>
              <div className="spw-books">
                {pickerBooks.map((b) => {
                  const on = assign[b.id] === profile.id;
                  return (
                    <label key={b.id} className={`spw-book${on ? " on" : ""}`}>
                      <input type="checkbox" checked={on} disabled={isGeneral && on} onChange={() => setAssign((a) => ({ ...a, [b.id]: on ? GENERAL : profile.id }))} />
                      <Photo src={photoOf(b)} name={b.title || ""} size={40} />
                      <span><b>{b.title || "Untitled"}</b><small>{kindOf(b)} · {nameOfProfile(assign[b.id])}</small></span>
                    </label>
                  );
                })}
                {pickerBooks.length === 0 && <p className="spw-note">{w("No books match.")}</p>}
              </div>
              <p className="spw-note">Nothing is saved until you press Save.</p>
            </div>
          )}
        </section>

        <section className="spw-card" aria-labelledby="spw-zones">
          <div className="spw-title">
            <div><h2 id="spw-zones">{w("2 · Where these books ship, and the price")}</h2></div>
            <button type="button" className="spw-pill ink" onClick={() => addZone()}>+ Add zone</button>
          </div>
          {(zones.length === 0 || lacksEverywhereElse(zones)) && (
            <div className="spw-gap">
              <div><b>{w("Some customers can't buy these books")}</b><p>{uncovered.length
                ? `${uncovered.map((u) => u.names.length > 3 ? `${u.names.length} places in ${u.country}` : u.names.join(", ")).join(" and ")} and places no zone covers can't check out.`
                : "Places no zone covers can't check out."}</p></div>
              <button type="button" className="spw-pill ink" onClick={() => addZone(true)}>Add “Everywhere else”</button>
            </div>
          )}
          <div className="spw-zones">
          {zones.map((z: any) => (
            <ZoneCard key={z.id} zone={z} others={zones.filter((o: any) => o.id !== z.id)} showProblems={triedSave}
              onPlaces={() => setZonePage({ zone: z, isNew: false })}
              onRate={(rate) => setRateEdit(rate ? { zoneId: z.id, rate, isNew: false } : { zoneId: z.id, rate: blankRate(newId()), isNew: true })}
              onChange={(fn) => patchZone(z.id, fn)}
              onDelete={() => patch((p) => ({ ...p, zones: p.zones.filter((x: any) => x.id !== z.id) }))} />
          ))}
          </div>
          <div className="spw-prices spw-profilefields">
            <label className="spw-field">Free shipping over ({MONEY_SIGN})
              <input inputMode="decimal" placeholder="Optional" value={profile.freeShippingOver ?? ""} onChange={(e) => patch((p) => ({ ...p, freeShippingOver: e.target.value }))} />
            </label>
            <label className="spw-field">Packing fee per order ({MONEY_SIGN})
              <input inputMode="decimal" placeholder="0.00" value={profile.handlingFee ?? ""} onChange={(e) => patch((p) => ({ ...p, handlingFee: e.target.value }))} />
            </label>
            <label className="spw-field">{w("Weight of a book with none set (g)")}
              <input inputMode="numeric" placeholder="e.g. 350" value={profile.defaultItemWeightG ?? ""} onChange={(e) => patch((p) => ({ ...p, defaultItemWeightG: e.target.value }))} />
            </label>
          </div>
        </section>

        <section className="spw-card spw-try" aria-labelledby="spw-try">
          <div className="spw-title"><div><h2 id="spw-try">3 · Try it</h2><p>What a customer pays, with your unsaved changes.</p></div></div>
          <div className="spw-chips" role="group" aria-label="Customer in">
            {DESTINATIONS.map(([code, label]) => <button key={code} type="button" className="spw-filter" aria-pressed={dest === code} onClick={() => setDest(code)}>{label}</button>)}
          </div>
          <div className="spw-chips" role="group" aria-label={w("Books in cart")}>
            {[1, 2, 4].map((n) => <button key={n} type="button" className="spw-filter" aria-pressed={cart === n} onClick={() => setCart(n)}>{w(`${n} book${n === 1 ? "" : "s"}`)}</button>)}
          </div>
          {result.ok ? (
            <div className="spw-result" role="status">
              <span><b>{result.zone}{result.days ? ` · ${result.days} days` : ""}</b><small>{result.line}{result.more ? ` · ${result.more} more option${result.more === 1 ? "" : "s"} at checkout` : ""}</small></span>
              <strong>{MONEY_SIGN}{result.price.toFixed(2)}</strong>
            </div>
          ) : (
            <div className="spw-result no" role="status"><span><b>Can't check out</b><small>No zone covers this place.</small></span></div>
          )}
        </section>
      </div>

      {dirty && (
        <div className="spw-savebar" role="region" aria-label="Unsaved shipping changes">
          <span>Unsaved shipping changes</span>
          <button type="button" className="spw-pill ghost" onClick={discard} disabled={saving}>Discard</button>
          <button type="button" className="spw-pill light" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </div>
      )}

      <RateEditor open={!!rateEdit} rate={rateEdit?.rate || null} zoneName={editingZone?.name || ""}
        otherNames={(editingZone?.rates || []).filter((x: any) => x.id !== rateEdit?.rate.id).map((x: any) => String(x.name || ""))}
        canDelete={!!rateEdit && !rateEdit.isNew && (editingZone?.rates || []).length > 1}
        onSave={saveRate} onClose={() => setRateEdit(null)}
        onDelete={() => { if (rateEdit) patchZone(rateEdit.zoneId, (z) => ({ ...z, rates: (z.rates || []).filter((x: any) => x.id !== rateEdit.rate.id) })); setRateEdit(null); }} />

      <NewProfileWizard open={wizard} onClose={() => setWizard(false)} profiles={draft} books={books} assign={assign}
        onCreate={(p, bookIds) => {
          setDraft((all) => [...all, p]);
          setAssign((a) => ({ ...a, ...Object.fromEntries(bookIds.map((b) => [b, p.id])) }));
          setWizard(false);
          select(p.id);
          toast.success(`“${p.name}” is ready. Press Save to publish it.`);
        }} />
    </div>
  );
}

/* ── One zone: name, places (the zone page), its main price and its other rates ── */

function ZoneCard({ zone, others, showProblems, onPlaces, onRate, onChange, onDelete }: {
  zone: any; others: any[]; showProblems: boolean; onPlaces: () => void; onRate: (rate: any | null) => void; onChange: (fn: (z: any) => any) => void; onDelete: () => void;
}) {
  const w = useShopWords();
  const taken = useMemo(() => takenBy(others), [others]);
  const picks = picksOf(zone);
  const rate = zoneRate(zone) || {};
  const flat = (rate.type || "flat") === "flat";
  const extraRates = (zone.rates || []).slice(1);
  const problems = zoneProblems(zone);
  const setPicks = (p: Picks) => onChange((z) => zoneFromPicks(z, p, z.name));
  const setRate = (k: string, v: string) => onChange((z) => withRate(z, { [k]: v }, newId));
  const chips = pickedChips(picks, taken);

  return (
    <div className="spw-zone" data-bad={showProblems && problems.length ? "" : undefined}>
      <div className="spw-zonehead">
        <input className="spw-zonename" aria-label="Zone name" value={zone.name || ""} placeholder="Zone name" onChange={(e) => onChange((z) => ({ ...z, name: e.target.value }))} />
        <button type="button" className="spw-del" onClick={onDelete}>Delete zone</button>
      </div>
      <div className="spw-chips">
        {chips.slice(0, 4).map((c) => (
          <span key={c.key} className="spw-chip white">{c.label}
            <button type="button" aria-label={`Remove ${c.label}`} onClick={() => setPicks(c.remove(picks))}>✕</button>
          </span>
        ))}
        {chips.length > 4 && <button type="button" className="spw-chip white" onClick={onPlaces}>+{chips.length - 4} more</button>}
        {zone.restOfWorld && chips.length === 0 && <span className="spw-chip white">Everywhere else</span>}
        {!zone.restOfWorld && <button type="button" className="spw-chip dashed" onClick={onPlaces}>{chips.length ? "Edit places" : "+ Add places"}</button>}
      </div>
      {showProblems && problems.includes("places") && <p className="spw-bad">Pick at least one place for this zone.</p>}
      {flat ? (
        <div className="spw-prices">
          <label className="spw-field">{w(`First book (${MONEY_SIGN})`)}<input inputMode="decimal" value={rate.base ?? ""} onChange={(e) => setRate("base", e.target.value)} /></label>
          <label className="spw-field">{w(`Each extra (${MONEY_SIGN})`)}<input inputMode="decimal" value={rate.additional ?? ""} onChange={(e) => setRate("additional", e.target.value)} /></label>
          <label className="spw-field">Days<input value={rate.deliveryDays ?? ""} placeholder="3–5" onChange={(e) => setRate("deliveryDays", e.target.value)} /></label>
        </div>
      ) : (
        <p className="spw-ratebox"><b>{rate.name || "Rate"}</b> · {describeRatePrice(rate)}</p>
      )}
      {showProblems && problems.includes("price") && <p className="spw-bad">{w("Enter the first-book price (0 for free).")}</p>}
      {extraRates.length > 0 && (
        <ul className="spw-rates" aria-label={`Other rates in ${zone.name || "this zone"}`}>
          {extraRates.map((r: any) => (
            <li key={r.id} data-off={r.enabled === false ? "" : undefined}>
              <span><b>{r.name || "Unnamed rate"}</b>{r.enabled === false ? " · off" : ""}<small>{describeRatePrice(r)}{describeRateConditions(r) ? ` · ${describeRateConditions(r)}` : ""}</small></span>
              <button type="button" className="spw-link" aria-label={`Edit rate ${r.name}`} onClick={() => onRate(r)}>Edit</button>
            </li>
          ))}
        </ul>
      )}
      <div className="spw-zonefoot">
        <button type="button" className="spw-link" onClick={() => onRate(zoneRate(zone) || null)}>More rates and rules</button>
        <button type="button" className="spw-link quiet" onClick={() => onRate(null)}>+ Add a rate</button>
      </div>
    </div>
  );
}

/* ── New profile: name and books, then where and price, then review ── */

const STARTERS: { id: ProfileStarterId; label: string }[] = home === "US"
  ? [{ id: "world", label: "US, Canada & everywhere else" }, { id: "north-america", label: "US & Canada only" }, { id: "canada", label: "US only" }, { id: "copy", label: "Copy General" }, { id: "blank", label: "Start empty" }]
  : [{ id: "world", label: "Canada, US & everywhere else" }, { id: "north-america", label: "Canada & US only" }, { id: "canada", label: "Canada only" }, { id: "copy", label: "Copy General" }, { id: "blank", label: "Start empty" }];

function NewProfileWizard({ open, onClose, profiles, books, assign, onCreate }: {
  open: boolean; onClose: () => void; profiles: any[]; books: any[]; assign: Record<string, string>; onCreate: (p: any, bookIds: string[]) => void;
}) {
  const w = useShopWords();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [starter, setStarter] = useState<ProfileStarterId>("world");
  const [prices, setPrices] = useState<QuickZonePrice[]>(() => starterPrices("world"));
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setStep(1); setName(""); setPicked([]); setQuery(""); setStarter("world"); setPrices(starterPrices("world")); setTried(false); } }, [open]);

  const general = profiles.find((p) => p.id === GENERAL);
  const nameErr = nameProblem(name, profiles.map((p) => p.name));
  const priceErr = prices.some((p) => String(p.first).trim() === "" || !(Number(p.first) >= 0));
  const pickStarter = (s: ProfileStarterId) => { setStarter(s); setPrices(s === "copy" || s === "blank" ? [] : starterPrices(s)); };
  const from = [...new Set(picked.map((b) => assign[b]).filter(Boolean))].map((id) => profiles.find((p) => p.id === id)?.name || "General");
  const q = query.trim().toLowerCase();

  const next = () => {
    if (step === 1 && nameErr) { setTried(true); return; }
    if (step === 2 && priceErr) { setTried(true); return; }
    setTried(false);
    if (step < 3) { setStep(step + 1); return; }
    const built = buildNewProfile({ name, starter, prices, copyFrom: starter === "copy" ? general : undefined }, newId);
    onCreate({ id: `new-${newId()}`, ...built }, picked);
  };

  return (
    <Dialog open={open} onClose={onClose} title="New shipping profile" size="lg"
      footer={<>
        <button type="button" className="spw-pill" onClick={() => (step === 1 ? onClose() : setStep(step - 1))}>{step === 1 ? "Cancel" : "Back"}</button>
        <button type="button" className="spw-pill ink" onClick={next}>{step === 3 ? "Create profile" : "Continue"}</button>
      </>}>
      <div className="spw-wiz">
        <div className="spw-steps">
          {["1 Name & books", "2 Where & price", "3 Review"].map((s, i) => <span key={s} className={`spw-step${i + 1 === step ? " now" : i + 1 < step ? " done" : ""}`}>{w(s)}</span>)}
        </div>
        {step === 1 && <>
          <label className="spw-field">Profile name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={w("e.g. Heavy books")} /></label>
          {tried && nameErr && <p className="spw-bad">{nameErr}</p>}
          <span className="spw-mono">{w(`Which books use it? (${picked.length} picked)`)}</span>
          <div className="spw-panel">
            <input type="search" aria-label={w("Find a book")} placeholder={w("Find a book")} value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="spw-books">
              {books.filter((b) => !q || String(b.title || "").toLowerCase().includes(q)).map((b) => {
                const on = picked.includes(b.id);
                return (
                  <label key={b.id} className={`spw-book${on ? " on" : ""}`}>
                    <input type="checkbox" checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== b.id) : [...p, b.id]))} />
                    <span><b>{b.title || "Untitled"}</b><small>{kindOf(b)} · now on {profiles.find((p) => p.id === assign[b.id])?.name || "General"}</small></span>
                  </label>
                );
              })}
            </div>
          </div>
        </>}
        {step === 2 && <>
          <span className="spw-mono">Start from</span>
          <div className="spw-chips">
            {STARTERS.map((s) => <button key={s.id} type="button" className="spw-filter" aria-pressed={starter === s.id} onClick={() => pickStarter(s.id)}>{s.label}</button>)}
          </div>
          {starter === "copy" && <p className="spw-note">The new profile starts with General's zones and prices.</p>}
          {starter === "blank" && <div className="spw-empty">No zones yet. Add them after you create the profile.</div>}
          {prices.map((p, i) => (
            <div key={p.key} className="spw-wizcard">
              <h3>{p.zone}</h3>
              <div className="spw-prices">
                {([["first", w(`First book (${MONEY_SIGN})`)], ["extra", w(`Each extra book (${MONEY_SIGN})`)], ["days", "Delivery days"]] as const).map(([k, label]) => (
                  <label key={k} className="spw-field">{label}<input inputMode={k === "days" ? undefined : "decimal"} placeholder={k === "days" ? "e.g. 3–5" : undefined} value={p[k]} onChange={(e) => setPrices((all) => all.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} /></label>
                ))}
              </div>
            </div>
          ))}
          {tried && priceErr && <p className="spw-bad">{w("Enter the first-book price (0 for free) for every zone.")}</p>}
        </>}
        {step === 3 && (
          <div className="spw-wizcard">
            <h3>{name.trim()}</h3>
            <p className="spw-note">{picked.length ? w(`${picked.length} book${picked.length === 1 ? "" : "s"} move here from ${from.join(", ")}.`) : w("No books move here yet.")}</p>
            {starter === "copy" ? <p className="spw-note">Zones: {(general?.zones || []).map((z: any) => zoneSummary(z)).join(" · ") || "none"}</p>
              : prices.map((p) => <p key={p.key} className="spw-note">{p.zone}: ${Number(p.first).toFixed(2)} first, ${Number(p.extra || 0).toFixed(2)} each extra</p>)}
            <p className="spw-note">Nothing goes live until you press Save.</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
