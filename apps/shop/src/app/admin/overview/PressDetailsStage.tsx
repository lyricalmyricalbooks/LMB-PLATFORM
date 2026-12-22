import { useState } from "react";
import { COUNTRIES } from "../../features/site/shippingZones";
import type { PolicyKey } from "../../features/site/policyPages";
import { adminApi } from "../api";
import { HOME_SIGN, POSTAL_LABEL, US_SHOP } from "../moneySign";
import { nameAndCountryKnown, pressDetailsFrom, pressDetailsPatch, pressDetailsProblems, type PolicyFill, type PressDetails, type PressDetailsField, type SignupFacts } from "../pressDetails";
import { LoadingState, SecondaryButton, SelectField, TextField } from "../riso/components";
import { starterFacts, starterPolicy } from "../starterPolicies";
import { friendlyError } from "../studio/friendlyError";
import { sampleOrder, useOpenerShop } from "./openerShop";
import { StageFrame, StagePaper } from "./StageFrame";
import { StageSwitch } from "./StageParts";
import { WizardActions } from "./WizardActions";

const TITLE = "How can customers reach you?";
const RETURN_DAYS = 30;
const POLICY_NAMES: Partial<Record<PolicyKey, string>> = { shipping: "Delivery", returns: "Returns", privacy: "Privacy", terms: "Terms" };
const money = (n: number) => `${HOME_SIGN}${n.toFixed(2)}`;

/**
 * Get started: contact and policies (plan 17.2; setup pages redesign, 22 December 2026), beside the receipt they go on.
 * `settings` is settings/website as the Overview read it: undefined while it loads, null when it couldn't be read.
 * `onDone` gets the time once the details are saved; the parent records it on `firstWeek`.
 */
