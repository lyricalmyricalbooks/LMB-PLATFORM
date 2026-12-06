import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus } from "lucide-react";
import { adminApi } from "../api";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { NEW_BOOK_DEFAULTS } from "../catalogImport";
import { PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { friendlyError } from "../studio/friendlyError";

/**
 * Quick-publish form inside the onboarding wizard's Products step.
 * Collects the four fields launchReadiness checks (name, price, photo, short description)
 * and saves the item as published so the shop is ready to sell right away.
 */
export function QuickFirstProduct({
  sells,
  onCreated,
}: {
  sells?: string | null;
  onCreated: (book: any) => void;
}) {
  const w = useShopWords();
  const isBook = w("book") === "book";
  const nameId = useId();
  const priceId = useId();
  const photoId = useId();
  const descId = useId();

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setPhoto(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(file ? URL.createObjectURL(file) : "");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanTitle = title.trim();
    const numericPrice = Number(price);
    const cleanDesc = description.trim();
    if (!cleanTitle) {
      setError(isBook ? "Give your book a title." : "Give your product a name.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Add a price above 0.");
      return;
    }
    if (!photo) {
      setError("Add a photo so shoppers can see what they're buying.");
      return;
    }
    if (!cleanDesc) {
      setError("Write a short description (one or two sentences is plenty).");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadBookPhoto(photo);
      const bookish = !sells || sells === "books" || sells === "zines" || sells === "both";
      const payload = {
        ...NEW_BOOK_DEFAULTS,
        ...(bookish ? { kind: "book" } : { kind: "other", format: "" }),
        title: cleanTitle,
        retailPrice: Math.round(numericPrice * 100) / 100,
        description: cleanDesc,
        stockLevel: 10,
        status: "published",
        coverImage: uploaded.url,
        photos: [uploaded],
      };
      const created = await adminApi.createBook(payload);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      onCreated(created);
    } catch (err) {
      setError(friendlyError(err, isBook ? "save your book" : "save your product"));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rp-quick-product" noValidate>
      <div className="rp-quick-product-grid">
        <div className="rp-field">
          <label htmlFor={nameId}>{isBook ? "Book title" : "Product name"}</label>
          <input
            id={nameId}
            type="text"
            className="rp-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isBook ? "e.g. Field Notes on Rain" : "e.g. Hand-thrown mug"}
            disabled={busy}
          />
        </div>
        <div className="rp-field">
          <label htmlFor={priceId}>Price</label>
          <input
            id={priceId}
            type="number"
            min="0.01"
            step="0.01"
            className="rp-input"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="24.00"
            disabled={busy}
          />
        </div>
      </div>

      <div className="rp-field">
        <label htmlFor={photoId}>Photo</label>
        <div className="rp-quick-photo-row">
          {previewUrl && (
            <img src={previewUrl} alt="Selected preview" className="rp-quick-photo-thumb" />
          )}
          <label htmlFor={photoId} className="rp-quick-photo-pick">
            <ImagePlus size={16} aria-hidden />
            <span>{photo ? photo.name : "Choose a photo"}</span>
          </label>
          <input
            id={photoId}
            type="file"
            accept="image/*"
            onChange={handlePhoto}
            disabled={busy}
            className="rp-sr-only"
          />
        </div>
      </div>

      <div className="rp-field">
        <label htmlFor={descId}>Short description</label>
        <textarea
          id={descId}
          rows={3}
          className="rp-input"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="A sentence or two about what it is and why people love it."
          disabled={busy}
        />
      </div>

      {error && (
        <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>
          {error}
        </p>
      )}

      <div>
        <PrimaryButton type="submit" busy={busy} disabled={busy}>
          {busy ? "Saving…" : isBook ? "Add and publish book" : "Add and publish product"}
        </PrimaryButton>
      </div>
    </form>
  );
}
