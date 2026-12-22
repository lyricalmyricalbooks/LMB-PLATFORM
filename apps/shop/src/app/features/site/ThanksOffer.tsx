import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useCurrency } from "../../CurrencyContext";
import { variantSalePrice } from "../../../shared/promotions";
import { addToOrder } from "./addToOrder";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { smallPhotoUrl } from "./photoSources";
import { thanksOfferBook } from "./thanksOfferPick";
import { isPhysicalItem } from "./localFulfillment";

/** The thank-you page's one offer. Nothing is charged here: the second order opens on its own page to be paid. */
export function ThanksOffer({ design, order, books, preview = false }: { design: any; order: any; books: any[]; preview?: boolean }) {
  const { formatPrice, getBookPrice, convertPrice } = useCurrency();
  const [variantId, setVariantId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [declined, setDeclined] = useState(false);
  const book = design?.showThanksOffer === true && !declined ? thanksOfferBook(order, books, preview) : null;
  if (!book) return null;
  const variants: any[] = Array.isArray(book.variants) ? book.variants : [];
  const variant = variants.find((v) => v.id === variantId) || variants[0];
  const price = formatPrice(variant ? convertPrice(variantSalePrice(book, variant) ?? variant.price ?? book.price) : getBookPrice(book));
  const photo = book.photos?.[0];
  const sameParcel = (order.items || []).some(isPhysicalItem);

  const add = async () => {
    if (busy || preview) return;
    setBusy(true);
    setError("");
    const problem = await addToOrder(order, { email: order.customer?.email || "", key: order.trackingKey || "" }, [{ id: book.id, variantId: variant?.id || null, quantity: 1 }]);
    if (problem) {
      setError(getCopy(design, problem));
      setBusy(false);
    }
  };

  return (
    <section {...regionProps("checkoutThanksOffer")} className="fm-track-card p-6 sm:p-8" style={{ borderColor: "var(--accent)" }}>
      <p className="fm-track-mono" style={{ color: "var(--accent)" }}>{getCopy(design, "coOfferTitle")}</p>
      <div className="mt-5 flex flex-col sm:flex-row gap-6 sm:items-start">
        {photo?.url && <img src={smallPhotoUrl(photo)} alt="" loading="lazy" decoding="async" className="w-32 sm:w-40 self-center sm:self-auto shrink-0 h-auto border-2 fm-track-rule" />}
        <div className="flex-1 min-w-0 space-y-4">
          <h3 className="fm-track-display text-3xl sm:text-4xl break-words" style={{ lineHeight: 1.1, marginBottom: 12 }}>{book.title}</h3>
          <p className="text-sm leading-6 text-white/70">{getCopy(design, sameParcel ? "coOfferParcel" : "coOfferNote")}</p>
          {variants.length > 1 && (
            <label className="block space-y-2">
              <span className="fm-track-mono block">{getCopy(design, "trackAddEdition")}</span>
              <select className="fm-track-input" value={variant.id} onChange={(e) => setVariantId(e.target.value)}>
                {variants.map((v) => <option key={v.id} value={v.id}>{v.name || v.id}</option>)}
              </select>
            </label>
          )}
          <div className="flex flex-col items-stretch gap-2 pt-1">
            <button type="button" className="fm-track-btn justify-center" onClick={add} disabled={busy}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {getCopy(design, "coOfferButton", { price })}
            </button>
            <button type="button" className="min-h-11 self-center px-3 text-sm underline underline-offset-4 text-white/70 hover:text-white" onClick={() => setDeclined(true)} disabled={busy}>{getCopy(design, "coOfferNo")}</button>
          </div>
          {error && <p role="alert" className="text-sm fm-danger-text">{error}</p>}
        </div>
      </div>
    </section>
  );
}
