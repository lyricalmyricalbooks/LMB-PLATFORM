import { useEffect, useId, useRef, useState } from "react";
import { adminApi } from "../api";
import { kindStarterParcels } from "../kindShippingStarters";
import { HOME_SIGN, US_SHOP } from "../moneySign";
import { LoadingState, SecondaryButton, SelectField } from "../riso/components";
import { PROFILE_STARTERS } from "../shippingProfileStarters";
import {
  editedPrices, shipFromLine, shipFromProblems, shippingStarterFor, starterProfile, USUAL_DAYS, type ShippingMarker, type ShippingStarter,
} from "../shippingStage";
import { useShopSells, useShopWords } from "../shopWords";
import { pressDetailsFrom, pressDetailsProblems, type PressDetails, type PressDetailsField } from "../pressDetails";
import { friendlyError } from "../studio/friendlyError";
import { AddressFields } from "./AddressFields";
import { typedPrice } from "./openerProducts";
import { sampleOrder, useOpenerShop } from "./openerShop";
import { StageFrame, StagePaper } from "./StageFrame";
import { ScrollReveal, StageError, StageSwitch } from "./StageParts";
import { LATER_LABEL, WizardActions } from "./WizardActions";

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);

// The starters this step offers, in the order Settings shows them. "copy" needs another profile, so it isn't here, and
// "blank" isn't either: picking it hid this list, with no way back short of reloading.
const CHOICES = PROFILE_STARTERS.filter(s => s.id !== "copy" && s.id !== "blank") as { id: ShippingStarter; label: string; desc: string }[];
const TITLE = "What should delivery cost?";
const FREE_OVER = 75;
const HOME = US_SHOP ? "the United States" : "Canada";
const CITY = US_SHOP ? "Chicago" : "Toronto";
const money = (n: number) => `${HOME_SIGN}${n.toFixed(2)}`;
const short = (n: number) => `${HOME_SIGN}${Number.isInteger(n) ? n : n.toFixed(2)}`;

/**
 * Get started's delivery step (plan 17.11; setup pages redesign, 22 December 2026): the usual price to each part of the
 * world, ready to change, beside what a shopper is asked for. Saving makes one shipping profile (the Settings starter
 * with these prices). A shop that already has shipping and a full address has nothing to decide here, so the step records
 * itself and the run moves on; a re-run never makes a second profile. `settings` is settings/website as the Overview read it.
 */
