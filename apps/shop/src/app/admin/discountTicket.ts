// Admin › Discounts: the words on a discount's ticket: the offer in big letters, who gets it, how often it was used and
// until when. Pure, tested. The one-line version (exports, the editor) is discountDescribe.ts.
import { MONEY_SIGN } from "./moneySign";
import { shopDayLabel, tierSummary } from "./discountDescribe";
import { discountState, today } from "./discountState";

const money = (n: unknown) => { const v = Number(n) || 0; return `${MONEY_SIGN}${Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(2)}`; };
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface DiscountTicket {
  /** "10% off", "Free shipping". */
  offer: string;
  /** "Orders over CA$30, once per customer". */
  who: string;
  /** Times used, and the limit when it has one. */
  used: number;
  limit: number;
  /** "Until Jan 31", "No end date", "Paused", "Ended Nov 1". */
  when: string;
  live: boolean;
}

/** The ticket's colour goes by what the shopper gets: money off mint, free delivery sky, buy-more offers apricot, gifts lilac. */
export function ticketTone(type: unknown): "mint" | "sky" | "apricot" | "lilac" {
  if (type === "freeship") return "sky";
  if (type === "gift") return "lilac";
  return type === "bogo" || type === "set" || type === "tiered" ? "apricot" : "mint";
}

export function discountTicket(d: any, books: any[] = [], now: string = today()): DiscountTicket {
  const titleOf = (id: string) => books.find((b) => b.id === id)?.title as string | undefined;
  const automatic = d.method === "automatic";
  const who: string[] = [];
  let offer = "";
  switch (d.type) {
    case "percentage": offer = `${Number(d.value) || 0}% off`; break;
    case "fixed": offer = `${money(d.value)} off`; break;
    case "freeship": offer = "Free shipping"; break;
    case "bogo": {
      const off = Number(d.getDiscountValue ?? 100);
      offer = `Buy ${d.buyQuantity || 1}, get ${d.getQuantity || 1} ${off >= 100 ? "free" : `${off}% off`}`;
      break;
    }
    case "set": offer = `Any ${d.buyQuantity || 3} for ${money(d.value)}`; break;
    case "tiered": offer = "Spend more, save more"; if (d.tiers?.length) who.push(tierSummary(d.tiers)); break;
    case "gift": offer = "Free gift"; who.push(titleOf(d.giftBookId) || "a book"); break;
    default: offer = "Discount";
  }
  if (d.appliesTo === "categories" && d.selectedCategories?.length) who.push(d.selectedCategories.join(", "));
  else if (d.appliesTo === "tags" && d.selectedTags?.length) who.push(`books tagged ${d.selectedTags.join(" or ")}`);
  else if (d.appliesTo === "products" && d.selectedProducts?.length) who.push(d.selectedProducts.length === 1 ? titleOf(d.selectedProducts[0]) || "1 book" : `${d.selectedProducts.length} books`);
  if (Number(d.minOrderAmount) > 0) who.push(`orders over ${money(d.minOrderAmount)}`);
  if (Number(d.minQuantity) > 0) who.push(`${d.minQuantity} items or more`);
  if (Number(d.maxDiscountAmount) > 0 && d.type !== "freeship" && d.type !== "gift") who.push(`up to ${money(d.maxDiscountAmount)} off`);
  if (!automatic && d.onePerCustomer) who.push("once per customer");
  if (!automatic && (String(d.allowedEmailDomains || "").trim() || String(d.allowedCustomerEmails || "").trim())) who.push("chosen emails only");

  const s = discountState(d, now);
  const day = (date: string) => shopDayLabel(date, date.slice(0, 4) !== now.slice(0, 4));
  const when = s.key === "expired" ? `Ended ${day(d.expiryDate)}`
    : s.key === "exhausted" ? "Used up"
    : s.key === "paused" ? "Paused"
    : s.key === "scheduled" ? `Starts ${day(d.startDate)}`
    : d.expiryDate ? `Until ${day(d.expiryDate)}` : "No end date";
  return { offer, who: who.length ? upper(who.join(", ")) : automatic ? "Every order" : "Anyone with the code", used: Number(d.usageCount) || 0, limit: Number(d.usageLimit) || 0, when, live: s.key === "active" };
}
