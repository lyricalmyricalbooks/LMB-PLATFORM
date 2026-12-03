// Online store › Preview (one website picker): a starter as the real shop draws it, full screen, with its sample products
// and photos, in any of its colours and shown as a products, services or both shop. The shop's own storefront runs in the
// frame and is handed the starter the way Studio hands it a draft (buildPreviewState), so nothing is saved or published.
import { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Smartphone, X } from "lucide-react";
import { IconButton, PrimaryButton, SecondaryButton } from "./riso/components";
import { applyStarter, starterForShop, type LeadSide, type StarterKind } from "./studio/starterDesign";
import { starterSampleBooks, starterSampleCollections } from "./studio/presetContent";
import { sampleShopBooks } from "../../designFirst/beforeShop";
import { starterPhotos } from "./studio/starterPhotos";
import { buildPreviewState, deliverPreviewState } from "./studio/studioWorkflow";
import { sampleShipping, starterBookingSamples, starterSamplePages, starterShelves } from "./studio/starterWalkthrough";
import { styledName } from "./studio/starterStyles";
import { withOwnBanner, withStarterWords } from "./sells";
import { menuFromShop } from "./studio/shopMenu";
import { shopNameFromSettings } from "../../shared/shopIdentity";
import { isExampleProduct } from "./exampleProducts";
import { publicationState } from "./catalogList";
import { wordsFor } from "../../shared/shopSells";
import { getSectionMeta } from "./ThemeEditorExtensions";
import { coloursOf, KIND_WORDS, starterTheme, type ShowAs } from "./websiteChoice";
import type { StarterChoice } from "./lookGallery";
import { queryFromSearch } from "../features/site/searchResultsLink";

type Props = {
  id: string;
  style: string | null;
  showAs: ShowAs;
  settings: any;
  sells?: string | null;
  choice?: StarterChoice;
  /** The starter is already the shop's website: Use this is left out. */
  current?: boolean;
  onUse?: (style: string | null, showAs: ShowAs) => void;
  onClose: () => void;
};

/** A word from the sample products for the Search stop: the last word of the second product's name ("jam"), or none. */
export function sampleSearchWord(books: any[] | null | undefined): string {
  const title = String(books?.[1]?.title || books?.[0]?.title || "").trim();
  const word = title.split(/\s+/).filter((w) => w.length > 2).pop() || "";
  return word.toLowerCase();
}

export type PreviewPageLink = { id: string; label: string; path?: string; overlay?: "cart" };

/** Where the preview is, as the page buttons name it: the path plus a search's words (the Search stop), nothing else. */
export function previewPathKey(pathname: string, search = ""): string {
  const q = queryFromSearch(search);
  return (pathname || "/") + (q ? `?q=${encodeURIComponent(q)}` : "");
}

/** Pages an owner can jump to directly in Online store › Preview for the active `Show as` mode. */
export function previewPagesFor(kind: StarterKind, firstProductPath: string | null, hasShipping: boolean, more: { box?: boolean; searchWord?: string } = {}): PreviewPageLink[] {
  const pages: PreviewPageLink[] = [{ id: "home", label: "Home", path: "/" }];
  if (kind !== "services") {
    pages.push({ id: "shop", label: "Shop", path: "/collections/all" });
    if (firstProductPath) pages.push({ id: "product", label: "Product", path: firstProductPath });
    // A starter with a Build a box page (Larder) walks it too, and every product starter shows a sample search.
    if (more.box) pages.push({ id: "box", label: "Build a box", path: "/page/build-a-box" });
    if (more.searchWord) pages.push({ id: "search", label: "Search", path: previewPathKey("/collections/all", `?q=${encodeURIComponent(more.searchWord)}`) });
  }
  if (kind !== "products") pages.push({ id: "book", label: "Book a time", path: "/book" });
  pages.push({ id: "about", label: "About", path: "/page/about" });
  if (kind !== "services" && hasShipping) pages.push({ id: "shipping", label: "Shipping", path: "/page/shipping" });
  pages.push({ id: "contact", label: "Contact", path: "/page/contact" });
  if (kind !== "services") pages.push({ id: "bag", label: "Bag", overlay: "cart" });
  pages.push({ id: "missing", label: "404", path: "/no-such-page" });
  return pages;
}

