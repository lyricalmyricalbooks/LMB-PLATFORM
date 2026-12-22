import { useEffect, useRef, useState } from "react";
import { payLaterAmount } from "./payLater";

/** Light or dark type, read from the text around the line, so Stripe's words match the look. */
function darkPage(el: HTMLElement): boolean {
  const [r = 0, g = 0, b = 0] = (getComputedStyle(el).color.match(/\d+(\.\d+)?/g) || []).map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 140;
}

export function PayLaterLine({ publishableKey, stripeAccount, price, currency }: { publishableKey: string; stripeAccount?: string; price: number; currency: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const ask = payLaterAmount(price, currency);
  const amount = ask?.amount;
  const code = ask?.currency;

  useEffect(() => {
    const el = host.current;
    if (!el || !publishableKey || !amount || !code) return;
    let cancelled = false;
    let element: any = null;
    // Stripe draws nothing when no plan applies: the frame appears only once it has something to show.
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => setShown(el.offsetHeight > 12));
    watch?.observe(el);
    (async () => {
      try {
        // "pure": Stripe's script is fetched only when this line is on the page.
        const { loadStripe } = await import("@stripe/stripe-js/pure");
        const stripe = await loadStripe(publishableKey, stripeAccount ? { stripeAccount } : undefined);
        if (cancelled || !stripe) return;
        const text = getComputedStyle(el).color;
        const dark = darkPage(el);
        const elements = stripe.elements({ appearance: { theme: dark ? "night" : "stripe", variables: { colorText: text, fontSizeBase: "14px" } } });
        element = (elements as any).create("paymentMethodMessaging", { amount, currency: code });
        element.mount(el);
      } catch {
        // Blocked or unreachable: the page simply has no instalment line.
      }
    })();
    return () => {
      cancelled = true;
      watch?.disconnect();
      element?.destroy();
      setShown(false);
    };
  }, [publishableKey, stripeAccount, amount, code]);

  if (!publishableKey || !ask) return null;
  return (
    <div data-studio-target="style:productCard" data-studio-label="Pay-over-time line" className="w-full"
      style={shown ? { border: "1px solid color-mix(in srgb, currentColor 18%, transparent)", borderRadius: "var(--radius, 8px)", padding: "12px 14px" } : undefined}>
      <div ref={host} />
    </div>
  );
}
