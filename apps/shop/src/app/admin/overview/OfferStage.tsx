import { useState } from "react";
import { Check } from "lucide-react";
import { TextField } from "../riso/components";
import { WizardActions } from "./WizardActions";
import { TYPE_GROUPS, type TypeGroupId } from "../../../shared/productTypes";
import { SERVICE_CHOICES } from "../WhatYouSellCard";
import { friendlyError } from "../studio/friendlyError";
import { OTHER_LABEL, OTHER_MAX, OTHER_SERVICE, offerChange, offerProblem, offerStart, type OfferAnswers } from "../offerStage";
import type { FirstWeekDoc } from "../firstWeek";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { starterForOffer } from "./stageStarters";
import { useOpenerShop } from "./openerShop";

/** The kinds of things with a photo of their own, in the order they show. The rest sit behind "N more kinds". */
const GROUP_PHOTO: Partial<Record<TypeGroupId, string>> = {
  art: "samples/books/botanical-print.webp", clothing: "samples/clothing/cardigan.webp", food: "samples/food/coffee.webp",
  home: "samples/home/mug.webp", jewelry: "starters/aurel/earrings.jpg", beauty: "starters/salon/hair-oil.jpg", bags: "starters/aurel/tote.jpg",
  plants: "starters/workshop/planter.jpg",
};
const PHOTO_ORDER = Object.keys(GROUP_PHOTO) as TypeGroupId[];
const SERVICE_PHOTO: Record<string, string> = {
  hair: "samples/beauty/cut-and-style.webp", wellness: "samples/beauty/facial.webp", lessons: "samples/studio/wheel-lesson.webp",
  fitness: "samples/studio/group-class.webp", studio: "samples/studio/hand-building.webp",
};
const photo = (path: string) => `${(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/")}${path}`;

/**
 * Get started, step 1 (shop types plan, part 1; setup pages redesign, 22 December 2026). Sign-up asked the kind of shop;
 * this asks what a product shop sells (books turn the book tools on, nothing else does), what people book, and for a shop
 * doing both, what most customers come for. One Continue saves it all (offerStage.ts `offerChange`). The website beside
 * it follows the answers.
 */
