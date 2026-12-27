import { useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Armchair, ArrowRight, BookOpen, Coffee, GraduationCap, Plus, Scissors, Shirt, ShoppingBasket, Truck, type LucideIcon } from "lucide-react";
import { Checkbox, TextField } from "../riso/components";
import { OTHER_MAX } from "../offerStage";
import { shopKindOf } from "../servicesSetup";
import { shopTypeData } from "../shopTypeApi";
import { friendlyError } from "../studio/friendlyError";
import type { FirstWeekDoc } from "../firstWeek";
import { START_PICKS, isBooked, startOfferChange, startOfferFrom, startOfferSkip, type StartOfferAnswers, type StartPick } from "./startOffer";
import { ShopFront } from "./ShopFront";
import { StageFrame, WizardSideSlot } from "./StageFrame";
import { StageError } from "./StageParts";
import { WizardActions } from "./WizardActions";
import "./startHome.css";

const ICON: Record<StartPick, LucideIcon> = { clothing: Shirt, home: Coffee, food: ShoppingBasket, furniture: Armchair, books: BookOpen, beauty: Scissors, classes: GraduationCap, other: Plus };

/**
 * "What do you sell?" on the new way to start a shop, for a shop that sign-up never asked: sign-up's own question, with
 * Colophon's shopfront beside it. The website that fits goes on by itself afterwards, so there is nothing to choose next.
 */
export function StartOffer({ doc, name, brought, kept, onKeep, onBring, onDone }: {
  doc: FirstWeekDoc; name: string;
  /** How many products are in the shop already. */
  brought: number;
  /** What was picked before going to bring the old shop's products. */
  kept: StartOfferAnswers | null; onKeep: (a: StartOfferAnswers) => void;
  onBring: () => void; onDone: (change: ReturnType<typeof startOfferChange> | ReturnType<typeof startOfferSkip>) => Promise<void>;
}) {
  const side = useContext(WizardSideSlot);
  const [a, setA] = useState<StartOfferAnswers>(() => kept ?? startOfferFrom(doc));
  const [busy, setBusy] = useState<"" | "save" | "skip">("");
  const [error, setError] = useState("");
  // What people book is offered where the shop takes bookings, or Colophon has turned them on for it.
  const takes = shopKindOf(doc) !== "products";
  const [bookings, setBookings] = useState<boolean | null>(takes || null);
  useEffect(() => {
    if (takes) return;
    let live = true;
    const say = (on: boolean) => { if (live) setBookings((was) => was ?? on); };
    const late = window.setTimeout(() => say(false), 1500);
    shopTypeData.bookingsOn().then(say, () => say(false));
    return () => { live = false; window.clearTimeout(late); };
  }, [takes]);
  const set = (change: Partial<StartOfferAnswers>) => { const next = { ...a, ...change }; setA(next); onKeep(next); setError(""); };
  const send = async (what: "save" | "skip") => {
    const at = new Date().toISOString();
    setBusy(what); setError("");
    try { await onDone(what === "skip" ? startOfferSkip(doc, at) : startOfferChange(a, doc, at)); }
    catch (e) { setError(friendlyError(e, "save your answers")); setBusy(""); }
  };
  const front = <ShopFront name={name} services={a.picks.length > 0 && a.picks.every((p) => isBooked(p, a))} />;
  return (
    <StageFrame title="What do you sell?" sub="Pick everything that fits. It decides what we set up for you.">
      <div className="rp-stage-fields" data-start-offer="">
        <div className="rp-start-asktop" aria-hidden="true">{front}</div>
        {bookings !== null && (
          <div className="rp-start-kinds" role="group" aria-label="What you sell">
            {START_PICKS.filter((p) => bookings || !p.services).map(({ id, label }) => {
              const on = a.picks.includes(id), Icon = ICON[id];
              return <button key={id} type="button" data-pick={id} aria-pressed={on} disabled={!!busy} onClick={() => set({ picks: on ? a.picks.filter((p) => p !== id) : [...a.picks, id] })}>
                <Icon size={26} strokeWidth={1.7} aria-hidden /><span>{label}</span>
              </button>;
            })}
          </div>
        )}
        {a.picks.includes("books") && <Checkbox label="I sell books, zines or comics" checked={a.books} disabled={!!busy} onChange={(e) => set({ books: e.target.checked })} />}
        {a.picks.includes("other") && <>
          <TextField label="What is it?" placeholder="Say it in a word or two" maxLength={OTHER_MAX} value={a.words} disabled={!!busy} onChange={(e) => set({ words: e.target.value })} />
          {bookings && <Checkbox label="People book a time for it" checked={a.booked} disabled={!!busy} onChange={(e) => set({ booked: e.target.checked })} />}
        </>}
        <button type="button" className="rp-start-old" disabled={!!busy} onClick={onBring}>
          <i aria-hidden="true"><Truck size={22} strokeWidth={1.7} /></i>
          <span><strong>{brought ? `${brought.toLocaleString("en")} ${brought === 1 ? "product is" : "products are"} in your shop` : "I already sell online"}</strong>
            <small>{brought ? "Bring in more" : "Bring your products with you. Your old shop stays as it is."}</small></span>
          <ArrowRight size={22} strokeWidth={1.7} aria-hidden />
        </button>
        {error && <StageError>{error}</StageError>}
      </div>
      {side && createPortal(<div className="rp-start-askside">{front}</div>, side)}
      <WizardActions primary={{ label: "Continue", busy: busy === "save", disabled: !a.picks.length || !!busy, onClick: () => void send("save") }}
        later={{ label: "Skip", busy: busy === "skip", disabled: !!busy, onClick: () => void send("skip") }} />
    </StageFrame>
  );
}
