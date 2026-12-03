import { useState } from "react";
import { BadgePercent, CalendarPlus, Check, Copy, HandCoins, Plus, Receipt, ShoppingBag } from "lucide-react";
import { NEW_DISCOUNT_KEY } from "../searchActions";
import { useShopWords } from "../shopWords";

/**
 * Calm single-row Quick Actions strip on Home (Shopify / Square pattern).
 * Adapts automatically for Product/Bookshops vs Services shops and wraps cleanly at 375px.
 */
export function HomeQuickActions({
  services = false,
  combined = false,
  shopAddress,
  onOpen,
  onOpenSale,
}: {
  services?: boolean;
  combined?: boolean;
  shopAddress?: string;
  onOpen: (tab: string) => void;
  onOpenSale?: () => void;
}) {
  const w = useShopWords();
  const [copied, setCopied] = useState(false);

  const openDiscount = () => {
    try {
      sessionStorage.setItem(NEW_DISCOUNT_KEY, "1");
    } catch {
      /* opens Discounts list directly */
    }
    onOpen("discounts");
  };

  const copyLink = async () => {
    if (!shopAddress) return;
    try {
      await navigator.clipboard.writeText(shopAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      onOpen("design");
    }
  };

  return (
    <section className="rp-home-qa" aria-label="Quick actions" data-home-quick-actions="">
      {services ? (
        <>
          <button type="button" className="rp-qa-pill rp-qa-primary" onClick={() => onOpen("bookings")}>
            <CalendarPlus size={15} aria-hidden />
            <span>New booking</span>
          </button>
          <button type="button" className="rp-qa-pill" onClick={() => onOpen("takePayment")}>
            <HandCoins size={15} aria-hidden />
            <span>Take a payment</span>
          </button>
          <button type="button" className="rp-qa-pill" onClick={openDiscount}>
            <BadgePercent size={15} aria-hidden />
            <span>New discount</span>
          </button>
          {shopAddress && (
            <button type="button" className="rp-qa-pill" onClick={() => void copyLink()}>
              {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              <span>{copied ? "Link copied" : "Copy booking link"}</span>
            </button>
          )}
        </>
      ) : (
        <>
          <button type="button" className="rp-qa-pill rp-qa-primary" onClick={() => onOpen("catalog")}>
            <Plus size={15} aria-hidden />
            <span>{w("Add book")}</span>
          </button>
          <button type="button" className="rp-qa-pill" onClick={() => onOpen("orders")}>
            <ShoppingBag size={15} aria-hidden />
            <span>Create order</span>
          </button>
          <button type="button" className="rp-qa-pill" onClick={openDiscount}>
            <BadgePercent size={15} aria-hidden />
            <span>New discount</span>
          </button>
          {combined && onOpenSale && (
            <button type="button" className="rp-qa-pill" onClick={onOpenSale}>
              <Receipt size={15} aria-hidden />
              <span>Record a sale</span>
            </button>
          )}
          {shopAddress && (
            <button type="button" className="rp-qa-pill" onClick={() => void copyLink()}>
              {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              <span>{copied ? "Link copied" : "Copy shop link"}</span>
            </button>
          )}
        </>
      )}
    </section>
  );
}
