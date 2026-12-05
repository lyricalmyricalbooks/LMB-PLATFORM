import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import { adminApi } from "../api";
import { CustomDomainCard } from "../CustomDomainCard";
import { draftFieldUpdate } from "../themeStore";
import { uploadErrorMessage, uploadStudioImage } from "../studio/mediaUpload";
import { POLICY_TITLES, SALE_POLICY_KEYS, type PolicyKey } from "../../features/site/policyPages";
import { STARTER_POLICY_NOTE, starterFacts, withStarter } from "../starterPolicies";
import { TAX_PRESETS, applyTaxPreset, suggestedTaxPresetId } from "../taxPresets";
import { answerTaxRegistration } from "../taxRegistration";
import { US_SHOP } from "../moneySign";
import { useShopSells } from "../shopWords";
import { providerName } from "../../../lib/shopProfile";
import { friendlyError } from "../settingsLayout";
import type { ShippingMarker } from "../shippingStage";
import type { FirstWeekStep } from "../firstWeek";
import { ShippingStage } from "./ShippingStage";
import { Drawer, GhostButton, PrimaryButton, SecondaryButton, SelectField, TextArea } from "../riso/components";

/**
 * Choice F of the calmer admin plan (4 December 2026): the five short setup steps finish inside the guide, in a side
 * panel, instead of sending the owner to a settings page and leaving them to find their way back. Logo, shipping
 * prices, sales tax, store policies and web address; every other step keeps opening its page. Each panel saves on its
 * own button and the guide reads the shop again when it closes (`onChanged`), so the step ticks itself.
 */
export const INLINE_STEPS: ReadonlySet<string> = new Set(["logo", "shipping", "taxes", "policies", "address"]);

