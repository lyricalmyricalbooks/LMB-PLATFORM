// Bring your shop with you (Julian approved the design, 23 December 2026): one path from the old shop to this one. Say
// where it is, untick what stays behind, drop in the files only the owner can download, watch it arrive, finish the few
// gaps. Setup opens it from "I already have a shop" and Settings from Move your shop; both show the same move
// (runMove.ts), which carries on when the page is left and can be taken back in one go.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { rememberColumns } from "../columnMemory";
import type { ImportField } from "../catalogImport";
import { shopIsOpen } from "../firstWeek";
import { HOME_SIGN } from "../moneySign";
import { ShopWindow, StageFrame, type StagePreview } from "../overview/StageFrame";
import { FileButton, StageError } from "../overview/StageParts";
import { typedPrice } from "../overview/openerProducts";
import { WizardActions } from "../overview/WizardActions";
import { brokenPhotos } from "../photoLinks";
import { Dialog, GhostButton, LoadingState, PrimaryButton, SecondaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { suggestedRates } from "../oldShopApi";
import { friendlyError } from "../settingsLayout";
import { addPhotos, gapsOf, putOnSale, setPrice } from "./finishMove";
import { Done, DropArea, ExactSteps, FileRows, Group, LookThrough, PartIcon, Pic, PickList, plural, PriceAsk, ReadingCard, type PickItem } from "./MoveParts";
import type { Found, MadeProduct, MoveRecord, PartId } from "./moveTypes";
import { oldShopOf } from "./oldShops";
import { asMoveFile, fileWords, matchPhotos, needsLook, readDropped } from "./readFiles";
import { readOld, NO_PRODUCTS, type SoFar } from "./readOld";
import { changeMove, openMove, startAgain, startMove, startTakeBack, takeBackFailed, useMove } from "./runMove";
import { blankDetails, categoryNamesOf, collectionsOf, leftKey, otherCurrency, partsOf, postsOf, productsOf, rateOf, servicesOf } from "./runParts";
import { isOwnSheet, setColumn, sheetChoices, sheetColumns, type MoveFile, type SheetField } from "./sortFiles";
import "./move.css";

export interface MovePathProps {
  /** Null while the catalog loads, so nothing already here is mistaken for new. */
  books: any[] | null;
  settings: any;
  sells: string | null;
  /** The shop takes bookings, and whether that is all it does. */
  services: boolean;
  servicesOnly?: boolean;
  /** Setup's way of leaving; Settings has none. */
  onFinish?: () => Promise<void> | void;
  /** Setup's other ways to add a first product. */
  onPhotos?: (files: File[]) => void;
  onByHand?: () => void;
  /** A file already waiting (kept while the shop was being made). */
  file?: File | null;
  fileError?: string;
  /** New products are in the shop: read its list again. */
  onChanged?: () => void;
}

const PART_WORDS: Record<PartId, [string, string]> = {
  details: ["Shop details", "Shop details"], products: ["book", "books"], collections: ["collection", "collections"], services: ["service", "services"], pages: ["page", "pages"], posts: ["post", "posts"],
  customers: ["customer", "customers"], orders: ["past order", "past orders"], giftCards: ["gift card", "gift cards"], discounts: ["discount code", "discount codes"], links: ["Old links", "Old links"],
};
const joined = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function MovePath(props: MovePathProps) {
  const move = useMove();
  useEffect(() => { void openMove(); }, []);
  if (!move || props.books === null || props.settings === undefined) return <StageFrame title="Bring your shop with you"><LoadingState label="Opening your shop…" /></StageFrame>;
  return <Path {...props} books={props.books} move={move} />;
}

function Path({ books, settings, sells, services, servicesOnly = false, onFinish, onPhotos, onByHand, file, fileError, onChanged, move }: MovePathProps & { books: any[]; move: MoveRecord }) {
  const w = useShopWords();
  const [reading, setReading] = useState(false);
  const [soFar, setSoFar] = useState<SoFar | null>(null);
  const [enough, setEnough] = useState(false);
  const [error, setError] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [sheetFirst, setSheetFirst] = useState(false);
  const [looking, setLooking] = useState<PartId | null>(null);
  const [each, setEach] = useState(String(move.each));
  const [leaving, setLeaving] = useState(false);
  // The reading going on now; a stopped one never answers into the page.
  const run = useRef({ stop: false, enough: false });
  useEffect(() => () => { run.current.stop = true; }, []);
  const { stage, found, files } = move;

  // Worked out once for each thing found or dropped in: a big catalog takes a moment.
  const waiting = stage === "where" || stage === "found" || stage === "files";
  const categories = useMemo(() => categoryNamesOf(settings), [settings]);
  const foreign = useMemo(() => (waiting ? otherCurrency(found, files) : ""), [waiting, found, files]);
  const rate = waiting ? rateOf(move) : 1;
  const plan = useMemo(() => (waiting ? productsOf(found, files, { books, categories, sells, broken: move.broken, rate }) : null), [waiting, found, files, books, categories, sells, move.broken, rate]);
  const [typedRate, setTypedRate] = useState(move.priceRate ? String(move.priceRate) : "");
  // A sensible rate to start from: the average of the last month. The owner can type another, or it stays empty.
  useEffect(() => {
    if (!foreign || move.priceRate) return;
    let live = true;
    const day = (ago: number) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
    void suggestedRates([foreign], day(30), day(0)).then((r) => { if (live && r[foreign]) { setTypedRate(String(r[foreign])); changeMove({ priceRate: r[foreign] }, true); } }).catch(() => {});
    return () => { live = false; };
    // Asked once for each shop read; typing an empty rate never asks again.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [foreign, found]);
  // One product at its old price, to show what the rate does to it.
  const priced = useMemo(() => (foreign ? productsOf(found, files, { books, categories, sells }).items.find((i) => i.price > 0) : undefined), [foreign, found, files, books, categories, sells]);
  const left = useMemo(() => new Set(move.left), [move.left]);
  const picked = plan ? plan.items.filter((i) => !left.has(i.key)) : [];

  // Photos the old shop no longer has would arrive as empty frames, so they are tried first.
  useEffect(() => {
    if (!found?.csvs.length) return;
    let live = true;
    const urls = (plan?.items ?? []).slice(0, 300).map((i) => i.photo).filter((u) => u.startsWith("https://"));
    void brokenPhotos(urls).then((gone) => { if (live && gone.size) changeMove({ broken: [...gone] }); });
    return () => { live = false; };
    // Once for each shop read, never again for its own answer.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [found]);

  const add = async (list: File[]) => {
    setReading(true); setError(""); setProblems([]);
    const got = await readDropped(list);
    // The same file dropped twice counts once.
    const fresh = got.files.filter((f) => !files.some((x) => x.text === f.text));
    const saying = [...got.problems, ...(got.photos.length ? ["Keep your photos for the end: you can drop them all in there."] : [])];
    setProblems(saying);
    if (fresh.length) changeMove({ files: [...files, ...fresh], ...(stage === "where" ? { stage: "files" as const } : {}) }, true);
    setReading(false);
  };
  const given = useRef<File | null>(null);
  useEffect(() => { if (file && waiting && given.current !== file) { given.current = file; void add([file]); } });

  const look = async (e?: FormEvent) => {
    e?.preventDefault();
    const at = move.address.trim();
    if (reading || !at) return;
    const who = oldShopOf(at);
    if (who === "etsy") { changeMove({ who, found: null, stage: "files" }, true); return; }
    setReading(true); setError(""); setSoFar({}); setEnough(false);
    const mine = run.current = { stop: false, enough: false };
    try {
      const got = await readOld(at, { onFound: (so) => { if (!mine.stop) setSoFar(so); }, stop: () => mine.stop, enough: () => mine.enough });
      if (mine.stop) return;
      setTypedRate("");
      changeMove({ found: got, stage: "found", off: [], left: [], broken: [], prices: undefined, priceRate: 0, ...(who ? { who } : {}) }, true);
    } catch { if (!mine.stop) setError("We couldn't open that address. Check the spelling, or bring files instead. They work even if your old shop is closed."); }
    finally { if (!mine.stop) { setReading(false); setSoFar(null); } }
  };
  const giveUp = () => { run.current.stop = true; setReading(false); setSoFar(null); };

  const setFile = (id: string, patch: Partial<MoveFile>) => changeMove({ files: files.map((f) => (f.id === id ? { ...f, ...patch } : f)) }, true);
  const fileRows = files.length > 0 && <FileRows files={files} disabled={reading} onRemove={(id) => changeMove({ files: files.filter((f) => f.id !== id) }, true)}
    onKind={(id, kind) => { const f = files.find((x) => x.id === id)!; setFile(id, { ...asMoveFile(f.name, f.text, kind), id }); }} />;
  const wrong = fileError ? [fileError, ...problems] : problems;
  const trouble = wrong.length > 0 && <div role="alert" className="mv-problems">{wrong.map((p) => <p key={p} className="rp-stage-error">{p}</p>)}</div>;

  const treats = useMemo(() => (services ? servicesOf(found, files).map((s, i) => ({ ...s, id: `s${i}`, location: "" })) : []), [services, found, files]);
  // The first products, on the shelves of the new shop while the rest is still being read.
  const early = useMemo(() => (soFar?.csv ? productsOf({ csvs: [soFar.csv] } as Found, [], { books: [], categories, sells }).items.slice(0, 60) : []), [soFar?.csv, categories, sells]);
  const bookLike = (i: { title: string; photo: string; price?: number; key?: string; id?: string }) => ({ id: i.key ?? i.id, title: i.title, retailPrice: i.price || 0, coverImage: i.photo, photos: i.photo ? [{ url: i.photo }] : [], status: "published", stockLevel: 5, trackInventory: false });
  const preview = (caption: string, list: Parameters<typeof bookLike>[0][] = [], strip: [string, string] = ["Your new shop", "With your own things"]): StagePreview => {
    const pictured = list.filter((i) => i.photo), shown = (pictured.length ? pictured : list).slice(0, 24);
    return { caption, body: <ShopWindow books={shown.length ? shown.map(bookLike) : undefined} services={servicesOnly && treats.length ? treats : undefined} path={servicesOnly ? "/book" : shown.length ? "/collections/all" : "/"} lookAt={shown.length ? "a[href*='/books/']" : undefined} />, strip: { title: strip[0], note: strip[1], image: shown[0]?.photo } };
  };

  const sheet = stage === "files" || stage === "found" ? files.find((f) => needsLook(f) || (sheetFirst && f.columns && !f.checked)) : undefined;
  if (sheet) return <SheetPage key={sheet.id} file={sheet} previewOf={(f) => preview(w("Your first books, read this way"), productsOf(null, [f], { books: [], categories, sells }).items, ["Your new shop", "Read this way"])}
    onBack={() => changeMove({ files: files.filter((f) => f.id !== sheet.id) }, true)} onSave={(columns) => { const next = files.map((f) => (f.id === sheet.id ? { ...f, columns, checked: true } : f));
      // Someone who brought only their own list has no old shop to fetch more files from: on to what it brings.
      changeMove({ files: next, ...(sheetFirst && !next.some(needsLook) ? { stage: "found" as const } : {}) }, true); setSheetFirst(false); }} />;

  if (stage === "where") {
    return <WherePage move={move} reading={reading} soFar={soFar} enough={enough} onEnough={() => { run.current.enough = true; setEnough(true); }} onStop={giveUp} error={error} trouble={trouble} preview={early.length ? preview("Your new shop, filling up", early) : { ...preview("Your new shop"), empty: true, strip: { title: "Your things will land here", note: "Nothing changes in your old shop" } }} onLook={look} onFiles={add}
      onOnly={(who) => changeMove({ stage: "files", found: null, ...(who ? { who } : {}) }, true)} onSheet={() => setSheetFirst(true)} onPhotos={onPhotos} onByHand={onByHand} later={!!onFinish} />;
  }

  if (stage === "files") {
    const usable = files.some((f) => f.kind !== "unknown");
    const agreed = files.reduce((n, f) => n + fileWords(f).agreed, 0);
    return (
      <StageFrame key="files" title="Get your files" sub="Download these from your old shop, then drop them in together.">
        <div className="mv-files">
          <ExactSteps who={move.who} services={servicesOnly} onWho={(who) => changeMove({ who })} />
          <div className="mv-files-got">
            <DropArea has={files.length > 0} busy={reading} onFiles={(f) => void add(f)} />
            {trouble}{fileRows}
            {agreed > 0 && <Agreed n={agreed} on={move.consent} onChange={(consent) => changeMove({ consent }, true)} />}
          </div>
        </div>
        <WizardActions primary={{ label: files.length ? "Use these files" : "Continue", disabled: !usable || reading, onClick: () => { setProblems([]); changeMove({ stage: "found" }, true); } }}
          later={{ label: found ? "Skip for now" : "Back", disabled: reading, onClick: () => { setProblems([]); changeMove({ stage: found ? "found" : "where" }, true); } }} />
      </StageFrame>
    );
  }

  if (stage === "found") {
    const off = new Set(move.off);
    const blank = blankDetails(settings, found), open = shopIsOpen(settings);
    const details = [blank.name && "name", blank.logo && !open && "logo", blank.email && "email", Object.keys(blank.social).length > 0 && "social links"].filter((x): x is string => !!x);
    const picks: Partial<Record<PartId, PickItem[]>> = {
      collections: collectionsOf(found).map((c) => ({ key: leftKey("collection", c.slug), title: c.name, note: c.products.length ? w(plural(c.products.length, "book")) : "" })),
      pages: [...(found?.pages ?? []).map((p) => ({ key: leftKey("page", p.path), title: p.title, note: p.path })), ...postsOf(found, []).map((p) => ({ key: leftKey("post", p.data.slug), title: String(p.data.title), note: "Journal post" }))],
    };
    const groups = picks.collections!.length, pages = found?.pages.length ?? 0, posts = picks.pages!.length - pages;
    /** How many of a row's things are still ticked, and out of how many. */
    const kept = (part: PartId): [number, number] => { if (part === "products") return [picked.length, plan!.items.length]; const list = picks[part === "posts" ? "pages" : part]; return list ? [list.filter((i) => !left.has(i.key)).length, list.length] : [1, 1]; };
    const total = plan!.items.length, here = plan!.here.length;
    const needing = plan!.items.filter((i) => i.noPhoto || i.noPrice).length;
    const rows: { part: PartId; title: string; note: string; also?: PartId; more?: boolean }[] = [];
    if (details.length) rows.push({ part: "details", title: servicesOnly ? "Business details" : "Shop details", note: `${upper(joined(details))}, where yours are still blank` });
    if (treats.length) rows.push({ part: "services", title: plural(treats.length, "service"), note: "Lengths, prices and descriptions" });
    if (total) rows.push({ part: "products", title: w(plural(total, "book")), note: needing ? `${needing.toLocaleString("en")} ${needing === 1 ? "waits" : "wait"} as ${needing === 1 ? "a draft" : "drafts"} for a photo or price` : "Photos, prices, sizes and search words", more: true });
    if (groups) rows.push({ part: "collections", title: plural(groups, "collection"), note: w("With their books inside"), more: true });
    if (pages || posts) rows.push({ part: pages ? "pages" : "posts", also: "posts", title: [pages && plural(pages, "page"), posts && plural(posts, "post")].filter(Boolean).join(" and "), note: joined([...(found?.pages ?? []).slice(0, 3).map((p) => p.title), ...(posts ? ["your journal"] : [])]), more: true });
    if (found?.links.length) rows.push({ part: "links", title: plural(found.links.length, "old link"), note: "They keep working when your address moves" });
    const others = files.filter((f) => f.kind !== "products" && f.kind !== "services" && f.kind !== "stock" && f.kind !== "unknown");
    const agreed = files.reduce((n, f) => n + fileWords(f).agreed, 0);
    const set = (r: (typeof rows)[number]) => { const next = new Set(move.off); for (const p of [r.part, r.also].filter((x): x is PartId => !!x)) if (off.has(r.part)) next.delete(p); else next.add(p); changeMove({ off: [...next] }, true); };
    const going = rows.filter((r) => !off.has(r.part) && kept(r.part)[0] > 0).length + others.filter((f) => fileWords(f).count).length;
    const uncounted = !off.has("products") && picked.some((i) => i.stock === null);
    const asking = !!foreign && !off.has("products") && picked.some((i) => i.price > 0);
    const bring = () => {
      if (asking && move.prices !== "keep" && !(Number(typedRate) > 0)) return setError("Say what your old prices are worth here, or keep the same numbers.");
      if (uncounted && !/^\d{1,6}$/.test(each.trim())) return setError("Say how many you have of each, such as 1.");
      setError(""); setLooking(null);
      changeMove({ each: Number(each) || 0, sells, services, open });
      void startMove().then(() => onChanged?.());
    };
    const notes = [...(files.some((f) => f.kind === "stock") && !total && !here ? [w("Stock counts need books to go with. Add your old shop's product file too.")] : []), ...(found?.notes ?? []).filter((n) => !servicesOnly || n !== NO_PRODUCTS), ...(servicesOnly && !treats.length ? ["We couldn't find your prices there. Your service menu as a spreadsheet brings them."] : []), ...plan!.problems, ...(plan!.unread.length ? [w(`${plural(plan!.unread.length, "book")} couldn't be read and ${plan!.unread.length === 1 ? "stays" : "stay"} behind: ${plan!.unread.slice(0, 3).map((u) => u.title).join(", ")}${plan!.unread.length > 3 ? "…" : ""}.`)] : [])];
    const name = found?.name || "";
    return (
      <StageFrame key="found" title={!rows.length && !others.length ? "There's nothing new to bring" : name ? `${name} can come over` : found ? "Your shop can come over" : "Here's what you brought"}
        sub={rows.length ? "Untick anything you want to leave behind. Nothing is saved yet." : here ? w(`${plural(here, "book")} there ${here === 1 ? "is" : "are"} in your shop already. Files can still bring customers and past orders.`) : "Your files bring the rest. Nothing is saved yet."}
        preview={preview(servicesOnly ? "Your booking page" : "Your new shop, with your own things in it", off.has("products") ? [] : picked)}>
        <div className="rp-stage-fields mv-found">
          {rows.length > 0 && <ul className="rp-stage-card" aria-label="What can come over">
            {rows.map((r) => (
              <li key={r.part} className="rp-stage-row" data-part={r.part}>
                <label>
                  <input type="checkbox" checked={!off.has(r.part)} onChange={() => set(r)} />
                  {r.part === "products" && picked[0]?.photo ? <Pic url={picked[0].photo} /> : <PartIcon part={r.part} />}
                  <span className="rp-stage-row-words"><strong>{r.title}</strong><small>{r.note}</small></span>
                </label>
                {r.more && <button type="button" className="rp-link-btn" onClick={() => setLooking(r.part)}>{kept(r.part)[0] < kept(r.part)[1] ? `${kept(r.part)[0].toLocaleString("en")} picked` : "Look through"}<span className="rp-sr-only">: {r.title}</span></button>}
              </li>
            ))}
          </ul>}
          {asking && <PriceAsk from={foreign} change={move.prices !== "keep"} rate={typedRate} sample={priced && { title: priced.title, price: priced.price }}
            onChange={(change) => { setError(""); changeMove({ prices: change ? "change" : "keep" }, true); }} onRate={(v) => { setError(""); setTypedRate(v); const n = Number(v); changeMove({ priceRate: n > 0 && n < 100000 ? n : 0 }); }} />}
          {uncounted && <EachAsk value={each} onChange={(v) => { setEach(v); setError(""); }} shop={!!found} />}
          <Group title={files.length ? "From your files" : "Only you can download these"}><button type="button" className="rp-link-btn" onClick={() => { setProblems([]); changeMove({ stage: "files" }, true); }}>{files.length ? "Add more" : "Add files"}</button></Group>
          {files.length ? fileRows : <div className="rp-stage-card"><div className="rp-stage-row">
            <PartIcon part="customers" />
            <span className="rp-stage-row-words"><strong>{servicesOnly ? "Clients" : "Customers, past orders, stock counts and codes"}</strong><small>{servicesOnly ? "Your client list, with phone numbers and notes. Now, or any time later." : "A file each from your old shop. Now, or any time later."}</small></span>
          </div></div>}
          {agreed > 0 && <Agreed n={agreed} on={move.consent} onChange={(consent) => changeMove({ consent }, true)} />}
          {servicesOnly && <p className="rp-stage-note">Type in your upcoming appointments, or keep the old diary until they're done.</p>}
          {notes.slice(0, 3).map((n) => <p key={n} className="rp-stage-note">{n}</p>)}
          {error && <StageError>{error}</StageError>}
        </div>
        <WizardActions primary={{ label: files.length ? "Bring it all over" : "Bring these over", disabled: !going, onClick: bring }} later={{ label: "Back", onClick: () => { setError(""); changeMove({ stage: found ? "where" : "files" }, true); } }} />
        {looking === "products" ? <LookThrough items={plan!.items} left={left} onLeft={(next) => changeMove({ left: [...next] })} onClose={() => setLooking(null)} />
          : looking && <PickList title={rows.find((r) => r.part === looking)?.title ?? ""} items={picks[looking === "posts" ? "pages" : looking] ?? []} left={left} onLeft={(next) => changeMove({ left: [...next] }, true)} onClose={() => setLooking(null)} />}
      </StageFrame>
    );
  }

  const finish = onFinish && (async () => { setLeaving(true); try { await onFinish(); } catch (err) { setError(friendlyError(err, "save this step")); setLeaving(false); } });

  if (stage === "running" || stage === "undoing") {
    const undoing = stage === "undoing";
    const parts = partsOf(move);
    const landed = move.made.products.slice(0, move.parts.products?.done ?? 0);
    return (
      <StageFrame key="running" title={undoing ? "Taking it all back" : "Bringing it over"} sub={undoing ? "This can take a few minutes. If you close this, it picks up where it stopped." : "Carry on with something else if you like. If you close this, it picks up where it stopped."}
        preview={undoing ? preview("Your new shop") : preview("Your new shop, filling up", landed, ["Your new shop", "Filling up"])}>
        {undoing ? <LoadingState label="Putting your shop back as it was…" /> : (
          <ul className="rp-stage-card mv-run" aria-label="What is coming over" aria-live="polite" aria-relevant="text">
            {parts.map((p) => {
              const at = move.parts[p], n = at?.of || 0;
              return (
                <li key={p} className="rp-stage-row" data-state={at?.state ?? "waiting"}>
                  {at?.state === "done" ? <Done /> : <PartIcon part={p} />}
                  <span className="rp-stage-row-words"><strong>{partTitle(p, n, w)}</strong>
                    {at?.state === "doing" && <span className="rp-stage-meter" role="progressbar" aria-label={partTitle(p, n, w)} aria-valuemin={0} aria-valuemax={n || 1} aria-valuenow={at.done}><i style={{ width: `${n ? Math.max(3, (at.done / n) * 100) : 3}%` }} /></span>}
                    {at?.state === "failed" && <small>{at.error}</small>}
                  </span>
                  {at?.state === "doing" && n > 1 && <small className="mv-count">{at.done.toLocaleString("en")} of {n.toLocaleString("en")}</small>}
                </li>
              );
            })}
          </ul>
        )}
        {error && <StageError>{error}</StageError>}
        <WizardActions primary={finish ? { label: "Carry on setting up", busy: leaving, onClick: () => void finish() } : null} later={null} />
      </StageFrame>
    );
  }

  if (stage === "undone") {
    return (
      <StageFrame key="undone" title="It's all been taken back" sub={move.kept.length ? `Your new shop is as it was before, apart from ${joined(move.kept)}. Your old shop never changed.` : "Your new shop is as it was before. Your old shop never changed."} preview={preview("Your new shop")}>
        <WizardActions primary={{ label: "Start again", onClick: () => void startAgain({ address: move.address }) }} />
      </StageFrame>
    );
  }

  return <DonePage move={move} settings={settings} preview={preview} onChanged={onChanged} finish={finish || undefined} leaving={leaving} />;
}

function partTitle(p: PartId, n: number, w: (s: string) => string): string {
  const [one, many] = PART_WORDS[p];
  return p === "details" || p === "links" ? one : n ? w(plural(n, one, many)) : upper(w(many));
}

function Agreed({ n, on, onChange }: { n: number; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="rp-stage-card rp-stage-row mv-agreed">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="rp-stage-row-words"><strong>The {n.toLocaleString("en")} on my mailing list said yes to my emails</strong><small>Left unticked, they come as customers only. Nobody is emailed either way.</small></span>
    </label>
  );
}

function EachAsk({ value, onChange, shop }: { value: string; onChange: (v: string) => void; shop: boolean }) {
  const id = useId();
  return <label className="rp-stage-ask" htmlFor={id}>Your {shop ? "old shop" : "list"} doesn't say how many you have. Start each with<input id={id} className="rp-input" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

function WherePage({ move, reading, soFar, enough, onEnough, onStop, error, trouble, preview, onLook, onFiles, onOnly, onSheet, onPhotos, onByHand, later }: {
  move: MoveRecord; reading: boolean; soFar: SoFar | null; enough: boolean; onEnough: () => void; onStop: () => void; error: string; trouble: React.ReactNode; preview: StagePreview;
  onLook: (e?: FormEvent) => void; onFiles: (files: File[]) => void; onOnly: (who?: "other") => void; onSheet: () => void; onPhotos?: (files: File[]) => void; onByHand?: () => void; later: boolean;
}) {
  const w = useShopWords();
  const id = useId();
  const sheet = <FileButton className="rp-stage-pill" accept=".csv,.tsv,.xlsx,.xlsm,.xls,.ods" disabled={reading} label="Your spreadsheet" onFiles={(f) => { onSheet(); onFiles(f); }}>A spreadsheet</FileButton>;
  return (
    <StageFrame key="where" title={soFar ? (soFar.name ? `Reading ${soFar.name}` : "Reading your shop") : "Where is your shop now?"} sub={soFar ? "A big shop can take a few minutes. Keep this page open." : "We read it and show you what can come over. Your old shop stays exactly as it is."} preview={preview}>
      <form className="rp-stage-fields" onSubmit={onLook}>
        <div className="rp-field">
          <label className="rp-label" htmlFor={id}>Its web address</label>
          <input id={id} className="rp-input" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="yourshop.com" value={move.address} disabled={reading}
            aria-invalid={!!error || undefined} aria-describedby={`${id}-note`} onChange={(e) => changeMove({ address: e.target.value })} />
          <p id={`${id}-note`} role="alert" className="rp-stage-error" hidden={!error}>{error}</p>
        </div>
        {soFar ? <ReadingCard so={soFar} enough={enough} onEnough={onEnough} /> : <div className="rp-stage-pills">
          <button type="button" className="rp-stage-pill" disabled={reading} onClick={() => onOnly()}>{error ? "Bring files instead" : "I only have files"}</button>
          {sheet}
          {!error && <button type="button" className="rp-stage-pill" disabled={reading} onClick={() => onOnly("other")}>Something else</button>}
        </div>}
        {trouble}
        {!soFar && (onPhotos || onByHand) && <p className="rp-stage-links">
          {onPhotos && <FileButton className="rp-link-btn" accept="image/*" multiple disabled={reading} label="Photos of your products" onFiles={onPhotos}>Start from a few photos</FileButton>}
          {onByHand && <button type="button" className="rp-link-btn" disabled={reading} onClick={onByHand}>{w("Add one book by hand")}</button>}
        </p>}
      </form>
      <WizardActions primary={{ label: error ? "Try again" : "Look at my shop", busy: reading, disabled: !move.address.trim(), onClick: () => onLook() }} later={soFar ? { label: "Stop", onClick: onStop } : later ? undefined : null} />
    </StageFrame>
  );
}

/** "Is this right?": what each column of the owner's own spreadsheet holds. */
function SheetPage({ file, previewOf, onBack, onSave }: { file: MoveFile; previewOf: (file: MoveFile) => StagePreview; onBack: () => void; onSave: (columns: SheetField[]) => void }) {
  const [columns, setColumns] = useState<SheetField[]>(file.columns ?? []);
  const rows = sheetColumns({ ...file, columns });
  const choices = sheetChoices(columns);
  const named = columns.includes("title");
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const preview = useMemo(() => previewOf({ ...file, columns }), [file, columns]);
  const save = () => {
    const asked = rows.map((r) => r.heading);
    rememberColumns(asked, Object.fromEntries(rows.filter((r) => r.field && r.field !== "size" && r.field !== "colour").map((r) => [r.heading, r.field as ImportField])));
    onSave(columns);
  };
  return (
    <StageFrame title="Is this right?" sub={`We read ${file.name}. Change anything we got wrong.`} preview={preview}>
      <div className="rp-stage-fields">
        <ul className="rp-stage-card" aria-label="Your columns">
          {rows.map((r, i) => (
            <li key={i} className="rp-stage-row mv-map">
              <span className="rp-stage-row-words"><strong>{r.heading}</strong><small>{r.sample || "Empty"}</small></span>
              <select className="rp-select" aria-label={`${r.heading} becomes`} value={r.field} onChange={(e) => setColumns(setColumn(columns, i, e.target.value as SheetField))}>
                {choices.map((c) => <option key={c.field || "out"} value={c.field}>{c.label}</option>)}
              </select>
            </li>
          ))}
        </ul>
        {!named && <p role="alert" className="rp-stage-error">Say which column holds the name.</p>}
      </div>
      <WizardActions primary={{ label: "Yes, that's right", disabled: !named, onClick: save }} later={{ label: "Use another file", onClick: onBack }} />
    </StageFrame>
  );
}

const FIRST_GAPS = 6;
function DonePage({ move, settings, preview, onChanged, finish, leaving }: {
  move: MoveRecord; settings: any; preview: (caption: string, list?: any[], strip?: [string, string]) => StagePreview; onChanged?: () => void; finish?: () => Promise<void>; leaving: boolean;
}) {
  const w = useShopWords();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [selling, setSelling] = useState<{ done: number; of: number } | null>(null);
  const [said, setSaid] = useState("");
  // What needed something when this page opened stays on it, ticked once it is done.
  const [first] = useState(() => gapsOf(move.made.products).map((p) => p.id));
  useEffect(() => { onChanged?.(); /* the shop's own list, once */ // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { made } = move;
  const came = made.products.filter((p) => !p.failed), gaps = gapsOf(made.products), hidden = came.filter((p) => p.hidden && !p.noPhoto && !p.noPrice).length;
  const listed = first.map((id) => came.find((p) => p.id === id)).filter((p): p is MadeProduct => !!p);
  const failed = (Object.entries(move.parts) as [PartId, { state: string; error?: string }][]).filter(([, p]) => p?.state === "failed");
  const ready = came.length - gaps.length - hidden;
  const act = async (key: string, work: () => Promise<unknown>) => { setBusy(key); setError(""); try { await work(); } catch (err) { setError(friendlyError(err, "save that")); } finally { setBusy(""); } };
  const matched = (files: File[]) => act("photos", async () => {
    const { pairs, left } = matchPhotos(files, gaps.filter((p) => p.noPhoto));
    for (const pair of pairs) await addPhotos(pair.product, pair.photos);
    setSaid(`${pairs.length ? w(`${plural(pairs.length, "book")} got ${pairs.length === 1 ? "its" : "their"} photo.`) : ""}${left.length ? ` ${plural(left.length, "photo")} didn't match a name. Rename ${left.length === 1 ? "it" : "them"} to match, or use Add photo.` : ""}`.trim());
  });
  const people = move.parts.customers?.done ?? 0, linked = move.parts.links?.done ?? 0;
  const tiles: [number, string][] = ([
    [came.length, w(came.length === 1 ? "book" : "books")], [made.services.length, made.services.length === 1 ? "service" : "services"], [people, people === 1 ? "customer" : "customers"], [made.orders, made.orders === 1 ? "past order" : "past orders"], [made.collections.length, made.collections.length === 1 ? "collection" : "collections"],
    [made.pages.length + made.posts.length, !made.posts.length ? (made.pages.length === 1 ? "page" : "pages") : !made.pages.length ? (made.posts.length === 1 ? "post" : "posts") : "pages and posts"], [linked, linked === 1 ? "old link kept" : "old links kept"], [made.discounts.length, "discount codes"], [made.giftCards.length, "gift cards"],
  ] as [number, string][]).filter(([n]) => n > 0).slice(0, 4);
  const sub = !came.length ? "Everything you picked has come over."
    : move.open ? w(`Your shop is open, so ${came.length === 1 ? "the new book waits as a draft" : `the ${came.length.toLocaleString("en")} new books wait as drafts`} until you say so.`)
    : gaps.length && !ready && !hidden ? w(came.length === 1 ? "It needs something from you before it can sell." : `All ${came.length.toLocaleString("en")} books need something from you before they can sell.`)
    : gaps.length ? w(`${plural(ready, "book")} ${ready === 1 ? "is" : "are"} ready to sell. ${gaps.length === 1 ? "One needs" : `${gaps.length.toLocaleString("en")} need`} something from you first.`)
    : hidden ? w(`${plural(ready, "book")} ${ready === 1 ? "is" : "are"} ready to sell. ${plural(hidden, "more was", "more were")} hidden in your old shop, so ${hidden === 1 ? "it waits as a draft" : "they wait as drafts"}.`)
    : w(came.length === 1 ? "It's ready to sell." : `All ${came.length.toLocaleString("en")} books are ready to sell.`);
  const sellable = came.some((p) => !p.noPhoto && !p.noPrice && !p.hidden);
  const sellAll = () => act("sell", async () => { const bad = await putOnSale((done, of) => setSelling({ done, of })); setSelling(null); onChanged?.(); if (bad) setError(`${bad} couldn't be put on sale. Press the button again.`); });
  const back = { label: "Take it all back", disabled: !!busy, onClick: () => setAsking(true) };
  const open = shopIsOpen(settings);
  return (
    <StageFrame key="done" title={move.found?.name ? `${move.found.name} is here` : move.found ? "Your shop is here" : "It's all here"} sub={sub} preview={preview(open ? "Your shop" : "Shoppers can't see it until you open", came, open ? ["Your shop", "As shoppers see it"] : ["Your new shop", "Only you can see it"])}>
      <div className="rp-stage-fields">
        {tiles.length > 0 && <dl className="mv-nums">{tiles.map(([n, label]) => <div key={label}><dd>{n.toLocaleString("en")}</dd><dt>{label}</dt></div>)}</dl>}
        {failed.length > 0 && <div className="rp-stage-card" data-tone="todo" role="alert">
          {failed.map(([p, at]) => <div key={p} className="rp-stage-row"><PartIcon part={p} /><span className="rp-stage-row-words"><strong>{upper(w(PART_WORDS[p][1]))} didn't all come over</strong><small>{at.error}</small></span></div>)}
          <div className="rp-stage-row"><span className="rp-stage-row-words"><small>What came over is safe. Trying again brings only what is missing.</small></span><SecondaryButton onClick={() => void startMove().then(() => onChanged?.())}>Try again</SecondaryButton></div>
        </div>}
        {listed.length > 0 && <>
          <Group title={gaps.length ? "Finish these" : "Finished"}>
            {gaps.filter((p) => p.noPhoto).length > 1 && <FileButton className="rp-link-btn" accept="image/*" multiple disabled={!!busy} label="Photos for these" onFiles={(f) => void matched(f)}>{busy === "photos" ? "Matching them…" : "Drop in photos"}</FileButton>}
          </Group>
          <ul className="rp-stage-card" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = [...e.dataTransfer.files].filter((x) => x.type.startsWith("image/")); if (f.length && !busy) void matched(f); }}>
            {(all ? listed : listed.slice(0, FIRST_GAPS)).map((p) => <Gap key={p.id} product={p} busy={busy === p.id} disabled={!!busy} open={move.open}
              onPhoto={(f) => void act(p.id, () => addPhotos(p, f))} onPrice={(n) => void act(p.id, () => setPrice(p, n))} />)}
          </ul>
          {listed.length > FIRST_GAPS && <p className="rp-stage-links"><button type="button" className="rp-link-btn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${listed.length.toLocaleString("en")}`}</button></p>}
        </>}
        {said && <p role="status" className="rp-stage-note">{said}</p>}
        {move.kept.map((k) => <p key={k} role={takeBackFailed() ? "alert" : undefined} className={takeBackFailed() ? "rp-stage-error" : "rp-stage-note"}>{k}</p>)}
        {(move.found || move.files.some((f) => !isOwnSheet(f))) && <p className="rp-stage-note mv-last">Keep your old shop open until your web address points here. <a className="rp-link-btn" href="#settings/general/address">Move my address</a></p>}
        {error && <StageError>{error}</StageError>}
      </div>
      <WizardActions later={back} primary={move.open && sellable ? { label: selling ? `Putting ${selling.done.toLocaleString("en")} of ${selling.of.toLocaleString("en")} on sale…` : "Put them on sale", busy: busy === "sell", onClick: () => void sellAll() }
        : finish ? { label: "Back to Home", busy: leaving, onClick: () => void finish() } : { label: "Bring something else", onClick: () => void startAgain() }} />
      {asking && <Dialog open size="sm" mark={null} onClose={() => setAsking(false)} title="Take it all back?" footer={<>
        <GhostButton onClick={() => setAsking(false)}>Keep it</GhostButton>
        <PrimaryButton onClick={() => { setAsking(false); void startTakeBack().then(() => onChanged?.()); }}>Yes, take it all back</PrimaryButton>
      </>}><p style={{ margin: 0 }}>{w("Everything this brought over goes, with any changes you made to it since. Books someone has bought here stay, and so does all you had before.")}</p></Dialog>}
    </StageFrame>
  );
}


function Gap({ product: p, busy, disabled, open, onPhoto, onPrice }: { product: MadeProduct; busy: boolean; disabled: boolean; open: boolean; onPhoto: (files: File[]) => void; onPrice: (n: number) => void }) {
  const [price, setPrice] = useState("");
  const done = !p.noPhoto && !p.noPrice;
  const n = typedPrice(price);
  return (
    <li className="rp-stage-row mv-gap" data-gap={done ? "done" : p.noPhoto ? "photo" : "price"}>
      <Pic url={p.photo} />
      <span className="rp-stage-row-words"><strong>{p.title}</strong><small>{done ? (open || p.hidden ? "Ready" : "Ready to sell") : p.noPhoto && p.noPrice ? "No photo or price" : p.noPhoto ? "No photo" : "No price"}</small></span>
      {done ? <Done /> : p.noPhoto
        ? <FileButton className="rp-btn rp-btn-secondary" accept="image/*" multiple disabled={disabled} label={`Photo of ${p.title}`} onFiles={onPhoto}>{busy ? "Adding…" : "Add photo"}</FileButton>
        : <form className="mv-price" onSubmit={(e) => { e.preventDefault(); if (n > 0) onPrice(n); }}>
            <span className="rp-stage-inset"><em>{HOME_SIGN}</em><input className="rp-input" aria-label={`Price of ${p.title}`} inputMode="decimal" placeholder="0.00" value={price} disabled={disabled} onChange={(e) => setPrice(e.target.value)} /></span>
            <SecondaryButton type="submit" busy={busy} disabled={disabled || !(n > 0)}>Save</SecondaryButton>
          </form>}
    </li>
  );
}
