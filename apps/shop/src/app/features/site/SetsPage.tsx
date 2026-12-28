// Pick a set (/sets, improvements plan item 41): the shelf of an "Any three for $60" offer. The shopper picks, a bar along
// the bottom fills up, and the set goes into the bag as ordinary items; the price of the set is taken off by the server's
// own discount rule (shared/pickSet.ts), so this page never sends a price. Words: Text & labels › Pick a set page.
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useSEO } from "../../lib/seo";
import { productHref } from "../../lib/productHref";
import { useCurrency } from "../../CurrencyContext";
import { useCart } from "../../CartContext";
import { GlobalSections, TemplateSections } from "../../components/sectionRender";
import { choicePhoto } from "../../../shared/productOptions";
import { pickSets, setRange, setSize } from "../../../shared/pickSet";
import { loadAutomaticOffers } from "./automaticOffersLoad";
import { isBookingPreview, previewFeatureData } from "./bookTimePreview";
import { photoSrcSet, smallPhotoUrl } from "./photoSources";
import { liveSets, sampleSet, setShelf, shelfColumns, type ShelfItem } from "./pickSets";
import { SETS_CSS } from "./setsStyle";
import { StoreChrome, useInStoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { TRACKING_CSS } from "./trackingStyle";
import { useSiteData } from "./useSiteData";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
type Pick = { id: string; variantId: string };

export default function SetsPage() {
  return <StoreChrome surface="setsPage"><SetsContent /></StoreChrome>;
}

function SetsContent() {
  const { settings, books, loading } = useSiteData();
  const design = settings?.design;
  const c: Copy = (key, vars) => getCopy(design, key, vars);
  const inChrome = useInStoreChrome();
  const [offers, setOffers] = useState<any[] | null | undefined>(undefined);
  const [chosen, setChosen] = useState(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("set") || "");
  const { search } = useLocation();
  useEffect(() => { const id = new URLSearchParams(search).get("set"); if (id) setChosen(id); }, [search]);
  const preview = isBookingPreview();
  const load = () => { setOffers(undefined); loadAutomaticOffers().then(setOffers); };
  useEffect(() => { if (!preview) load(); }, [preview]);

  const previewSets = (settings as any)?.previewSets;
  const sets = useMemo(() => {
    const sent = preview ? (previewFeatureData<any[]>("previewSets") ?? (Array.isArray(previewSets) ? previewSets : null)) : null;
    const previewOffers = preview ? liveSets(sent) : [];
    const list = preview
      ? (previewOffers.length ? previewOffers : [sampleSet(books || [], getCopy(design, "setsSample"))].filter(Boolean))
      : liveSets(offers);
    // An offer whose shelf can no longer fill anything isn't shown.
    return list.map((offer) => ({ offer, shelf: setShelf(offer, books || []) })).filter((s) => s.shelf.length > 0);
  }, [preview, books, design, offers, previewSets]);
  const now = sets.find((s) => s.offer.id === chosen) || sets[0];
  useSEO({ title: now?.offer.title || c("setsTitle"), description: now ? c("setsBlurb", { count: setSize(now.offer) }) : c("setsTitle") });
  const waiting = loading || (!preview && offers === undefined);

  return (
    <div data-fm-store data-studio-target="copy:Pick a set page|style:colors" data-studio-label="Pick a set page" className="fm-track fm-sets min-h-screen fm-page text-white font-sans relative">
      <StorefrontThemeStyle design={design} />
      <style>{TRACKING_CSS}</style>
      <style>{SETS_CSS}</style>
      {!inChrome && <nav className="max-w-7xl mx-auto px-5 sm:px-8 pt-5"><Link to="/" className="fm-track-link"><ArrowLeft size={16} aria-hidden="true" /> {c("setsBack")}</Link></nav>}
      {waiting ? <main className="max-w-7xl mx-auto px-5 sm:px-8 py-24"><p role="status"><Loader2 size={18} className="animate-spin inline-block" aria-hidden="true" /> {c("setsLoading")}</p></main>
        : !now ? (
          <main className="max-w-7xl mx-auto px-5 sm:px-8 py-20">
            <h1 className="fm-track-display text-5xl">{c("setsTitle")}</h1>
            <div {...regionProps("setsNotice")} className="fm-track-notice mt-8" role={offers === null ? "alert" : "status"}>
              <p>{c(offers === null ? "setsLoadError" : "setsEmpty")}</p>
              {offers === null ? <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={load}>{c("setsRetry")}</button>
                : <Link to="/?catalog=true" className="fm-track-btn">{c("setsBack")}</Link>}
            </div>
          </main>
        ) : <Shelf key={now.offer.id} c={c} offer={now.offer} shelf={now.shelf} tabs={sets.map((s) => s.offer)} onTab={setChosen} />}
      <TemplateSections design={design} templateId="setsPage" books={books} />
      <GlobalSections design={design} books={books} />
    </div>
  );
}

function Shelf({ c, offer, shelf, tabs, onTab }: { c: Copy; offer: any; shelf: ShelfItem[]; tabs: any[]; onTab: (id: string) => void }) {
  const { formatPrice } = useCurrency();
  const { addToCart, setIsCartOpen, cart } = useCart();
  const [picks, setPicks] = useState<Pick[]>([]);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const size = setSize(offer);
  const editionOf = (item: ShelfItem, variantId: string) => item.editions.find((e) => (e.variant?.id || "") === variantId) || item.editions[0];
  const now = picks.flatMap((p) => {
    const item = shelf.find((s) => s.book.id === p.id);
    const edition = item?.editions.find((e) => (e.variant?.id || "") === p.variantId);
    return item && edition ? [{ ...p, item, edition }] : [];
  });
  const left = size - now.length;
  const total = now.reduce((sum, p) => sum + p.edition.price, 0);
  const saving = pickSets(offer, now.map((p) => ({ cents: Math.round(p.edition.price * 100) }))).savingCents / 100;
  const price = formatPrice(Number(offer.value)).replace(/ /g, "\u00a0");
  const range = setRange(shelf.map((s) => Math.max(...s.editions.map((e) => e.price))), size);

  const add = (id: string, variantId: string) => setPicks((list) => (list.length < size ? [...list, { id, variantId }] : list));
  const takeOut = (index: number) => setPicks((list) => list.filter((_, i) => i !== index));
  const addAll = () => {
    const lines = new Map<string, { item: ShelfItem; variant: any; quantity: number }>();
    for (const p of now) {
      const key = `${p.id}|${p.variantId}`;
      const line = lines.get(key);
      if (line) line.quantity += 1; else lines.set(key, { item: p.item, variant: p.edition.variant, quantity: 1 });
    }
    // All or nothing: copies already in the bag can use up the last ones on the shelf.
    const short = [...lines.values()].find(({ item, variant, quantity }) => {
      const inBag = cart.filter((l) => l.id === item.book.id && (l.variantId || "") === (variant?.id || "")).reduce((n, l) => n + l.quantity, 0);
      return inBag + quantity > editionOf(item, variant?.id || "").most;
    });
    if (short) { toast.error(c("setsShort", { name: short.item.book.title })); return; }
    if ([...lines.values()].every(({ item, variant, quantity }) => addToCart(item.book, variant || undefined, quantity, { quiet: true }))) setPicks([]);
    setIsCartOpen(true);
  };

  return (
    <>
      <main className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 sm:pt-16">
        {tabs.length > 1 && (
          <div {...regionProps("setsTabs")} className="fm-sets-tabs" role="group" aria-label={c("setsTitle")}>
            {tabs.map((t) => <button key={t.id} type="button" aria-pressed={t.id === offer.id} onClick={() => onTab(t.id)}>{t.title}</button>)}
          </div>
        )}
        <div {...regionProps("setsIntro")} className="fm-sets-top">
          <h1 tabIndex={-1} className="fm-track-display outline-none">{offer.title || c("setsTitle")}</h1>
          <p>{c("setsBlurb", { count: size })}</p>
        </div>
        <ul {...regionProps("setsShelf")} className="fm-sets-shelf" style={{ "--s-cols": shelfColumns(shelf.length) } as CSSProperties}>
          {shelf.map((item) => {
            const { book, editions } = item;
            const variantId = choice[book.id] ?? (editions[0].variant?.id || "");
            const edition = editionOf(item, variantId);
            const mine = now.filter((p) => p.id === book.id).length;
            const same = now.filter((p) => p.id === book.id && p.variantId === variantId).length;
            const photo: any = choicePhoto(book, edition.variant);
            const src = edition.variant?.photoUrl || smallPhotoUrl(photo, 480);
            const room = left > 0 && same < edition.most;
            return (
              <li key={book.id} className="fm-sets-item" data-in={mine || undefined}>
                <div className="fm-sets-photo">
                  {src ? <img src={src} {...(edition.variant?.photoUrl ? {} : photoSrcSet(photo, "(max-width: 767px) 44vw, 210px"))} alt="" loading="lazy" /> : <span className="fm-sets-blank" aria-hidden="true" />}
                  {mine > 0 && <span className="fm-sets-tick" aria-hidden="true">{mine > 1 ? mine : <Check size={18} strokeWidth={3} />}</span>}
                </div>
                <h2><Link to={productHref(book.slug || book.id)}>{book.title}</Link></h2>
                <p className="fm-sets-own">{c("setsOwnPrice", { price: formatPrice(edition.price) })}</p>
                {editions.length > 1 && (
                  <select aria-label={c("setsChoice", { name: book.title })} value={variantId} onChange={(e) => setChoice((all) => ({ ...all, [book.id]: e.target.value }))}>
                    {editions.map((e) => <option key={e.variant.id} value={e.variant.id}>{e.variant.name}</option>)}
                  </select>
                )}
                <div className="fm-sets-acts">
                  {same > 0
                    ? <button type="button" className="fm-track-btn" aria-label={c("setsTakeOut", { name: book.title })} onClick={() => takeOut(picks.findIndex((p) => p.id === book.id && p.variantId === variantId))}>{c("setsIn")}</button>
                    : <button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={!room} aria-label={`${c("setsAdd")}: ${book.title}`} onClick={() => add(book.id, variantId)}>{c("setsAdd")}</button>}
                  {same > 0 && room && <button type="button" className="fm-track-btn fm-track-btn-ghost fm-sets-more" aria-label={c("setsAgain", { name: book.title })} onClick={() => add(book.id, variantId)}>+</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </main>
      <section {...regionProps("setsBar")} className="fm-sets-bar" data-count={size} aria-label={c("setsYours")}>
        <div>
          <ol className="fm-sets-slots">
            {Array.from({ length: size }, (_, i) => {
              const p = now[i];
              const src = p && (p.edition.variant?.photoUrl || smallPhotoUrl(choicePhoto(p.item.book, p.edition.variant), 120));
              return <li key={i}>{p ? <button type="button" aria-label={c("setsTakeOut", { name: p.item.book.title })} onClick={() => takeOut(i)}>{src ? <img src={src} alt="" /> : <Check size={18} aria-hidden="true" />}</button> : <span aria-hidden="true">{i + 1}</span>}</li>;
            })}
          </ol>
          <div className="fm-sets-say" aria-live="polite">
            {left > 0
              ? <><strong>{left === 1 ? c("setsOneMore", { price }) : c("setsMore", { count: left, price })}</strong>{range && range.most > Number(offer.value) && <p className="is-hint">{c("setsApart", { count: size, price: formatPrice(range.most) })}</p>}</>
              : <><strong translate="no">{formatPrice(total - saving)}</strong>{saving > 0 && <p>{c("setsSave", { amount: formatPrice(saving) })}</p>}</>}
          </div>
          <button type="button" className="fm-sets-go" disabled={left > 0} onClick={addAll}>{left > 1 ? c("setsPickMore", { count: left }) : left === 1 ? c("setsPickOne") : c("setsAddBag")}</button>
        </div>
      </section>
    </>
  );
}
