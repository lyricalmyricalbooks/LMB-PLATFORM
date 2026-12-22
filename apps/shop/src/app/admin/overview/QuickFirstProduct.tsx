import { useEffect, useId, useState, type FormEvent } from "react";
import { adminApi } from "../api";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { HOME_SIGN, SHOP_CURRENCY } from "../moneySign";
import { SelectField, TextArea, TextField } from "../riso/components";
import { useShopWords } from "../shopWords";
import { friendlyError } from "../studio/friendlyError";
import { PRODUCT_TYPES, TYPE_GROUPS } from "../../../shared/productTypes";
import { useOpenerShop } from "./openerShop";
import { OTHER_KIND, productBase, typedPrice } from "./openerProducts";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StagePhoto } from "./StageParts";
import { WizardActions, type WizardAction } from "./WizardActions";

/**
 * The opener's first product (setup pages redesign, 22 December 2026): a photo, a name and a price, on the owner's own
 * product page as they type. Saved as published, so the shop has something to sell the moment it opens.
 */
export function QuickFirstProduct({ sells, onCreated, later, onBringAll, error: parentError }: {
  sells?: string | null;
  onCreated: (book: any) => void | Promise<void>;
  /** The opener's "Do this later", drawn beside the save button in its footer. */
  later?: WizardAction | null;
  /** Opens Bring your whole shop. */
  onBringAll?: () => void;
  error?: string;
}) {
  const w = useShopWords();
  const shop = useOpenerShop();
  const image = useLookImage();
  const isBook = w("book") === "book";
  const priceId = useId(), stockId = useId();
  const groups = TYPE_GROUPS.filter((g) => shop?.groups.includes(g.id));
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("1");
  const [kind, setKind] = useState(isBook ? "printed-books" : "");
  const [wordsOpen, setWordsOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: "photo" | "title" | "price" | "stock" | "save"; words: string } | null>(null);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const wrong = (field: string) => (problem?.field === field ? problem.words : undefined);

  const save = async () => {
    if (busy) return;
    const name = title.trim(), amount = typedPrice(price);
    if (!photo) return setProblem({ field: "photo", words: "Add a photo so shoppers can see what they're buying." });
    if (!name) return setProblem({ field: "title", words: isBook ? "Give your book a title." : "Give your product a name." });
    if (!(amount > 0)) return setProblem({ field: "price", words: "Add a price above 0." });
    // Said out loud: a count the owner never saw would let the shop sell copies it doesn't have.
    if (!/^\d{1,6}$/.test(stock.trim())) return setProblem({ field: "stock", words: "Say how many you have, such as 10." });
    setBusy(true); setProblem(null);
    try {
      const uploaded = await uploadBookPhoto(photo);
      await onCreated(await adminApi.createBook({
        ...productBase(sells, kind), title: name, retailPrice: amount, description: description.trim(), stockLevel: Number(stock.trim()),
        status: "published", coverImage: uploaded.url, photos: [uploaded],
      }));
    } catch (err) {
      setProblem({ field: "save", words: friendlyError(err, isBook ? "save your book" : "save your product") });
    } finally { setBusy(false); }
  };

  const amount = typedPrice(price);
  const shown = {
    ...productBase(sells, kind), id: "preview", slug: "preview", status: "published", title: title.trim() || w(isBook ? "Your first book" : "Your first product"),
    retailPrice: amount > 0 ? amount : 0, stockLevel: Number(stock) || 0, description: description.trim(),
    ...(photoUrl ? { coverImage: photoUrl, photos: [{ url: photoUrl, altText: "" }] } : {}),
  };
  const started = !!(photoUrl || title.trim() || amount > 0);

  return (
    <StageFrame title={w("Add your first book")} sub={w("A photo, a name and a price are enough to start.")} preview={{
      tone: "sky", caption: "What shoppers will see",
      body: started ? <ShopWindow path="/books/preview" books={[shown]} /> : <ShopWindow />,
      strip: { title: "What shoppers see", note: title.trim() && amount > 0 ? `${title.trim()}, ${HOME_SIGN}${amount.toFixed(2)}` : "Fills in as you type", image: photoUrl || image },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void save(); }}>
        <div>
          <StagePhoto file={photo} url={photoUrl} disabled={busy} empty="Choose a photo" note={isBook ? "The cover is perfect" : "One clear picture of it"}
            onPick={(f) => { setPhoto(f); setPhotoUrl(URL.createObjectURL(f)); if (wrong("photo")) setProblem(null); }} />
          {wrong("photo") && <p role="alert" className="rp-stage-error" style={{ marginTop: 8 }}>{wrong("photo")}</p>}
        </div>
        <TextField label={isBook ? "Title" : "Name"} value={title} maxLength={200} disabled={busy} error={wrong("title")} placeholder={isBook ? "Field Notes on Rain" : "Hand-thrown mug"}
          onChange={(e) => setTitle(e.target.value)} />
        <div className="rp-stage-cols" data-three="">
          <div className="rp-field">
            <label className="rp-label" htmlFor={priceId}>Price</label>
            <div className="rp-stage-inset"><input id={priceId} className="rp-input" inputMode="decimal" placeholder="24.00" value={price} disabled={busy} aria-invalid={!!wrong("price") || undefined}
              onChange={(e) => setPrice(e.target.value)} onBlur={() => { if (amount > 0) setPrice(amount.toFixed(2)); }} /><em>{SHOP_CURRENCY}</em></div>
          </div>
          <div className="rp-field">
            <label className="rp-label" htmlFor={stockId}>In stock</label>
            <input id={stockId} className="rp-input" inputMode="numeric" value={stock} disabled={busy} aria-invalid={!!wrong("stock") || undefined} onChange={(e) => setStock(e.target.value)} />
          </div>
          <div data-desktop="">
            <SelectField label="Kind" value={kind} disabled={busy} onChange={(e) => setKind(e.target.value)}>
              {!isBook && <option value="">Choose</option>}
              {groups.map((g) => {
                const types = PRODUCT_TYPES.filter((t) => t.group === g.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>);
                return groups.length > 1 ? <optgroup key={g.id} label={g.name}>{types}</optgroup> : types;
              })}
              <option value={OTHER_KIND}>Something else</option>
            </SelectField>
          </div>
        </div>
        {(wrong("price") || wrong("stock")) && <p role="alert" className="rp-stage-error">{wrong("price") || wrong("stock")}</p>}
        {wordsOpen && <TextArea label="A few words about it" rows={3} value={description} disabled={busy} autoFocus onChange={(e) => setDescription(e.target.value)} />}
        <p className="rp-stage-links">
          {!wordsOpen && <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setWordsOpen(true)}>Add a description</button>}
          {onBringAll && <span>Already have a list? <button type="button" className="rp-link-btn" disabled={busy} onClick={onBringAll}>Bring your whole shop</button></span>}
        </p>
        {(wrong("save") || parentError) && <p role="alert" className="rp-stage-error">{wrong("save") || parentError}</p>}
        {/* Enter still saves from any field: the visible button lives in the opener's footer, outside this form. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions primary={{ label: busy ? "Saving…" : "Save and continue", busy, onClick: () => void save() }} later={later ? { ...later, disabled: later.disabled || busy } : null} />
    </StageFrame>
  );
}