export function OfferStage({ doc, onDone }: { doc: FirstWeekDoc; onDone: (change: ReturnType<typeof offerChange>) => Promise<void> }) {
  const shop = useOpenerShop();
  const [a, setA] = useState<OfferAnswers>(() => offerStart(doc));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (change: Partial<OfferAnswers>) => { setA((was) => ({ ...was, ...change })); setError(""); };
  const toggleGroup = (id: TypeGroupId) => set({ groups: a.groups.includes(id) ? a.groups.filter((g) => g !== id) : [...a.groups, id] });
  const save = async () => {
    const problem = offerProblem(a);
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try { await onDone(offerChange(a, doc, new Date().toISOString())); }
    catch (e) { setError(friendlyError(e, "your answers")); setBusy(false); }
  };
  const sellsThings = a.kind !== "services";
  const takesBookings = a.kind !== "products";
  const plainGroups = TYPE_GROUPS.filter((g) => !GROUP_PHOTO[g.id] && (g.id !== "books" || a.kind === "both"));
  const [more, setMore] = useState(() => plainGroups.some((g) => a.groups.includes(g.id)));

  // Several of a list are ticked on or off (aria-pressed); one of a list is picked (aria-checked).
  const mark = (on: boolean, radio: boolean) => (radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on });
  const tile = (on: boolean, label: string, src: string, onClick: () => void, extra: Record<string, string>, radio = false) => (
    <button key={label} type="button" className="rp-stage-tile" {...mark(on, radio)} disabled={busy} onClick={onClick} {...extra}>
      <img src={photo(src)} alt="" decoding="async" />
      {label}
      {on && <span className="rp-stage-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
    </button>
  );
  const pill = (on: boolean, label: string, onClick: () => void, extra: Record<string, string> = {}, radio = false) => (
    <button key={label} type="button" className="rp-stage-pill" {...mark(on, radio)} disabled={busy} onClick={onClick} {...extra}>
      {on && <Check size={15} strokeWidth={2.5} aria-hidden />}{label}
    </button>
  );

  const look = starterForOffer(a, shop?.starters);
  const image = useLookImage(look.id);
  const made = look.words ? `A website made for ${look.words}` : "One of the websites you can choose next";
  const group = (id: string, title: string, both: boolean) => both ? <h4 id={id} className="rp-stage-group">{title}</h4> : <span id={id} className="rp-sr-only">{title}</span>;
  const both = a.kind === "both";

  return (
    <StageFrame
      title={both ? "What do you offer?" : takesBookings ? "What do people book?" : "What do you sell?"}
      sub={both || sellsThings ? "Pick everything that fits. You can change this any time." : "Pick the closest one. You can change this any time."}
      preview={{
        tone: "mint", caption: made,
        body: <ShopWindow starter={look.id} kind={a.kind} lead={a.lead} sells={look.sells} />,
        strip: { title: "Your shop so far", note: look.words ? `Made for ${look.words}` : "You choose the look next", image },
      }}
    >
      <div data-offer-stage="" className="rp-stage-fields">
        {takesBookings && (
          <section>
            {group("offer-does", "What do people book?", both)}
            <div className="rp-stage-tiles" role="radiogroup" aria-labelledby="offer-does">
              {SERVICE_CHOICES.filter((c) => SERVICE_PHOTO[c.id]).map((c) => tile(a.does === c.id, c.label, SERVICE_PHOTO[c.id], () => set({ does: c.id }), { "data-offer-does": c.id }, true))}
              <span className="rp-stage-pills">{pill(a.does === OTHER_SERVICE, OTHER_LABEL, () => set({ does: OTHER_SERVICE }), { "data-offer-does": OTHER_SERVICE }, true)}</span>
            </div>
            {a.does === OTHER_SERVICE && (
              <TextField label="What do people book?" placeholder="e.g. Bike repairs" maxLength={OTHER_MAX} autoFocus value={a.serviceText} disabled={busy}
                data-offer-service-text="" onChange={(e) => set({ serviceText: e.target.value })} />)}
          </section>
        )}
        {sellsThings && (
          <section>
            {group("offer-sells", "What do you sell?", both)}
            <div className="rp-stage-tiles" role="group" aria-labelledby="offer-sells">
              {/* Books turn the book tools on (authors, ISBNs, royalties); in a shop doing both, books are one more kind of thing. */}
              {a.kind === "products" && tile(a.books, "Books, zines or comics", "samples/books/novel.webp", () => set({ books: !a.books }), { "data-offer-books": "" })}
              {PHOTO_ORDER.slice(0, both ? 8 : 7).map((id) => tile(a.groups.includes(id), TYPE_GROUPS.find((g) => g.id === id)!.name, GROUP_PHOTO[id]!, () => toggleGroup(id), { "data-offer-group": id }))}
            </div>
            <div className="rp-stage-pills">
              {more
                ? [...(both ? [] : PHOTO_ORDER.slice(7).map((id) => TYPE_GROUPS.find((g) => g.id === id)!)), ...plainGroups].map((g) => pill(a.groups.includes(g.id), g.name, () => toggleGroup(g.id), { "data-offer-group": g.id }))
                : <button type="button" className="rp-stage-pill" onClick={() => setMore(true)} data-offer-more="">{plainGroups.length + (both ? 0 : 1)} more kinds</button>}
              {pill(a.other, OTHER_LABEL, () => set({ other: !a.other }), { "data-offer-group": "other" })}
            </div>
            {a.other && (
              <TextField label="What else do you sell?" placeholder="e.g. Surfboards" maxLength={OTHER_MAX} autoFocus value={a.otherText} disabled={busy}
                data-offer-other="" onChange={(e) => set({ otherText: e.target.value })} />)}
          </section>
        )}
        {both && (
          <section>
            {group("offer-lead", "What do most customers come for?", true)}
            <div className="rp-stage-pills" role="radiogroup" aria-labelledby="offer-lead">
              {pill(a.lead === "services", "Booking a time", () => set({ lead: "services" }), { "data-offer-lead": "services" }, true)}
              {pill(a.lead === "products", "Buying things", () => set({ lead: "products" }), { "data-offer-lead": "products" }, true)}
            </div>
          </section>
        )}
        {error && <StageError>{error}</StageError>}
      </div>
      <WizardActions primary={{ label: "Continue", busy, onClick: () => { void save(); } }} />
    </StageFrame>
  );
}
