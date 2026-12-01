// No made-up promises (plan "Starters on a real shop", part 2, 1 December 2026). A starter's banner lines belong to its
// made-up sample brand: "Free shipping over $150", "Order by 8 pm for the next morning". A real shop never goes live
// promising terms it doesn't offer, so:
// - when a real shop picks a starter, a free-shipping line keeps its words but takes its amount from the shop's own
//   shipping settings (`{freeShippingOver}`), and any other line with an amount, a time, a delivery day or a delivery area is left out
//   (`generalBannerText`);
// - the storefront fills `{freeShippingOver}` from the shop's shipping rules, and leaves the line out when the shop has
//   no free-shipping rule (`fillBannerText`). An owner can write the token in any banner line too.

/** Written in a banner line, the amount above which every shipping option is free (Shipping settings). */
export const FREE_SHIPPING_TOKEN = "{freeShippingOver}";

const MONEY = /(?:[$€£]|CA\$|US\$)\s?\d/i;
const CLOCK = /\b\d{1,2}(?::\d{2})?\s?(?:[–-]\s?\d{1,2}(?::\d{2})?\s?)?(?:am|pm)\b/i;
const DAYS = /\b(?:tomorrow|tonight|next[- ](?:day|morning|week)|same[- ]day|overnight|within\s+\w+\s+(?:working\s+|business\s+)?(?:days?|hours?)|in\s+\d+\s+(?:hours?|days?)|\d+\s?[–-]\s?\d+\s+(?:working\s+|business\s+)?days?)\b/i;
const AREA = /\b(?:deliver(?:ing|s|y)?\s+(?:to|across|within|anywhere|in)|we\s+deliver)\b/i;
const FREE_LINE = /\bfree\s+(shipping|delivery)\b[^$€£\d]*?(?:over|above|from|on\s+(?:orders|boxes|baskets)\s+over)\s*(?:[$€£]|CA\$|US\$)\s?\d[\d.,]*/i;

/** True when a line promises an amount, a time, a delivery day or a delivery area the shop may not offer. */
export function isPromise(line: string): boolean {
  const text = String(line || "");
  return MONEY.test(text) || CLOCK.test(text) || DAYS.test(text) || AREA.test(text);
}

/**
 * One banner line as a real shop gets it: a free-shipping line becomes "Free shipping over {freeShippingOver}" (its own
 * word, shipping or delivery, kept), any other promise is left out (null), and every other line stays as written.
 */
export function generalBannerLine(line: string): string | null {
  const text = String(line || "").trim();
  if (!text) return null;
  const free = text.match(FREE_LINE);
  if (free) {
    const word = free[1].toLowerCase();
    return isPromise(text.replace(free[0], "")) ? null : `Free ${word} over ${FREE_SHIPPING_TOKEN}`;
  }
  return isPromise(text) ? null : text;
}

const splitLines = (text: string, separator?: string) =>
  separator && separator.trim() ? String(text || "").split(separator) : [String(text || "")];

/** A whole banner (lines split at `separator`) as a real shop gets it; "" when every line was a promise. */
export function generalBannerText(text: string, separator?: string): string {
  const sep = separator && separator.trim() ? separator.trim() : "";
  const lines = splitLines(text, sep).map(generalBannerLine).filter((line): line is string => !!line);
  return lines.join(sep ? `  ${sep}  ` : "");
}

/**
 * The banner as shoppers read it: `{freeShippingOver}` becomes the shop's amount (already formatted), and a line asking
 * for an amount the shop doesn't have is left out. "" when nothing is left.
 */
export function fillBannerText(text: string, separator: string | undefined, freeShippingOver: string | null | undefined): string {
  const raw = String(text || "");
  if (!raw.includes(FREE_SHIPPING_TOKEN)) return raw;
  const sep = separator && separator.trim() ? separator.trim() : "";
  const lines = splitLines(raw, sep).map((line) => line.trim()).filter(Boolean)
    .filter((line) => !line.includes(FREE_SHIPPING_TOKEN) || !!freeShippingOver)
    .map((line) => line.split(FREE_SHIPPING_TOKEN).join(freeShippingOver || ""));
  return lines.join(sep ? `  ${sep}  ` : "");
}
