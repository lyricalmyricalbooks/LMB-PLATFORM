// Add product › Start from photos (three AI features plan, feature 1): the owner picks one to four photos, the shop
// helper reads them, and the normal product page opens filled in for the owner to check. Nothing is saved here.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, X } from "lucide-react";
import { Dialog, PrimaryButton, SecondaryButton } from "./riso/components";
import { askAi } from "./aiWriter";
import { typeById, typeStart } from "../../shared/productTypes";
import { withFact } from "./typeFacts";
import "./photoStart.css";

export const MAX_START_PHOTOS = 4;

/** What the owner is asked to look at on the product page, in their words. */
export type PhotoReview = { photos: number; check: { label: string; why: string; field: string }[]; missing: { label: string; field: string }[] };

type Read = { title: string; typeId: string; description: string; metaTitle?: string; metaDescription?: string; alts?: string[]; facts?: { key: string; value: string; sure: boolean; why?: string }[] };

/** Pure: the product page's starting values and the list of things to check, from what the helper read. */
export function photoStart(read: Read, urls: string[]): { prefill: Record<string, any>; review: PhotoReview } {
  const type = typeById(read.typeId);
  let form: Record<string, any> = {
    ...(type ? typeStart(type) : {}), title: read.title, description: read.description, metaTitle: read.metaTitle || "", metaDescription: read.metaDescription || "",
    photos: urls.map((url, i) => ({ id: `ph${i}`, url, altText: read.alts?.[i] || "" })),
  };
  const check: PhotoReview["check"] = [];
  const missing: PhotoReview["missing"] = [{ label: "Price", field: "retailPrice" }, { label: "Stock", field: "stockLevel" }];
  for (const fact of type?.facts ?? []) {
    const seen = read.facts?.find((f) => f.key === fact.key && f.value.trim());
    if (!seen) { missing.push({ label: fact.label, field: `fact-${fact.key}` }); continue; }
    form = { ...form, ...withFact(form, fact, seen.value) };
    if (!seen.sure) check.push({ label: fact.label, why: seen.why || `Looks like ${seen.value.toLowerCase()}`, field: `fact-${fact.key}` });
  }
  return { prefill: form, review: { photos: urls.length, check, missing } };
}

export function PhotoStartDialog({ appearance, onClose, onFilled, onByHand }: {
  appearance?: "light" | "dark";
  onClose: () => void;
  onFilled: (prefill: Record<string, any>, review: PhotoReview) => void;
  /** The helper couldn't read them: the page opens with the photos in place and the rest blank. */
  onByHand: (prefill: Record<string, any>) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [step, setStep] = useState<"pick" | "reading" | "unclear">("pick");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  const add = (list: FileList | null) => setFiles((have) => [...have, ...Array.from(list || []).filter((f) => f.type.startsWith("image/"))].slice(0, MAX_START_PHOTOS));

  const read = async () => {
    setStep("reading");
    try {
      const answer = (await askAi("productFromPhotos" as any, { photos: files.length })) as unknown as Read;
      if (!live.current) return;
      if (!answer.title) { setStep("unclear"); return; }
      const start = photoStart(answer, urls);
      onFilled(start.prefill, start.review);
    } catch { if (live.current) setStep("unclear"); }
  };

  const strip = (
    <ul className="ps-strip" data-busy={step === "reading" || undefined}>
      {urls.map((url, i) => (
        <li key={url}>
          <img src={url} alt={`Photo ${i + 1}`} />
          {i === 0 && <span className="ps-main">Main photo</span>}
          {step === "pick" && <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setFiles((l) => l.filter((_, n) => n !== i))}><X size={16} aria-hidden /></button>}
        </li>
      ))}
      {step === "pick" && files.length < MAX_START_PHOTOS && (
        <li><button type="button" className="ps-more" onClick={() => input.current?.click()}><ImagePlus size={20} aria-hidden /><span>Add another</span></button></li>
      )}
    </ul>
  );

  if (step === "reading") return (
    <Dialog open onClose={onClose} size="md" appearance={appearance} title="Reading your photos" description="This usually takes a few seconds."
      footer={<SecondaryButton onClick={onClose}>Cancel</SecondaryButton>}>
      {strip}
      <ul className="ps-steps" role="status">
        <li data-done=""><Check size={16} aria-hidden />Photos added</li>
        <li><Loader2 size={16} className="animate-spin" aria-hidden />Working out what it is and writing it up</li>
      </ul>
    </Dialog>
  );

  if (step === "unclear") return (
    <Dialog open onClose={onClose} size="md" appearance={appearance} title="We couldn't tell what this is"
      description="A brighter photo with only the product in it usually works."
      footer={<><SecondaryButton onClick={() => onByHand({ photos: urls.map((url, i) => ({ id: `ph${i}`, url, altText: "" })) })}>Fill it in myself</SecondaryButton>
        <PrimaryButton onClick={() => { setFiles([]); setStep("pick"); }}>Try other photos</PrimaryButton></>}>
      {strip}
    </Dialog>
  );

  return (
    <Dialog open onClose={onClose} size="md" appearance={appearance} title="Start from photos"
      description="Add one to four photos of the same product. We fill in the page for you to check."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={!files.length} onClick={() => void read()}>Fill in the product</PrimaryButton></>}>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {files.length === 0 ? (
        <button type="button" className="ps-drop" data-over={over || undefined} onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
          <span className="ps-icon"><ImagePlus size={22} aria-hidden /></span>
          <strong>Choose photos</strong>
          <span className="ps-desk">or drop them here</span><span className="ps-phone">or take one with your camera</span>
        </button>
      ) : strip}
      <p className="ps-tip">Include any label or packaging. We read sizes, materials and barcodes from it.</p>
    </Dialog>
  );
}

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
