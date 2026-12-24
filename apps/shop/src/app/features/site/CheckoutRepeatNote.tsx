// What a repeat delivery charges after today, said by the card form before the shopper pays. One line per rhythm.
import { everyWith } from "./extras/pdp-repeat/repeatSay";

type Copy = (key: string, vars?: Record<string, string | number>) => string;

export function CheckoutRepeatNote({ c, cart, formatPrice }: { c: Copy; cart: { repeat?: string; price: number; quantity: number }[]; formatPrice: (n: number) => string }) {
  const sums = new Map<string, number>();
  for (const line of cart) if (line.repeat) sums.set(line.repeat, (sums.get(line.repeat) || 0) + line.price * line.quantity);
  return (
    <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Repeat delivery note" className="text-sm leading-6">
      {[...sums].map(([every, price]) => <p key={every} className="fm-co-note">{c("coRepeatNote", { price: formatPrice(price), every: everyWith(c, every).toLowerCase() })}</p>)}
    </div>
  );
}
