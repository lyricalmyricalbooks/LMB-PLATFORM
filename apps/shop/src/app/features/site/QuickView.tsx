import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { X } from "lucide-react";
import { useCart, catalogUnitPrice } from "../../CartContext";
import { useCurrency } from "../../CurrencyContext";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { quickAddChoice } from "./buyable";
import { getCopy } from "./storeCopy";
import { placeholderImage } from "./constants";
import { photoSrcSet } from "./photoSources";
import { framingStyle } from "./photoFraming";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { productHref, withVariant } from "../../lib/productHref";
import { OptionPicker, variantBuyable } from "./OptionPicker";
import { findVariant, photosForPicks, picksPossible, productOptions, usesOptionPicker, variantPicks, type OptionPicks } from "../../../shared/productOptions";
import { variantSalePrice } from "./promotions";
import { choiceCss } from "./productPageStyle";
import { comingSoonActive, exampleProductOnly } from "./comingSoon";

/** Plain-text blurb from a book's description (which may hold HTML), cut on a word. */
export function quickViewBlurb(description: unknown, max = 320): string {
  const text = String(description ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40))}…`;
}

/** A product that still needs its full page (add-ons, gift card form, or box-set breakdown). */
export function quickViewNeedsChoice(book: any): boolean {
  return (Array.isArray(book?.addOns) && book.addOns.length > 0)
    || book?.productType === "giftCard"
    || (Array.isArray(book?.bundleItems) && book.bundleItems.length > 0);
}

/**
 * Quick view pop-up on shop & homepage cards: photo switcher, price, blurb, in-modal variant/option picker,
 * and Add to bag. Switched on by Studio › Style › Book cards in the shop grid › Quick view (`showQuickView`).
 */
export function QuickView({ book, design, onClose }: { book: any; design: any; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { addToCart } = useCart();
  const { formatPrice, formatBookPrice } = useCurrency();
  useFocusTrap(ref, true, onClose);
  const slug = book.slug || book.id;
  const needsPage = quickViewNeedsChoice(book);
  const hasOptions = usesOptionPicker(book);
  const variants: any[] = Array.isArray(book?.variants) ? book.variants : [];
  const hasEditions = !hasOptions && variants.length > 1;
  const initialVariant = hasOptions
    ? (variants.find(variantBuyable) || variants[0] || null)
    : variants.length > 0
      ? (variants.find(variantBuyable) || variants[0])
      : null;

  const [selectedVariant, setSelectedVariant] = useState<any>(initialVariant);
  const [optionPicks, setOptionPicks] = useState<OptionPicks>(() =>
    hasOptions ? (variantPicks(initialVariant, productOptions(book)) || {}) : {},
  );
  const [optionError, setOptionError] = useState("");
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    const first = hasOptions
      ? (variants.find(variantBuyable) || variants[0] || null)
      : variants.length > 0
        ? (variants.find(variantBuyable) || variants[0])
        : null;
    setSelectedVariant(first);
    setOptionPicks(hasOptions ? (variantPicks(first, productOptions(book)) || {}) : {});
    setOptionError("");
    setPhotoIdx(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  const pickOption = (name: string, value: string) => {
    const kept = { ...optionPicks, [name]: value };
    const next = picksPossible(book, kept) ? kept : { [name]: value };
    const variant = findVariant(book, next);
    setOptionPicks(next);
    setSelectedVariant(variant);
    setOptionError("");
    // Photos per colour: a new colour shows its own photos from the first (sizes and colours plan step 7).
    setPhotoIdx(0);
  };

  const photos: any[] = Array.isArray(book?.photos) && book.photos.length ? photosForPicks(book, book.photos, hasOptions ? optionPicks : null) : [];
  const photo = photos[photoIdx] || photos[0];
  const blurb = quickViewBlurb(book.description);
  const title = getCopy(design, "quickViewAria", { title: book.title });
  const choice = quickAddChoice(book);
  const activeStock = selectedVariant
    ? Number(selectedVariant.stockLevel ?? selectedVariant.stock ?? 0)
    : Number(book?.stockLevel ?? 999);
  const isExample = exampleProductOnly(book);
  const isComingSoon = comingSoonActive(book);
  const variantInStock = selectedVariant
    ? variantBuyable(selectedVariant)
    : (choice.inStock && activeStock > 0);
  const canBuy = !needsPage && !isComingSoon && !isExample && variantInStock && Number.isFinite(catalogUnitPrice(book, selectedVariant || undefined));
  // A combination's own sale price is what it costs while the product is on sale (step 5's shared rule).
  const variantPrice = selectedVariant ? (variantSalePrice(book, selectedVariant) ?? Number(selectedVariant.price)) : NaN;
  const priceText = selectedVariant && Number.isFinite(variantPrice) && variantPrice > 0
    ? formatPrice(variantPrice)
    : formatBookPrice(book);
  const buttonBg = design?.buttonColor || design?.primaryColor || "var(--accent, #111111)";
  const buttonText = design?.buttonTextColor || "var(--on-accent, #ffffff)";
  const buttonRadius = `${Math.max(0, Math.min(999, Number(design?.buttonRadius ?? 0)))}px`;

  const handleAdd = () => {
    if ((hasOptions || hasEditions) && !selectedVariant) {
      const missing = hasOptions ? productOptions(book).find((o) => !optionPicks[o.name]) : undefined;
      setOptionError(missing ? getCopy(design, "quickViewOptionMissing", { option: missing.name }) : getCopy(design, "pdpEditionMissing"));
      return;
    }
    if (addToCart(book, selectedVariant || choice.variant)) onClose();
    else void import("react-hot-toast").then(({ default: toast }) => toast.error(getCopy(design, "addToBagFailed")));
  };

  const viewer = (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/80"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-studio-target="style:products|copy:Catalog & empty states"
        data-studio-label="Quick view"
        className="fm-quick-view relative w-full max-w-3xl max-h-[90vh] overflow-auto grid md:grid-cols-2"
        style={{
          backgroundColor: design?.backgroundColor || "var(--bg-color, #111111)",
          color: "rgb(var(--fg-rgb, 255, 255, 255))",
          border: "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.25)",
        }}
      >
        {/* Size and colour buttons look as on the product page (Style › Product page › Edition choices). */}
        <style>{choiceCss(design, ".fm-quick-view")}</style>
        <button
          type="button"
          onClick={onClose}
          aria-label={getCopy(design, "quickViewClose")}
          className="absolute top-3 right-3 z-10 w-10 h-10 flex items-center justify-center transition-opacity hover:opacity-75"
          style={{
            backgroundColor: design?.backgroundColor || "var(--bg-color, #111111)",
            color: "rgb(var(--fg-rgb, 255, 255, 255))",
            border: "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.3)",
          }}
        >
          <X size={16} />
        </button>
        <div className="flex flex-col" style={{ backgroundColor: "var(--surface, transparent)" }}>
          <div className="relative aspect-[3/4] md:aspect-auto md:flex-1 md:min-h-[22rem] overflow-hidden">
            <img
              src={photo?.url || placeholderImage(design, book)}
              {...photoSrcSet(photo, "(min-width: 768px) 384px, 90vw")}
              alt={book.title}
              className="absolute inset-0 w-full h-full object-cover"
              style={framingStyle(photo)}
            />
            <PhotoToneDefs photo={photo} />
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 p-3 overflow-x-auto" style={{ borderTop: "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.15)" }}>
              {photos.slice(0, 5).map((ph: any, idx: number) => (
                <button
                  key={ph.id || idx}
                  type="button"
                  onClick={() => setPhotoIdx(idx)}
                  aria-label={getCopy(design, "ariaGoToPhoto", { n: idx + 1 })}
                  aria-current={photoIdx === idx}
                  className="w-12 h-14 shrink-0 overflow-hidden transition-opacity"
                  style={{
                    border: photoIdx === idx
                      ? "2px solid rgb(var(--fg-rgb, 255, 255, 255))"
                      : "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.25)",
                    opacity: photoIdx === idx ? 1 : 0.65,
                  }}
                >
                  <img src={ph.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold tracking-tight leading-tight pr-10" style={{ fontFamily: "var(--heading-font, inherit)" }}>
            {book.title}
          </h2>
          <p translate="no" className="text-base font-semibold" style={{ fontFamily: "var(--body-font, inherit)" }}>{priceText}</p>
          {blurb && <p className="text-sm leading-relaxed" style={{ color: "var(--muted, currentColor)" }}>{blurb}</p>}
          {!needsPage && hasOptions && (
            <OptionPicker design={design} product={book} picks={optionPicks} onPick={pickOption} error={optionError} align="start" />
          )}
          {!needsPage && hasEditions && (
            <div className="flex flex-col gap-2">
              <span className="fm-pdp-meta">{getCopy(design, "bookFormatLabel")}</span>
              <div className="flex flex-wrap gap-2">
                {variants.map((v: any) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => { setSelectedVariant(v); setOptionError(""); }}
                    aria-pressed={selectedVariant?.id === v.id}
                    data-soldout={!variantBuyable(v)}
                    className="fm-pdp-chip"
                  >
                    {v.name}
                  </button>
                ))}
              </div>
              {optionError && <span role="alert" className="fm-pdp-meta" style={{ color: "var(--danger)" }}>{optionError}</span>}
            </div>
          )}
          <div className="mt-auto pt-2 flex flex-col gap-2.5">
            {!needsPage && (canBuy || hasOptions || hasEditions) && (
              <button
                type="button"
                data-autofocus
                disabled={!canBuy}
                onClick={handleAdd}
                className="min-h-[44px] px-5 text-[11px] font-bold tracking-[0.18em] uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
                style={{
                  backgroundColor: buttonBg,
                  color: buttonText,
                  borderRadius: buttonRadius,
                }}
              >
                {canBuy ? getCopy(design, "quickAddButton") : getCopy(design, "soldOutLabel")}
              </button>
            )}
            <Link
              to={`${productHref(slug)}${hasOptions && selectedVariant?.id ? withVariant("", String(selectedVariant.id)) : ""}`}
              onClick={onClose}
              className="min-h-[44px] flex items-center justify-center px-5 text-[11px] font-bold tracking-[0.18em] uppercase transition-opacity hover:opacity-75"
              style={{
                border: "1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.35)",
                borderRadius: buttonRadius,
              }}
            >
              {getCopy(design, needsPage ? "quickAddChoose" : "quickViewDetails")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(<div data-fm-store style={{ display: "contents" }}>{viewer}</div>, document.body);
}
