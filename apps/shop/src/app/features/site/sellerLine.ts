// Who sells (legal protection plan, part 2, 8 December 2026): every shop names itself as the seller in its footer and at
// checkout, so shoppers know who they buy from and that the platform isn't part of the sale. Pure. The legal name is
// Settings › Your shop › Legal business name; a shop without one sells under its shop name.

import { getCopy } from "./storeCopy";

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The business that sells: the legal name, else the shop name, else the site name passed in. */
export function sellerName(settings: any, siteName = ""): string {
  return clean(settings?.info?.legalName) || clean(settings?.info?.name) || clean(siteName);
}

/** Where the seller is, for the footer: "Toronto, Ontario" (town and province or state), or "". */
export function sellerPlace(settings: any): string {
  const loc = settings?.location || {};
  return [clean(loc.city), clean(loc.state)].filter(Boolean).join(", ");
}

/** "Moth Press Inc., Toronto, Ontario": the name and the place together, for the footer's seller line. */
export function sellerWithPlace(settings: any, siteName = ""): string {
  return [sellerName(settings, siteName), sellerPlace(settings)].filter(Boolean).join(", ");
}

/**
 * The seller words (Text & labels key `footerSoldBy` or `coSoldBy`) with {seller} filled in. The line says who sells, so a
 * blank override falls back to the starting words rather than hiding it.
 */
export function soldByWords(design: any, key: "footerSoldBy" | "coSoldBy", seller: string): string {
  if (!seller) return "";
  const raw = getCopy(design, key, { seller });
  const words = raw.trim() ? raw : getCopy({ language: design?.language, __shopperLang: design?.__shopperLang }, key, { seller });
  // "Moth Press Inc." at the end of a sentence keeps one full stop, not two.
  return /[.!?]$/.test(seller) ? words.split(`${seller}.`).join(seller) : words;
}