export function PressDetailsStage({ settings, known = {}, fill, onDone, onRetrySettings }: {
  settings: any;
  /** The store policies to fill in with these details when they are still empty (the one list on Home, move 4). */
  fill?: PolicyFill;
  /** What sign-up already asked (brand name, country, sign-in email). A name and country given there are not asked again. */
  known?: SignupFacts;
  onDone: (at: string) => Promise<void>;
  onRetrySettings?: () => void;
}) {
  const shop = useOpenerShop();
  const [form, setForm] = useState<PressDetails | null>(null);
  const [errors, setErrors] = useState<Partial<Record<PressDetailsField, string>>>({});
  const [returns, setReturns] = useState(true);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (settings === undefined) return <StageFrame title={TITLE}><LoadingState label="Loading your details…" /></StageFrame>;
  if (settings === null) {
    return (
      <StageFrame title={TITLE}>
        <p role="alert" className="rp-stage-error">Your details couldn't be read. Check your connection.</p>
        {onRetrySettings && <div style={{ marginTop: 16 }}><SecondaryButton onClick={onRetrySettings}>Try again</SecondaryButton></div>}
      </StageFrame>
    );
  }

  const current = form || pressDetailsFrom(settings, known);
  // Sign-up asked the brand name and country (move 2 of the sign-up plan): they are never asked again.
  const asked = nameAndCountryKnown(settings, known);
  const set = (field: PressDetailsField, value: string) => {
    setForm({ ...current, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  // The policies still empty are written here; one the owner wrote stays word for word.
  const written = (key: PolicyKey) => String((settings?.policies || {})[key] || "").trim();
  const empty = (fill?.keys || []).filter((k) => !written(k));
  const asksReturns = empty.includes("returns");
  const days = Math.floor(Number(settings?.design?.copy?.seoReturnDays)) || 0;
  const returnDays = asksReturns ? (returns ? days || RETURN_DAYS : 0) : days;
  // The policies' wording reads the same number of days shoppers are told, before it is saved.
  const withDays = { ...settings, design: { ...(settings?.design || {}), copy: { ...(settings?.design?.copy || {}), seoReturnDays: String(returnDays) } } };

  const save = async () => {
    if (busy) return;
    const problems = pressDetailsProblems(current);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true); setError("");
    try {
      // Settings first, then the marker: if the save fails the step is still open, and running it again is safe.
      await adminApi.updateSettings(pressDetailsPatch(withDays, current, fill));
      if (asksReturns && returnDays !== days) await adminApi.setReturnDays(returnDays);
      await onDone(new Date().toISOString());
    } catch (e) {
      setError(friendlyError(e, "your details"));
    } finally {
      setBusy(false);
    }
  };

  const services = shop?.kind === "services";
  const order = sampleOrder(shop);
  const delivery = services ? 0 : 6.5;
  const cityLine = [current.city, current.state, current.zip].map((s) => s.trim()).filter(Boolean).join(" ");
  const facts = starterFacts({ ...withDays, info: { ...(settings.info || {}), name: current.name, email: current.email }, location: { ...(settings.location || {}), ...current } }, fill?.sells, fill?.cards);
  const read = <button type="button" className="rp-link-btn" aria-expanded={reading} onClick={() => setReading(!reading)}>{reading ? "Close" : "Read it"}</button>;

  return (
    <StageFrame title={TITLE} sub={services ? "This goes on receipts and your contact page." : "This goes on receipts, parcels and your contact page."} preview={{
      tone: "apricot",
      body: (
        <StagePaper title="Thank you for your order, Ana" lines={[[order.name, money(order.price)], ...(services ? [] : [["Delivery", money(delivery)] as [string, string]])]} total={["Total", money(order.price + delivery)]}
          after={<p data-mark="">{current.name || "Your shop"}<br />{current.street || "Your street"}<br />{cityLine || "Your city"}<br />{current.email || "Your email"}</p>} />
      ),
      strip: { title: "Your receipt", note: "Shows this address" },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {!asked && <TextField label="Brand name" value={current.name} maxLength={100} error={errors.name} placeholder="Moth Press" onChange={(e) => set("name", e.target.value)} />}
        <TextField label="Email" type="email" value={current.email} error={errors.email} placeholder="hello@yourpress.example" autoComplete="email" onChange={(e) => set("email", e.target.value)} />
        <TextField label="Street address" value={current.street} error={errors.street} placeholder="12 Queen Street" autoComplete="address-line1" onChange={(e) => set("street", e.target.value)} />
        <div className="rp-stage-cols" data-three="">
          <div data-wide=""><TextField label="City" value={current.city} error={errors.city} autoComplete="address-level2" onChange={(e) => set("city", e.target.value)} /></div>
          <TextField label={US_SHOP ? "State" : "Province"} value={current.state} autoComplete="address-level1" onChange={(e) => set("state", e.target.value)} />
          <TextField label={POSTAL_LABEL} value={current.zip} error={errors.zip} autoComplete="postal-code" onChange={(e) => set("zip", e.target.value)} />
        </div>
        {!asked && (
          <SelectField label="Country" value={current.country} error={errors.country} onChange={(e) => set("country", e.target.value)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
          </SelectField>
        )}
        {empty.length > 0 && (
          <div className="rp-stage-card">
            {asksReturns
              ? <StageSwitch title={`Returns within ${days || RETURN_DAYS} days`} checked={returns} disabled={busy} onChange={setReturns}
                  note={returns ? "Written for you, in plain words." : "People can cancel until you send it. Written for you."} action={read} />
              : <div className="rp-stage-row"><span className="rp-stage-row-words"><strong>Your shop's policies</strong><small>Written for you, in plain words. {read}</small></span></div>}
            {reading && (
              <div className="rp-stage-read" tabIndex={0} role="region" aria-label="Your shop's policies">
                {[...empty].sort((a, b) => Number(b === "returns") - Number(a === "returns")).map((k) => <div key={k}><strong>{POLICY_NAMES[k] || k}</strong>{"\n"}{starterPolicy(k, facts)}{"\n\n"}</div>)}
                Change the words any time in Settings, under Policies.
              </div>
            )}
          </div>
        )}
        {error && <p role="alert" className="rp-stage-error">{error}</p>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions primary={{ label: busy ? "Saving…" : "Save and continue", busy, onClick: () => void save() }} />
    </StageFrame>
  );
}