const KINDS: StarterKind[] = ["products", "services", "both"];

function installPreviewNavGuard(win: Window | null | undefined, onPath: (pathname: string) => void) {
  if (!win) return;
  try {
    const w = win as any;
    const sync = () => onPath(previewPathKey(win.location.pathname, win.location.search));
    if (!w.__starterPreviewNavGuard) {
      w.__starterPreviewNavGuard = true;
      for (const method of ["pushState", "replaceState"] as const) {
        const orig = win.history[method].bind(win.history);
        win.history[method] = (data: any, unused: string, url?: string | URL | null) => {
          let nextUrl = url;
          if (nextUrl != null) {
            try {
              const parsed = new URL(String(nextUrl), win.location.href);
              if (parsed.origin === win.location.origin) {
                parsed.searchParams.set("preview", "true");
                nextUrl = parsed.pathname + parsed.search + parsed.hash;
              }
            } catch { /* ignore malformed relative urls */ }
          }
          const res = orig(data, unused, nextUrl);
          sync();
          return res;
        };
      }
      win.addEventListener("popstate", sync);
    }
    sync();
  } catch { /* cross-origin or detached iframe */ }
}

export function StarterPreview({ id, style: firstStyle, showAs: firstShowAs, settings, sells, choice, current, onUse, onClose }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [style, setStyle] = useState(firstStyle);
  const [showAs, setShowAs] = useState<ShowAs>(firstShowAs);
  const [phone, setPhone] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentPath, setCurrentPath] = useState("/");
  // Show with › My products (plan "Starters on a real shop", idea 1): the starter as this shop would get it, with its own
  // name, live products and menu and the starter's general words, instead of the made-up sample shop.
  const [mine, setMine] = useState(false);
  const [myBooks, setMyBooks] = useState<any[] | null>(null);
  useEffect(() => {
    if (!mine || myBooks) return;
    let live = true;
    import("./api").then((m) => m.adminApi.getAllBooks({ includePrivate: false }))
      .then((list: any[]) => { if (live) setMyBooks(list.filter((b) => !isExampleProduct(b) && publicationState(b) === "published")); })
      .catch(() => { if (live) setMyBooks([]); });
    return () => { live = false; };
  }, [mine, myBooks]);
  const theme = useMemo(() => starterTheme(id, style), [id, style]);
  const name = theme ? styledName(theme) : "";

  // The starter as a finished shop of this kind: its design with the shop's words, its sample products (none for services),
  // and, like the live demo shops, its made-up brand's name, its own pages, its shelves in the menu, its sample services and
  // team, and a sample shipping rule, so every page a shopper can reach opens (starterWalkthrough.ts).
  const state = useMemo(() => {
    if (!theme) return null;
    const w = wordsFor(sells);
    const shaped = starterForShop(theme, showAs.kind, showAs.lead);
    if (mine) {
      if (!myBooks) return null;
      // As Use this would make it (chooseLook.ts applyChosenLook): general words, the shop's own banner and menu.
      const sellsProducts = showAs.kind !== "services";
      const books = sellsProducts ? myBooks : [];
      const real = applyStarter(settings?.design || {}, shaped, getSectionMeta, w, starterPhotos(sells));
      // The shop's own name, spelled out: the frame may still hold the sample brand's from Sample shop.
      const own = shopNameFromSettings(settings);
      const filled = menuFromShop(withOwnBanner(withStarterWords(real, sells), shaped, sells), books);
      const design = { ...filled, copy: { ...(filled.copy || {}), siteName: own }, showUnderConstruction: false };
      const takesBookings = showAs.kind !== "products";
      const bookings = !takesBookings ? { starterServices: [], starterTeam: [] } : starterBookingSamples(theme);
      const shown = { ...settings, sellsProducts, bookingsLive: takesBookings, info: { ...(settings?.info || {}), name: own } };
      return { ...buildPreviewState(shown, design, starterSamplePages(shaped), books), ...bookings, shippingProfiles: [] };
    }
    // Every starter brings its own sample products (Salon and Workshop too, for Products or Both); the general set is
    // only a fallback for a look without any.
    const own = starterSampleBooks(theme);
    const sellsProducts = showAs.kind !== "services";
    const books = !sellsProducts ? [] : own.length ? own : sampleShopBooks("other");
    const brand = theme.content?.sampleBrand || settings?.info?.name || "";
    const shelves = starterShelves(books);
    // The footer's line is the shop page's intro, unless the starter brings its own footer words.
    const brandLine = typeof theme.global?.catalogIntro === "string" && !theme.content?.shopWords?.footerAbout ? { footerAbout: theme.global.catalogIntro } : {};
    const applied = applyStarter(settings?.design || {}, shaped, getSectionMeta, w, starterPhotos(sells), { sample: true });
    // A shop that isn't open yet has its "under construction" wall on: the preview shows the website behind it.
    const design = {
      ...withStarterWords({ ...applied, copy: { ...(applied.copy || {}), ...brandLine, ...(brand ? { siteName: brand } : {}) } }, sells),
      // The menu lists the sample shelves; a shop with nothing to sell lists none (not the shop's own shelves).
      categories: shelves,
      showUnderConstruction: false,
    };
    const takesBookings = showAs.kind !== "products";
    const bookings = !takesBookings ? { starterServices: [], starterTeam: [] } : starterBookingSamples(theme);
    const shown = {
      ...settings,
      // The sample shop's own collections (products round two, step 17), never the shop's.
      collections: starterSampleCollections(books),
      sellsProducts,
      bookingsLive: takesBookings,
      ...(brand ? { info: { ...(settings?.info || {}), name: brand } } : {}),
    };
    return { ...buildPreviewState(shown, design, starterSamplePages(shaped), books), ...bookings, shippingProfiles: sampleShipping(books) };
  }, [theme, showAs, settings, sells, mine, myBooks]);

  const firstProductPath = state?.books?.[0] ? `/books/${state.books[0].slug || state.books[0].id}` : null;
  const hasShipping = Boolean(state?.pages?.some((p: any) => String(p?.slug || "").startsWith("shipping")));
  const hasBox = Boolean(state?.pages?.some((p: any) => p?.slug === "build-a-box"));
  const searchWord = sampleSearchWord(state?.books);
  const pageLinks = useMemo(() => previewPagesFor(showAs.kind, firstProductPath, hasShipping, { box: hasBox, searchWord }), [showAs.kind, firstProductPath, hasShipping, hasBox, searchWord]);

  const navigateIframe = (path: string) => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    try {
      const target = new URL(path, win.location.origin);
      target.searchParams.set("preview", "true");
      win.history.pushState(null, "", target.pathname + target.search);
      win.dispatchEvent(new PopStateEvent("popstate"));
      win.scrollTo(0, 0);
      setCurrentPath(previewPathKey(target.pathname, target.search));
    } catch { /* ignore */ }
  };

  const openBagInIframe = () => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    try {
      win.dispatchEvent(new CustomEvent("fm:studio-open-overlay", { detail: { overlay: "cart" } }));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "PREVIEW_READY") return;
      installPreviewNavGuard(frame.current?.contentWindow, setCurrentPath);
      setReady(true);
      if (state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [state]);
  useEffect(() => { if (ready && state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin); }, [ready, state]);
  useEffect(() => {
    if (!ready) return;
    // Any search on the shop page stays (only the path counts here); the buttons light up on the exact stop.
    const bare = currentPath.split("?")[0];
    const valid = pageLinks.some((p) => p.path && (p.path.split("?")[0] === bare || (p.id === "product" && bare.startsWith("/books/"))));
    if (!valid && currentPath !== "/") navigateIframe("/");
  }, [showAs.kind, ready, pageLinks, currentPath]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const src = `${window.location.origin}${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/?preview=true`;
  const colours = coloursOf(id, choice);
  return (
    <div className="rp rp-starter-preview" role="dialog" aria-modal="true" aria-label={`Preview of ${name}`} data-testid="starter-preview">
      <div className="rp-starter-preview-bar">
        <div className="rp-starter-preview-name">
          <strong>{name}</strong>
          <span className="rp-hint" role="status">{!mine ? "A sample shop: its name, products, photos and pages. Yours replace them."
            : !myBooks ? "Opening your products…"
            : myBooks.length ? "Your shop's name and live products in this starter. Nothing is saved."
            : "Your shop in this starter. You have no live products yet, so the shop page is empty."}</span>
        </div>
        <div className="rp-starter-preview-controls">
          {colours.length > 1 && (
            <div role="radiogroup" aria-label="Colours" className="rp-colour-chips">
              {colours.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={s.id === style} className="rp-colour-chip" onClick={() => setStyle(s.id)}>
                  <span aria-hidden className="rp-colour-dots">{s.swatches.map((c, i) => <i key={i} style={{ background: c }} />)}</span>{s.name}
                </button>
              ))}
            </div>
          )}
          <label className="rp-starter-preview-kind">
            <span>Show as</span>
            <select value={showAs.kind} onChange={(e) => setShowAs({ kind: e.target.value as StarterKind, lead: showAs.lead })}>
              {KINDS.map((k) => <option key={k} value={k}>{KIND_WORDS[k]}</option>)}
            </select>
          </label>
          {showAs.kind === "both" && (
            <label className="rp-starter-preview-kind">
              <span>First</span>
              <select value={showAs.lead || ""} onChange={(e) => setShowAs({ kind: "both", lead: (e.target.value || undefined) as LeadSide | undefined })}>
                <option value="">As the starter has it</option>
                <option value="products">Products</option>
                <option value="services">Services</option>
              </select>
            </label>
          )}
          <label className="rp-starter-preview-kind">
            <span>Show with</span>
            <select value={mine ? "mine" : "sample"} onChange={(e) => setMine(e.target.value === "mine")} data-testid="starter-preview-with">
              <option value="sample">Sample shop</option>
              <option value="mine">My products</option>
            </select>
          </label>
          <div role="group" aria-label="Screen size" className="rp-starter-preview-device">
            <IconButton label="Computer" aria-pressed={!phone} onClick={() => setPhone(false)}><Monitor size={18} aria-hidden /></IconButton>
            <IconButton label="Phone" aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone size={18} aria-hidden /></IconButton>
          </div>
          {!current && onUse && <PrimaryButton onClick={() => onUse(style, showAs)}>Use this</PrimaryButton>}
          {current && <SecondaryButton onClick={onClose}>Done</SecondaryButton>}
          <IconButton label="Close preview" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
      </div>
      <nav aria-label="Preview pages" className="rp-starter-preview-pages">
        <span className="rp-starter-preview-pages-label">Pages</span>
        {pageLinks.map((p) => {
          const active = p.path ? (p.path === currentPath || (p.id === "product" && currentPath.startsWith("/books/"))) : false;
          return (
            <button
              key={p.id}
              type="button"
              className="rp-starter-preview-page"
              aria-current={active ? "page" : undefined}
              onClick={() => (p.overlay === "cart" ? openBagInIframe() : p.path && navigateIframe(p.path))}
            >
              {p.label}
            </button>
          );
        })}
      </nav>
      <div className="rp-starter-preview-stage" data-device={phone ? "phone" : "computer"}>
        {!ready && <p className="rp-starter-preview-loading" role="status">Opening {name}…</p>}
        <iframe ref={frame} src={src} title={`${name} preview`} onLoad={() => installPreviewNavGuard(frame.current?.contentWindow, setCurrentPath)} style={{ opacity: ready ? 1 : 0 }} />
      </div>
    </div>
  );
}
