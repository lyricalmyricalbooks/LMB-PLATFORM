import { Zap } from "lucide-react";
import { canExpressCheckout, type ExpressCheckoutSource } from "../features/site/expressCheckout";
import { getCopy } from "../features/site/storeCopy";
import type { WalletSwitches } from "../features/site/walletChoice";

export type ExpressCheckoutBarProps = {
  design: any;
  stripeEnabled: boolean;
  hostedSquare?: boolean;
  walletSwitches?: WalletSwitches;
  items: any[];
  totalCents: number;
  source: ExpressCheckoutSource;
  busy?: boolean;
  hasMissingRequiredAddOn?: boolean;
  onExpressCheckout: () => void;
  className?: string;
};

export function ExpressCheckoutBar({
  design,
  stripeEnabled,
  hostedSquare,
  walletSwitches,
  items,
  totalCents,
  source,
  busy = false,
  hasMissingRequiredAddOn = false,
  onExpressCheckout,
  className = "",
}: ExpressCheckoutBarProps) {
  const status = canExpressCheckout({
    stripeEnabled,
    hostedSquare,
    hasItems: Array.isArray(items) && items.length > 0,
    totalCents,
    hasMissingRequiredAddOn,
    walletSwitches,
  });

  if (!status.eligible) return null;

  const label = getCopy(design, source === "pdp" ? "expressCheckoutBuyNow" : "expressCheckoutLabel");

  return (
    <div
      data-testid="express-checkout-bar"
      data-express-source={source}
      aria-label={getCopy(design, "expressCheckoutLabel")}
      className={`w-full ${className}`.trim()}
    >
      <button
        type="button"
        disabled={busy}
        onClick={onExpressCheckout}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold tracking-wider uppercase transition-opacity disabled:opacity-50"
        style={{
          backgroundColor: "var(--btn-bg, #ffffff)",
          color: "var(--btn-text, #100f0d)",
          border: "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.16)",
        }}
      >
        <Zap size={14} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {source === "checkout" && (
        <p
          className="text-center text-[11px] opacity-60 mt-2 uppercase tracking-widest"
          data-testid="express-checkout-divider"
        >
          {getCopy(design, "expressCheckoutDivider")}
        </p>
      )}
    </div>
  );
}
