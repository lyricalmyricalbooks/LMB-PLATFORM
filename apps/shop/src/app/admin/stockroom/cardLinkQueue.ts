// The pure half of Invoices › Card pay link (invoiceCardPay.ts holds the server calls): reading an invoice's link, and
// noting a link that must stop taking money. Kept apart so the record-changing files can use it without the sign-in code.
type Rec = Record<string, any>;

export type StaleCardLink = { token: string; num: string; why: "changed" | "deleted" | "paid" | "replaced" | "counted" | "off"; at: number; closedAt?: number };

/** The invoice's card link, if it has one this admin made (an old stockroom Stripe link has no token). */
export const cardLinkOf = (inv: Rec | null | undefined): { url: string; token: string } | null =>
  inv?.stripe && typeof inv.stripe.token === "string" && /^[a-f0-9]{32}$/.test(inv.stripe.token) && typeof inv.stripe.url === "string"
    ? { url: inv.stripe.url, token: inv.stripe.token } : null;

/** How else the customer may pay: the owner's own link, e-Transfer address or words, never the card link (which older
 * records also keep as `paymentLink`). */
export const ownPayOf = (inv: Rec | null | undefined): string => {
  const own = String(inv?.paymentLink || "").trim();
  return own && own === String(inv?.stripe?.url || "").trim() ? "" : own;
};
/** Where the invoice is paid by card (also an old stockroom's Stripe link), or "". */
export const cardUrlOf = (inv: Rec | null | undefined): string => (/^https:\/\//i.test(String(inv?.stripe?.url || "")) ? String(inv!.stripe.url).trim() : "");
/** Take the card link off an invoice inside a save, noting it as one to close. */
export function dropCardLink(state: Rec, inv: Rec, why: StaleCardLink["why"], now: number): void {
  queueCardLinkClose(state, inv, why, now);
  inv.paymentLink = ownPayOf(inv);
  delete inv.stripe;
}

export const staleList = (state: Rec): StaleCardLink[] => (Array.isArray(state.cardLinksToClose) ? state.cardLinksToClose : []);

/** Note an invoice's card link as one to close (inside the same change that made it stale). */
export function queueCardLinkClose(state: Rec, inv: Rec | null | undefined, why: StaleCardLink["why"], now: number): void {
  const link = cardLinkOf(inv);
  if (!link || staleList(state).some((l) => l.token === link.token)) return;
  state.cardLinksToClose = [...staleList(state), { token: link.token, num: String(inv?.num || ""), why, at: now }].slice(-100);
}
