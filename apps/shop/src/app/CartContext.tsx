import { ga4Event, ga4Items } from "./lib/ga4";
import { adItems, adPixelsEvent } from "./lib/adPixels";
import { emitShopSignal } from "./lib/shopSignals";
import { useStudioOverlay } from "./features/site/studioOverlay";
import { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from "react";
import { preorderActive, releaseDateOf } from "./features/site/preorder";
import { comingSoonActive, exampleProductOnly, notForSale } from "./features/site/comingSoon";
import { earlyAccessOf, earlyAccessOpen } from "../shared/launchDay";
import { clearBagNote } from "./features/site/bagNote";
import { addOnSelection, bundleComponents, giftCardDetails, isAddOnFile, isGiftCardProduct, saleActive, variantSalePrice, type AddOnFileRef, type GiftCardDetails } from "./features/site/promotions";
import { smallPhotoUrl } from "./features/site/photoSources";
import { choicePhoto } from "../shared/productOptions";
import { shopCurrency } from "../lib/shopProfile";
import { chosenUnitPrice } from "../shared/payWhatYouWant";
import { minSteps, soldAmount, type SoldAmount } from "../shared/soldByAmount";
import { limitRoom, productLimitOf, sizeLimitOf } from "../shared/orderLimit";
import { unitPrice, type PricedFor } from "../shared/countryPrices";
import { isRepeatEvery, repeatOfferFor, repeatUnitPrice } from "../shared/repeatDeliveries";

/** A paid extra on one copy (signed copy, inscription, gift wrap). Price is per copy, CAD, from the catalog. */
export type CartAddOn = { id: string; label: string; price: number; text?: string; file?: AddOnFileRef };
export type CartGiftCardDetails = GiftCardDetails;
/** What the shopper chose for a line beyond the book and edition. Only ids/texts and the gift form are kept. */
export type CartLineOptions = { addOns?: { id: string; text?: string; file?: AddOnFileRef }[]; giftCardDetails?: Partial<GiftCardDetails>; chosenPrice?: number;
  /** Early access (features/site/earlyAccess.ts): this shopper's pass for a product that isn't out yet. */
  earlyPass?: string;
  /** Repeat deliveries: how often to send it ("2w", "1m"); left out for just this once. */
  repeat?: string;
  /** The page already shows the pick (a Build a box panel): add without opening the bag or a notice. */
  quiet?: boolean };

export type CartChange = { before: CartItem; after?: CartItem };

export interface CartItem {
  id: string;
  variantId?: string;
  variantName?: string;
  title: string;
  /** Per copy: catalog unit price + chosen add-ons (what the server charges). */
  price: number;
  quantity: number;
  photoUrl: string;
  stripePriceId?: string;
  stockLimit?: number;
  /** Limit per order (products round two, step 14): the most of this product, all sizes together, in one order. */
  productLimit?: number;
  /** The most of this size or colour in one order. */
  sizeLimit?: number;
  shippingProfileId?: string;
  /** Display only: the book was on pre-order when last checked (the server decides at checkout). */
  preorder?: boolean;
  releaseDate?: string;
  /** Extras picked for every copy on this line; the server re-prices them from the catalog. */
  addOns?: CartAddOn[];
  /** Gift-card products: who the card is emailed to (blank email = the buyer). */
  giftCardDetails?: CartGiftCardDetails;
  /** Display only: a gift-card product line. */
  giftCard?: boolean;
  /** Display only: a box set, and how many books one set holds. */
  bundle?: boolean;
  bundleCount?: number;
  /** Pay what you want (Digital D2): the amount the buyer chose for one copy; the server checks it again. */
  chosenPrice?: number;
  /** Early access: lets this line past Coming soon until the launch; the server checks it again. */
  earlyPass?: string;
  /** Repeat deliveries (shared/repeatDeliveries.ts): how often this line comes again, at the price in `price`. */
  repeat?: string;
  /** Sold by the metre or the gram: the quantity counts steps of this size, never fewer than the smallest amount. */
  amount?: SoldAmount;
  /** Priced for this country (shared/countryPrices); left out at the shop's own prices. */
  pricedFor?: PricedFor;
  /** Identity of the line (book + edition + add-ons + gift recipient). Derived; see cartLineKey. */
  lineKey?: string;
}

interface CartContextType {
  cart: CartItem[];
  /** false when nothing could be added (sold out, no usable price, or options the catalog refuses). */
  addToCart: (product: any, variant?: any, quantity?: number, options?: CartLineOptions) => boolean;
  /** Pass a line's `lineKey` (preferred), or the legacy (id, variantId) pair, which removes every matching line. */
  removeFromCart: (lineKeyOrId: string, variantId?: string) => void;
  /** `updateQuantity(lineKey, delta)`, or the legacy `updateQuantity(id, variantId, delta)`. */
  updateQuantity: (lineKeyOrId: string, variantIdOrDelta: string | undefined | number, delta?: number) => void;
  clearCart: () => void;
  setCart: (items: CartItem[]) => void;
  cartTotal: number;
  cartCount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  /** The line just added while Studio › Cart drawer › After adding a book = small notice (else null). */
  lastAdded?: AddedLine | null;
  dismissAdded?: () => void;
  /** Set by the bag drawer from the design: "notice" shows the small notice instead of opening the bag. */
  setAddBehaviour?: (mode: AddBehaviour) => void;
}

export type AddBehaviour = "drawer" | "notice";
export type AddedLine = { item: CartItem; quantity: number; at: number };

/**
 * A line's identity: book, edition, add-ons (with their wording or file) and the gift-card recipient.
 * Lines with different inscriptions or recipients are separate lines. Plain lines are `id::variantId`.
 */
export function cartLineKey(line: { id: string; variantId?: string | null; addOns?: { id: string; text?: string; file?: { path: string } }[]; giftCardDetails?: Partial<GiftCardDetails>; repeat?: string }): string {
  // A repeat is a line of its own beside the same thing bought once.
  const base = `${line.id}::${line.variantId || ""}${line.repeat ? `::every-${line.repeat}` : ""}`;
  const addOns = (line.addOns || []).map((a) => [a.id, a.text || a.file?.path || ""]).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  const g = line.giftCardDetails;
  const gift = g ? [g.recipientName || "", g.recipientEmail || "", g.senderName || "", g.message || ""] : null;
  if (!addOns.length && !gift) return base;
  return `${base}::${JSON.stringify({ a: addOns, g: gift })}`;
}

const lineKeyOf = (line: CartItem) => line.lineKey || cartLineKey(line);
const sameEdition = (line: CartItem, id: string, variantId?: string) => line.id === id && (line.variantId || undefined) === (variantId || undefined);
/**
 * The same amount in the shopper's own money: the line was priced for another country, or the day's rate moved under a
 * price the owner set for theirs. The bag follows quietly; "the price changed" would be untrue or no news.
 */
function onlyCountryMoved(line: CartItem, price: number, now: PricedFor | undefined): boolean {
  if (!line.pricedFor && !now) return false;
  if (line.pricedFor?.currency !== now?.currency) return true;
  return Math.abs(line.price * line.pricedFor!.rate - price * now!.rate) < 0.006;
}
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Copies of the same book + edition already on other lines (they share its stock). */
function copiesElsewhere(cart: CartItem[], line: { id: string; variantId?: string }, key: string): number {
  return cart.filter((i) => sameEdition(i, line.id, line.variantId) && lineKeyOf(i) !== key).reduce((sum, i) => sum + i.quantity, 0);
}
/** The line's own stock cap after copies on its sibling lines (999 / undefined = untracked). */
function lineStock(stockLimit: number | undefined, elsewhere: number): number | undefined {
  return typeof stockLimit === "number" && stockLimit !== 999 ? Math.max(0, stockLimit - elsewhere) : stockLimit;
}
/**
 * How many copies a line may hold: its stock after copies on sibling lines, its limit per order after copies of the
 * same product (or size) on other lines, and never above 99.
 */
function lineCap(list: CartItem[], line: CartItem, key: string): number {
  const others = list.filter((i) => lineKeyOf(i) !== key);
  return Math.min(lineQuantityCap(lineStock(line.stockLimit, copiesElsewhere(list, line, key))), limitRoom(others, line));
}
/** This line may be bought before the launch: the shopper has a pass and early access is open now. */
const boughtEarly = (book: any, pass: unknown) => typeof pass === "string" && !!pass && !exampleProductOnly(book) && earlyAccessOpen(book);
const limitsOf = (book: any, variant: any, pass?: string) => {
  const most = [productLimitOf(book), boughtEarly(book, pass) ? earlyAccessOf(book)?.max : 0].filter((n): n is number => !!n);
  const productLimit = most.length ? Math.min(...most) : null;
  const sizeLimit = variant ? sizeLimitOf(variant) : null;
  return { ...(productLimit ? { productLimit } : {}), ...(sizeLimit ? { sizeLimit } : {}) };
};
/** The price of one on this rhythm, or null when the product can't be sent that way (the server checks it again). */
function repeatPrice(book: any, variant: any, listed: number, every: string): number | null {
  const offer = repeatOfferFor(book, variant);
  return offer?.every.includes(every) ? repeatUnitPrice(listed, offer.percentOff) : null;
}
const bundleCountOf = (book: any) => bundleComponents(book).reduce((sum, part) => sum + part.quantity, 0);

const CartContext = createContext<CartContextType | undefined>(undefined);

/**
 * Pure quantity merge: existing line quantity + requested amount, clamped to
 * the stock limit (999 = untracked stock). Exported for tests.
 */
export function nextCartQuantity(existingQty: number, requested: number, stockLimit?: number): number {
  const req = Math.max(1, Math.floor(requested) || 1);
  const next = Math.min(MAX_LINE_QUANTITY, Math.max(0, existingQty) + req);
  return typeof stockLimit === "number" && stockLimit !== 999 ? Math.min(next, stockLimit) : next;
}

/** The server charges at most 99 copies per line (functions/index.js recalculateOrder). */
export const MAX_LINE_QUANTITY = 99;

/** How many copies a shopper may have of a line: stock when it is tracked, never above 99. */
export function lineQuantityCap(stockLimit?: number): number {
  return typeof stockLimit === "number" && stockLimit !== 999 ? Math.min(MAX_LINE_QUANTITY, Math.max(0, stockLimit)) : MAX_LINE_QUANTITY;
}

/**
 * Brings a bag saved earlier in line with the current catalog, the same way the server
 * prices it: current unit price, current stock cap, and books or editions that can no
 * longer be bought removed. `changed` lists what moved so checkout can tell the shopper.
 * Exported for tests.
 */
export function repriceCart(cart: CartItem[], books: any[], changes?: CartChange[]): { cart: CartItem[]; changed: boolean; removed: string[]; repriced: string[] } {
  const byId = new Map((books || []).map((b: any) => [b.id, b]));
  const out: CartItem[] = [];
  const removed: string[] = [];
  const repriced: string[] = [];
  let changed = false;
  const drop = (line: CartItem) => { changes?.push({ before: line }); removed.push(line.title || line.id); changed = true; };
  for (const line of cart) {
    const book = byId.get(line.id);
    const variant = line.variantId ? (book?.variants || []).find((v: any) => v.id === line.variantId) : undefined;
    const listed = book ? catalogUnitPrice(book, variant) : NaN;
    if (!book || (line.variantId && !variant) || !Number.isFinite(listed) || listed < 0) { drop(line); continue; }
    // Pay what you want: the buyer's amount while it still fits; a price raised past it brings the line up to the price.
    const chosen = chosenUnitPrice(book, variant, listed, line.chosenPrice);
    const again = line.repeat ? repeatPrice(book, variant, listed, line.repeat) : null;
    // A rhythm the shop stopped offering can't be bought as is, like a withdrawn extra.
    if (line.repeat && again === null) { drop(line); continue; }
    const base = again ?? chosen ?? listed;
    const giftCard = isGiftCardProduct(book);
    if (giftCard && !(base > 0)) { drop(line); continue; }
    // Extras are re-priced from the catalog; a line whose extra was withdrawn can't be bought as is.
    let picked: { addOns: CartAddOn[]; price: number };
    let gift: CartGiftCardDetails | undefined;
    try {
      picked = addOnSelection(book, line.addOns);
      gift = giftCard ? giftCardDetails(line.giftCardDetails) : undefined;
    } catch {
      drop(line);
      continue;
    }
    const price = unitPrice(base + picked.price, book);
    const tracked = !giftCard && book.trackInventory === true && book.allowBackorder !== true && !(variant?.allowBackorder);
    const stock = Number(variant ? (variant.stockLevel ?? variant.stock) : book.stockLevel);
    const stockLimit = tracked && Number.isFinite(stock) ? Math.max(0, stock) : 999;
    // A book switched back to Coming soon can't be bought until it is out (the server refuses it too).
    const early = boughtEarly(book, line.earlyPass);
    if (stockLimit === 0 || (notForSale(book) && !early)) { drop(line); continue; }
    // Sold by amount: the line follows the product's current step and smallest amount (raised to it when needed).
    const amount = soldAmount(book) || undefined;
    const least = minSteps(amount || null);
    if (lineQuantityCap(stockLimit) < least) { drop(line); continue; }
    const quantity = Math.max(least, Math.min(line.quantity, lineQuantityCap(stockLimit)));
    if (!sameJson(amount, line.amount)) changed = true;
    // Pre-order wording follows the live catalog: a book released since it was added loses it.
    const preorder = preorderActive(book);
    const releaseDate = preorder ? releaseDateOf(book) : "";
    if (!!line.preorder !== preorder || (line.releaseDate || "") !== releaseDate) changed = true;
    const quiet = onlyCountryMoved(line, price, book.pricedFor);
    const moved = Math.abs(price - line.price) > 0.0001;
    if (moved && !quiet) repriced.push(line.title || line.id);
    if (!sameJson(line.pricedFor, book.pricedFor)) changed = true;
    if (moved || quantity !== line.quantity || stockLimit !== line.stockLimit) changed = true;
    const addOns = picked.addOns.length ? picked.addOns : undefined;
    if (!sameJson(addOns, line.addOns?.length ? line.addOns : undefined) || !sameJson(gift, line.giftCardDetails)) changed = true;
    const bundleCount = bundleCountOf(book);
    if (!!line.giftCard !== giftCard || !!line.bundle !== bundleCount > 0 || (line.bundleCount || 0) !== bundleCount) changed = true;
    // A pass is over once everyone can buy.
    if (line.earlyPass && !comingSoonActive(book)) changed = true;
    const limits = limitsOf(book, variant, line.earlyPass);
    if ((line.productLimit || 0) !== (limits.productLimit || 0) || (line.sizeLimit || 0) !== (limits.sizeLimit || 0)) changed = true;
    const next: CartItem = { ...line, price, quantity, stockLimit, preorder, releaseDate };
    delete next.productLimit; delete next.sizeLimit;
    if (!early) delete next.earlyPass;
    Object.assign(next, limits);
    if (again !== null || base === listed) delete next.chosenPrice; else next.chosenPrice = base;
    delete next.addOns; delete next.giftCardDetails; delete next.giftCard; delete next.bundle; delete next.bundleCount; delete next.amount; delete next.pricedFor;
    if (book.pricedFor) next.pricedFor = book.pricedFor;
    if (addOns) next.addOns = addOns;
    if (amount) next.amount = amount;
    if (gift) { next.giftCardDetails = gift; next.giftCard = true; }
    if (bundleCount > 0) { next.bundle = true; next.bundleCount = bundleCount; }
    next.lineKey = cartLineKey(next);
    // A limit per order set since the bag was saved: lines of the same product share it, earlier lines first.
    const allocated = stockLimit === 999 ? 0 : out.reduce((n, previous) =>
      n + (sameEdition(previous, next.id, next.variantId) ? previous.quantity : 0), 0);
    const room = Math.min(next.quantity, limitRoom(out, next), lineQuantityCap(lineStock(stockLimit, allocated)));
    if (room < Math.max(1, least)) { drop(line); continue; }
    if (room !== next.quantity) { next.quantity = room; changed = true; }
    if (next.quantity !== line.quantity || (moved && !quiet) || !sameJson(amount, line.amount)) {
      changes?.push({ before: line, after: next });
    }
    out.push(next);
  }
  return { cart: changed ? out : cart, changed, removed, repriced };
}

/**
 * Validates a cart restored from storage: drops anything that isn't a line with
 * an id, a finite non-negative price and a positive whole quantity, so a stale
 * or tampered `fm_cart` can never put NaN into totals. Exported for tests.
 */
export function sanitizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const line of raw) {
    if (!line || typeof line !== "object") continue;
    const i = line as any;
    const price = Number(i.price);
    const quantity = Math.floor(Number(i.quantity));
    if (typeof i.id !== "string" || !i.id) continue;
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(quantity) || quantity < 1) continue;
    const { addOns: rawAddOns, giftCardDetails: rawGift, lineKey: _key, amount: rawAmount, ...rest } = i;
    const next: CartItem = { ...rest, price, quantity, title: String(i.title ?? ""), photoUrl: String(i.photoUrl ?? "") };
    const amount = soldAmount({ amount: rawAmount });
    if (amount) next.amount = amount;
    if (next.repeat !== undefined && !isRepeatEvery(next.repeat)) delete next.repeat;
    // Extras: only well-formed ones survive (the server re-prices them anyway).
    if (Array.isArray(rawAddOns)) {
      const addOns = rawAddOns
        .filter((a: any) => a && typeof a.id === "string" && a.id && Number.isFinite(Number(a.price)) && Number(a.price) >= 0)
        .slice(0, 6)
        .map((a: any) => ({ id: a.id.slice(0, 60), label: String(a.label ?? "").slice(0, 80), price: Number(a.price), ...(typeof a.text === "string" && a.text ? { text: a.text.slice(0, 300) } : {}), ...(isAddOnFile(a.file) ? { file: a.file } : {}) }));
      if (addOns.length) next.addOns = addOns;
    }
    // A gift-card recipient that no longer validates would send the card to the wrong person: drop the line.
    if (rawGift !== undefined) {
      try { next.giftCardDetails = giftCardDetails(rawGift); } catch { continue; }
    }
    next.lineKey = cartLineKey(next);
    out.push(next);
  }
  return out;
}

