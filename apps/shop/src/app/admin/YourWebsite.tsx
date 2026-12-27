// Online store's own card (design approved 27 December 2026): the shop's live website and its draft share one working
// window with a switch, in place of two windows and two rows of colours. A draft shows first, because it waits for the
// owner. On a phone the window is a picture until it is pressed, so a swipe on the page always moves the page.
import { useEffect, useState } from "react";
import type { StarterChoice } from "./lookGallery";
import { SecondaryButton, StatusBadge } from "./riso/components";
import { ShopPicture } from "./ShopPicture";
import { ColourDots } from "./StarterCards";
import { ShopSheet } from "./StarterTry";
import { usePhone } from "./usePhone";
import type { CurrentWebsite } from "./websiteChoice";

type Side = { site: CurrentWebsite; name: string; state: any; line: string };
type Props = {
  live: Side & { closed: boolean };
  /** What waits to be published. `changes` when it is the live website with edits: the list of them opens under this card. */
  draft: (Side & { changes: { shown: boolean; toggle: () => void } | null }) | null;
  address: string;
  choice?: StarterChoice;
  busy: boolean;
  publishing: boolean;
  onRecolour: (id: string, style: string) => void;
  onView: () => void;
  onPublish: () => void;
};

export function YourWebsite({ live, draft, address, choice, busy, publishing, onRecolour, onView, onPublish }: Props) {
  const phone = usePhone();
  const [side, setSide] = useState<"live" | "draft">("draft");
  const [looking, setLooking] = useState(false);
  // A new draft is what the owner just made, so it comes to the front.
  const waiting = draft ? `${draft.site.id}/${draft.site.style}/${draft.name}` : "";
  useEffect(() => { setSide("draft"); }, [waiting]);
  const shown = draft && side === "draft" ? draft : live;
  const isDraft = shown === draft;
  const title = isDraft ? "Your draft" : "Your shop";
  const where = isDraft ? shown.name : address;
  return (
    <section className="rp-card rp-site-live" data-tries="" data-draft={isDraft || undefined} aria-label="Your website" data-testid="your-website">
      <div className="rp-site-stage">
        {/* One window for both: switching hands the open shop the other design, and it stays on the page you were on. */}
        <ShopPicture className="rp-site-frame" width={phone ? 390 : 1280} key={phone ? "phone" : "computer"} state={shown.state} name={title} address={where} containScroll={false} />
        {phone && <button type="button" className="rp-site-look" onClick={() => setLooking(true)} aria-label={`Look around ${title.toLowerCase()}`}><span aria-hidden="true">Look around</span></button>}
      </div>
      <div className="rp-site-words" data-testid={isDraft ? "your-draft" : undefined}>
        {draft && (
          <div className="rp-site-which" role="group" aria-label="Which website to look at">
            <button type="button" aria-pressed={!isDraft} onClick={() => setSide("live")}>Live now</button>
            <button type="button" aria-pressed={isDraft} onClick={() => setSide("draft")}>Your draft</button>
          </div>
        )}
        <StatusBadge tone={isDraft ? "warning" : live.closed ? "neutral" : "success"} glyph={false}>{isDraft ? "Draft" : live.closed ? "Not open yet" : "Live"}</StatusBadge>
        <h2>{shown.name}</h2>
        <p>{shown.line}{isDraft && draft.changes && <> <button type="button" className="rp-link" onClick={draft.changes.toggle} aria-expanded={draft.changes.shown} aria-controls="design-changes">{draft.changes.shown ? "Hide what changed" : "See what changed"}</button></>}</p>
        {shown.site.id && (isDraft || !draft) && <ColourDots id={shown.site.id} value={shown.site.style} onPick={(style) => onRecolour(shown.site.id!, style)} choice={choice} name={shown.site.name} disabled={busy} />}
        <div className="rp-site-acts">
          {isDraft ? <SecondaryButton onClick={onPublish} disabled={busy}>{publishing ? "Publishing…" : "Publish"}</SecondaryButton> : <SecondaryButton onClick={onView}>View shop</SecondaryButton>}
        </div>
      </div>
      {looking && <ShopSheet title={title} state={shown.state} address={where} onClose={() => setLooking(false)} />}
    </section>
  );
}
