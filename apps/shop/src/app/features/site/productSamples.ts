// What a product looks like when it is sold out, on sale, new, nearly gone, a pre-order or not out yet (24 December 2026).
// While an owner styles one of those in the designer, the page shows it on one of their own products, so the styling can be
// seen in a shop where nothing is sold out today. Only the page inside the designer ever loads this file
// (previewSample.ts); nothing here is saved, and no product changes. Pure.
import { displayPrice } from "./displayPrice";
import { shopDate } from "./preorder";
import { isBookKind, productKind } from "../../../shared/productOptions";

export const PRODUCT_SAMPLES = ["soldOut", "sale", "preorder", "soon", "lowStock", "choiceGone", "choices", "addOns", "giftCard", "boxSet", "tags", "emptyBag"] as const;
export type ProductSample = (typeof PRODUCT_SAMPLES)[number];
export const isProductSample = (v: unknown): v is ProductSample => (PRODUCT_SAMPLES as readonly unknown[]).includes(v);

const DAY = 86_400_000;
/** In stock, at its usual price, for sale to everyone: the state a sample starts from. */
const plain = (book: any) => ({ ...book, isExample: false, comingSoon: false, launchAt: "", preorder: false, isOnSale: false, onBackorder: false });
const withStock = (book: any, stockLevel: number) => ({ ...plain(book), stockLevel,
  ...(Array.isArray(book.variants) ? { variants: book.variants.map((v: any) => ({ ...v, stockLevel, onBackorder: false })) } : {}) });

/** What each tag needs, on a product in its usual state. */
type Tag = (book: any, now: number) => Record<string, any>;
const onSale: Tag = (b, now) => {
  const price = displayPrice(b) || 40;
  // A product sold in sizes shows no sale of its own, so the example is sold in one.
  return { variants: [], options: [], retailPrice: Math.round(price * 1.25 * 100) / 100, salePrice: price, isOnSale: true, priceHistory: undefined, saleStartsAt: "", saleEndsAt: shopDate(new Date(now + DAY)) };
};
const CARD_TAGS: Tag[] = [onSale, (_b, now) => ({ createdAt: new Date(now).toISOString() }), () => ({ stockLevel: 1 }), () => ({ preorder: true, publishDate: "" })];
const wearing = (book: any, tags: Tag[], now: number) => Object.assign(withStock({ ...book, createdAt: "" }, 20), ...tags.map(t => t(book, now)));

/** Made-up choices for a product that has none, the last one sold out. */
function withChoices(book: any): any {
  const price = displayPrice(book) || 40, books = isBookKind(productKind(book));
  const options = books ? [{ name: "Format", values: ["Paperback", "Hardcover", "Signed copy"] }] : [{ name: "Colour", values: ["Black", "White", "Green"] }, { name: "Size", values: ["Small", "Medium", "Large"] }];
  const all = options.reduce<Record<string, string>[]>((made, o) => made.flatMap(m => o.values.map(v => ({ ...m, [o.name]: v }))), [{}]);
  const last = options[options.length - 1];
  return { ...plain(book), options, variants: all.map((picks, i) => ({ id: `sample-${i}`, name: Object.values(picks).join(" / "), price, options: picks, stockLevel: picks[last.name] === last.values[last.values.length - 1] ? 0 : 20 })) };
}

/** One product as it would look. `books`: the shop's others, for a set made of some of them. */
export function sampleProduct(book: any, sample: ProductSample, now = Date.now(), books: any[] = []): any {
  if (!book) return book;
  switch (sample) {
    // Not a product at all: the bag itself is drawn empty (components/CartDrawer.tsx).
    case "emptyBag": return book;
    case "soldOut": return withStock(book, 0);
    case "sale": case "tags": return wearing(book, [onSale], now);
    case "lowStock": return withStock(book, 1);
    case "preorder": return { ...withStock(book, 20), preorder: true, publishDate: shopDate(new Date(now + 2 * DAY)) };
    case "soon": return { ...withStock(book, 20), comingSoon: true, launchAt: new Date(now + 2 * DAY + 5 * 3_600_000).toISOString() };
    case "choices": return withChoices(book);
    case "addOns": return { ...withStock(book, 20), productType: "", bundleItems: [], addOns: [{ id: "sample-1", label: "Gift wrap", price: 5, kind: "option" }, { id: "sample-2", label: "A note inside", price: 0, kind: "text" }] };
    case "giftCard": return { ...withStock(book, 20), bundleItems: [], productType: "giftCard" };
    case "boxSet": return { ...withStock(book, 20), productType: "", bundleItems: books.filter(b => b?.id && b.id !== book.id).slice(0, 3).map(b => ({ bookId: b.id, quantity: 1 })) };
    case "choiceGone": {
      const all = Array.isArray(book.variants) ? book.variants : [];
      if (all.length < 2) return book;
      // The last choice is gone: with sizes and colours, everything in the last value of the last option.
      const last = all[all.length - 1], names = Object.keys(last?.options || {}), name = names[names.length - 1];
      const gone = (v: any) => (name ? v?.options?.[name] === last.options[name] : v === last);
      return { ...plain(book), variants: all.map((v: any) => (gone(v) ? { ...v, stockLevel: 0, onBackorder: false } : { ...v, stockLevel: Math.max(Number(v.stockLevel ?? v.stock) || 0, 20) })) };
    }
  }
}

/** The shop's cards: the first one shows the sample; tags each get a card of their own (sale, new, nearly gone, pre-order),
 *  and share cards in a shop with fewer than four products. */
export function sampleCards<T>(items: T[], sample: ProductSample, now = Date.now()): T[] {
  if (sample === "tags") return items.map((b, i) => (i < CARD_TAGS.length ? wearing(b, CARD_TAGS.filter((_, t) => t % items.length === i), now) : b));
  return items.map((b, i) => (i ? b : sampleProduct(b, sample, now)));
}
