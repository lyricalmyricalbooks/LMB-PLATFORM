import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { adminApi } from "../api";
import { BookImportDialog } from "../BookImportDialog";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { runPool } from "../aiWriter";
import { BRING_ANSWERS, bringHelp, bringMarker, type BringAnswer, type BringMarker } from "../bringShop";
import { normalizeCategories } from "../../features/site/navItems";
import { saveImport } from "../importRun";
import { HOME_SIGN } from "../moneySign";
import { readOldShopAddress } from "../oldShopApi";
import { useBrokenPhotos, withoutBrokenPhotos } from "../photoLinks";
import { LoadingState, PrimaryButton } from "../riso/components";
import { sellsBooks, startingKind } from "../sells";
import { keptFileLine, type KeptFile } from "../setupHandover";
import { planShopMove, type MovePlan } from "../shopMove";
import { useShopWords } from "../shopWords";
import { SPREADSHEET_ACCEPT, readProblem, readSpreadsheet } from "../spreadsheetFile";
import { friendlyError } from "../studio/friendlyError";
import { useKeptFile } from "./KeptFileCard";
import { foundRows, nameFromFile, needsImporter, productBase, shelfRow, typedPrice, type FoundRow } from "./openerProducts";
import { QuickFirstProduct } from "./QuickFirstProduct";
import { ShopWindow, StageFrame, type StagePreview } from "./StageFrame";
import { FileButton } from "./StageParts";
import { LATER_LABEL, WizardActions } from "./WizardActions";

type View = "first" | "start" | "photos" | "other" | "list" | "have";
type Found = MovePlan & { file: File; host?: string };
type PhotoRow = { key: string; file: File; url: string; name: string; price: string; saved?: boolean };

/** How many rows a list shows before Show all. */
const FIRST_ROWS = 4;
const priceText = (n: number) => (n > 0 ? `${HOME_SIGN}${n.toFixed(2)}` : "No price");

/** The empty shelf the products land on. */
const shelf = (words: string): ReactNode => <div className="rp-stage-shelf"><i /><i /><i /><i /><i /><i /><span>{words}</span></div>;
/** The covers that came over, as they will stand in the shop. */
const covers = (rows: { photo: string; title: string }[]): ReactNode => (
  <div className="rp-stage-shelf" data-filled="">{rows.slice(0, 6).map((r, i) => (r.photo ? <img key={i} src={r.photo} alt="" referrerPolicy="no-referrer" /> : <i key={i}>{r.title}</i>))}</div>
);

/**
 * Get started, step 2 (plan 17.3; setup pages redesign, 22 December 2026): add a first product by hand, or bring the whole
 * shop over from its address, a file or a few photos. `books` is null while the catalog loads, so an import can't mistake
 * a book for a new one. `kept` is the product file the press kept while setting up (code plan 18.9): offered first.
 * What has a photo and a price goes straight on the shelves (the shop is still closed); the rest waits as a draft.
 */
