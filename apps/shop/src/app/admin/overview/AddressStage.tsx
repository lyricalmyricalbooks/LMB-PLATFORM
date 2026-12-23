import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { adminApi } from "../api";
import { BUY_DOMAIN_URL, cleanDomainDraft } from "../customDomains";
import { TextField } from "../riso/components";
import { friendlyError } from "../studio/friendlyError";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { WizardActions } from "./WizardActions";

const TITLE = "Get your web address";
type Pick = "free" | "own" | "new";

/**
 * Your web address (new path to creating a shop, 23 December 2026): keep the free one, connect one the owner has, or buy
 * one and connect it. Connecting carries on in Settings, under Your web address, where the steps at the seller are shown.
 */
export function AddressStage({ free, onKeep, onConnected, onSettings }: {
  /** The address the shop came with, without https://. */
  free: string;
  onKeep: () => Promise<void>;
  /** The address is on its way: Settings shows what to do where it was bought. */
  onConnected: () => void;
  onSettings: () => void;
}) {
  const image = useLookImage();
  const [pick, setPick] = useState<Pick>("free");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // A shop without the web address service connects its own in Settings, by hand.
  const [byHand, setByHand] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => adminApi.customDomains("list")).catch((e) => { if (live && e?.code === "not_available") setByHand(true); });
    return () => { live = false; };
  }, []);

  const { cleaned, suggestion } = cleanDomainDraft(typed);
  const name = cleaned;
  const shown = pick !== "free" && /\.[a-z]{2,}$/i.test(name) ? name : free;

  const run = async () => {
    if (busy) return;
    setError("");
    if (pick !== "free" && !/^[^\s.]+(\.[^\s.]+)+$/.test(name)) return setError("Type the whole address, such as junipergoods.com.");
    setBusy(true);
    try {
      if (pick === "free") await onKeep();
      else if (byHand) onSettings();
      else { await adminApi.customDomains("connect", name); onConnected(); }
    } catch (e: any) {
      if (e?.code === "not_available") onSettings();
      // The service answers in plain words ("That address is already used by another shop").
      else setError(e?.code && e?.message ? e.message : friendlyError(e, "your web address"));
    } finally {
      setBusy(false);
    }
  };

  const option = (id: Pick, title: string, note: string) => (
    <button type="button" role="radio" aria-checked={pick === id} tabIndex={pick === id ? 0 : -1} className="rp-setup-option" disabled={busy} onClick={() => { setPick(id); setError(""); }}>
      <span className="rp-setup-dot" aria-hidden="true">{pick === id && <Check size={14} strokeWidth={3} />}</span>
      <span><strong>{title}</strong><small>{note}</small></span>
    </button>
  );
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all: Pick[] = ["free", "own", "new"], next = (all.indexOf(pick) + step + 3) % 3;
    setPick(all[next]); setError("");
    group.current?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  };

  return (
    <StageFrame title={TITLE} sub="Where people find your shop." preview={{
      body: <ShopWindow address={shown} />, strip: { title: shown, note: "Your shop's address", image },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <div ref={group} role="radiogroup" aria-label="Web address" className="rp-setup-options" onKeyDown={onKey}>
          {option("free", free, "Free, and yours already")}
          {option("own", "I have my own", "We connect it for you")}
          {option("new", "I want a new one", "Buy it, then we connect it")}
        </div>
        {pick === "new" && <p className="rp-stage-note">Buy your address at <a href={BUY_DOMAIN_URL} target="_blank" rel="noopener noreferrer">GoDaddy</a> or anywhere you like. Then type it here.</p>}
        {pick !== "free" && <TextField label={pick === "own" ? "Your address" : "The address you bought"} value={typed} disabled={busy} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="junipergoods.com" onChange={(e) => { setTyped(e.target.value); setError(""); }} />}
        {pick !== "free" && suggestion && <p className="rp-stage-note">Did you mean <button type="button" className="rp-link-btn" onClick={() => setTyped(suggestion)}>{suggestion}</button>?</p>}
        {error && <StageError>{error}</StageError>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions primary={{ label: busy ? "Saving…" : pick === "free" ? "Keep this one" : "Connect it", busy, disabled: pick !== "free" && !typed.trim(), onClick: () => void run() }} />
    </StageFrame>
  );
}
