import { useEffect, useState } from "react";
import { providerName } from "../../../lib/shopProfile";
import { adminApi } from "../api";
import { blockersBeforeOpening, UNCHECKED_MESSAGE } from "../launchCheck";
import type { FirstWeekDoc } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import { openerTodoWords } from "../finalCheckStage";
import { givenShopName, policiesToFill, pressDetailsFrom, pressDetailsPatch, pressDetailsProblems, type PressDetails, type PressDetailsField, type SignupFacts } from "../pressDetails";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { currentSells } from "../sells";
import { servicesOnly } from "../servicesSetup";
import { jumpWhenShown } from "../settingsLayout";
import { shippingStarterFor, starterProfile } from "../shippingStage";
import { useShopWords } from "../shopWords";
import { starterFacts, starterPolicy } from "../starterPolicies";
import { sampleSectionsLeft } from "../studio/presetContent";
import { friendlyError } from "../studio/friendlyError";
import type { PolicyKey } from "../../features/site/policyPages";
import { AddressFields } from "./AddressFields";
import { publishChosenWebsite } from "./publishWebsite";
import { deliveryFact } from "./setupCards";
import { FREE_OVER, RETURN_DAYS, untouchedPolicies } from "./startSetup";

const POLICY_NAMES: Partial<Record<PolicyKey, string>> = { shipping: "Delivery", returns: "Returns", privacy: "Privacy", terms: "Terms" };
/** Checks this window puts right itself: the address is asked here, the policies and delivery start from ours. */
const HERE = new Set(["policies", "mailing-address"]);
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

const andList = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/**
 * "Open Juniper Goods?" (new path to creating a shop, 23 December 2026): the last question before a shop opens. What the
 * shop still needs and can be put right here is asked or filled in here, and said plainly; anything else that would stop
 * a sale shows with a button to its page. The launch checks run again, fresh, before the shop opens.
 */
