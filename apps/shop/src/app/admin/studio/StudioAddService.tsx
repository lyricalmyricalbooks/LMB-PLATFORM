// Put your service here (28 December 2026): a click on one of the starter's sample services asks for a name, a length and a
// price right beside it, and the service takes that place on the owner's own price list. Saved the way "Your first
// service" saves (overview/QuickFirstService.tsx); StudioAddHere.tsx is the same window for a product.
import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { cleanService, type BookingService, type BookingSettings } from "../../../shared/bookingTimes";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { bookingsAdmin, readBookingSetup } from "../bookingsApi";
import { SHOP_CURRENCY } from "../moneySign";
import { hoursSentence } from "../overview/openerHours";
import { typedPrice } from "../overview/openerProducts";
import { PrimaryButton } from "../riso/components";
import { AddHereWindow, type AddHereSpot } from "./StudioAddHere";
import { friendlyError } from "./friendlyError";

export type NewService = { name: string; minutes: string; price: string; places: string };
type Wrong = { field: "name" | "minutes" | "price" | "places" | "save"; words: string };
export const LENGTHS = [15, 30, 45, 60, 75, 90, 120];
const lengthWords = (m: number) => m < 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? "hour" : "hours"}`.replace("1.25", "1¼").replace("1.5", "1½");

/** The first thing missing from a service, in the owner's words; null when people can book it. A price of 0 is free. */
export function missingFromService(s: NewService, group: boolean): Wrong | null {
  if (!s.name.trim()) return { field: "name", words: "Give it a name." };
  if (!/^\d+$/.test(s.minutes.trim()) || +s.minutes < 5 || +s.minutes > 480) return { field: "minutes", words: "Say how long it takes, from 5 to 480 minutes." };
  const price = typedPrice(s.price);
  if (!(price === 0 || (price >= 0.5 && price <= 10000))) return { field: "price", words: "Add a price, or 0 if it’s free." };
  if (group && !(/^\d{1,3}$/.test(s.places.trim()) && +s.places >= 2)) return { field: "places", words: "Say how many people can join, 2 or more." };
  return null;
}

export function StudioAddService({ spot, places = 1, photos, settings, live, narrow, onSaved, onLook, onHide, onClose }: {
  /** `category` is the group on the price list the sample sits in. */ spot: AddHereSpot;
  /** How many people the clicked sample takes at once: a class asks for its own number. */ places?: number; /** The sample has a photo, so the part looks best with one. */ photos?: boolean;
  settings: BookingSettings | null; /** Shoppers can already book online. */ live: boolean; narrow: boolean;
  onSaved: (made: BookingService, turnedOn: boolean) => void;
  onLook: (() => void) | null; onHide: (() => void) | null; onClose: () => void;
}) {
  const ids = useId(), group = places > 1;
  const [draft, setDraft] = useState<NewService>({ name: "", minutes: "60", price: "", places: group ? String(places) : "1" }), [other, setOther] = useState(false);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null), [inGroup, setInGroup] = useState(true), [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Wrong | null>(null);
  // One try, one service: pressing again after a lost connection finds the first instead of adding it twice.
  const id = useRef(""), uploaded = useRef<{ file: File; url: string } | null>(null);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  const set = (patch: Partial<NewService>) => { setDraft(d => ({ ...d, ...patch })); setWrong(null); };
  const bad = (field: Wrong["field"]) => wrong?.field === field || undefined;

  const save = async () => {
    if (busy) return;
    const missing = missingFromService(draft, group);
    if (missing) { setWrong(missing); return; }
    setWrong(null); setBusy(true);
    try {
      const facts = await readBookingSetup(), name = draft.name.trim();
      let made = facts.services.find(s => s.id === id.current);
      if (!made) {
        if (facts.services.some(s => s.name.trim().toLowerCase() === name.toLowerCase())) { setWrong({ field: "name", words: "You already have a service with this name." }); return; }
        id.current ||= crypto.randomUUID();
        if (photo && uploaded.current?.file !== photo.file) uploaded.current = { file: photo.file, url: (await uploadBookPhoto(photo.file)).url };
        const priceMinor = Math.round(typedPrice(draft.price) * 100);
        const service = cleanService({ name, minutes: +draft.minutes, payment: priceMinor ? "atShop" : "free", priceMinor, places: group ? +draft.places : 1,
          ...(spot.category && inGroup ? { group: spot.category } : {}), ...(photo && uploaded.current ? { photo: uploaded.current.url } : {}),
          active: true, order: Math.min(999, facts.services.reduce((most, s) => Math.max(most, s.order || 0), 0) + 1) }, id.current);
        if ("problem" in service) { setWrong({ field: "save", words: service.problem }); return; }
        made = (await bookingsAdmin<{ service: BookingService }>("saveService", { service })).service;
      }
      let turnedOn = false;
      // The service is in the shop by now: a miss here leaves online booking off, which Publish says.
      if (!live && online) turnedOn = await bookingsAdmin("setLive", { live: true }).then(() => true, () => false);
      onSaved(made, turnedOn); onClose();
    } catch (err) {
      setWrong({ field: "save", words: friendlyError(err, "save your service") });
    } finally { setBusy(false); }
  };

  return <AddHereWindow spot={spot} narrow={narrow} title={group ? "Put your class here" : "Put your service here"} kind="service" kept={Boolean(draft.name.trim() || draft.price.trim() || photo)} busy={busy}
    changed={`${other} ${wrong?.words} ${photo?.url}`} onClose={onClose} onSave={() => void save()}
    foot={[...(onLook ? [{ label: "Change how this part looks", onClick: onLook }] : []), ...(onHide ? [{ label: "Hide the samples", onClick: onHide }] : [])]}>
    <div className="studio-addhere-field"><label htmlFor={`${ids}-name`}>Name</label>
      <input id={`${ids}-name`} className="rp-input" value={draft.name} maxLength={80} disabled={busy} data-autofocus="" aria-invalid={bad("name")} placeholder="What is it called?" onChange={e => set({ name: e.target.value })} /></div>
    <div className="studio-addhere-pair">
      <div className="studio-addhere-field"><label htmlFor={`${ids}-length`}>Length</label>
        <select id={`${ids}-length`} className="rp-select" value={other ? "other" : draft.minutes} disabled={busy} onChange={e => { setOther(e.target.value === "other"); set({ minutes: e.target.value === "other" ? "" : e.target.value }); }}>
          {LENGTHS.map(m => <option key={m} value={m}>{lengthWords(m)}</option>)}
          <option value="other">Other</option>
        </select></div>
      <div className="studio-addhere-field"><label htmlFor={`${ids}-price`}>Price</label>
        <span className="studio-addhere-price"><input id={`${ids}-price`} className="rp-input" inputMode="decimal" value={draft.price} disabled={busy} aria-invalid={bad("price")} placeholder="0.00"
          onChange={e => set({ price: e.target.value })} onBlur={() => { const n = typedPrice(draft.price); if (n > 0) set({ price: n.toFixed(2) }); }} /><em>{SHOP_CURRENCY}</em></span></div>
    </div>
    {(other || group) && <div className="studio-addhere-pair">
      {other && <div className="studio-addhere-field"><label htmlFor={`${ids}-minutes`}>Minutes</label>
        <input id={`${ids}-minutes`} className="rp-input" inputMode="numeric" value={draft.minutes} disabled={busy} aria-invalid={bad("minutes")} placeholder="50" onChange={e => set({ minutes: e.target.value })} /></div>}
      {group && <div className="studio-addhere-field"><label htmlFor={`${ids}-places`}>People at once</label>
        <input id={`${ids}-places`} className="rp-input" inputMode="numeric" value={draft.places} disabled={busy} aria-invalid={bad("places")} onChange={e => set({ places: e.target.value })} /></div>}
    </div>}
    <label className="studio-addhere-photo" data-small="" data-filled={photo ? "" : undefined}>
      {photo ? <><img src={photo.url} alt="" /><span>Change the photo</span></> : <><ImagePlus size={20} aria-hidden="true" /><strong>Add a photo</strong><small>{photos ? "The others here have one" : "If you like"}</small></>}
      <input type="file" accept="image/*" className="rp-sr-only" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) setPhoto({ file, url: URL.createObjectURL(file) }); }} />
    </label>
    {spot.category && <label className="studio-addhere-tick"><input type="checkbox" checked={inGroup} disabled={busy} onChange={e => setInGroup(e.target.checked)} />Show it in “{spot.category}”</label>}
    {!live && <label className="studio-addhere-tick"><input type="checkbox" checked={online} disabled={busy} onChange={e => setOnline(e.target.checked)} /><span>People can book it online{settings && <small>{hoursSentence(settings.hours, false)}</small>}</span></label>}
    {wrong && <p role="alert" className="studio-addhere-wrong">{wrong.words}</p>}
    <PrimaryButton type="submit" disabled={busy}>{busy ? "Adding it…" : "Put it in my shop"}</PrimaryButton>
  </AddHereWindow>;
}
