import { createContext, useContext } from "react";
import { ChevronRight, Package } from "lucide-react";
import { useShopWords } from "../shopWords";

export type ClickedProduct = { id: string; title: string; photo: string; sample?: boolean };
/** The product that was clicked on the page (or that the product page shows), and the way to its own page in the admin. */
export const ClickedProductContext = createContext<{ product: ClickedProduct | null; open: (p: ClickedProduct) => void }>({ product: null, open: () => {} });

/** The product a click on the page meant: the card's own, or the one the page is about. A starter's sample isn't one of the shop's. */
export function clickedProduct(books: any[], ref: { id?: string | null; slug?: string | null }): ClickedProduct | null {
  const book = books.find(b => (ref.id && b?.id === ref.id) || (ref.slug && (b?.slug === ref.slug || b?.id === ref.slug)));
  if (book?.id) {
    const photo = [book.coverImage, book.image, ...(Array.isArray(book.photos) ? book.photos : []), ...(Array.isArray(book.images) ? book.images : [])]
      .map(v => (typeof v === "string" ? v : v?.url || v?.src)).find(v => typeof v === "string" && v);
    return { id: String(book.id), title: String(book.title || ""), photo: photo || "" };
  }
  return ref.id && /^starter-sample-/.test(ref.id) ? { id: ref.id, title: "", photo: "", sample: true } : null;
}

/**
 * A product's name, price, photos and description belong to the product, not to the page, so its panel here has no box
 * for them. One row says so and goes there: before, clicking a price to change it was a dead end.
 */
export function StudioProductRow() {
  const { product, open } = useContext(ClickedProductContext), w = useShopWords();
  if (!product) return null;
  return <button type="button" className="studio-product-row" data-studio-product={product.sample ? "sample" : product.id} onClick={() => open(product)}>
    {product.photo ? <img src={product.photo} alt="" /> : <span className="studio-piece-icon"><Package size={18} aria-hidden="true" /></span>}
    <span><strong>{product.sample ? w("This is a sample book") : product.title || w("This book")}</strong>
      <small>{product.sample ? w("Add your own books") : "Name, price and photos"}</small></span>
    <ChevronRight size={16} aria-hidden="true" />
  </button>;
}