export function OpenShopDialog({ doc, settings, shippingProfiles, others, known, onClose, onOpenShop, onSaved, onGo, onDelivery }: {
  doc: FirstWeekDoc;
  settings: any;
  shippingProfiles?: any[] | null;
  /** What still stops a sale, beyond the cards on Home (setupCards.ts `otherBlockers`). */
  others: ReadinessItem[];
  known: SignupFacts;
  onClose: () => void;
  /** Takes the shop out of private; true when it did. */
  onOpenShop: () => Promise<boolean>;
  /** Something was saved here: Home reads the shop again. */
  onSaved: () => Promise<void> | void;
  onGo: (tab: string) => void;
  /** The delivery page, to check the prices first. */
  onDelivery: () => void;
}) {
  const w = useShopWords();
  const services = servicesOnly(doc), sells = currentSells(doc);
  const name = givenShopName(settings?.info?.name) || givenShopName(known.name) || "your shop";
  const [form, setForm] = useState<PressDetails>(() => pressDetailsFrom(settings, known));
  // What is missing is fixed when the window opens, so a field doesn't vanish while it is typed in.
  const [ask] = useState(() => {
    const p = pressDetailsProblems(pressDetailsFrom(settings, { name: known.name, country: known.country }));
    return { name: !!p.name, email: !!p.email, address: !!(p.street || p.city || p.zip), country: !settings?.location?.country && !known.country };
  });
  const [errors, setErrors] = useState<Partial<Record<PressDetailsField, string>>>({});
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // What the fresh check found that Home didn't know about.
  const [found, setFound] = useState<ReadinessItem[] | null>(null);
  useEffect(() => setFound(null), [others]);

  const empty = policiesToFill(services).filter((k) => !String(settings?.policies?.[k] || "").trim());
  // The new way to start wrote these before the shop had an address: they are written once more, now that it has one.
  const again = doc.done?.startSet ? untouchedPolicies(settings, doc, known) : [];
  const days = Math.floor(Number(settings?.design?.copy?.seoReturnDays)) || 0;
  const setDays = empty.includes("returns") && !days ? RETURN_DAYS : 0;
  const withDays = setDays ? { ...settings, design: { ...(settings?.design || {}), copy: { ...(settings?.design?.copy || {}), seoReturnDays: String(setDays) } } } : settings;
  // A shop that sends things and has no prices yet starts from the usual ones, where its country has them.
  const profile = !services && !shippingProfiles?.length ? starterProfile(shippingStarterFor(form.country), newId, sells, { freeOver: FREE_OVER }) : null;
  const rows = (found ?? others).filter((b) => !HERE.has(b.id) && !(b.id === "shipping" && profile));
  const samples = settings?.design ? sampleSectionsLeft(settings.design) : 0;
  const facts = starterFacts({ ...withDays, info: { ...(settings?.info || {}), name: form.name, email: form.email }, location: { ...(settings?.location || {}), ...form } }, sells, providerName());

  const set = (field: PressDetailsField, value: string) => { setForm({ ...form, [field]: value }); if (errors[field]) setErrors({ ...errors, [field]: undefined }); };

  const open = async () => {
    if (busy || rows.length) return;
    const problems = pressDetailsProblems(form);
    setErrors(problems); setError("");
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      if (ask.name || ask.email || ask.address || ask.country || empty.length || again.length) {
        const from = again.length ? { ...withDays, policies: { ...withDays.policies, ...Object.fromEntries(again.map((k) => [k, ""])) } } : withDays;
        await adminApi.updateSettings(pressDetailsPatch(from, form, { keys: policiesToFill(services), sells, cards: providerName() }));
        if (setDays) await adminApi.setReturnDays(setDays);
      }
      if (profile && !((await adminApi.getShippingProfiles()) || []).length) await adminApi.createShippingProfile(profile);
      await publishChosenWebsite(settings);
      await onSaved();
      // The same checks as everywhere else, read fresh: the shop never opens on what this page remembered.
      const left = await blockersBeforeOpening();
      if (!left) { setError(UNCHECKED_MESSAGE); return; }
      if (left.length) { setFound(left); return; }
      if (!(await onOpenShop())) setError("Your shop didn't open. Try again.");
    } catch (e) {
      setError(friendlyError(e, "open your shop"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} title={`Open ${name}?`} mark={null} size={ask.address ? "md" : "sm"}
      footer={<>
        <GhostButton disabled={busy} onClick={onClose}>Not yet</GhostButton>
        <PrimaryButton busy={busy} disabled={busy || rows.length > 0} onClick={() => void open()}>{busy ? "Opening…" : "Open my shop"}</PrimaryButton>
      </>}>
      <form className="rp-open-ask" noValidate onSubmit={(e) => { e.preventDefault(); void open(); }}>
        <p>Anyone with the link can visit and {services ? "book" : "buy"}. You can close it again at any time.</p>
        {rows.length > 0 && (
          <ul className="rp-open-rows">
            {rows.map((b) => {
              const words = openerTodoWords(b, services, w);
              return (
                <li key={b.id}>
                  <span><strong>{words.title}</strong>{words.why && <small>{words.why}</small>}</span>
                  <SecondaryButton size="sm" onClick={() => { if (b.tab !== "agree-terms") onClose(); onGo(b.tab); if (b.anchor) jumpWhenShown(b.anchor); }}>{words.go || "Open"}</SecondaryButton>
                </li>
              );
            })}
          </ul>
        )}
        {ask.name && <TextField label="Your shop's name" value={form.name} error={errors.name} disabled={busy} maxLength={100} autoComplete="organization" onChange={(e) => set("name", e.target.value)} />}
        {(ask.email || ask.address) && (
          <div className="rp-open-fields">
            <p className="rp-open-why">{ask.address ? "Your address goes on receipts and emails." : "Customers write to this address."}</p>
            {ask.email && <TextField label="Email for customers" type="email" value={form.email} error={errors.email} disabled={busy} autoComplete="email" onChange={(e) => set("email", e.target.value)} />}
            {ask.address && <AddressFields value={form} errors={errors} disabled={busy} askCountry={ask.country} onChange={set} />}
          </div>
        )}
        {(profile || empty.length > 0) && (
          <ul className="rp-open-filled">
            {profile && <li>Delivery starts at the usual prices: {deliveryFact([profile]).replace(/^From/, "from")}. <button type="button" className="rp-link-btn" onClick={onDelivery}>Check them</button></li>}
            {empty.length > 0 && <li>Your {andList(empty.map((k) => (POLICY_NAMES[k] || k).toLowerCase()))} {empty.length === 1 ? "page is" : "pages are"} written for you{setDays ? `, with ${setDays} days for returns` : ""}. <button type="button" className="rp-link-btn" aria-expanded={reading} onClick={() => setReading(!reading)}>{reading ? "Close" : "Read them"}</button></li>}
          </ul>
        )}
        {reading && (
          <div className="rp-open-read" tabIndex={0} role="region" aria-label="Your shop's policies">
            {empty.map((k) => <div key={k}><strong>{POLICY_NAMES[k] || k}</strong>{"\n"}{starterPolicy(k, facts)}{"\n\n"}</div>)}
          </div>
        )}
        {samples > 0 && <p className="rp-open-why">Some of your website is still sample words and photos. <button type="button" className="rp-link-btn" onClick={() => { onClose(); onGo("designer"); }}>Change them</button></p>}
        {error && <p role="alert" className="rp-stage-error">{error}</p>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}
