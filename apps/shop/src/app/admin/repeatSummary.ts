import { cleanRepeatOffer, repeatWords } from "../../shared/repeatDeliveries";

/** A product's repeat deliveries in one line: "Every 2 weeks, every month, 10% off", or "Off". */
export function repeatSummary(repeat: unknown): string {
  const offer = cleanRepeatOffer(repeat);
  if (!offer.enabled) return "Off";
  return offer.every.map((e, i) => (i ? repeatWords(e).toLowerCase() : repeatWords(e))).join(", ") + (offer.percentOff ? `, ${offer.percentOff}% off` : "");
}
