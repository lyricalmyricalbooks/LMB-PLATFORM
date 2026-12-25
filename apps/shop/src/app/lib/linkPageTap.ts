// The link page's visits and taps (features/site/LinkPage.tsx), told to the shop as plain counts with nothing about the
// person (functions/linkPageStats.js). What was tapped is remembered in memory only, so a booking or a ticket bought in the
// same visit can say which card it came from; an order says so only when the shopper allowed statistics (visitSource.ts).
import { linkPlace, linkTap, type LinkPlace } from "../../shared/linkPage";
import { consentAllows } from "./consent";
import { functionFetch } from "./functionsBase";
import { referralSourceOf } from "./referralSource";
import { recordLinkTap } from "./visitSource";

let tap: { card: string; place: LinkPlace } | null = null;
let place: LinkPlace | null = null;
let seen = false;

const tell = (body: object) => {
  // `keepalive`: the page may already be leaving for another website.
  void functionFetch("validateDiscountCode", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "linkPageHit", ...body }) }).catch(() => {});
};

/** Where this visit came from: the address says so, else the site that sent them. */
export function visitPlace(href = window.location.href, referrer = document.referrer): LinkPlace {
  const url = new URL(href), q = url.searchParams;
  return linkPlace(q.get("from") || q.get("utm_source") || q.get("ref") || (referrer && referralSourceOf(referrer, url.hostname)) || (q.get("ttclid") ? "tiktok" : q.get("fbclid") ? "facebook" : ""));
}

/** One visit, however often they come back to the page from the shop. Nothing is kept on their device. */
export function countLinkVisit(): void {
  if (seen) return;
  seen = true;
  place ??= visitPlace();
  tell({ kind: "visit", place });
}

export function countLinkTap(card: string): void {
  place ??= visitPlace();
  tap = { card, place };
  tell({ kind: "tap", card });
  if (consentAllows("analytics")) recordLinkTap(card, place);
}

/** For a booking or a ticket order: the card that led here in this visit, if one did. */
export const tappedLink = (): { linkTap: { card: string; place: LinkPlace } } | Record<string, never> => (linkTap(tap) ? { linkTap: tap! } : {});
