// Agreeing to Colophon's terms before the shop opens (legal protection plan, part 3, 8 December 2026). Like Shopify, a
// shop can't open to shoppers until its owner has agreed to the terms in force now and clicked Agree (which also records the promise that they may sell
// what they list and look after their own sales tax, refunds and shipping). The platform keeps the agreement
// (terms/agreeing.js in the platform repo), reached through the billing hub's door with the owner's own sign-in.
//
// Admin-only words (the Studio rule covers shopper-facing words). Plain words: no technical terms.
import { billingCall } from "./platformBilling";
import type { PlatformPlan } from "./platformPlan";
import type { ReadinessItem } from "./launchReadiness";

export type TermsStanding = { current: string; agreed: boolean; agreedAt: string | null; earlier: string | null; promised: boolean; needsAgreement: boolean };

import { AGREE_TERMS_TAB, TERMS_CHECK } from "./termsIds";
export { AGREE_TERMS_TAB, TERMS_AGREED_EVENT, TERMS_CHECK } from "./termsIds";

/** Where the terms are read: the platform's own page, beside the hub (`…/api/shop-billing` → `…/terms/`). */
export function termsPage(hub: string | null | undefined): string {
  const base = typeof hub === "string" ? hub.match(/^https:\/\/[^/\s]+/)?.[0] : null;
  return base ? `${base}/terms/` : "https://lmb-platform-prod.web.app/terms/";
}

/** The standing as the admin may trust it, or null when the answer isn't one. */
export function parseStanding(raw: any): TermsStanding | null {
  if (!raw || typeof raw !== "object" || typeof raw.current !== "string" || !raw.current) return null;
  return {
    current: raw.current,
    agreed: raw.agreed === true,
    agreedAt: typeof raw.agreedAt === "string" ? raw.agreedAt : null,
    earlier: typeof raw.earlier === "string" ? raw.earlier : null,
    promised: raw.promised === true,
    // Anything but a plain "no" asks again: a broken answer never opens the shop without an agreement.
    needsAgreement: raw.needsAgreement !== false,
  };
}

type Plan = Pick<PlatformPlan, "hub" | "shopId"> | null | undefined;

/** Whether the owner still has to agree. Undefined when the shop isn't on a plan (nothing to ask); throws when unreadable. */
export async function readTermsStanding(plan: Plan, call: typeof billingCall = billingCall): Promise<TermsStanding | undefined> {
  if (!plan?.hub || !plan.shopId) return undefined;
  const answer = await call<{ terms?: unknown }>(plan, "terms");
  const standing = parseStanding(answer?.terms);
  if (!standing) throw new Error("The terms couldn't be checked.");
  return standing;
}

/** Records the owner's agreement to `version` with the promise ticked. Resolves to the new standing. */
export async function agreeToTerms(plan: Plan, version: string, call: typeof billingCall = billingCall): Promise<TermsStanding> {
  if (!plan?.hub || !plan.shopId) throw new Error("Your plan's details haven't reached this admin yet. Try again in a minute.");
  const answer = await call<{ terms?: unknown }>(plan, "agree-terms", { version, promise: true });
  const standing = parseStanding(answer?.terms);
  if (!standing) throw new Error("Your agreement couldn't be confirmed. Try again in a minute.");
  return standing;
}

/** Ready to sell's row: a block until the owner agrees (undefined: no plan, no row; null: couldn't be read). */
export function termsCheck(standing: TermsStanding | null | undefined): ReadinessItem | null {
  if (standing === undefined) return null;
  const base = { id: TERMS_CHECK, tab: AGREE_TERMS_TAB, action: "Read and agree" };
  if (standing === null) return { ...base, label: "Colophon's terms couldn't be checked", detail: "Check your connection, then look again. You agree to them once before your shop opens.", status: "warn" };
  if (!standing.needsAgreement) return { ...base, label: "You've agreed to Colophon's terms", detail: "You can read them again any time.", status: "ok", action: "Read the terms" };
  return {
    ...base,
    label: standing.earlier ? "Colophon's terms have changed" : "Agree to Colophon's terms",
    detail: "Before shoppers can buy, confirm you're allowed to sell what you list, and that you look after your own sales tax, refunds and shipping.",
    status: "block",
  };
}