export function SetupStepDrawer({ step, settings, services, onShipping, onTick, onChanged, onOpenPage, onOpenTab, onClose }: {
  step: FirstWeekStep | null;
  settings: any;
  /** A services shop needs only privacy and terms. */
  services?: boolean;
  onShipping: (marker: ShippingMarker) => Promise<void>;
  /** Ticks a step by hand (I don't collect tax yet, Keep the free address). */
  onTick: (id: string) => void;
  onChanged: () => void;
  /** Opens the step's full page, for anything the panel doesn't cover. */
  onOpenPage: (step: FirstWeekStep) => void;
  /** Opens another admin page (the shipping step's "Add the address"). */
  onOpenTab?: (tab: string) => void;
  onClose: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const close = () => { if (saved) onChanged(); setSaved(false); onClose(); };
  const done = () => { setSaved(true); };
  if (!step) return null;
  // The full page stays one tap away, at the foot of the panel (not in the footer, which keeps one row on a phone).
  const pageLink = <div className="rp-setup-more"><GhostButton size="sm" onClick={() => { close(); onOpenPage(step); }}>{PAGE_WORDS[step.id] || "Open the full page"}</GhostButton></div>;
  return (
    <Drawer open onClose={close} title={step.title} description={step.why}
      footer={step.id === "policies" && !saved
        ? <><SecondaryButton onClick={close}>Close</SecondaryButton><PrimaryButton type="submit" form="rp-setup-policies">Save policies</PrimaryButton></>
        : <PrimaryButton onClick={close}>{saved ? "Done" : "Close"}</PrimaryButton>}>
      {step.id === "logo" && <LogoPanel settings={settings} onSaved={done} />}
      {step.id === "shipping" && <ShippingStage settings={settings} onDone={async (m) => { await onShipping(m); done(); close(); }}
        onOpen={onOpenTab ? (tab) => { close(); onOpenTab(tab); } : undefined} />}
      {step.id === "taxes" && <TaxPanel settings={settings} onSaved={done} onNotRegistered={() => { onTick("taxes"); close(); }} />}
      {step.id === "policies" && <PoliciesPanel settings={settings} services={services} onSaved={done} />}
      {step.id === "address" && <div className="rp-stack">
        <CustomDomainCard bare fallback={<p className="rp-hint" style={{ margin: 0 }}>Your shop keeps its free address for now.</p>} />
        <div><SecondaryButton onClick={() => { onTick("address"); close(); }}>Keep the free address</SecondaryButton></div>
      </div>}
      {pageLink}
    </Drawer>
  );
}

const PAGE_WORDS: Record<string, string> = {
  logo: "More in Studio", shipping: "All shipping settings", taxes: "All tax settings", policies: "All your shop details", address: "All web address settings",
};

function Saved({ text }: { text: string }) {
  return <p className="rp-hint" role="status" style={{ margin: 0, color: "var(--rp-success-ink, var(--rp-text))" }}>{text}</p>;
}
function Problem({ text }: { text: string }) {
  return text ? <p className="rp-hint" role="alert" style={{ margin: 0, color: "var(--rp-danger)" }}>{text}</p> : null;
}

/** The logo goes into the website's draft, as Studio's own logo button does; Publish in Studio puts it live. */
function LogoPanel({ settings, onSaved }: { settings: any; onSaved: () => void }) {
  const current: string = settings?.draftDesign?.logoUrl || settings?.design?.logoUrl || "";
  const [url, setUrl] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file: File) => {
    setBusy(true); setError(""); setOk(false);
    try {
      const next = await uploadStudioImage(file);
      await draftFieldUpdate({ logoUrl: next });
      setUrl(next); setOk(true); onSaved();
    } catch (e) { setError(uploadErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <div className="rp-stack">
      <div className="rp-setup-logo">
        {url ? <img src={url} alt="Your logo" /> : <span className="rp-hint">No logo yet: your shop shows its name in text.</span>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Upload your logo"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
      <div><SecondaryButton icon={<ImageUp size={16} aria-hidden />} busy={busy} onClick={() => input.current?.click()}>{url ? "Choose another picture" : "Upload your logo"}</SecondaryButton></div>
      {ok && <Saved text="Saved to your website. It shows on your shop when you press Publish in Studio." />}
      <Problem text={error} />
    </div>
  );
}

/** Registered? Then one set of ready-made rates for the shop's country goes in; the full Taxes page fine-tunes. */
function TaxPanel({ settings, onSaved, onNotRegistered }: { settings: any; onSaved: () => void; onNotRegistered: () => void }) {
  const sells = useShopSells();
  const rates = Array.isArray(settings?.taxes?.rates) ? settings.taxes.rates : [];
  const [presetId, setPresetId] = useState(suggestedTaxPresetId(sells));
  const preset = TAX_PRESETS.find((p) => p.id === presetId) || TAX_PRESETS[0];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const add = async () => {
    setBusy(true); setError("");
    try {
      const next = applyTaxPreset(rates, preset);
      await adminApi.updateSettings({ taxes: { ...answerTaxRegistration(settings?.taxes, true), rates: next.rates } });
      setResult(next.added ? `${next.added} ${next.added === 1 ? "rate" : "rates"} added. Checkout adds them from now on.` : "Every place already had a rate. Nothing changed.");
      onSaved();
    } catch (e) { setError(friendlyError(e, "your tax rates")); }
    finally { setBusy(false); }
  };
  if (US_SHOP) return (
    <div className="rp-stack">
      <p className="rp-hint" style={{ margin: 0 }}>Sales tax is set state by state. Add a rate for each state where you collect it in All tax settings below.</p>
      <div><SecondaryButton onClick={onNotRegistered}>I don't collect tax yet</SecondaryButton></div>
    </div>
  );
  return (
    <div className="rp-stack">
      <SelectField label="Ready-made rates" value={presetId} onChange={(e) => setPresetId(e.target.value)} hint={preset.description}>
        {TAX_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </SelectField>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <PrimaryButton busy={busy} onClick={() => void add()}>Add these rates</PrimaryButton>
        <SecondaryButton disabled={busy} onClick={onNotRegistered}>I don't collect tax yet</SecondaryButton>
      </div>
      {result && <Saved text={result} />}
      <Problem text={error} />
    </div>
  );
}

/** Each required policy starts from our wording, filled with the shop's own facts; the owner reads it and saves. */
function PoliciesPanel({ settings, services, onSaved }: { settings: any; services?: boolean; onSaved: () => void }) {
  const sells = useShopSells();
  const keys: PolicyKey[] = services ? ["privacy", "terms"] : [...SALE_POLICY_KEYS];
  const [texts, setTexts] = useState<Record<string, string>>(() => {
    const facts = starterFacts(settings, sells, providerName());
    return Object.fromEntries(keys.map((k) => [k, withStarter(settings?.policies?.[k], k, facts) || ""]));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const save = async () => {
    setBusy(true); setError(""); setOk(false);
    try {
      await adminApi.updateSettings({ policies: { ...(settings?.policies || {}), ...texts } });
      setOk(true); onSaved();
    } catch (e) { setError(friendlyError(e, "your policies")); }
    finally { setBusy(false); }
  };
  return (
    <form id="rp-setup-policies" className="rp-stack" onSubmit={(e) => { e.preventDefault(); if (!busy && keys.every((k) => texts[k]?.trim())) void save(); }}>
      <p className="rp-hint" style={{ margin: 0 }}>Our wording is {STARTER_POLICY_NOTE.toLowerCase()} Read each one and change anything that isn't true for your shop.</p>
      {keys.map((k) => (
        <TextArea key={k} label={POLICY_TITLES[k]} rows={5} maxLength={20000} value={texts[k]}
          onChange={(e) => { const v = e.target.value; setTexts((t) => ({ ...t, [k]: v })); setOk(false); }} />
      ))}
      {busy && <p className="rp-hint" role="status" style={{ margin: 0 }}>Saving…</p>}
      {keys.some((k) => !texts[k]?.trim()) && <p className="rp-hint" style={{ margin: 0 }}>Every one needs some words before you save.</p>}
      {ok && <Saved text="Saved. They're in your shop's footer now." />}
      <Problem text={error} />
    </form>
  );
}