export function BringShopStage({ books, onDone, kept = null, sells = null, onBookCreated }: {
  books: any[] | null;
  onDone: (bring: BringMarker) => Promise<void>;
  kept?: KeptFile | null;
  sells?: string | null;
  onBookCreated?: (book: any) => void;
}) {
  const w = useShopWords();
  const own = (books || []).filter((b) => !b.isExample);
  const [view, setView] = useState<View | null>(null);
  const at: View = view ?? (kept ? "start" : own.length ? "have" : "first");
  const [answer, setAnswer] = useState<BringAnswer | "">("");
  const [address, setAddress] = useState("");
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [left, setLeft] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [each, setEach] = useState("1");
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [importer, setImporter] = useState<File | null>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [came, setCame] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keptFile = useKeptFile(kept);
  const addressId = useId(), eachId = useId();
  const photoCheck = useBrokenPhotos(found?.plan);
  const rows = useMemo(() => (found ? foundRows({ ...found, plan: withoutBrokenPhotos(found.plan, photoCheck.broken) }) : []), [found, photoCheck.broken]);

  const go = (next: View) => { setView(next); setError(""); setReadError(""); };
  const finish = async (skipped: boolean, from: BringAnswer | "" = answer) => {
    setBusy(true); setError("");
    try { await onDone(bringMarker(new Date().toISOString(), from, skipped)); }
    catch (e) { setError(friendlyError(e, "save this step")); setBusy(false); }
  };
  const later = { label: LATER_LABEL, disabled: busy || reading, onClick: () => void finish(true, at === "first" ? "" : answer) };
  const importDone = came !== null ? { label: "Continue", busy, onClick: () => void finish(false) } : null;

  if (books === null) return <StageFrame title={w("Your books")}><LoadingState label="Opening your shop…" /></StageFrame>;

  /** Reads a list: a plain one becomes the tick list, one with something to decide opens the importer's own window. */
  const read = async (file: File, host?: string) => {
    const [text, settings] = await Promise.all([readSpreadsheet(file), adminApi.getPublicSettings().catch(() => null)]);
    const defined = (settings as any)?.design?.categories;
    const categories = Array.isArray(defined) ? normalizeCategories(defined).map((c: any) => c?.name).filter(Boolean) : [];
    const goods = !sellsBooks(sells);
    const move = planShopMove(text.text, books, categories, { newKind: goods ? startingKind(sells) : undefined }, { keepOptions: goods });
    if (needsImporter(move.plan, move.moved)) { setImporter(file); return; }
    setFound({ ...move, file, host }); setLeft(new Set()); setAll(false); setOnlyMissing(false); setCame(null);
    go("list");
  };
  const look = async (e?: FormEvent) => {
    e?.preventDefault();
    if (reading || !address.trim()) return;
    setReading(true); setReadError("");
    try {
      const old = await readOldShopAddress(address.trim());
      if (!answer) setAnswer("online");
      await read(new File([old.csv], `${old.host} products.csv`, { type: "text/csv" }), old.host);
    } catch (err) { setReadError(err instanceof Error ? err.message : "That didn't work. Try again."); }
    finally { setReading(false); }
  };
  const chooseFile = async (file: File) => {
    setReading(true); setReadError("");
    try { await read(file); } catch (err) { setError(readProblem(err)); } finally { setReading(false); }
  };
  const addPhotos = (files: File[]) => {
    setPhotos((was) => [...was, ...files.filter((f) => f.type.startsWith("image/")).map((file) => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file), name: nameFromFile(file.name), price: "" }))]);
    go("photos");
  };

  const importing = (importer || keptFile.file) && (
    <BookImportDialog books={books} initialFile={(importer ?? keptFile.file)!} onClose={() => { setImporter(null); keptFile.close(); }} onDone={(ids) => setCame(ids.length)} />
  );
  const cameLine = came !== null && (
    <p role="status" className="rp-stage-note">{w(came === 0 ? "No new books were added to your shop." : came === 1 ? "1 new book came over as a draft." : `${came} new books came over as drafts.`)} Choose Continue when you're happy with them.</p>
  );
  const failure = (error || keptFile.error) && <p role="alert" className="rp-stage-error">{error || keptFile.error}</p>;
  const emptyShelf: StagePreview = { tone: "sky", body: shelf(w("Your books will land here")), strip: { title: w("Your books will land here"), note: "Nothing changes in your old shop" }, empty: true };

  if (at === "first") {
    return <QuickFirstProduct sells={sells} later={later} onBringAll={() => go("start")} error={error}
      onCreated={async (book) => { onBookCreated?.(book); setView("have"); await finish(false, ""); }} />;
  }

  if (at === "have") {
    const shown = own.slice(0, FIRST_ROWS);
    return (
      <StageFrame title={w(own.length === 1 ? "Your first book is in" : own.length ? `${own.length} books in your shop` : "Your books are in")} sub="Add more now, or any time after you open."
        preview={{ tone: "sky", caption: "Your shop so far", body: <ShopWindow books={own.length ? own : undefined} />, strip: { title: "Your shop so far", note: w(own.length === 1 ? "1 book" : `${own.length} books`), image: photoOf(own[0]) } }}>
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
        <WizardActions primary={{ label: "Continue", busy, onClick: () => void finish(false) }} />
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
        tone: "sky", caption: "Your shelves on opening day", body: covers(photos.map((p) => ({ photo: p.url, title: p.name }))), strip: { title: w(photos.length === 1 ? "1 book" : `${photos.length} books`), note: "See them in your shop", image: photos[0]?.url },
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

  if (at === "list" && found) {
    const picked = rows.filter((r) => !left.has(r.row.line));
    const missing = rows.filter((r) => r.needs);
    const uncounted = picked.some((r) => r.stock === null);
    const pool = onlyMissing ? missing : rows;
    const shown = all || onlyMissing ? pool : pool.slice(0, FIRST_ROWS);
    const unread = found.plan.counts.error;
    const count = Number(each);
    const tick = (line: number) => setLeft((was) => { const next = new Set(was); if (!next.delete(line)) next.add(line); return next; });
    const bring = async () => {
      if (uncounted && !/^\d{1,6}$/.test(each.trim())) return setError("Say how many you have of each, such as 1.");
      setBusy(true); setError(""); setProgress({ done: 0, of: picked.length });
      const saved = await saveImport({ work: picked.map((r) => shelfRow(r, count)), books, fileName: found.file.name, oldPaths: found.oldPaths, made: "added", onProgress: (done) => setProgress({ done, of: picked.length }) });
      saved.books.forEach((b) => onBookCreated?.(b));
      setProgress(null);
      const failed = new Set(saved.results.filter((r) => !r.ok).map((r) => r.line));
      if (failed.size) {
        // What came over is in the shop: only the failed ones stay on the list, so a second press can't bring any twice.
        setFound({ ...found, plan: { ...found.plan, rows: found.plan.rows.filter((r) => r.action !== "create" || failed.has(r.line)) } });
        setBusy(false);
        return setError(w(`${failed.size === 1 ? "1 book" : `${failed.size} books`} couldn't be saved. The rest are in your shop. Press the button to try again.`));
      }
      await finish(false);
    };
    const total = w(rows.length === 1 ? "1 book" : `${rows.length} books`);
    return (
      <StageFrame title={`${total} found`} sub={`We read your ${found.host ? "old shop" : "list"}. Untick anything you want to leave behind.`} preview={{
        tone: "sky", caption: "Your shelves on opening day", body: covers(picked), strip: { title: `${total}, ${rows.filter((r) => r.photo).length} with photos`, note: "See them in your shop", image: picked[0]?.photo || undefined },
      }}>
        <div className="rp-stage-fields">
          <div className="rp-stage-card">
            {shown.map((r) => (
              <label key={r.row.line} className="rp-stage-row" data-found="">
                <input type="checkbox" checked={!left.has(r.row.line)} disabled={busy} onChange={() => tick(r.row.line)} />
                <Cover url={r.photo} />
                <span className="rp-stage-row-words"><strong>{r.title}</strong><small>{rowNote(r)}</small></span>
                <b>{priceText(r.price)}</b>
              </label>
            ))}
          </div>
          <div className="rp-stage-pills">
            {!onlyMissing && rows.length > FIRST_ROWS && <button type="button" className="rp-stage-pill" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
            {missing.length > 0 && missing.length < rows.length && <button type="button" className="rp-stage-pill" aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)}>{missingWords(missing)}</button>}
            {unread > 0 && <button type="button" className="rp-stage-pill" disabled={busy} onClick={() => setImporter(found.file)}>{unread} couldn't be read</button>}
          </div>
          {uncounted && <label className="rp-stage-ask" htmlFor={eachId}>Your {found.host ? "old shop" : "list"} doesn't say how many you have. Start each with<input id={eachId} className="rp-input" inputMode="numeric" value={each} disabled={busy} onChange={(e) => setEach(e.target.value)} /></label>}
          {missing.length > 0 && <p className="rp-stage-note">Anything without a photo or a price waits as a draft until you add it.</p>}
          {cameLine}{failure}
        </div>
        <WizardActions
          primary={importDone ?? { label: progress ? `Bringing ${progress.done} of ${progress.of}…` : w(picked.length === 1 ? "Bring 1 book" : `Bring ${picked.length} books`), busy, disabled: !picked.length || photoCheck.checking, onClick: () => void bring() }}
          later={later} />
        {importing}
      </StageFrame>
    );
  }

  if (at === "other") {
    return (
      <StageFrame title="What do you have now?" sub={w("Pick the closest one and we'll show you the easiest way to bring your books over.")} preview={emptyShelf}>
        <div className="rp-stage-fields">
          <div className="rp-stage-pills" role="radiogroup" aria-label="Where do you sell now?">
            {BRING_ANSWERS.map((a) => <button key={a.id} type="button" role="radio" aria-checked={answer === a.id} className="rp-stage-pill" data-bring-from={a.id} onClick={() => setAnswer(a.id)}>{a.label}</button>)}
          </div>
          {answer && <div className="rp-stage-card"><ol className="rp-stage-steps" aria-label="How to bring your products">{bringHelp(answer).map((s) => <li key={s}>{w(s)}</li>)}</ol></div>}
          <p className="rp-stage-links">
            <button type="button" className="rp-link-btn" onClick={() => go("start")}>Other ways to bring your shop</button>
            <button type="button" className="rp-link-btn" onClick={() => go("first")}>{w("Add books one at a time")}</button>
          </p>
          {cameLine}{failure}
        </div>
        <WizardFile primary={importDone} disabled={busy || reading} later={later} onFile={(f) => void chooseFile(f)} />
        {importing}
      </StageFrame>
    );
  }

  const row = (title: string, note: string, action: ReactNode) => <div className="rp-stage-row"><span className="rp-stage-row-words"><strong>{title}</strong><small>{note}</small></span>{action}</div>;
  return (
    <StageFrame title={readError ? "That address didn't open" : "Bring your whole shop"} sub={readError ? "Check the spelling, or use one of the other ways below." : "Everything comes over: names, prices, photos and stock."} preview={emptyShelf}>
      <div className="rp-stage-fields">
        {kept && came === null && (
          <div className="rp-stage-card" data-kept-file=""><div className="rp-stage-row">
            <span className="rp-stage-row-words"><strong>Your file from setup is here</strong><small>{keptFileLine(kept, w)}</small></span>
            <PrimaryButton size="sm" busy={keptFile.opening} disabled={busy || keptFile.opening} onClick={() => void keptFile.open()}>Bring in my file</PrimaryButton>
          </div></div>
        )}
        <form onSubmit={(e) => void look(e)} className="rp-field">
          <label className="rp-label" htmlFor={addressId}>Your current shop address</label>
          <div className="rp-stage-inset">
            <input id={addressId} className="rp-input" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="yourshop.com" value={address} disabled={reading || busy}
              aria-invalid={!!readError || undefined} aria-describedby={`${addressId}-note`} onChange={(e) => { setAddress(e.target.value); }} />
            <PrimaryButton size="sm" type="submit" disabled={reading || busy || !address.trim()}>{reading ? "Looking…" : readError ? "Try again" : "Look"}</PrimaryButton>
          </div>
          <p id={`${addressId}-note`} role={readError ? "alert" : "status"} className={readError ? "rp-stage-error" : "rp-stage-note"} hidden={!readError && !reading}>{readError || "Reading your shop. A big one can take up to a minute."}</p>
        </form>
        <h4 className="rp-stage-group">Or start from</h4>
        <div className="rp-stage-card">
          {row("A file from my old shop", readError ? "Works even if your old shop is closed" : "Any product list saved as a spreadsheet",
            <FileButton className="rp-link-btn" accept={SPREADSHEET_ACCEPT} disabled={busy || reading} label="Product file" onFiles={([f]) => void chooseFile(f)}>Choose<span className="rp-sr-only"> a file</span></FileButton>)}
          {row("A few photos", w("One book for each photo, you add the prices"),
            <FileButton className="rp-link-btn" accept="image/*" multiple disabled={busy || reading} label="Product photos" onFiles={addPhotos}>Choose<span className="rp-sr-only"> photos</span></FileButton>)}
          {readError && row(w("Add books one at a time"), "A photo, a name and a price each", <button type="button" className="rp-link-btn" onClick={() => go("first")}>Start</button>)}
          {row("Something else", "Tell us what you have and we will show you how", <button type="button" className="rp-link-btn" disabled={busy || reading} onClick={() => go("other")}>Choose<span className="rp-sr-only"> something else</span></button>)}
        </div>
        {!readError && <p className="rp-stage-links"><button type="button" className="rp-link-btn" disabled={busy || reading} onClick={() => go("first")}>{w("Add one book by hand instead")}</button></p>}
        {cameLine}{failure}
      </div>
      <WizardActions primary={importDone ?? { label: "Continue", disabled: true, onClick: () => {} }} later={later} />
      {importing}
    </StageFrame>
  );
}

const photoOf = (book: any): string => String(book?.coverImage || book?.photos?.[0]?.url || book?.image || "");
const Cover = ({ url }: { url: string }) => (url ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i className="rp-stage-noimg" aria-hidden="true"><ImageOff size={16} /></i>);
const rowNote = (r: FoundRow) => [r.needs === "photo" ? "Needs a photo" : r.needs === "price" ? "Needs a price" : "", r.stock === "uncounted" ? "Always in stock" : r.stock === null ? "" : `${r.stock} in stock`].filter(Boolean).join(", ") || "Ready to sell";
function missingWords(rows: FoundRow[]): string {
  const what = rows.every((r) => r.needs === "photo") ? "a photo" : rows.every((r) => r.needs === "price") ? "a price" : "a photo or price";
  return `${rows.length} ${rows.length === 1 ? "needs" : "need"} ${what}`;
}

/** The footer for a page whose main button opens the computer's file window. */
function WizardFile({ primary, later, disabled, onFile }: { primary: { label: string; onClick: () => void; busy?: boolean } | null; later: { label: string; onClick: () => void }; disabled: boolean; onFile: (file: File) => void }) {
  const id = useId();
  return (
    <>
      <input id={id} type="file" hidden accept={SPREADSHEET_ACCEPT} aria-label="Product file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      <WizardActions primary={primary ?? { label: "Choose my product file", disabled, onClick: () => document.getElementById(id)?.click() }} later={later} />
    </>
  );
}