export function ShippingStage({ settings, onDone, onOpen }: {
  settings: any;
  onDone: (shipping: ShippingMarker) => Promise<void>;
  onOpen?: (tab: string) => void;
}) {
  const sells = useShopSells();
  const w = useShopWords();
  const shop = useOpenerShop();
  const freeId = useId();
  const location = settings?.location || {};
  const country = String(location.country || "");
  const [choice, setChoice] = useState<ShippingStarter>(() => shippingStarterFor(country));
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [free, setFree] = useState(true);
  const [freeAt, setFreeAt] = useState(String(FREE_OVER));
  const [freeOpen, setFreeOpen] = useState(false);
  const [pickup, setPickup] = useState(false);
  const [other, setOther] = useState(false);
  const [profiles, setProfiles] = useState<any[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The profile made on an earlier press of the button whose step marker then failed to save: a retry only saves the
  // marker, so a flaky connection can't make a second "Standard shipping".
  const made = useRef(false);
  // Set once the step started passing itself (shipping already there), so it saves the marker once.
  const passing = useRef(false);

  const load = () => {
    setLoadError(false);
    adminApi.getShippingProfiles()
      .then(list => setProfiles(Array.isArray(list) ? list : []))
      .catch(() => setLoadError(true));
  };
  useEffect(load, []);

  // Where parcels leave from, asked here when the shop hasn't said yet.
  const [from, setFrom] = useState<PressDetails>(() => pressDetailsFrom(settings, { country }));
  const [fromErrors, setFromErrors] = useState<Partial<Record<PressDetailsField, string>>>({});
  const [asksFrom, setAsksFrom] = useState(() => shipFromProblems(location).length > 0);
  /** Keeps the address; false when something in it is missing. */
  const saveFrom = async (): Promise<boolean> => {
    if (!asksFrom) return true;
    const { name: _name, email: _email, ...wrong } = pressDetailsProblems(from);
    setFromErrors(wrong);
    if (Object.keys(wrong).length) return false;
    const { street, city, state, zip, country: land } = from;
    await adminApi.updateSettings({ location: { ...location, street: street.trim(), city: city.trim(), state: state.trim(), zip: zip.trim(), country: land } });
    return true;
  };

  const finish = async (marker: Omit<ShippingMarker, "at">) => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await onDone({ at: new Date().toISOString(), ...marker });
    } catch (e) {
      setError(friendlyError(e, "save your shipping"));
      setBusy(false);
    }
  };

  const problems = shipFromProblems(location);
  const line = shipFromLine(location);
  const hasProfiles = !!profiles && profiles.length > 0;
  // Nothing to decide: the shop already ships and knows where from. The step records itself (a skip makes nothing).
  const passes = hasProfiles && problems.length === 0;
  useEffect(() => {
    if (!passes || passing.current) return;
    passing.current = true;
    void finish({ skipped: true });
  }, [passes]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) {
    return (
      <StageFrame title={TITLE}>
        <p role="alert" className="rp-stage-error">Your shipping couldn't be read. Check your connection.</p>
        <div style={{ marginTop: 16 }}><SecondaryButton onClick={load}>Try again</SecondaryButton></div>
      </StageFrame>
    );
  }
  if (profiles === null || (passes && !error)) return <StageFrame title={TITLE}><LoadingState label={passes ? "Your shipping is already set up…" : "Reading your shipping…"} /></StageFrame>;

  const address = asksFrom ? (
    <fieldset className="rp-stage-fields" style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}>
      <legend className="rp-setup-legend">Where do you send from?</legend>
      <AddressFields value={from} errors={fromErrors} disabled={busy} askCountry={!country} onChange={(field, words) => { setFrom({ ...from, [field]: words }); setFromErrors({ ...fromErrors, [field]: undefined }); }} />
    </fieldset>
  ) : null;
  /** A shop with prices only had its address missing. */
  const keep = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try { if (await saveFrom()) await onDone({ at: new Date().toISOString(), skipped: true }); }
    catch (e) { setError(friendlyError(e, "save your shipping")); }
    finally { setBusy(false); }
  };

  if (hasProfiles || choice === "blank") {
    return (
      <StageFrame title={hasProfiles ? "Your delivery prices are set" : TITLE}
        sub={hasProfiles ? "You can change them any time in Shipping." : `Delivery from ${country || "your country"} starts empty. Add where you send to and what it costs in Shipping.`}>
        <div className="rp-stage-fields">
          {address}
          {!hasProfiles && <div className="rp-stage-pills"><button type="button" className="rp-stage-pill" disabled={busy} onClick={() => onOpen?.("shipping")}>Open Shipping</button></div>}
          {error && <StageError>{error}</StageError>}
        </div>
        <WizardActions primary={{ label: busy ? "Saving…" : "Save", disabled: busy, onClick: () => void keep() }} />
      </StageFrame>
    );
  }

  const rows = editedPrices(choice, sells);
  const value = (key: string) => typed[key] ?? rows.find(r => r.key === key)!.first;
  const shown = rows.filter(r => r.key !== "far");
  const bad = shown.find(r => !(typedPrice(value(r.key)) >= 0));
  const prices = Object.fromEntries(Object.entries(typed).filter(([k, v]) => rows.some(r => r.key === k) && typedPrice(v) >= 0).map(([k, v]) => [k, typedPrice(v)]));
  const now = editedPrices(choice, sells, { prices });
  const far = now.find(r => r.key === "far");
  const freeAmount = typedPrice(freeAt);
  const freeOver = free && freeAmount > 0 ? freeAmount : null;

  // Saves the starter's one profile with these prices.
  const confirm = async () => {
    if (busy) return;
    if (bad) return setError(`Enter a price for ${bad.zone === "Rest of world" ? "everywhere else" : bad.zone}, or 0 for free.`);
    if (free && !(freeAmount > 0)) { setFreeOpen(true); return setError("Say how much an order must come to before delivery is free, such as 75."); }
    setBusy(true); setError("");
    try {
      if (!(await saveFrom())) { setBusy(false); return; }
      if (!made.current) {
        const profile = starterProfile(choice, newId, sells, { prices, freeOver, pickup });
        if (profile) await adminApi.createShippingProfile(profile);
        made.current = true;
      }
      // A shop that sells something other than books also starts with box sizes for its parcels, only when it has none.
      const boxes = kindStarterParcels(sells);
      if (boxes.length && !((await adminApi.getParcelPresets()) || []).length) await adminApi.saveParcelPresets(boxes);
    } catch (e) {
      setError(friendlyError(e, "save your shipping"));
      setBusy(false);
      return;
    }
    await finish({ starter: choice });
  };

  const order = sampleOrder(shop);
  const homePrice = Number(now[0].first);
  const isFree = freeOver !== null && order.price >= freeOver;
  const pays = isFree ? 0 : homePrice;
  const words = (r: { restOfWorld: boolean }, i: number) => (i === 0 ? USUAL_DAYS.home : r.restOfWorld ? USUAL_DAYS.world : USUAL_DAYS.neighbour).words;

  return (
    <StageFrame title={TITLE} sub={w("We filled in usual prices for books. Change any of them.")} preview={{
      body: (
        <StagePaper title={`Delivery to ${CITY}`} lines={[[order.name, money(order.price)], ["Delivery", isFree ? "Free" : money(homePrice)]]} total={["Total", money(order.price + pays)]}>
          <p data-box=""><span>Standard, {USUAL_DAYS.home.words}</span><b>{isFree ? "Free" : money(homePrice)}</b></p>
          {pickup && <p data-box="" data-off=""><span>Pick up your order</span><b>Free</b></p>}
          {freeOver !== null && !isFree && <>
            <p>Add {money(freeOver - order.price)} more for free delivery.</p>
            <i className="rp-stage-meter" aria-hidden="true"><i style={{ width: `${Math.round((order.price / freeOver) * 100)}%` }} /></i>
          </>}
        </StagePaper>
      ),
      strip: { title: "At checkout", note: isFree ? `${CITY} pays nothing for delivery` : `${CITY} pays ${money(homePrice)}` },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e) => { e.preventDefault(); void confirm(); }}>
        <div className="rp-stage-card" data-prices="">
          {shown.map((r, i) => {
            const zone = r.restOfWorld ? "Everywhere else" : r.zone;
            return (
              <label key={r.key} className="rp-stage-row">
                <span className="rp-stage-row-words"><strong>{zone}</strong><small>{words(r, i)}{i === 0 && far ? `. ${far.zone} ${money(Number(far.first))}` : ""}</small></span>
                <span className="rp-stage-inset"><em aria-hidden="true">{HOME_SIGN}</em><input className="rp-input" inputMode="decimal" aria-label={`Delivery to ${zone}`} value={value(r.key)} disabled={busy} aria-invalid={bad?.key === r.key || undefined}
                  onChange={(e) => { setTyped({ ...typed, [r.key]: e.target.value }); setError(""); }}
                  onBlur={() => { const n = typedPrice(value(r.key)); if (n >= 0) setTyped((was) => ({ ...was, [r.key]: n.toFixed(2) })); }} /></span>
              </label>
            );
          })}
          <StageSwitch title={`Free over ${freeAmount > 0 ? short(freeAmount) : `${HOME_SIGN}…`} in ${HOME}`} checked={free} disabled={busy} onChange={setFree}
            note={w("Nudges people to add one more book.")}
            action={free && !freeOpen ? <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setFreeOpen(true)}>Change</button> : null} />
          {free && freeOpen && (
            <label className="rp-stage-row" htmlFor={freeId}>
              <span className="rp-stage-row-words">Free when an order comes to</span>
              <span className="rp-stage-inset"><em aria-hidden="true">{HOME_SIGN}</em><input id={freeId} className="rp-input" inputMode="decimal" value={freeAt} disabled={busy} autoFocus onChange={(e) => { setFreeAt(e.target.value); setError(""); }} /></span>
            </label>
          )}
        </div>
        <div className="rp-stage-pills">
          <button type="button" className="rp-stage-pill" aria-pressed={pickup} disabled={busy} onClick={() => setPickup(!pickup)}>{pickup ? "Pick-up added" : "Add pick-up"}</button>
          <button type="button" className="rp-stage-pill" aria-expanded={other} disabled={busy} onClick={() => setOther(!other)}>Something else</button>
        </div>
        {other && (
          <ScrollReveal>
            <SelectField label="Where do you send to?" value={choice} disabled={busy} onChange={e => setChoice(e.target.value as ShippingStarter)}>
              {CHOICES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </SelectField>
            <p className="rp-stage-note" style={{ marginTop: 10 }}>Prices by weight, by postal code or from the carrier are in <button type="button" className="rp-link-btn" onClick={() => onOpen?.("shipping")}>Shipping</button>.</p>
          </ScrollReveal>
        )}
        {address}
        {line && !asksFrom && <p className="rp-stage-note" aria-label="Ships from">Sent from {line}. <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setAsksFrom(true)}>Change</button></p>}
        {error && <StageError>{error}</StageError>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions
        primary={{ label: busy ? "Saving…" : "Save", disabled: busy, onClick: () => void confirm() }}
        later={{ label: LATER_LABEL, disabled: busy, onClick: () => void finish({ skipped: true }) }} />
    </StageFrame>
  );
}
