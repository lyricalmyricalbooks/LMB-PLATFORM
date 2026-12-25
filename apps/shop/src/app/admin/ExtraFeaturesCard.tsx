// Settings › General › Extra features: one switch for each thing most shops don't need (shared/extraFeatures.ts). All
// start off; a page joins the menu when its switch goes on.
import { useEffect, useId, useState } from "react";
import toast from "react-hot-toast";
import { ChartNoAxesColumn, Globe, Handshake, Languages, Repeat, Star, Target, type LucideIcon } from "lucide-react";
import { EXTRA_FEATURES, extraChoice, type ExtraFeature, type ExtraId } from "../../shared/extraFeatures";
import { featureOn } from "../../shared/featureSwitches";
import { adminApi } from "./api";
import { useAdsOn } from "./ads/adsOn";
import { extrasData } from "./extrasApi";
import { FormSection } from "./riso/FormKit";
import { SecondaryButton } from "./riso/components";
import "./extraFeatures.css";

const LOOK: Record<ExtraId, [LucideIcon, "mint" | "lilac" | "apricot" | "sky"]> = { repeats: [Repeat, "mint"], trade: [Handshake, "lilac"], points: [Star, "apricot"], ads: [Target, "sky"], countries: [Globe, "mint"], languages: [Languages, "lilac"], reports: [ChartNoAxesColumn, "apricot"] };

function ExtraRow({ feature, on, busy, onChange, onOpen }: { feature: ExtraFeature; on: boolean; busy: boolean; onChange: (on: boolean) => void; onOpen: () => void }) {
  const id = useId();
  const [Icon, tone] = LOOK[feature.id];
  return (
    <div className="rp-extra">
      <span className="rp-group-pic" data-tone={tone} aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></span>
      <span className="rp-fk-toggle-text">
        <span className="rp-fk-toggle-label" id={id}>{feature.label}</span>
        <span className="rp-fk-hint">{feature.line}</span>
      </span>
      {on && <SecondaryButton onClick={onOpen} aria-label={`Open ${feature.label}`}>Open</SecondaryButton>}
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} disabled={busy} className="rp-fk-switch" onClick={() => onChange(!on)} />
    </div>
  );
}

export function ExtraFeaturesCard({ onOpen }: { onOpen: (page: ExtraId) => void }) {
  const [settings, setSettings] = useState<any>(undefined);
  const [busy, setBusy] = useState<ExtraId | null>(null);
  // Shops approved for trade, or points earned on bookings, before there was a switch: it says on until the owner chooses.
  const [had, setHad] = useState<ExtraId[]>([]);
  useEffect(() => extrasData.watch(setSettings), []);
  useEffect(() => {
    for (const id of ["trade", "points"] as const) extrasData.leftover(id).then((some) => { if (some) setHad((was) => [...was, id]); }, () => {});
  }, []);
  // Ads has a switch only once some place takes them from here.
  const adsOffered = useAdsOn(true);
  const isOn = (id: ExtraId) => extraChoice(settings, id) ?? had.includes(id);
  const set = async (feature: ExtraFeature, on: boolean) => {
    setBusy(feature.id);
    try {
      await adminApi.setExtraFeature(feature.id, on);
      setSettings((was: any) => ({ ...was, extras: { ...was?.extras, [feature.id]: on } }));
      toast.success(on ? `${feature.label} is on. ${feature.place ?? "It's in your menu now."}` : `${feature.label} is off. ${feature.kept}`);
    } catch {
      toast.error("Couldn't save that. Check your connection and try again.");
    } finally { setBusy(null); }
  };
  // One the platform has switched off isn't offered (featureSwitches.ts).
  const offered = EXTRA_FEATURES.filter((f) => featureOn(settings, f.id) && (f.id !== "ads" || adsOffered));
  if (!offered.length) return null;
  return (
    <FormSection title="Extra features" description="Turn on only what you'd use. The rest stays out of your way.">
      {settings === null
        ? <p className="rp-fk-hint" role="status">We couldn't read your switches. Reload the page to try again.</p>
        : offered.map((f) => <ExtraRow key={f.id} feature={f} on={isOn(f.id)} busy={settings === undefined || busy === f.id} onChange={(on) => { void set(f, on); }} onOpen={() => onOpen(f.id)} />)}
    </FormSection>
  );
}
