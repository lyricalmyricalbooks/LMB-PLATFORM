import { SecondaryButton } from "../riso/components";
import type { PhotoReview } from "./photos";
import "./photoReview.css";

/** The note at the top of a product page that was filled in from photos. */
export function PhotoReviewCard({ review, onGo, onDone }: { review: PhotoReview; onGo: (field: string) => void; onDone: () => void }) {
  return (
    <section className="ps-review" aria-label="Filled in from your photos">
      <div className="ps-review-head">
        <div><h2>Filled in from your {review.photos === 1 ? "photo" : `${review.photos} photos`}</h2><p>Read it through before you publish. Shoppers can't see it yet.</p></div>
        <SecondaryButton size="sm" onClick={onDone}>I've checked it</SecondaryButton>
      </div>
      <div className="ps-review-cols">
        {review.check.length > 0 && <div><h3>Check this</h3><ul>{review.check.map((c) => <li key={c.field}><button type="button" onClick={() => onGo(c.field)}>{c.label}</button><span>{c.why}</span></li>)}</ul></div>}
        <div><h3>Only you know</h3><p>{review.missing.map((m, i) => <span key={m.field}>{i > 0 && ", "}<button type="button" onClick={() => onGo(m.field)}>{i ? m.label.toLowerCase() : m.label}</button></span>)}</p></div>
      </div>
    </section>
  );
}
