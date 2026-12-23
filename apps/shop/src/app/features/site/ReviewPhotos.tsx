import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Loader2, Star, X } from "lucide-react";
import { reviewsApi, type Review } from "../../lib/reviews";
import { inEditorPreview } from "../../lib/trackingGuard";
import { REVIEW_PHOTOS_CSS } from "./reviewPhotosStyle";
import { regionProps } from "./storefrontRegions";
import { getCopy } from "./storeCopy";
import { MAX_REVIEW_PHOTOS, REVIEW_PHOTO_TYPES, monthBought, photoReviews, photoToSend, samplePhotoReviews, shownPhotos, type SentPhoto } from "./reviewPhotos";

type Say = (key: string, values?: Record<string, string | number>) => string;
const sayer = (design: any): Say => (key, values) => getCopy(design, key, values);

function Stars({ value, say, size = 20 }: { value: number; say: Say; size?: number }) {
  return (
    <span className="fm-rph-stars" role="img" aria-label={say(value === 1 ? "reviewsStarOne" : "reviewsStarMany", { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} aria-hidden fill="currentColor" strokeWidth={0} data-off={n > value || undefined} />)}
    </span>
  );
}

/** "Priya bought this in March", with the name in bold; just the name when the purchase isn't known. */
function By({ review, design }: { review: Review; design: any }) {
  const say = sayer(design);
  const month = monthBought(review.boughtMonth, (design?.__shopperLang ?? design?.language) === "fr" ? "fr-CA" : "en-CA");
  const name = <strong>{review.authorName}</strong>;
  if (!month) return <p className="fm-rph-by">{name}</p>;
  const [before, after = ""] = say("reviewPhotosBought", { author: "\u0000", month }).split("\u0000");
  return <p className="fm-rph-by" data-studio-copy="reviewPhotosBought">{before}{name}{after}</p>;
}

/** One review opened: every photo in full, beside its words. A native dialog, so focus and Escape are the browser's. */
export function PhotoReviewOpen({ review, title, design, onClose }: { review: Review | null; title: string; design: any; onClose: () => void }) {
  const say = sayer(design);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (review && box.current && !box.current.open) box.current.showModal();
  }, [review]);
  if (!review) return null;
  return (
    <dialog ref={box} className="fm-rph-open" aria-label={say("reviewPhotosOpen", { author: review.authorName })} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <div className="fm-rph-shots">
          {shownPhotos(review).map((p) => <img key={p.src} src={p.src} width={p.w} height={p.h} alt={say("reviewPhotosAlt", { title, author: review.authorName })} />)}
        </div>
        <div className="fm-rph-words">
          <Stars value={review.rating} say={say} />
          <p>{review.body}</p>
          <By review={review} design={design} />
          <button type="button" className="fm-rph-write" autoFocus onClick={() => box.current?.close()}>{say("reviewPhotosClose")}</button>
        </div>
      </div>
    </dialog>
  );
}

