import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { adminApi } from "../api";
import type { DomainList } from "../customDomains";
import type { FlowStart } from "../WebAddressFlow";
import { friendlyError } from "../studio/friendlyError";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { WizardActions } from "./WizardActions";

const WebAddressFlow = lazy(() => import("../WebAddressFlow").then((m) => ({ default: m.WebAddressFlow })));

const TITLE = "Get your web address";
type Pick = "free" | "own" | "new";
/** The owner's own address that isn't open yet, if they started one before. */
const unfinished = (list: DomainList | null) => list?.domains.find((d) => !d.free && !d.sendsTo && d.state !== "live") ?? null;

/**
 * Your web address (new path to creating a shop, 23 December 2026): keep the free one, connect one the owner has, or find
 * and buy one. The last two open the same full-screen flow as Settings › General (WebAddressFlow.tsx), and an address
 * started before carries on where it was.
 */
export function AddressStage({ free, settings, onKeep, onConnected, onSettings }: {
  /** The address the shop came with, without https://. */
  free: string;
  /** settings/website, for the picture of the shop. */
  settings?: any;
  onKeep: () => Promise<void>;
  /** An address of their own is on its way or open, and the flow was closed. */
  onConnected: () => void;
  onSettings: () => void;
}) {
  const image = useLookImage();
  const [pick, setPick] = useState<Pick>("free");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState<DomainList | null>(null);
  const [flow, setFlow] = useState<FlowStart | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const read = async () => { const found: DomainList = await adminApi.customDomains("list"); setList(found); return found; };
  useEffect(() => {
    let live = true;
    // One they started before is the one to carry on with.
    Promise.resolve().then(() => adminApi.customDomains("list")).then((found: DomainList) => {
      if (!live) return;
      setList(found);
      if (unfinished(found)) setPick("own"); else if (found.wanted) setPick("new");
    }, () => { /* read again when they press */ });
    return () => { live = false; };
  }, []);
  const mine = unfinished(list), wanted = list?.wanted ?? null;
  const shown = pick === "own" && mine ? mine.name : pick === "new" && wanted ? wanted.name : free;

  const run = async () => {
    if (busy) return;
    setError(""); setBusy(true);
    try {
      if (pick === "free") return await onKeep();
      const now = list ?? await read();
      const started = unfinished(now);
      if (pick === "own") setFlow(started ? { at: "address", name: started.name } : { at: "own" });
      else setFlow(now.wanted ? { at: "watch", name: now.wanted.name } : { at: now.finds ? "find" : "own" });
    } catch (e: any) {
      // A shop without the web address service connects its own in Settings, by hand.
      if (e?.code === "not_available") onSettings();
      else setError(friendlyError(e, "open your web address"));
    } finally {
      setBusy(false);
    }
  };
  const closed = async () => {
    setFlow(null);
    try { if ((await read()).domains.some((d) => !d.free)) onConnected(); } catch { /* they are back on the choices */ }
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
          {option("own", mine?.name ?? "I have my own", mine ? "Started. Not finished yet" : "We connect it for you")}
          {option("new", wanted?.name ?? "I want a new one", wanted ? "You went to buy this one" : list?.finds ? "See what's free and what it costs" : "Buy it, then we connect it")}
        </div>
        {error && <StageError>{error}</StageError>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions primary={{ label: busy ? "One moment…" : pick === "free" ? "Keep this one" : (pick === "own" && mine) || (pick === "new" && wanted) ? "Carry on" : "Continue", busy, onClick: () => void run() }} />
      {flow && <Suspense fallback={null}><WebAddressFlow start={flow} settings={settings} finds={!!list?.finds} main={list?.main ?? free} mainIsOwn={!!list?.domains.some((d) => d.main && !d.free)} onClose={() => void closed()} onChanged={() => { void read().catch(() => {}); }} /></Suspense>}
    </StageFrame>
  );
}
