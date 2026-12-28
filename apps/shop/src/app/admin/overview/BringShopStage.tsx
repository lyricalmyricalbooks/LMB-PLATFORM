import { useEffect, useId, useState, type ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { runPool } from "../aiWriter";
import { adminApi } from "../api";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { bringMarker, type BringMarker } from "../bringShop";
import { HOME_SIGN } from "../moneySign";
import { MovePath } from "../move/MovePath";
import { oldShopOf } from "../move/oldShops";
import { getMove, openMove, useMove } from "../move/runMove";
import { tickSteps } from "../move/runParts";
import { LoadingState } from "../riso/components";
import type { KeptFile } from "../setupHandover";
import { useShopWords } from "../shopWords";
import { friendlyError } from "../studio/friendlyError";
import { useKeptFile } from "./KeptFileCard";
import { nameFromFile, productBase, typedPrice } from "./openerProducts";
import { QuickFirstProduct } from "./QuickFirstProduct";
import { ShopWindow, StageFrame } from "./StageFrame";
import { FileButton, StageError } from "./StageParts";
import { LATER_LABEL, WizardActions } from "./WizardActions";

type View = "first" | "start" | "photos" | "have";
type PhotoRow = { key: string; file: File; url: string; name: string; price: string; saved?: boolean };

/** How many rows a list shows. */
const FIRST_ROWS = 4;
const priceText = (n: number) => (n > 0 ? `${HOME_SIGN}${n.toFixed(2)}` : "No price");

/** The covers, as they will stand in the shop. */
const covers = (rows: { photo: string; title: string }[]): ReactNode => (
  <div className="rp-stage-shelf" data-filled="">{rows.slice(0, 6).map((r, i) => (r.photo ? <img key={i} src={r.photo} alt="" referrerPolicy="no-referrer" /> : <i key={i}>{r.title}</i>))}</div>
);

/**
 * Get started, step 2 (plan 17.3; setup pages redesign, 22 December 2026): add a first product by hand, from a few
 * photos, or bring the whole shop over (move/MovePath.tsx). `books` is null while the catalog loads, so nothing already
 * here is mistaken for new. `kept` is the product file the press kept while setting up (code plan 18.9): it goes
 * straight into the move. A move already under way opens on it.
 */
export function BringShopStage({ books, onDone, kept = null, sells = null, settings = null, kind = "products", onBookCreated, onChanged, startAt }: {
  books: any[] | null;
  /** `made` is the one product just added by hand, for the new way's "is in your shop" page. */
  onDone: (bring: BringMarker, made?: { book: any; drawing: boolean }) => Promise<void>;
  /** Opens on adding one product, or on bringing a list, whatever is in the shop already. */
  startAt?: "first" | "start";
  kept?: KeptFile | null;
  sells?: string | null;
  /** Undefined while the shop's own details load. */
  settings?: any;
  /** Products, services or both: a shop that takes bookings brings its services too. */
  kind?: string;
  onBookCreated?: (book: any) => void;
  /** A move finished or was taken back: read the shop's list again. */
  onChanged?: () => void;
}) {
  const w = useShopWords();
  const move = useMove();
  useEffect(() => { void openMove(); }, []);
  const own = (books || []).filter((b) => !b.isExample);
  const [view, setView] = useState<View | null>(startAt ?? null);
  const moving = !!move && move.stage !== "where";
  const at: View = kind === "services" ? "start" : view ?? (kept || moving ? "start" : own.length ? "have" : "first");
  const [each, setEach] = useState("1");
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keptFile = useKeptFile(kept);
  // The file from setup is read back by itself; when that fails, the page still takes one from the computer.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (kept) void keptFile.open(); }, [kept]);
  const eachId = useId();

  const go = (next: View) => { setView(next); setError(""); };
  const finish = async (skipped: boolean, made?: { book: any; drawing: boolean }) => {
    setBusy(true); setError("");
    try { await onDone(bringMarker(new Date().toISOString(), "", skipped), made); }
    catch (e) { setError(friendlyError(e, "save this step")); setBusy(false); }
  };
  const later = { label: LATER_LABEL, disabled: busy, onClick: () => void finish(true) };

  if (books === null || !move) return <StageFrame title={w("Your books")}><LoadingState label="Opening your shop…" /></StageFrame>;

  const addPhotos = (files: File[]) => {
    setPhotos((was) => [...was, ...files.filter((f) => f.type.startsWith("image/")).map((file) => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file), name: nameFromFile(file.name), price: "" }))]);
    go("photos");
  };
  const failure = error && <StageError>{error}</StageError>;

  if (at === "first") {
    return <QuickFirstProduct sells={sells} later={later} onBringAll={() => go("start")} error={error}
      onCreated={async (book, more) => { onBookCreated?.(book); setView("have"); await finish(false, { book, drawing: more?.drawing === true }); }} />;
  }

  if (at === "have") {
    const shown = own.slice(0, FIRST_ROWS);
    return (
      <StageFrame title={w(own.length === 1 ? "Your first book is in" : own.length ? `${own.length} books in your shop` : "Your books are in")} sub="Add more now, or any time after you open."
        preview={{ caption: "Your shop so far", body: <ShopWindow books={own.length ? own : undefined} />, strip: { title: "Your shop so far", note: w(own.length === 1 ? "1 book" : `${own.length} books`), image: photoOf(own[0]) } }}>
        <div className="rp-stage-fields">
          {shown.length > 0 && <ul className="rp-stage-card">{shown.map((b) => (
            <li key={b.id} className="rp-stage-row"><Cover url={photoOf(b)} /><span className="rp-stage-row-words"><strong>{b.title}</strong><small>{b.status === "published" ? `${Number(b.stockLevel) || 0} in stock` : "Draft"}</small></span><b>{priceText(Number(b.retailPrice))}</b></li>
          ))}</ul>}
          <div className="rp-stage-pills">
            <button type="button" className="rp-stage-pill" disabled={busy} onClick={() => go("first")}>{w("Add another book")}</button>
            <button type="button" className="rp-stage-pill" disabled={busy} onClick={() => go("start")}>Bring your whole shop</button>
          </div>
          {failure}
        </div>
        <WizardActions primary={{ label: "Done", busy, onClick: () => void finish(false) }} later={null} />
      </StageFrame>
    );
  }

  if (at === "photos") {
    const waiting = photos.filter((p) => !p.saved);
    const set = (key: string, change: Partial<PhotoRow>) => setPhotos((was) => was.map((p) => (p.key === key ? { ...p, ...change } : p)));
    const save = async () => {
      if (waiting.some((p) => !p.name.trim())) return setError("Give each one a name.");
      if (waiting.some((p) => !(typedPrice(p.price) > 0))) return setError("Give each one a price above 0.");
      if (!/^\d{1,6}$/.test(each.trim())) return setError("Say how many you have of each, such as 1.");
      setBusy(true); setError(""); setProgress({ done: 0, of: waiting.length });
      let failed = 0;
      await runPool(waiting, 2, async (p) => {
        try {
          const uploaded = await uploadBookPhoto(p.file);
          onBookCreated?.(await adminApi.createBook({ ...productBase(sells), title: p.name.trim(), retailPrice: typedPrice(p.price), stockLevel: Number(each), status: "published", coverImage: uploaded.url, photos: [uploaded] }));
          set(p.key, { saved: true });
        } catch { failed += 1; }
        setProgress((was) => was && { ...was, done: was.done + 1 });
      });
      setProgress(null);
      if (failed) { setBusy(false); return setError(`${failed} couldn't be saved. The others are in your shop. Press the button to try again.`); }
      await finish(false);
    };
    return (
      <StageFrame title={w(photos.length === 1 ? "1 book, one photo" : `${photos.length} photos, ${photos.length} books`)} sub="Name each one and add its price." preview={{
        caption: "Your shelves on opening day", body: covers(photos.map((p) => ({ photo: p.url, title: p.name }))), strip: { title: w(photos.length === 1 ? "1 book" : `${photos.length} books`), note: "See them in your shop", image: photos[0]?.url },
      }}>
        <div className="rp-stage-fields">
          <ul className="rp-stage-card">
            {photos.map((p, i) => (
              <li key={p.key} className="rp-stage-row" data-photo-row="">
                <img src={p.url} alt="" />
                {p.saved ? <span className="rp-stage-row-words"><strong>{p.name}</strong><small>In your shop</small></span> : <>
                  <input className="rp-input" aria-label={`Name of photo ${i + 1}`} placeholder="Name" maxLength={200} value={p.name} disabled={busy} onChange={(e) => set(p.key, { name: e.target.value })} />
                  <span className="rp-stage-inset"><em>$</em><input className="rp-input" aria-label={`Price of photo ${i + 1}`} inputMode="decimal" placeholder="0.00" value={p.price} disabled={busy} onChange={(e) => set(p.key, { price: e.target.value })} /></span>
                </>}
              </li>
            ))}
          </ul>
          <div className="rp-stage-pills">
            <FileButton className="rp-stage-pill" accept="image/*" multiple disabled={busy} label="More photos" onFiles={addPhotos}>Add more photos</FileButton>
            <button type="button" className="rp-stage-pill" disabled={busy} onClick={() => { setPhotos([]); go("start"); }}>Start again</button>
          </div>
          <label className="rp-stage-ask" htmlFor={eachId}>How many do you have of each?<input id={eachId} className="rp-input" inputMode="numeric" value={each} disabled={busy} onChange={(e) => setEach(e.target.value)} /></label>
          {failure}
        </div>
        <WizardActions primary={{ label: progress ? `Adding ${progress.done} of ${progress.of}…` : waiting.length ? w(waiting.length === 1 ? "Add 1 book" : `Add ${waiting.length} books`) : "Continue", busy, onClick: () => void (waiting.length ? save() : finish(false)) }} later={later} />
      </StageFrame>
    );
  }

  return <MovePath books={books} settings={settings} sells={sells} services={kind !== "products"} servicesOnly={kind === "services"} file={keptFile.file} fileError={keptFile.error} {...(kind === "services" ? {} : { onPhotos: addPhotos, onByHand: () => go("first") })}
    onChanged={onChanged} onFinish={async () => {
      await onDone(bringMarker(new Date().toISOString(), oldShopOf(getMove()?.address || "") === "etsy" ? "marketplace" : "online", kind === "services"));
      // Home's list of what came over only exists once this step is saved, so its ticks follow it.
      const move = getMove();
      if (move) void tickSteps(move);
    }} />;
}

const photoOf = (book: any): string => String(book?.coverImage || book?.photos?.[0]?.url || book?.image || "");
const Cover = ({ url }: { url: string }) => (url ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i className="rp-stage-noimg" aria-hidden="true"><ImageOff size={16} /></i>);
