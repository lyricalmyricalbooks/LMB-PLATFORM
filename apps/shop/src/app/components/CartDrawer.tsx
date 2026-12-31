import { layerDesign } from "../features/site/designModel";
import { CartShippingPreview } from "./CartShippingPreview";
import { CartDiscountCode } from "./CartDiscountCode";
import { bagSavings } from "../features/site/bagSavings";
import { CartOrderNote } from "./CartOrderNote";
import { CartTermsAgree } from "./CartTermsAgree";
import { CartShipBy } from "./CartShipBy";
import { bagShipsOnSchedule, cartShipByOn } from "../features/site/bagShipBy";
import { rememberTermsAgreed, termsAgreed } from "../features/site/bagTerms";
import { useEffect, useMemo, useRef, useState } from "react";
import { m, AnimatePresence } from "motion/react";
import { Link, useLocation, useNavigate } from "react-router";
import toast from "react-hot-toast";
import { useCart, catalogUnitPrice, MAX_LINE_QUANTITY, repriceCart, type CartChange } from "../CartContext";
import { needsChoice, quickAddChoice } from "../features/site/buyable";
import { bagGoesWellWith, dailyBagSuggestion } from "../features/site/bagSuggestion";
import { cartUpsellPicks } from "../features/site/smartMerchandising";
import { shopCollections } from "../features/site/categoryMembership.mjs";
import { isLiveBook } from "../features/site/liveBook";
import { useSiteData } from "../features/site/useSiteData";
import { getCopy } from "../features/site/storeCopy";
import { linePreorderNote } from "../features/site/preorder";
import { useCurrency } from "../CurrencyContext";
import { StorefrontThemeStyle } from "../features/site/StorefrontThemeStyle";
import { bagIsPage } from "../features/site/bagMode";
import { roomVars } from "../features/site/roomLayout";
import { accentPanel, bandColours, bandVars, productColour } from "../features/site/bandLayout";
import { cartDrawerCss, cartDrawerFontNames, cartDrawerWidth, relatedHeadCss } from "../features/site/cartDrawerStyle";
import { googleFontHref } from "../features/site/fonts";
import { useFocusTrap } from "../lib/useFocusTrap";
import { catalogFulfillmentItems } from "../features/site/checkoutFulfillment";
import { bagFreeShipThreshold, bestFreeShipThreshold, offerFreeShipThreshold, shippableBagTotal } from "../features/site/freeShipThreshold";
import { loadAutomaticOffers } from "../features/site/automaticOffersLoad";
import { bagSet } from "../features/site/pickSets";

import { loadShippingProfiles } from "../features/site/shippingProfilesLoad";
import { X, ShoppingBag, Minus, Plus as PlusIcon, Trash2, ArrowRight, ShieldCheck, Truck, Lock } from "lucide-react";
import { pickPhoto } from "../features/site/constants";
import { pickShape } from "../features/site/imageAspect";
import { previewSampleCart } from "../features/site/previewSampleCart";
import { useSampleEmptyBag } from "../features/site/previewSample";
import { inEditorPreview } from "../lib/trackingGuard";
import { ga4ViewCart } from "../lib/ga4";
import { ExpressCheckoutBar } from "./ExpressCheckoutBar";
import { AddedToBagNotice } from "../features/site/AddedToBagNotice";
import { addedNoticeOn } from "../features/site/addedNotice";
import { useWishlist } from "../lib/wishlist";
import { canSaveForLater, saveForLaterOn } from "../features/site/saveForLater";
import { emptyBagPicks, emptyBagPicksCount, emptyBagPicksOn } from "../features/site/emptyBagPicks";
import { bookSlug } from "../features/site/staffNotes";
import { tabReminderApplies, tabReminderOn, tabReminderTitle, titleToRestore } from "../features/site/extras/cart-tab-reminder/tabReminder";
import { CardLines } from "../features/site/CardLines";
import { everyWords } from "../features/site/extras/pdp-repeat/repeatSay";
import { productHref } from "../lib/productHref";
import { lineAmountText, minSteps, perLabel, pricePerUnit } from "../../shared/soldByAmount";

// The shopping bag. Its look is the Studio › Style › "Cart drawer (shopping bag)" group (CSS from
// features/site/cartDrawerStyle.ts); its words are Studio › Text & labels › Cart.
/** Lets a long joined-up title (SISTEMA_NON_AUTORIZZATO) break after its underscores before anywhere else. */
function breakableTitle(title: unknown) {
  const parts = String(title ?? "").split(/(?<=_)/);
  return parts.map((part, i) => <span key={i}>{part}{i < parts.length - 1 && <wbr />}</span>);
}

const NO_LINES: ReturnType<typeof useCart>["cart"] = [];

/** `page`: the bag on its own page (/cart), for shops whose bag opens as a page (Style › Bag › Where the bag opens). */
/** Bag designs of 31 December 2026, drawn by styles/bag-looks.css: each builds the bag another way. */
const BAG_SHAPES = ["card", "table", "tall", "boxes", "receipt", "window", "ticket", "letter", "cards", "total", "tray", "tiles"];
/** Bag designs drawn by styles/page-looks.css. */
const BAG_LOOKS = ["band", "rows", "line", "halves", ...BAG_SHAPES];

