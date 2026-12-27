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
import { drawingFile } from "./startDrawing";
import { keepPhoto, keptPhoto, readDraft, useKeptDraft } from "./startDrafts";
import { StartPhoto } from "./StartPhoto";
import { useStartWay } from "./startWay";
import { WizardActions, type WizardAction } from "./WizardActions";

type Kept = { name?: string; price?: string; stock?: string; kind?: string; description?: string; photo?: boolean; drawing?: boolean };

/**
 * The opener's first product (setup pages redesign, 22 December 2026): a photo, a name and a price, on the owner's own
 * product page as they type. Saved as published, so the shop has something to sell the moment it opens.
 */
export function QuickFirstProduct({ sells, onCreated, later, onBringAll, error: parentError }: {
  sells?: string | null;
  /** `drawing`: a drawing holds its place until there is a photo. */
  onCreated: (book: any, more?: { drawing: boolean }) => void | Promise<void>;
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
  // The new way to start keeps what is half typed (startDrafts.ts), and lets a drawing stand in for the photo.
  const way = useStartWay();
  const [was] = useState(() => (way.on ? readDraft<Kept>("product") : null));
  const [title, setTitle] = useState(was?.name ?? "");
  const [price, setPrice] = useState(was?.price ?? "");
  const [stock, setStock] = useState(was?.stock ?? "1");
  const [kind, setKind] = useState(was?.kind ?? (isBook ? "printed-books" : ""));
  const [wordsOpen, setWordsOpen] = useState(!!was?.description);
  const [description, setDescription] = useState(was?.description ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: "photo" | "title" | "price" | "stock" | "save"; words: string } | null>(null);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const pick = (f: File, drawn = false) => {
    setPhoto(f); setPhotoUrl(URL.createObjectURL(f)); setDrawing(drawn);
    setProblem((p) => (p?.field === "photo" ? null : p));
    if (way.on) void keepPhoto("product", f);
  };
  useEffect(() => {
    if (!was?.photo) return;
    let live = true;
    void keptPhoto("product").then((f) => { if (live && f) { setPhoto(f); setPhotoUrl(URL.createObjectURL(f)); setDrawing(!!was.drawing); } });
    return () => { live = false; };
  }, [was]);
  const draw = async () => {
    const f = await drawingFile(title || shop?.name || "").catch(() => null);
    if (f) pick(f, true); else setProblem({ field: "photo", words: "This browser couldn't draw one. Choose a photo, or try another browser." });
  };
  const words: Kept | null = photo || title.trim() || price.trim() || description.trim()
    ? { name: title, price, stock, kind, description, ...(photo ? { photo: true } : {}), ...(drawing ? { drawing: true } : {}) } : null;
  const [kept, drop] = useKeptDraft("product", words, way.on);
  const wrong = (field: string) => (problem?.field === field ? problem.words : undefined);

  const save = async () => {
    if (busy) return;
    const name = title.trim(), amount = typedPrice(price);
    if (!photo) return setProblem({ field: "photo", words: way.drawings ? "Add a photo, or use a drawing for now." : "Add a photo so shoppers can see what they're buying." });
    if (!name) return setProblem({ field: "title", words: isBook ? "Give your book a title." : "Give your product a name." });
    if (!(amount > 0)) return setProblem({ field: "price", words: "Add a price above 0." });
    // Said out loud: a count the owner never saw would let the shop sell copies it doesn't have.
    if (!/^\d{1,6}$/.test(stock.trim())) return setProblem({ field: "stock", words: "Say how many you have, such as 10." });
    setBusy(true); setProblem(null);
    try {
      const uploaded = await uploadBookPhoto(photo);
      const book = await adminApi.createBook({
        ...productBase(sells, kind), title: name, retailPrice: amount, description: description.trim(), stockLevel: Number(stock.trim()),
        status: "published", coverImage: uploaded.url, photos: [uploaded],
      });
      drop();
      await (way.on ? onCreated(book, { drawing }) : onCreated(book));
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

  const kindField = (
    <SelectField label="Kind" value={kind} disabled={busy} onChange={(e) => setKind(e.target.value)}>
      {!isBook && <option value="">Choose</option>}
      {groups.map((g) => {
        const types = PRODUCT_TYPES.filter((t) => t.group === g.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>);
        return groups.length > 1 ? <optgroup key={g.id} label={g.name}>{types}</optgroup> : types;
      })}
      <option value={OTHER_KIND}>Something else</option>
    </SelectField>
  );

  return (
    <StageFrame title={w(way.on ? "Add a book" : "Add your first book")} sub={w("A photo, a name and a price are enough to start.")} preview={{
      caption: "What shoppers will see",
      body: started ? <ShopWindow path="/books/preview" books={[shown]} /> : <ShopWindow />,
      strip: { title: "What shoppers see", note: title.trim() && amount > 0 ? `${title.trim()}, ${HOME_SIGN}${amount.toFixed(2)}` : "Fills in as you type", image: photoUrl || image },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void save(); }}>
        <div data-start-part="photo">
          {way.on ? <StartPhoto url={photoUrl} drawing={drawing} disabled={busy} onPick={pick} onDraw={way.drawings ? () => void draw() : undefined} /> : <StagePhoto file={photo} url={photoUrl} disabled={busy} empty="Choose a photo" note={isBook ? "The cover is perfect" : "One clear picture of it"}
            onPick={(f) => pick(f)} />}
          {wrong("photo") && <p role="alert" className="rp-stage-error" style={{ marginTop: 8 }}>{wrong("photo")}</p>}
        </div>
        <div data-start-part="name"><TextField label={isBook ? "Title" : "Name"} value={title} maxLength={200} disabled={busy} error={wrong("title")} placeholder={isBook ? "Field Notes on Rain" : "Hand-thrown mug"}
          onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="rp-stage-cols" data-three={way.on ? undefined : ""} data-start-part="price">
          <div className="rp-field">
            <label className="rp-label" htmlFor={priceId}>Price</label>
            <div className="rp-stage-inset"><input id={priceId} className="rp-input" inputMode="decimal" placeholder="24.00" value={price} disabled={busy} aria-invalid={!!wrong("price") || undefined}
              onChange={(e) => setPrice(e.target.value)} onBlur={() => { if (amount > 0) setPrice(amount.toFixed(2)); }} /><em>{SHOP_CURRENCY}</em></div>
          </div>
          <div className="rp-field">
            <label className="rp-label" htmlFor={stockId}>{way.on ? "How many you have" : "In stock"}</label>
            <input id={stockId} className="rp-input" inputMode="numeric" value={stock} disabled={busy} aria-invalid={!!wrong("stock") || undefined} onChange={(e) => setStock(e.target.value)} />
          </div>
          {!way.on && <div data-desktop="">{kindField}</div>}
        </div>
        {(wrong("price") || wrong("stock")) && <p role="alert" className="rp-stage-error">{wrong("price") || wrong("stock")}</p>}
        {wordsOpen && way.on && kindField}
        {wordsOpen && <TextArea label="A few words about it" rows={3} value={description} disabled={busy} autoFocus onChange={(e) => setDescription(e.target.value)} />}
        <p className="rp-stage-links">
          {!wordsOpen && <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setWordsOpen(true)}>{way.on ? "Description and kind" : "Add a description"}</button>}
          {onBringAll && way.on && <button type="button" className="rp-link-btn" disabled={busy} onClick={onBringAll}>Bring a list</button>}
          {onBringAll && !way.on && <span>Already have a list? <button type="button" className="rp-link-btn" disabled={busy} onClick={onBringAll}>Bring your whole shop</button></span>}
        </p>
        {(wrong("save") || parentError) && <p role="alert" className="rp-stage-error">{wrong("save") || parentError}</p>}
        {/* Enter still saves from any field: the visible button lives in the opener's footer, outside this form. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions kept={kept} primary={{ label: busy ? "Saving…" : way.on ? "Put it in my shop" : "Save", busy, onClick: () => void save() }} later={later ? { ...later, disabled: later.disabled || busy } : null} />
    </StageFrame>
  );
}