/**
 * The unit price the server charges (functions/catalogPrice.js): a variant's own price,
 * else the sale price while the sale is on (promotions.saleActive), else the retail price.
 * NaN when the catalog has no usable price (the server refuses those too).
 * Exported for tests and for checkout cart recovery.
 */
export function catalogUnitPrice(book: any, variant?: any, now: Date = new Date()): number {
  if (variant) {
    const own = variant.price;
    if (own === undefined || own === null || own === "") return NaN;
    // A combination's own sale price while the product's sale is on (sizes and colours plan step 5).
    const sale = variantSalePrice(book, variant, now);
    return sale === null ? Number(own) : sale;
  }
  // Sale price only while the sale is on (positive price, inside its optional dates).
  return saleActive(book, now) ? Number(book.salePrice) : Number(book?.retailPrice);
}

/**
 * A tracked book the shop lets shoppers order past its stock (Books › edit › Inventory ›
 * Allow backorders). Book-level only, like the server's stock check (functions/index.js).
 */
export function backorderable(book: any, _variant?: any): boolean {
  return book?.trackInventory === true && book?.allowBackorder === true;
}

export const CART_KEY = "fm_cart";

function readStoredCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_KEY);
    return saved ? sanitizeCart(JSON.parse(saved)) : [];
  } catch {
    // Storage blocked (private mode) or corrupt JSON: start with an empty bag.
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  // Restored synchronously so the save effect below never writes an empty bag over the saved one.
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  useStudioOverlay("cart", setIsCartOpen);
  // Studio › Style › Cart drawer › After adding a book (default: open the bag).
  const addBehaviour = useRef<AddBehaviour>("drawer");
  const [lastAdded, setLastAdded] = useState<AddedLine | null>(null);

  // Keep other open tabs in step (e.g. the bag emptied after a purchase in another tab).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== CART_KEY) return;
      try { setCart(e.newValue ? sanitizeCart(JSON.parse(e.newValue)) : []); } catch { /* ignore corrupt value */ }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Save to local storage
  useEffect(() => {
    try {
      const next = JSON.stringify(cart);
      if (localStorage.getItem(CART_KEY) !== next) localStorage.setItem(CART_KEY, next);
    } catch {
      // Quota exceeded / storage unavailable: the in-memory cart still works.
    }
  }, [cart]);

  // Emptying a cart that was saved for reminders stops them. Only a cart with its email filled in at checkout has an id.
  const hadItems = useRef(cart.length > 0);
  useEffect(() => {
    if (cart.length) { hadItems.current = true; return; }
    if (!hadItems.current) return;
    hadItems.current = false;
    let saved: string | null = null;
    try { saved = sessionStorage.getItem("fm_checkout_cart_id"); } catch { /* storage blocked */ }
    if (saved) void import("./lib/commerce").then(({ abandonedCartApi }) => abandonedCartApi.empty(saved!));
  }, [cart]);

  const addToCart = (product: any, variant?: any, quantity: number = 1, options?: CartLineOptions): boolean => {
    // Coming soon books and example products are shown, never sold (Books › edit › Inventory › Coming soon).
    // Someone the shop let in early has a pass for one that isn't out yet.
    const early = !!product && boughtEarly(product, options?.earlyPass);
    if (!product || (notForSale(product) && !early)) return false;
    const giftCard = isGiftCardProduct(product);
    // Gift cards have no stock; backorderable lines have no stock cap (same rule as repriceCart and the server).
    const stockLimit = giftCard || backorderable(product, variant) ? undefined : (variant ? (variant.stockLevel ?? variant.stock) : product.stockLevel);
    if (typeof stockLimit === "number" && stockLimit <= 0) return false;
    const listed = catalogUnitPrice(product, variant);
    // A book with no usable price can't be charged; never put a NaN line in the bag.
    if (!Number.isFinite(listed) || listed < 0 || (giftCard && !(listed > 0))) return false;
    // Pay what you want: the amount the buyer typed (the product page checks it first and says why).
    const base = options?.repeat ? repeatPrice(product, variant, listed, options.repeat) : chosenUnitPrice(product, variant, listed, options?.chosenPrice);
    if (base === null) return false;
    let picked: { addOns: CartAddOn[]; price: number };
    let gift: CartGiftCardDetails | undefined;
    try {
      picked = addOnSelection(product, options?.addOns);
      gift = giftCard ? giftCardDetails(options?.giftCardDetails) : undefined;
    } catch {
      return false; // the product page validates first and shows Text & labels wording
    }
    const price = unitPrice(base + picked.price, product);
    const bundleCount = bundleCountOf(product);
    // Sold by amount: never fewer steps than the smallest amount, and only when that much is in stock.
    const amount = soldAmount(product) || undefined;
    const least = minSteps(amount || null);
    if (typeof stockLimit === "number" && stockLimit < least) return false;
    const draft: CartItem = {
      id: product.id,
      variantId: variant?.id,
      variantName: variant?.name,
      title: product.title,
      price,
      quantity: 0,
      photoUrl: (variant && variant.photoUrl) ? variant.photoUrl : smallPhotoUrl(choicePhoto(product, variant)),
      stripePriceId: variant?.stripePriceId || product.stripePriceId || "",
      stockLimit: typeof stockLimit === "number" ? stockLimit : undefined,
      shippingProfileId: product.shippingProfileId || "",
      preorder: preorderActive(product),
      releaseDate: preorderActive(product) ? releaseDateOf(product) : "",
      ...(picked.addOns.length ? { addOns: picked.addOns } : {}),
      ...(gift ? { giftCardDetails: gift, giftCard: true } : {}),
      ...(bundleCount > 0 ? { bundle: true, bundleCount } : {}),
      ...(options?.repeat ? { repeat: options.repeat } : base !== listed ? { chosenPrice: base } : {}),
      ...(amount ? { amount } : {}),
      ...(product.pricedFor ? { pricedFor: product.pricedFor } : {}),
      ...(early ? { earlyPass: options?.earlyPass } : {}),
      ...limitsOf(product, variant, options?.earlyPass),
    };
    const key = cartLineKey(draft);
    draft.lineKey = key;
    // Copies on sibling lines (same edition, other extras) share the stock.
    const cap = (list: CartItem[]) => lineCap(list, draft, key);
    // Already at the most this line can hold: nothing is added, so callers must not say "Added".
    const current = cart.find(i => lineKeyOf(i) === key);
    if ((current?.quantity || 0) >= cap(cart)) return false;

    setCart(prev => {
      const limit = cap(prev);
      const existing = prev.find(i => lineKeyOf(i) === key);
      if (existing) {
        if (existing.quantity >= limit) return prev;
        // Adding again with another amount (pay what you want) keeps the latest amount for every copy.
        const amount = draft.chosenPrice === undefined ? (({ chosenPrice: _c, ...rest }) => rest)(existing) : { ...existing, chosenPrice: draft.chosenPrice };
        return prev.map(i => i === existing ? { ...amount, price: draft.price, pricedFor: draft.pricedFor, lineKey: key, quantity: nextCartQuantity(existing.quantity, quantity, limit) } : i);
      }
      if (limit < least) return prev;
      return [...prev, { ...draft, quantity: Math.max(least, nextCartQuantity(0, quantity, limit)) }];
    });
    // An open bag stays the place the shopper sees the change (e.g. its own suggestion card).
    // A quiet add (Build a box) shows the pick in the section itself, so the bag stays shut.
    if (!options?.quiet) {
      if (addBehaviour.current === "notice" && !isCartOpen) setLastAdded({ item: { ...draft, quantity }, quantity, at: Date.now() });
      else setIsCartOpen(true);
    }
    ga4Event("add_to_cart", { currency: shopCurrency(), value: Math.round(price * quantity * 100) / 100, items: ga4Items([{ ...draft, quantity }]) });
    void adPixelsEvent("add", { items: adItems([{ ...draft, quantity }]), value: price * quantity, currency: shopCurrency() });
    emitShopSignal("bookAdd", product.id);
    return true;
  };

  const removeFromCart = (lineKeyOrId: string, variantId?: string) => {
    setCart(prev => {
      const byKey = variantId === undefined && prev.some(i => lineKeyOf(i) === lineKeyOrId);
      return prev.filter(i => (byKey ? lineKeyOf(i) !== lineKeyOrId : !sameEdition(i, lineKeyOrId, variantId)));
    });
  };

  const updateQuantity = (lineKeyOrId: string, variantIdOrDelta: string | undefined | number, maybeDelta?: number) => {
    const byKey = typeof variantIdOrDelta === "number";
    const delta = byKey ? (variantIdOrDelta as number) : Number(maybeDelta) || 0;
    setCart(prev => prev.map(i => {
      const match = byKey ? lineKeyOf(i) === lineKeyOrId : sameEdition(i, lineKeyOrId, variantIdOrDelta as string | undefined);
      if (!match) return i;
      const key = lineKeyOf(i);
      const cap = Math.max(1, lineCap(prev, i, key));
      return { ...i, quantity: Math.min(Math.max(minSteps(i.amount || null), i.quantity + delta), cap) };
    }));
  };

  // A finished order also forgets the bag's order note (Style › Cart drawer › Order note box).
  const clearCart = () => { setCart([]); clearBagNote(); };

  // ⚡ Bolt: Cache derived calculations using `useMemo`
  // Measured impact: prevents O(N) recalculations on provider renders caused by unrelated state changes (like `isCartOpen`)
  const cartTotal = useMemo(() => cart.reduce((acc, item) => acc + (item.price * item.quantity), 0), [cart]);
  // A length of fabric is one thing in the bag, however many 10 cm steps it counts.
  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + (item.amount ? 1 : item.quantity), 0), [cart]);
  // Every line carries its key (lines set by checkout or older saved bags may not have one yet).
  const keyedCart = useMemo(() => (cart.every(i => i.lineKey === cartLineKey(i)) ? cart : cart.map(i => ({ ...i, lineKey: cartLineKey(i) }))), [cart]);

  return (
    <CartContext.Provider value={{ 
      cart: keyedCart, addToCart, removeFromCart, updateQuantity, clearCart, setCart,
      cartTotal, cartCount, isCartOpen, setIsCartOpen,
      lastAdded, dismissAdded: () => setLastAdded(null),
      setAddBehaviour: (mode: AddBehaviour) => { addBehaviour.current = mode; if (mode === "drawer") setLastAdded(null); },
    }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
};
