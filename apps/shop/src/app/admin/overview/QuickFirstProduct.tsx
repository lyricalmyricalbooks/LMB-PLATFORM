import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus } from "lucide-react";
import { adminApi } from "../api";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { NEW_BOOK_DEFAULTS } from "../catalogImport";
import { useShopWords } from "../shopWords";
import { friendlyError } from "../studio/friendlyError";
import { WizardActions, type WizardAction } from "./WizardActions";

/**
 * Quick-publish form inside the onboarding wizard's Products step.
 * Collects the four fields launchReadiness checks (name, price, photo, short description)
 * and saves the item as published so the shop is ready to sell right away.
 */
export function QuickFirstProduct({
  sells,
  onCreated,
  later,
}: {
  sells?: string | null;
  onCreated: (book: any) => void;
  /** The opener's "Do this later", drawn beside the save button in its footer. */
  later?: WizardAction | null;
}) {
  const w = useShopWords();
  const isBook = w("book") === "book";
  const nameId = useId();
  const priceId = useId();
  const photoId = useId();
  const descId = useId();
  const stockId = useId();

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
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

  const save = async () => {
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
    // Said out loud: a count the owner never saw would let the shop sell copies it doesn't have.
    if (!/^\d{1,6}$/.test(stock.trim())) {
      setError("Say how many you have to sell, such as 10.");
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
        stockLevel: Number(stock.trim()),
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
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save(); }} className="rp-quick-product" noValidate>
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
        <div className="rp-field">
          <label htmlFor={stockId}>In stock</label>
          <input
            id={stockId}
            type="text"
            inputMode="numeric"
            className="rp-input"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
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

      {/* Enter still saves from any field: the visible button lives in the opener's footer, outside this form. */}
      <button type="submit" hidden aria-hidden tabIndex={-1} />
      <WizardActions primary={{ label: busy ? "Saving…" : isBook ? "Add and publish book" : "Add and publish product", busy, onClick: () => void save() }}
        later={later ? { ...later, disabled: later.disabled || busy } : null} />
    </form>
  );
}