export function CartDrawer({ page = false }: { page?: boolean }) {
  const shopper = useCart();
  const { setIsCartOpen } = shopper;
  const [shippingEstimate, setShippingEstimate] = useState<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { books, settings, fresh } = useSiteData();
  // The bag as a page: opening it anywhere goes to /cart, where BagPage draws this same bag between the header and footer.
  const asPage = bagIsPage(settings?.design);
  const isCartOpen = page || (shopper.isCartOpen && !asPage);
  useEffect(() => {
    if (page || !asPage || !shopper.isCartOpen) return;
    shopper.setIsCartOpen(false);
    if (location.pathname !== "/cart") navigate("/cart");
  }, [page, asPage, shopper.isCartOpen, location.pathname]);
  // Studio preview only: an empty bag borrows one display-only line (like checkout), so the bag's
  // line, total and suggestion controls can be seen while editing them. Removing it shows the empty
  // bag. Nothing is ever written to the shopper's bag: every change below is a no-op for the sample.
  const [sampleRemoved, setSampleRemoved] = useState(false), emptySample = useSampleEmptyBag();
  const sample = useMemo(() => (inEditorPreview() && shopper.cart.length === 0 && !sampleRemoved
    ? previewSampleCart(books?.length ? books : (window as any).__studioPreviewState?.books || []) : []), [shopper.cart.length, books, sampleRemoved]);
  const isSample = sample.length > 0;
  // The designer's "Empty bag" settings show the bag empty; the preview's own bag is left as it was.
  const cart = emptySample ? NO_LINES : isSample ? sample : shopper.cart;
  const cartTotal = emptySample ? 0 : isSample ? sample.reduce((n, i) => n + i.price * i.quantity, 0) : shopper.cartTotal;
  const setCart: typeof shopper.setCart = (next) => { if (!isSample) shopper.setCart(next); };
  const updateQuantity: typeof shopper.updateQuantity = (...args) => { if (!isSample) shopper.updateQuantity(...args); };
  const removeFromCart: typeof shopper.removeFromCart = (...args) => { if (isSample) setSampleRemoved(true); else shopper.removeFromCart(...args); };
  const addToCart: typeof shopper.addToCart = ((...args: Parameters<typeof shopper.addToCart>) => (isSample ? false : shopper.addToCart(...args))) as typeof shopper.addToCart;
  // The same live calculation as checkout. Apply invisible metadata changes automatically,
  // but let the shopper review removals, quantity changes and prices first.
  const revision = useMemo(() => {
    if (!fresh || !books?.length || !cart.length || isSample || inEditorPreview()
      || new URLSearchParams(window.location.search).get("preview") === "true") return null;
    const changes: CartChange[] = [];
    const next = repriceCart(cart, books, changes);
    return next.changed ? { changes, cart: next.cart } : null;
  }, [fresh, books, cart, isSample, location.search]);
  useEffect(() => {
    if (revision && !revision.changes.length) setCart(revision.cart);
  }, [revision]);
  const review = revision?.changes.length ? revision : null;
  const { formatPrice } = useCurrency();
  // Remove acts at once; the toast's Undo puts the same line (quantity, extras, gift details) back where it was.
  const cartRef = useRef(cart);
  cartRef.current = cart;
  // Google Analytics view_cart each time the bag opens, with the shopper's own lines (never the preview sample).
  const shopperCartRef = useRef(shopper.cart);
  shopperCartRef.current = shopper.cart;
  useEffect(() => { if (isCartOpen) ga4ViewCart(shopperCartRef.current); }, [isCartOpen]);
  const removeWithUndo = (key: string, item: (typeof cart)[number], index: number) => {
    removeFromCart(key);
    if (isSample) return;
    const lineKeyOf = (line: (typeof cart)[number]) => line.lineKey || `${line.id}::${line.variantId || ""}`;
    toast((t) => (
      <span className="flex items-center gap-3">
        <span>{getCopy(design, "cartRemoved", { title: item.title })}</span>
        <button
          type="button"
          className="font-black underline min-h-[32px] px-1"
          onClick={() => {
            toast.dismiss(t.id);
            const now = cartRef.current;
            // Already back in the bag (added again meanwhile): leave it as it is.
            if (now.some((line) => lineKeyOf(line) === key)) return;
            const next = [...now];
            next.splice(Math.min(index, next.length), 0, item);
            setCart(next);
          }}
        >
          {getCopy(design, "cartRemovedUndo")}
        </button>
      </span>
    ), { id: `cart-removed-${key}`, duration: 6000 });
  };
  // Save for later: the line leaves the bag and its book joins the wishlist. Undo puts the line back
  // and takes the book off the wishlist again only if this button put it there.
  const wishlist = useWishlist();
  const saveForLater = (key: string, item: (typeof cart)[number], index: number) => {
    if (isSample) return;
    const wasSaved = wishlist.has(item.id);
    removeFromCart(key);
    if (!wasSaved) wishlist.toggle(item.id);
    const lineKeyOf = (line: (typeof cart)[number]) => line.lineKey || `${line.id}::${line.variantId || ""}`;
    toast((t) => (
      <span className="flex items-center gap-3">
        <span>{getCopy(design, "cartSavedLater", { title: item.title })}</span>
        <button
          type="button"
          className="font-black underline min-h-[32px] px-1"
          onClick={() => {
            toast.dismiss(t.id);
            if (!wasSaved) wishlist.remove(item.id);
            const now = cartRef.current;
            if (now.some((line) => lineKeyOf(line) === key)) return;
            const next = [...now];
            next.splice(Math.min(index, next.length), 0, item);
            setCart(next);
          }}
        >
          {getCopy(design, "cartRemovedUndo")}
        </button>
      </span>
    ), { id: `cart-saved-${key}`, duration: 6000 });
  };
  const drawerRef = useRef<HTMLDivElement>(null);
  // Dialog behaviour: focus moves in, Tab is contained, Escape closes, focus returns to the opener.
  useFocusTrap(drawerRef, isCartOpen && !page, () => setIsCartOpen(false));

  // ⚡ Bolt: Cache books by ID for O(1) lookups during cart iteration
  const booksMap = useMemo(() => new Map((books || []).map(b => [b.id, b])), [books]);

  // "Complete your collection": a published book not in the bag, same category when possible.
  const cartIds = new Set(cart.map((i) => i.id));
  // Only books that can actually be added right now (in stock, with a usable price).
  const candidateBooks = (books || []).filter((b) => {
    if (cartIds.has(b.id) || b.status !== "published" || !isLiveBook(b)) return false;
    const choice = quickAddChoice(b);
    return choice.inStock && Number.isFinite(catalogUnitPrice(b, choice.variant));
  });
  const recommendedChoice = (book: any) => quickAddChoice(book).variant;
  /** A suggestion with sizes or extras to pick opens its page; the rest go straight in. */
  const suggestionButton = (book: any, words: string, aria?: string) => (needsChoice(book)
    ? <Link to={productHref(bookSlug(book) ?? "")} onClick={() => setIsCartOpen(false)} aria-label={`${getCopy(design, "quickAddChoose")}: ${book.title || ""}`} className="fm-bag-upsell-btn shrink-0 px-4 min-h-[44px] w-full md:w-auto inline-flex items-center justify-center">{getCopy(design, "quickAddChoose")}</Link>
    : <button onClick={() => addToCart(book, recommendedChoice(book))} aria-label={aria} className="fm-bag-upsell-btn shrink-0 px-4 min-h-[44px] w-full md:w-auto">{words}</button>);
  const cartCategories = new Set(cart.flatMap((i) => booksMap.get(i.id)?.categories || []));
  // Smart merchandising: pick an item bridging a free-shipping gap when applicable, else today's daily pick
  // (respecting owner's "goes well with" / same collection preference).
  const collectionList = useMemo(() => shopCollections((settings as any)?.collections), [settings]);
  const dailyBook = dailyBagSuggestion(candidateBooks, cartCategories, Date.now(), bagGoesWellWith(cart.map((i) => i.id), (id) => booksMap.get(id), collectionList));

  // Resolve storefront design settings (flat or nested under `.storefront`).
  const rawDesign = (settings as any)?.design || {};
  // Same resolution as MainSite's catalog design (designModel.layerDesign).
  const design = layerDesign(rawDesign, rawDesign.storefront);
  const showFreeShipBar = design.showFreeShipBar ?? true;
  // Style › Cart drawer › each badge has its own switch; the row hides when none is left.
  const trustBadges = [
    { key: "secure", show: design.cartDrawerShowSecureBadge ?? true, Icon: Lock, copy: "trustSecureLabel" as const },
    { key: "tracked", show: design.cartDrawerShowTrackedBadge ?? true, Icon: Truck, copy: "trustTrackedLabel" as const },
    { key: "returns", show: design.cartDrawerShowReturnsBadge ?? true, Icon: ShieldCheck, copy: "trustReturnsLabel" as const },
  ].filter((badge) => badge.show);
  const showTrustBadges = (design.showCartTrustBadges ?? true) && trustBadges.length > 0;
  const showCount = design.cartDrawerShowCount ?? true;
  const showNumbers = design.cartDrawerShowItemNumbers ?? true;
  const showUnitPrice = design.cartDrawerShowUnitPrice ?? true;
  const showPreorder = design.cartDrawerShowPreorder ?? true;
  // Extras (signed copy, inscription), gift-card recipient and box-set contents under each line.
  const showLineOptions = design.cartDrawerShowLineOptions ?? true;
  const showLineTotal = design.cartDrawerShowLineTotal ?? true;
  const showUpsell = design.cartDrawerShowUpsell ?? true;
  const showSummary = design.cartDrawerShowSummary ?? true;
  const showDeliveryNote = design.cartDrawerShowDeliveryNote ?? true;
  const showArrow = design.cartDrawerShowCheckoutArrow ?? true;
  const backdropBlur = design.cartDrawerBackdropBlur ?? true;
  const qtyStyle = ["pill", "line"].includes(design.cartDrawerQtyStyle) ? design.cartDrawerQtyStyle : "boxes";
  const removeAsIcon = design.cartDrawerRemoveStyle === "icon";
  const showSaveForLater = saveForLaterOn(design);
  // Style › Cart drawer › Book rows › Sale savings (off by default): display only, the server prices the order.
  const showSavings = design.cartDrawerShowSavings === true;
  const savings = useMemo(() => (showSavings ? bagSavings(cart, booksMap) : null), [showSavings, cart, booksMap]);
  // Style › Cart drawer › Total & checkout button › Ships-by line (off by default): only when every printed book can leave on schedule.
  const showShipBy = cartShipByOn(design) && bagShipsOnSchedule(cart, booksMap);
  const fromLeft = design.cartDrawerSide === "left";
  // Style › Bag › Where the bag opens › "Whole screen" (frame designs): the bag rises over the whole page, its contents centred.
  const fullBag = design.cartDrawerSide === "full";
  const grayscaleThumbs = design.cartDrawerGrayscaleThumbs ?? false;
  const showThumbs = design.cartDrawerShowThumbs ?? true;
  // Style › Cart drawer › Empty bag: the icon, the button and where the button goes.
  const showEmptyIcon = design.cartDrawerShowEmptyIcon ?? false;
  const showEmptyButton = design.cartDrawerShowEmptyButton ?? true;
  const emptyLink = typeof design.cartDrawerEmptyLink === "string" ? design.cartDrawerEmptyLink.trim() : "";
  const continueShopping = () => {
    setIsCartOpen(false);
    if (/^https?:\/\//i.test(emptyLink)) { window.location.assign(emptyLink); return; }
    navigate(emptyLink.startsWith("/") ? emptyLink : "/");
  };
  // Style › Cart drawer › Empty bag › Suggest books in an empty bag (off by default).
  const emptyPicks = cart.length === 0 && emptyBagPicksOn(design) ? emptyBagPicks(candidateBooks, emptyBagPicksCount(design)) : [];
  const itemCount = cart.reduce((n, i) => n + (i.amount ? 1 : (i.quantity || 0)), 0);

  // The bar follows Settings › Shipping's own free-shipping rules, so it never promises
  // something checkout won't charge. No rule (or an e-book-only bag) → no bar.
  const [shippingProfiles, setShippingProfiles] = useState<any[] | null>(null);
  useEffect(() => {
    if (!isCartOpen || shippingProfiles) return;
    let live = true;
    loadShippingProfiles().then((profiles) => { if (live) setShippingProfiles(profiles); });
    return () => { live = false; };
  }, [isCartOpen, shippingProfiles]);
  // A no-code "free shipping over …" offer (Discounts › automatic) fills the bar too, when it would apply to anyone.
  const [autoOffers, setAutoOffers] = useState<any[] | null>(null);
  useEffect(() => {
    if (!isCartOpen || autoOffers || inEditorPreview()) return;
    let live = true;
    loadAutomaticOffers().then((offers) => { if (live) setAutoOffers(offers); });
    return () => { live = false; };
  }, [isCartOpen, autoOffers]);
  // "Any three for $60": the saving once the set is full, or what is still missing (features/site/pickSets.ts).
  const setOffer = useMemo(() => (isSample ? null : bagSet(autoOffers, cart, booksMap)), [isSample, autoOffers, cart, booksMap]);
  const fulfillmentItems = useMemo(() => catalogFulfillmentItems(cart, booksMap), [cart, booksMap]);
  const hasPhysicalItems = fulfillmentItems ? fulfillmentItems.some((item) => item.physical) : cart.length > 0;
  const FREE_SHIP_THRESHOLD = hasPhysicalItems
    ? bestFreeShipThreshold(bagFreeShipThreshold(shippingProfiles, true), offerFreeShipThreshold(autoOffers))
    : null;
  // Only printed books count: checkout charges shipping on physical lines, so e-books and gift cards can't fill the bar.
  const shippableTotal = shippableBagTotal(fulfillmentItems, cartTotal);
  const remaining = FREE_SHIP_THRESHOLD ? Math.max(0, FREE_SHIP_THRESHOLD - shippableTotal) : 0;
  const recommendedBook = (remaining > 0 ? cartUpsellPicks(cart, candidateBooks, {}, remaining, 1)[0] : undefined) || dailyBook;
  const progress = FREE_SHIP_THRESHOLD ? Math.min(100, (shippableTotal / FREE_SHIP_THRESHOLD) * 100) : 100;
  const pad2 = (n: number) => String(n).padStart(2, "0");
  // Style › Cart drawer › Terms checkbox (off by default): the bag's checkout button waits for the tick.
  const askTerms = design.cartDrawerShowTermsCheckbox === true;
  const [agreedTerms, setAgreedTerms] = useState(() => termsAgreed());
  const [termsError, setTermsError] = useState(false);
  const termsBox = useRef<HTMLInputElement>(null);
  const agreeTerms = (agreed: boolean) => { setAgreedTerms(rememberTermsAgreed(agreed)); if (agreed) setTermsError(false); };
  const goCheckout = () => {
    if (askTerms && !agreedTerms) { setTermsError(true); termsBox.current?.focus(); return; }
    setIsCartOpen(false); navigate("/checkout");
  };

  // Style › Cart drawer › After adding a book: the bag (default) or a small notice in its corner.
  const noticeMode = addedNoticeOn(design);
  const setAddBehaviour = useRef(shopper.setAddBehaviour);
  setAddBehaviour.current = shopper.setAddBehaviour;
  useEffect(() => {
    setAddBehaviour.current?.(noticeMode ? "notice" : "drawer");
    return () => setAddBehaviour.current?.("drawer");
  }, [noticeMode]);
  useEffect(() => { if (isCartOpen && shopper.lastAdded) shopper.dismissAdded?.(); }, [isCartOpen]);

  // Style › Cart drawer › Tab reminder (off by default): while the shopper is on another tab with books in
  // the bag, the tab title says so; their own page title comes back when they return.
  const shopperCount = shopper.cart.reduce((n, i) => n + (i.amount ? 1 : (i.quantity || 0)), 0);
  const reminderWords = tabReminderOn(design) ? tabReminderTitle(getCopy(design, "cartTabReminder", { count: shopperCount })) : "";
  const reminderActive = !!reminderWords && tabReminderApplies(true, shopperCount, location.pathname, inEditorPreview());
  useEffect(() => {
    if (!reminderActive || typeof document === "undefined") return;
    let saved: string | null = null;
    const restore = () => {
      if (saved === null) return;
      const back = titleToRestore(document.title, reminderWords, saved);
      if (back !== null) document.title = back;
      saved = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (saved === null) { saved = document.title; document.title = reminderWords; }
      } else restore();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { document.removeEventListener("visibilitychange", onVisibility); restore(); };
  }, [reminderActive, reminderWords, location.pathname]);

  // On its own page the bag has room for four suggestions, as ordinary cards.
  const pagePicks = page ? [recommendedBook, ...cartUpsellPicks(cart, candidateBooks, {}, 0, 5), ...candidateBooks]
    .filter((b, i, all) => b && all.findIndex((x) => x?.id === b.id) === i).slice(0, 4) : [];

  /** Style › Bag › Bag design, for the designs whose look is in styles/page-looks.css. */
  const bagLook = BAG_LOOKS.includes(design?.cartDrawerDesign) ? design.cartDrawerDesign : "";
  /** "Half and half": the half with the total takes the colour of the first product in the bag, or the owner's own. */
  const bagHalf = bagLook === "halves" ? bandVars(design?.bagSummaryColor || (cart.length ? productColour(design, booksMap.get(cart[0].id) || cart[0]) : bandColours(design)[0]), design) : BAG_SHAPES.includes(bagLook) ? accentPanel(design, design?.bagSummaryColor) : undefined;
  /** Where a panel that isn't beside the page sits: a corner, the middle or along the bottom (styles/bag-looks.css). */
  const place = ["corner", "middle", "bottom"].includes(design.cartDrawerSide) ? design.cartDrawerSide : "";
  const offstage = fullBag || place === "bottom" ? { y: "100%" } : place ? { y: 24, opacity: 0 } : { x: fromLeft ? "-100%" : "100%" };
  const inside = (
          <>
            <StorefrontThemeStyle design={design} />
            <style>{cartDrawerCss(design) + (page ? relatedHeadCss(design, ".fm-bag-page") : "")}</style>
            {cartDrawerFontNames(design).map((n) => <link key={n} rel="stylesheet" href={googleFontHref(n)} />)}

            {/* Header: title, count, close */}
            <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag heading" className="fm-bag-pad fm-bag-head fm-bag-rule border-b pt-8 pb-5 flex justify-between items-start gap-4">
              <div className="min-w-0">
                {page ? <h1 className="fm-bag-title">{getCopy(design, "cartTitle")}</h1> : <h2 className="fm-bag-title">{getCopy(design, "cartTitle")}</h2>}
                {showCount && cart.length > 0 && <p className="fm-bag-meta mt-2">{getCopy(design, "cartCountLabel", { count: itemCount })}</p>}
              </div>
              {!page && <button
                onClick={() => setIsCartOpen(false)}
                aria-label={getCopy(design, "cartCloseAria")}
                className="fm-bag-close shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors"
              >
                <X size={18} />
              </button>}
            </div>

            {/* Free shipping meter */}
            {cart.length > 0 && showFreeShipBar && FREE_SHIP_THRESHOLD != null && (
              <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Free-shipping bar" className="fm-bag-pad fm-bag-meter fm-bag-rule border-b py-4" role="status">
                <div className="fm-bag-meta flex items-center gap-2 mb-2">
                  <Truck size={13} aria-hidden="true" />
                  <span>{remaining > 0 ? getCopy(design, "cartFreeShipAway", { amount: formatPrice(remaining) }) : getCopy(design, "cartFreeShipQualified")}</span>
                </div>
                <div className="fm-bag-track" aria-hidden="true">
                  <div className="fm-bag-fill" data-done={remaining > 0 ? undefined : ""} style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div className={page ? "fm-bag-lines" : "flex-1 overflow-y-auto scrollbar-hide"}>
              {/* Line items */}
              {cart.length > 0 && (
                <ul data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag line items" className="fm-bag-pad" style={bagLook === "line" ? roomVars(design, booksMap.get(cart[0]?.id) || cart[0]) : undefined}>
                  {cart.map((item, idx) => {
                    const key = item.lineKey || `${item.id}::${item.variantId || ""}`;
                    // Lines of the same edition with different extras share its stock.
                    const siblings = cart.filter((other) => other !== item && other.id === item.id && (other.variantId || "") === (item.variantId || "")).reduce((n, other) => n + other.quantity, 0);
                    const atLimit = typeof item.stockLimit === "number" && item.stockLimit !== 999 && item.quantity + siblings >= item.stockLimit;
                    const giftTo = item.giftCardDetails ? (item.giftCardDetails.recipientName || item.giftCardDetails.recipientEmail || "").trim() : "";
                    return (
                      <li key={key} className="fm-bag-item flex gap-4 py-5" style={bagLook === "band" ? bandVars(productColour(design, booksMap.get(item.id) || item), design) : undefined}>
                        {showNumbers && <span className="fm-bag-num pt-0.5" aria-hidden="true">{pad2(idx + 1)}</span>}
                        {showThumbs && (
                          <div className="fm-bag-thumb">
                            {item.photoUrl && <img src={item.photoUrl} alt="" loading="lazy" decoding="async" className={`w-full h-full object-cover ${grayscaleThumbs ? "grayscale" : ""}`} />}
                          </div>
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex justify-between gap-3 items-start">
                            <h3 className="fm-bag-name max-md:[overflow-wrap:anywhere]">{item.title}</h3>
                            {showLineTotal && (
                              <span className="fm-bag-line" translate="no">
                                {savings?.perCopy.get(item) ? (() => {
                                  const was = formatPrice((item.price + (savings.perCopy.get(item) as number)) * item.quantity);
                                  return <s className="fm-bag-was"><span className="sr-only">{getCopy(design, "cartYouSaveWasAria", { price: was })}</span><span aria-hidden="true">{was}</span></s>;
                                })() : null}
                                {formatPrice(item.price * item.quantity)}
                              </span>
                            )}
                          </div>
                          {/* One holder for the line's small print, so a grid look can place it as one block. */}
                          <div className="fm-bag-metas contents">
                            {item.variantName && <p className="fm-bag-meta">{item.variantName}</p>}
                            {item.repeat && <p className="fm-bag-meta fm-bag-repeat">{everyWords(design, item.repeat)}</p>}
                            {showLineOptions && (item.addOns || []).map((addOn) => (
                              <p key={addOn.id} className="fm-bag-meta fm-bag-addon">
                                {getCopy(design, "cartAddOnLine", { label: addOn.label })}
                                {addOn.text ? <> {getCopy(design, "cartAddOnText", { text: addOn.text })}</> : null}
                              </p>
                            ))}
                            {showLineOptions && item.giftCard && <p className="fm-bag-meta fm-bag-giftcard">{giftTo ? getCopy(design, "cartGiftCardTo", { recipient: giftTo }) : getCopy(design, "cartGiftCardSelf")}</p>}
                            {showLineOptions && item.bundle && (item.bundleCount || 0) > 0 && <p className="fm-bag-meta fm-bag-boxset">{getCopy(design, "cartBoxSetIncludes", { count: item.bundleCount as number })}</p>}
                            {showPreorder && linePreorderNote(item, (k, v) => getCopy(design, k, v)) && <p className="fm-bag-meta fm-bag-preorder">{linePreorderNote(item, (k, v) => getCopy(design, k, v))}</p>}
                            {showUnitPrice && <p className="fm-bag-meta">{item.amount ? `${formatPrice(pricePerUnit(item.amount, item.price))} / ${perLabel(item.amount)}` : getCopy(design, "cartEachLabel", { price: formatPrice(item.price) })}</p>}
                            {savings?.perCopy.get(item) ? <p className="fm-bag-meta fm-bag-saving" translate="no">{getCopy(design, "cartYouSaveLine", { amount: formatPrice((savings.perCopy.get(item) as number) * item.quantity) })}</p> : null}
                          </div>
                          <div className="flex items-center justify-between gap-3 mt-auto pt-2">
                            <div className="fm-bag-qty" data-style={qtyStyle} role="group" aria-label={getCopy(design, "cartQtyAria", { title: item.title })}>
                              <button onClick={() => updateQuantity(key, -1)} disabled={item.quantity <= minSteps(item.amount || null)} aria-label={getCopy(design, "cartDecreaseAria", { title: item.title })} className="fm-bag-qty-btn min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-30 transition-colors"><Minus size={12} /></button>
                              <span className="fm-bag-qty-n" aria-live="polite" aria-atomic="true">{lineAmountText(item) || item.quantity}</span>
                              <button onClick={() => updateQuantity(key, 1)} disabled={atLimit || item.quantity >= MAX_LINE_QUANTITY} aria-label={getCopy(design, "cartIncreaseAria", { title: item.title })} className="fm-bag-qty-btn min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-30 transition-colors"><PlusIcon size={12} /></button>
                            </div>
                            <div className="flex items-center gap-3">
                              {showSaveForLater && canSaveForLater(item) && (
                                <button
                                  type="button"
                                  onClick={() => saveForLater(key, item, idx)}
                                  aria-label={getCopy(design, "cartSaveLaterAria", { title: item.title })}
                                  data-studio-target="style:cartDrawer|copy:Cart"
                                  data-studio-label="Save for later button"
                                  className="fm-bag-remove fm-bag-save fm-bag-meta min-h-[44px] flex items-center justify-center transition-colors"
                                >
                                  {getCopy(design, "cartSaveLater")}
                                </button>
                              )}
                              <button
                                onClick={() => removeWithUndo(key, item, idx)}
                                aria-label={getCopy(design, "cartRemoveAria", { title: item.title })}
                                className="fm-bag-remove fm-bag-meta min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors"
                              >
                                {removeAsIcon ? <Trash2 size={14} aria-hidden="true" /> : getCopy(design, "cartRemoveLabel")}
                              </button>
                            </div>
                          </div>
                          {atLimit && <p className="fm-bag-warn fm-bag-meta" role="status">{getCopy(design, "cartOnlyAvailable", { count: Math.max(0, (item.stockLimit as number) - siblings) })}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {cart.length === 0 && (
                <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Empty bag" className="fm-bag-pad fm-bag-empty py-20 flex flex-col items-center text-center gap-5">
                  {showEmptyIcon && (
                    <div className="fm-bag-empty-icon w-16 h-16 flex items-center justify-center">
                      <ShoppingBag size={24} aria-hidden="true" />
                    </div>
                  )}
                  <h3 className="fm-bag-meta fm-bag-empty-text">{getCopy(design, "cartEmpty")}</h3>
                  {showEmptyButton && (
                    <button onClick={continueShopping} className="fm-bag-cta px-6 min-w-[220px] flex items-center justify-center gap-3">
                      {getCopy(design, "cartContinue")}
                    </button>
                  )}
                </div>
              )}

              {emptyPicks.length > 0 && (
                <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Empty bag suggestions" className="fm-bag-pad fm-bag-rule fm-bag-empty-picks border-t pt-6 pb-8" style={{ "--pick-ratio": pickShape(design) } as any}>
                  <h3 className="fm-bag-meta fm-bag-empty-head mb-4">{getCopy(design, "cartEmptyPicksHeading")}</h3>
                  <ul className="space-y-3">
                    {emptyPicks.map((book: any) => (
                      <li key={book.id} className="fm-bag-upsell flex flex-wrap md:flex-nowrap gap-4 p-4 items-center">
                        <div className="fm-bag-thumb">
                          <img loading="lazy" decoding="async" src={pickPhoto(design, book, 640)} alt="" className={`w-full h-full object-cover ${grayscaleThumbs ? "grayscale" : ""}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="fm-bag-name fm-bag-upsell-name" title={book.title}>
                            <Link to={productHref(bookSlug(book) ?? "")} onClick={() => setIsCartOpen(false)} className="fm-bag-empty-link hover:underline">{breakableTitle(book.title)}</Link>
                          </h4>
                          <p className="fm-bag-meta mt-1 whitespace-nowrap" translate="no">{formatPrice(catalogUnitPrice(book, recommendedChoice(book)))}</p>
                        </div>
                        {suggestionButton(book, getCopy(design, "cartEmptyPicksAdd"), getCopy(design, "cartEmptyPicksAddAria", { title: book.title || "" }))}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {cart.length > 0 && (design.cartDrawerShowShippingPreview ?? true) && <CartShippingPreview cart={cart} design={design} formatPrice={formatPrice} onEstimate={setShippingEstimate} />}
              {cart.length > 0 && design.cartDrawerShowDiscountCode === true && <CartDiscountCode design={design} />}
              {cart.length > 0 && design.cartDrawerShowOrderNote === true && <CartOrderNote design={design} />}

              {/* Complete your collection */}
              {!page && cart.length > 0 && showUpsell && recommendedBook && (
                <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag suggestion" className="fm-bag-pad fm-bag-rule border-t pt-6 pb-8">
                  <p className="fm-bag-meta mb-4">{getCopy(design, "cartUpsellHeading")}</p>
                  <div className="fm-bag-upsell flex flex-wrap md:flex-nowrap gap-4 p-4 items-center">
                    <div className="fm-bag-thumb" style={{ width: "56px" }}>
                      <img loading="lazy" decoding="async" src={pickPhoto(design, recommendedBook)} alt="" className={`w-full h-full object-cover ${grayscaleThumbs ? "grayscale" : ""}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="fm-bag-name fm-bag-upsell-name" title={recommendedBook.title}>{breakableTitle(recommendedBook.title)}</h3>
                      <p className="fm-bag-meta mt-1 whitespace-nowrap" translate="no">{formatPrice(catalogUnitPrice(recommendedBook, recommendedChoice(recommendedBook)))}</p>
                    </div>
                    {suggestionButton(recommendedBook, getCopy(design, "cartUpsellAdd"))}
                  </div>
                </div>
              )}
            </div>

            {/* Summary ledger + checkout */}
            {cart.length > 0 && (
              <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag total & checkout" className="fm-bag-pad fm-bag-summary pt-5 pb-6 space-y-4" style={bagLook === "rows" ? accentPanel(design, design?.bagSummaryColor) : undefined}>
                {review ? <>
                  <div role="status" className="space-y-2">
                    <strong>{getCopy(design, "cartReviewTitle")}</strong>
                    <ul style={{ maxHeight: "24dvh", overflowY: "auto", overflowWrap: "anywhere" }} className="space-y-2">
                      {review.changes.map(({ before, after }, index) => {
                        const title = [before.title, before.variantName].filter(Boolean).join(" · ");
                        const describe = (line: typeof before) => [lineAmountText(line) || line.quantity, formatPrice(line.price * line.quantity)].join(" · ");
                        return <li key={index}>{after
                          ? getCopy(design, "cartReviewLine", { title, before: describe(before), after: describe(after) })
                          : getCopy(design, "cartReviewRemove", { title })}</li>;
                      })}
                    </ul>
                    <strong>{getCopy(design, "cartReviewSubtotal", { amount: formatPrice(review.cart.reduce((sum, line) => sum + line.price * line.quantity, 0)) })}</strong>
                  </div>
                  <button type="button" className="fm-bag-cta w-full" onClick={() => {
                    if (askTerms) agreeTerms(false);
                    setCart(review.cart);
                  }}>{getCopy(design, review.cart.length ? "cartReviewApply" : "cartReviewClear")}</button>
                </> : <>
                {showShipBy && <CartShipBy design={design} />}
                {showSummary && (
                  <div className="fm-bag-ledger space-y-2">
                    <div className="fm-bag-row fm-bag-meta"><span>{getCopy(design, "cartSubtotalLabel")}</span><span translate="no">{formatPrice(cartTotal)}</span></div>
                    <div className="fm-bag-row fm-bag-meta"><span>{getCopy(design, "cartShippingLabel")}</span><span>{shippingEstimate !== null && (design.cartDrawerShowShippingPreview ?? true) ? formatPrice(shippingEstimate) : getCopy(design, "cartShippingValue")}</span></div>
                  </div>
                )}
                {savings && savings.total > 0 && (
                  <div className="fm-bag-row fm-bag-meta fm-bag-saving" data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag sale savings">
                    <span>{getCopy(design, "cartYouSaveLabel")}</span><span translate="no">{formatPrice(savings.total)}</span>
                  </div>
                )}
                {setOffer && (
                  <div className="fm-bag-row fm-bag-meta fm-bag-set" data-studio-target="copy:Pick a set page" data-studio-label="Pick a set in the bag">
                    {setOffer.missing
                      ? <><span>{getCopy(design, "setsBagMore", { count: setOffer.missing, title: setOffer.offer.title })}</span>
                        <Link to={`/sets?set=${encodeURIComponent(setOffer.offer.id)}`} onClick={() => setIsCartOpen(false)} className="underline underline-offset-4">{getCopy(design, "setsBagLink")}</Link></>
                      : <><span>{setOffer.offer.title}</span><span translate="no">−{formatPrice(setOffer.saving)}</span></>}
                  </div>
                )}
                <div className={`fm-bag-row ${showSummary ? "fm-bag-total pt-3" : ""}`}>
                  <span className="fm-bag-meta">{getCopy(design, setOffer?.saving ? "setsBagTotal" : "cartTotalLabel")}</span>
                  <span className="fm-bag-total-n" translate="no">{formatPrice(cartTotal - (setOffer?.saving || 0) + ((design.cartDrawerShowShippingPreview ?? true) ? shippingEstimate || 0 : 0))}</span>
                </div>

                {showTrustBadges && (
                  <ul className="fm-bag-badges fm-bag-meta grid gap-2" style={{ gridTemplateColumns: `repeat(${trustBadges.length}, minmax(0, 1fr))` }}>
                    {trustBadges.map(({ key, Icon, copy }) => (
                      <li key={key} className="flex items-center justify-center gap-1.5 py-2"><Icon size={12} aria-hidden="true" /><span>{getCopy(design, copy)}</span></li>
                    ))}
                  </ul>
                )}

                {askTerms && <CartTermsAgree ref={termsBox} design={design} policies={(settings as any)?.policies} agreed={agreedTerms}
                  showError={termsError} onChange={agreeTerms} onLinkClick={() => setIsCartOpen(false)} />}
                <button onClick={goCheckout} className="fm-bag-cta w-full flex items-center justify-center gap-3">
                  {getCopy(design, "cartCheckoutButton")} {showArrow && <ArrowRight size={16} aria-hidden="true" />}
                </button>
                {design.cartDrawerShowExpress !== false && <ExpressCheckoutBar
                  design={design}
                  stripeEnabled={Boolean((settings as any)?.payments?.stripe?.enabled !== false && !(settings as any)?.payments?.square?.enabled)}
                  hostedSquare={Boolean((settings as any)?.payments?.square?.enabled)}
                  walletSwitches={(settings as any)?.payments?.stripe}
                  items={cart}
                  totalCents={Math.round(cartTotal * 100)}
                  source="cart"
                  onExpressCheckout={() => {
                    if (askTerms && !agreedTerms) {
                      setTermsError(true);
                      return;
                    }
                    setIsCartOpen(false);
                    navigate("/checkout?express=1");
                  }}
                />}
                {showDeliveryNote && <p className="fm-bag-meta text-center" style={{ textTransform: "none", letterSpacing: "0.02em" }}>{getCopy(design, "cartDeliveryNote")}</p>}
                </>}
              </div>
            )}
            {page && showUpsell && pagePicks.length > 0 && (
              <section data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag suggestions" className="fm-bag-picks" style={{ "--pick-ratio": pickShape(design), "--pick-weight": design?.cardTitleWeight || undefined } as any}>
                <h2 className="fm-names-head" style={Number(design?.relatedHeadingSize) > 0 ? { fontSize: "var(--related-head)" } : undefined}>{getCopy(design, "cartPagePicksHeading")}</h2>
                <ul>
                  {pagePicks.map((book: any) => (
                    <li key={book.id}><Link to={productHref(bookSlug(book) ?? "")}>
                      <img loading="lazy" decoding="async" src={pickPhoto(design, book, 640)} alt="" />
                      <span className="fm-bag-pick-line"><span>{book.title}</span><span translate="no">{formatPrice(catalogUnitPrice(book, recommendedChoice(book)))}</span></span>
                      <CardLines design={design} product={book} />
                    </Link></li>
                  ))}
                </ul>
              </section>
            )}
          </>
  );
  if (page) return (
    <div ref={drawerRef} data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Bag page" data-fm-checkout data-bag-look={bagLook || undefined} data-whole={bagLook && design?.catalogImageFit === "contain" ? "" : undefined} className="fm-bag fm-bag-page" data-empty={cart.length ? undefined : ""} style={bagHalf}>
      {inside}
    </div>
  );
  return (
    <>
    {noticeMode && !isCartOpen && (
      <AddedToBagNotice design={design} added={shopper.lastAdded} count={shopper.cartCount}
        onDismiss={() => shopper.dismissAdded?.()} onViewBag={() => setIsCartOpen(true)} formatPrice={formatPrice} />
    )}
    <AnimatePresence>
      {isCartOpen && (
        <>
          <m.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            aria-hidden="true"
            className={`fixed inset-0 z-[60] ${backdropBlur ? "backdrop-blur-sm" : ""}`}
            style={{ backgroundColor: design.cartDrawerBackdropColor || "rgba(0, 0, 0, 0.55)" }}
          />
          <m.div
            ref={drawerRef}
            role="dialog"
            data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Cart drawer"
            aria-modal="true"
            aria-label={getCopy(design, "cartTitle")}
            tabIndex={-1}
            data-fm-store
            data-fm-checkout
            data-bag-full={fullBag ? "" : undefined}
            data-bag-look={bagLook || undefined} data-whole={bagLook && design?.catalogImageFit === "contain" ? "" : undefined}
            data-empty={cart.length ? undefined : ""}
            data-bag-place={place || undefined}
            initial={offstage} animate={{ x: 0, y: 0, opacity: 1 }} exit={offstage}
            transition={{ type: "spring", damping: 28, stiffness: 220 }}
            className={`fm-bag fixed z-[70] flex flex-col ${place ? "" : `top-0 h-[100dvh] w-full ${fromLeft || fullBag ? "left-0" : "right-0"}`}`}
            style={{ ...bagHalf, maxWidth: fullBag || place ? "none" : cartDrawerWidth(design) }}
          >
            {inside}
          </m.div>
        </>
      )}
    </AnimatePresence>
    </>
  );
}
