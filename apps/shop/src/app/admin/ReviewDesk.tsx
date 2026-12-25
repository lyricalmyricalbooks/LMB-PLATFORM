import { useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import type { PhotoDecision, Review } from "../lib/reviews";
import { shopFilePath } from "../../lib/shopFolder";
import { monthBought } from "../features/site/reviewPhotos";
import { Photo } from "./riso/board";
import { ActionMenu, PrimaryButton, SecondaryButton } from "./riso/components";

// The photos wait in a folder only the team can open, so they are read with the signed-in Storage SDK, never a link.
// One object, so the admin preview (src/adminFixture/main.ts) can swap in sample photos.
export const reviewPhotoFiles = {
  async url(path: string): Promise<string> {
    const [{ getStorage, ref, getBlob }, { getApp }] = await Promise.all([import("firebase/storage"), import("firebase/app")]);
    return URL.createObjectURL(await getBlob(ref(getStorage(getApp()), shopFilePath(path))));
  },
};

type Held = { path: string; w?: number; h?: number };

/** One waiting photo: `undefined` while it loads, "" when it couldn't be read. */
function usePhoto(path: string): string | undefined {
  const [found, setFound] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    let gone = false, made = "";
    const free = () => { if (made.startsWith("blob:")) URL.revokeObjectURL(made); };
    reviewPhotoFiles.url(path).then((url) => { made = url; if (gone) free(); else setFound({ path, url }); }, () => { if (!gone) setFound({ path, url: "" }); });
    return () => { gone = true; free(); };
  }, [path]);
  return found?.path === path ? found.url : undefined;
}

export function ReviewThumb({ photo }: { photo: Held }) {
  const url = usePhoto(`${photo.path}-small.webp`);
  return <span className="rv-shot">{url ? <img src={url} alt="" /> : null}</span>;
}

function BigPhoto({ photo, name }: { photo: Held; name: string }) {
  const url = usePhoto(`${photo.path}.webp`);
  return <div className="rd-big" aria-busy={url === undefined || undefined}>{url ? <img src={url} alt={`Photo from ${name}`} /> : url === "" ? <p className="rd-by">This photo didn't load. Open the page again.</p> : null}</div>;
}

function Stars({ rating, size }: { rating: number; size: number }) {
  return <span role="img" aria-label={`${rating} out of 5 stars`} className="rv-stars">{[1, 2, 3, 4, 5].map((n) => n <= rating ? <Star key={n} size={size} aria-hidden fill="currentColor" strokeWidth={1.5} /> : <i key={n}><Star size={size} aria-hidden strokeWidth={1.5} /></i>)}</span>;
}

/** Waiting reviews on the left, the picked one in full on the right, with the owner's three answers. */
export function ReviewDesk({ list, live, titleOf, coverOf, emails, monthOf, onNeedEmail, onDecide, onReply, onDelete }: {
  list: Review[]; live: Review[]; titleOf: (r: Review) => string; coverOf: (r: Review) => string | undefined; emails: Record<string, string>;
  monthOf: (r: Review) => string; onNeedEmail: (r: Review) => void;
  onDecide: (r: Review, status: Review["status"], photos?: PhotoDecision) => void; onReply: (r: Review) => void; onDelete: (r: Review) => void;
}) {
  const [picked, setPicked] = useState("");
  const [shot, setShot] = useState(0);
  const pane = useRef<HTMLElement>(null);
  const one = list.find((r) => r.id === picked) || list[0];
  const photos = one.heldPhotos || [];
  const shown = live.filter((r) => r.photos?.length);
  useEffect(() => { setShot(0); if (!emails[one.id] && one.source !== "booking") onNeedEmail(one); }, [one.id]);

  const open = (r: Review) => {
    setPicked(r.id);
    if (window.matchMedia("(max-width: 1023px)").matches) pane.current?.scrollIntoView({ block: "start" });
  };
  const title = titleOf(one);
  const month = monthBought(monthOf(one), "en-CA");
  const email = emails[one.id];

  return (
    <div className="rd">
      <div className="rdesk-side">
        <ul className="rd-list" aria-label="Waiting reviews">
          {list.map((r) => (
            <li key={r.id}>
              <button type="button" aria-current={r.id === one.id || undefined} onClick={() => open(r)}>
                {r.heldPhotos?.length ? <ReviewThumb photo={r.heldPhotos[0]} /> : <Photo src={coverOf(r)} name={titleOf(r) || r.authorName} size={64} />}
                <span><b>{r.authorName}</b><small>{r.body}</small></span>
                <Stars rating={r.rating} size={14} />
              </button>
            </li>
          ))}
        </ul>
        {shown.length > 0 && (
          <div className="rd-live">
            <h3>In the shop now</h3>
            <div>{shown.slice(0, 6).map((r) => <span key={r.id} className="rv-shot"><img src={r.photos![0].small || r.photos![0].src} alt={`Photo from ${r.authorName}`} loading="lazy" /></span>)}</div>
            <p>{shown.length} of your {live.length} review{live.length === 1 ? "" : "s"} {shown.length === 1 ? "has" : "have"} a photo.</p>
          </div>
        )}
      </div>
      <section ref={pane} className="rd-one" aria-label={`Review by ${one.authorName}`}>
        {photos.length > 0 && <BigPhoto photo={photos[Math.min(shot, photos.length - 1)]} name={one.authorName} />}
        {photos.length > 1 && <div className="rdesk-more" role="group" aria-label="Photos">{photos.map((p, i) => <button key={p.path} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === shot} onClick={() => setShot(i)}><ReviewThumb photo={p} /></button>)}</div>}
        <Stars rating={one.rating} size={20} />
        {one.title && <p className="rd-by"><strong>{one.title}</strong></p>}
        <p className="rd-words">{one.body}</p>
        <p className="rd-by"><strong>{one.authorName}</strong> {month ? `bought ${title || "this"} in ${month}` : one.source === "booking" ? `on a visit${title ? `: ${title}` : ""}` : `on ${title || "a product"}`}{email && email.includes("@") ? `, ${email}` : ""}</p>
        <div className="rd-acts">
          <PrimaryButton onClick={() => onDecide(one, "approved", photos.length ? "show" : undefined)}>Show it in the shop</PrimaryButton>
          {photos.length > 0 && <SecondaryButton onClick={() => onDecide(one, "approved", "words")}>Show the words only</SecondaryButton>}
          <SecondaryButton onClick={() => onDecide(one, "rejected")}>Don't show</SecondaryButton>
          <ActionMenu label={`More actions for review by ${one.authorName}`} actions={[
            { label: "Reply", onSelect: () => onReply(one) },
            { label: "Delete review…", tone: "danger", onSelect: () => onDelete(one) },
          ]} />
        </div>
      </section>
    </div>
  );
}
