import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { SectionCard, TextField } from "../riso/components";
import { WizardActions } from "./WizardActions";
import { TYPE_GROUPS, type TypeGroupId } from "../../../shared/productTypes";
import { SERVICE_CHOICES } from "../WhatYouSellCard";
import { friendlyError } from "../studio/friendlyError";
import { OTHER_LABEL, OTHER_MAX, OTHER_SERVICE, offerChange, offerProblem, offerStart, type OfferAnswers } from "../offerStage";
import type { FirstWeekDoc } from "../firstWeek";

const KIND_NAME = { products: "Product shop", services: "Services", both: "Products and services" } as const;

/**
 * Calmer opener (8 December 2026): what a shop sells is an even grid of tick tiles (never ragged pill rows), books are
 * one tile of it with their note shown once ticked, and Continue sits in the opener's footer.
 *
 * Get started, step 1 (shop types plan, part 1): What you offer. Sign-up asked the kind of shop; this asks what a
 * product shop sells (books turn the book tools on, nothing else does), what people book, and for a shop doing both,
 * what most customers come for. One Continue saves it all (offerStage.ts `offerChange`). The kind itself changes in
 * Settings › What you offer, so it is named here, not asked again.
 */
export function OfferStage({ doc, onDone }: { doc: FirstWeekDoc; onDone: (change: ReturnType<typeof offerChange>) => Promise<void> }) {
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
  // `more` sits under the choices: the box for the owner's own words when Something else is picked.
  const question = (id: string, title: string, hint: string, body: ReactNode, more?: ReactNode) => (
    <section aria-labelledby={id} style={{ display: "grid", gap: 10 }}>
      <div>
        <h3 id={id} style={{ margin: 0, fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>{title}</h3>
        <p className="rp-hint" style={{ margin: "2px 0 0" }}>{hint}</p>
      </div>
      {body}
      {more || null}
    </section>
  );
  // An answer picked is the admin's on state (a filled pill), like the product groups in Settings.
  // `radio` picks one of a group (aria-checked); otherwise each pill is on or off by itself (aria-pressed).
  const pill = (on: boolean, label: string, onClick: () => void, extra: Record<string, string> = {}, radio = false) => (
    <button key={label} type="button" className="rp-group-chip" {...(radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on })} disabled={busy} onClick={onClick} {...extra}>
      {on && <Check size={14} aria-hidden />}{label}
    </button>
  );
  // A multi-pick answer is a tick tile in an even grid (calmer opener): it reads as a list, not a ragged row of pills.
  // `radio` picks one of a group (aria-checked, a round mark); otherwise each tile is ticked on or off by itself.
  const tile = (on: boolean, label: string, onClick: () => void, extra: Record<string, string> = {}, note?: string, radio = false) => (
    <button key={label} type="button" className="rp-offer-tile" {...(radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on })}
      disabled={busy} onClick={onClick} {...extra}>
      <span className="rp-offer-tick" data-round={radio || undefined} aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>
      <span className="rp-offer-tile-text">{label}{note && <small>{note}</small>}</span>
    </button>
  );
  const sellsThings = a.kind !== "services";
  const takesBookings = a.kind !== "products";
  return (
    <SectionCard title="What you offer" description="So your menu, your words and your website fit what you do." collapsible={false}>
      <div data-offer-stage style={{ display: "grid", gap: 24 }}>
        <p data-offer-kind className="rp-hint" style={{ margin: 0 }}>
          You signed up as <strong style={{ color: "var(--rp-text)", fontWeight: 600 }}>{KIND_NAME[a.kind]}</strong>. You can change this in Settings.
        </p>
        {takesBookings && question("offer-does", "What do people book?", "We'll start your calendar and website with services like these.",
          <div className="rp-offer-grid" role="radiogroup" aria-labelledby="offer-does">
            {SERVICE_CHOICES.map((c) => tile(a.does === c.id, c.label, () => set({ does: c.id }), { "data-offer-does": c.id }, undefined, true))}
          </div>, a.does === OTHER_SERVICE && (
            <TextField label="What do people book with you?" placeholder="e.g. Dog grooming" maxLength={OTHER_MAX} autoFocus value={a.serviceText} disabled={busy}
              data-offer-other-service="" onChange={(e) => set({ serviceText: e.target.value })} />))}
        {sellsThings && question("offer-groups", a.kind === "both" ? "What do you sell alongside?" : "What do you sell?", "Pick all that fit.",
          <div className="rp-offer-grid" role="group" aria-labelledby="offer-groups">
            {TYPE_GROUPS.filter((g) => g.id !== "books" || a.kind === "both").map((g) => tile(a.groups.includes(g.id), g.name, () => toggleGroup(g.id), { "data-offer-group": g.id }))}
            {/* Books turn the book tools on (authors, ISBNs, royalties), so their note shows once ticked. */}
            {a.kind === "products" && tile(a.books, "Books, zines or comics", () => set({ books: !a.books }), { "data-offer-books": "" },
              a.books ? "Adds authors, ISBNs and royalties" : undefined)}
            {tile(a.other, OTHER_LABEL, () => set({ other: !a.other }), { "data-offer-group": "other" })}
          </div>, a.other && (
            <TextField label="What else do you sell?" placeholder="e.g. Surfboards" maxLength={OTHER_MAX} autoFocus value={a.otherText} disabled={busy}
              data-offer-other="" onChange={(e) => set({ otherText: e.target.value })} />))}
        {a.kind === "both" && question("offer-lead", "What do most customers come for?", "That side leads your menu and your website. Both stay in.",
          <div className="rp-group-chips" role="radiogroup" aria-labelledby="offer-lead">
            {pill(a.lead === "services", "Booking a time", () => set({ lead: "services" }), { "data-offer-lead": "services" }, true)}
            {pill(a.lead === "products", "Buying things", () => set({ lead: "products" }), { "data-offer-lead": "products" }, true)}
          </div>)}
        {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
        <WizardActions primary={{ label: "Continue", busy, onClick: () => { void save(); } }} />
      </div>
    </SectionCard>
  );
}