/** "In people's homes": up to three reviews with their photos, above the list. */
function ReviewPhotosRow({ reviews, title, count, average, design, onOpen, onWrite }: {
  reviews: Review[]; title: string; count: number; average: number; design: any; onOpen: (review: Review) => void; onWrite: () => void;
}) {
  const say = sayer(design);
  if (!reviews.length) return null;
  return (
    <section {...regionProps("reviewsPhotos")} className="fm-rph" aria-label={say("reviewPhotosHeading")}>
      <div className="fm-rph-top">
        <h2 data-studio-copy="reviewPhotosHeading">{say("reviewPhotosHeading")}</h2>
        {count > 0 && (
          <div>
            <Stars value={Math.round(average)} say={say} size={22} />
            <p>{count === 1 ? say("reviewPhotosFromOne", { average: average.toFixed(1), count, title }) : say("reviewPhotosFrom", { average: average.toFixed(1), count, title })}</p>
          </div>
        )}
        <button type="button" className="fm-rph-write" onClick={onWrite} data-studio-copy="reviewPhotosWrite">{say("reviewPhotosWrite")}</button>
      </div>
      <ul className="fm-rph-row" data-n={reviews.length}>
        {reviews.map((r, i) => {
          const photos = shownPhotos(r);
          return (
            <li key={r.id}>
              <button type="button" className="fm-rph-photo" onClick={() => onOpen(r)} aria-label={say("reviewPhotosOpen", { author: r.authorName })}>
                <img src={(i > 0 && photos[0].small) || photos[0].src} alt="" loading="lazy" />
                {photos.length > 1 && <span aria-hidden="true">+{photos.length - 1}</span>}
              </button>
              <Stars value={r.rating} say={say} />
              <blockquote>{r.body}</blockquote>
              <By review={r} design={design} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The write-a-review form, scrolled to and ready for the keyboard. */
export function goToReviewForm() {
  const form = document.getElementById("write-a-review");
  form?.scrollIntoView({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  form?.focus({ preventScroll: true });
}

/** The photo row as a full-width part of the product page. Nothing shows until a review has a photo (Studio shows samples). */
export function ReviewPhotosBand({ reviews, title, photo, summary, settings, onWrite }: {
  reviews: Review[]; title: string; photo?: string; summary: { count: number; average: number } | null; settings: any; onWrite: () => void;
}) {
  const [open, setOpen] = useState<Review | null>(null);
  const real = photoReviews(reviews);
  const sample = !real.length && settings?.reviewPhotos === true && inEditorPreview();
  const row = sample ? samplePhotoReviews(photo || "") : real;
  if (!row.length) return null;
  const { count, average } = sample ? { count: row.length, average: 4.7 } : summary || { count: 0, average: 0 };
  return (
    <div className="max-w-[1280px] mx-auto px-6 pt-16">
      <style>{REVIEW_PHOTOS_CSS}</style>
      <ReviewPhotosRow reviews={row} title={title} count={count} average={average} design={settings?.design} onOpen={setOpen} onWrite={onWrite} />
      <PhotoReviewOpen review={open} title={title} design={settings?.design} onClose={() => setOpen(null)} />
    </div>
  );
}

/** The photos of one review in the list. */
export function ReviewPhotoThumbs({ review, design, onOpen }: { review: Review; design: any; onOpen: (review: Review) => void }) {
  const photos = shownPhotos(review);
  if (!photos.length) return null;
  return (
    <div className="fm-rph-list">
      {photos.map((p) => (
        <button key={p.src} type="button" onClick={() => onOpen(review)} aria-label={getCopy(design, "reviewPhotosOpen", { author: review.authorName })}>
          <img src={p.small || p.src} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  );
}

type Picked = SentPhoto & { url: string };

/** The write-a-review form while the shop takes photos. */
export function PhotoReviewForm({ bookId, title, photo, design }: { bookId: string; title: string; photo?: string; design: any }) {
  const say = sayer(design);
  const [rating, setRating] = useState(5);
  const [words, setWords] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [state, setState] = useState<"" | "adding" | "sending" | "sent">("");
  const [problem, setProblem] = useState("");

  async function add(files: File[]) {
    setProblem("");
    setState("adding");
    const next = [...photos];
    for (const file of files.slice(0, MAX_REVIEW_PHOTOS - photos.length)) {
      try {
        const sent = await photoToSend(file);
        next.push({ ...sent, url: `data:${sent.type};base64,${sent.data}` });
      } catch { setProblem(say("reviewFormBadPhoto")); }
    }
    setPhotos(next);
    setState("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !words.trim()) return setProblem(say("reviewsErrRequired"));
    setProblem("");
    setState("sending");
    const review = { bookId, authorName: name.trim(), email: email.trim(), rating, title: "", body: words.trim() };
    try {
      await (photos.length ? reviewsApi.createWithPhotos(review, photos.map(({ type, data }) => ({ type, data }))) : reviewsApi.create(review));
      setState("sent");
    } catch (err: any) {
      setProblem(say(err?.message === "bad_photo" ? "reviewFormBadPhoto" : "reviewsError"));
      setState("");
    }
  }

  const addWords = photos.length ? say("reviewFormAddMore") : say("reviewFormAdd");
  const field = (id: string, label: string, control: ReactNode) => <div><label htmlFor={id} data-studio-copy={label}>{say(label)}</label>{control}</div>;
  if (state === "sent") {
    return <div className="fm-rpf" {...regionProps("reviewsForm")}><p className="fm-rpf-done" role="status"><CheckCircle2 size={24} aria-hidden /> {say("reviewsThanks")}</p></div>;
  }
  return (
    <div className="fm-rpf" id="write-a-review" tabIndex={-1} {...regionProps("reviewsForm")}>
      <div className="fm-rpf-top">
        {photo && <img src={photo} alt="" loading="lazy" />}
        <h3 data-studio-copy="reviewFormHeading">{say("reviewFormHeading", { title })}</h3>
      </div>
      <form onSubmit={send}>
        <fieldset>
          <legend data-studio-copy="reviewFormStars">{say("reviewFormStars")}</legend>
          <div className="fm-rpf-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} data-on={n <= rating || undefined}>
                <input type="radio" name="review-stars" value={n} checked={rating === n} onChange={() => setRating(n)} aria-label={say(n === 1 ? "reviewsStarOne" : "reviewsStarMany", { n })} />
                <Star size={36} aria-hidden fill="currentColor" strokeWidth={0} />
              </label>
            ))}
          </div>
        </fieldset>
        {field("review-words", "reviewFormWords", <textarea id="review-words" required maxLength={4000} value={words} onChange={(e) => setWords(e.target.value)} />)}
        <fieldset>
          <legend data-studio-copy="reviewFormPhotos">{say("reviewFormPhotos")}</legend>
          <div className="fm-rpf-photos">
            {photos.map((p, i) => (
              <div key={p.url.slice(-80) + i} className="fm-rpf-shot">
                <img src={p.url} alt="" />
                <button type="button" aria-label={say("reviewFormRemove", { n: i + 1 })} onClick={() => setPhotos(photos.filter((_, at) => at !== i))}><span><X size={17} aria-hidden /></span></button>
              </div>
            ))}
            {photos.length < MAX_REVIEW_PHOTOS && (
              <label className="fm-rpf-add">
                {state === "adding" ? <Loader2 className="animate-spin" size={22} aria-hidden /> : addWords}
                <input type="file" accept={REVIEW_PHOTO_TYPES} multiple disabled={!!state} aria-label={addWords}
                  onChange={(e) => { const files = [...(e.target.files || [])]; e.target.value = ""; if (files.length) void add(files); }} />
              </label>
            )}
          </div>
          <p className="fm-rpf-note" data-studio-copy="reviewFormNote">{say("reviewFormNote")}</p>
        </fieldset>
        <div className="fm-rpf-two">
          {field("review-name", "reviewFormName", <input id="review-name" required maxLength={80} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />)}
          {field("review-email", "reviewFormEmail", <input id="review-email" type="email" maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />)}
        </div>
        {problem && <p className="fm-rpf-bad" role="alert">{problem}</p>}
        <button type="submit" className="fm-rpf-send" disabled={!!state} data-studio-copy="reviewFormSend">{state === "sending" ? say("reviewFormSending") : say("reviewFormSend")}</button>
      </form>
    </div>
  );
}
