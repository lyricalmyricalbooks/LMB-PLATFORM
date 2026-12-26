// The designer only: checkout as a shopper sees it when something is wrong (a card that didn't go through, a box left
// empty, an empty bag). Each is named in the preview's address (`/checkout?state=…`) by "empty", "missing" or the word it
// says. Nothing is asked, priced or charged for it, and checkout reads it only inside a preview (inEditorPreview).
import { DETAIL_COPY, type DetailField } from "./checkoutDetails";
import { holdWarnings } from "./holdLimits";

export type CheckoutTrouble = {
  empty?: boolean;
  /** The message above Pay. */
  notice?: { tone: "error" | "info"; text: string };
  fields?: Partial<Record<DetailField, string>>;
  /** Under the discount box, opened. */
  code?: string;
  holds?: ReturnType<typeof holdWarnings>;
};

const INFO = ["coBagUpdated", "coPaymentCanceled", "coPaymentNotFinished", "coGiftCardCovers", "coMemberPriceOn", "coMemberPriceFree"];
/** Messages said as they are. */
const SAID = [...INFO, "coCardPaymentError", "coCardValidationError", "coStripeLoadError", "coPaypalCaptureError", "coErrPaypalToken", "coBelowMinimum", "coServerRefused",
  "coTotalChanged", "coCatalogFailed", "coCatalogLoading", "coErrTerms", "coErrDigitalConsent", "coErrPickupBillingFields", "coGiftCardRejected", "coDiscountRejected", "coCheckoutFailed"];
/** Reasons, said inside "We couldn't complete checkout". */
const REASONS = ["coStripeError", "coPaypalError", "coErrPaypalUrl", "coErrNoCheckoutUrl", "coManualOrderError", "coFreeOrderError", "coEarlyEmail", "coEarlyLimit", "coEarlyGone", "coHoldLimit", "coStoreClosed", "coDigitalCountry"];
const CODE = /^co(DiscountInvalid|DiscountExpired|DiscountUnavailable|Err(MinItems|MinOrder|MinSpend|NeedEmail|VipEmails|EmailDomains|Categories|Products|Bogo|Tiered))$/;
const TOGETHER: [DetailField, string][] = [["email", DETAIL_COPY.emailMissing], ["name", DETAIL_COPY.name], ["street", DETAIL_COPY.street], ["city", DETAIL_COPY.city], ["state", DETAIL_COPY.state], ["zip", DETAIL_COPY.zip]];
/** One box's own words, shown at that box alone. */
const ALONE: Record<string, DetailField> = { ...Object.fromEntries(TOGETHER.map(([field, word]) => [word, field])), [DETAIL_COPY.emailFormat]: "email", [DETAIL_COPY.country]: "country", [DETAIL_COPY.stateDigital]: "state" };
/** The line above Pay that goes with empty boxes: the same page as "missing", turned to that line. */
export const FIELDS_LINE = "coErrShippingFields";
const HOLDS = ["coHoldWarning", "coHoldWarningUnits"];

/** Which of these pages a word or part is on, or nothing when it is on checkout's own form. */
export function troubleOf(key: string): string | undefined {
  if (/^(coEmpty|checkoutEmpty)/.test(key)) return "empty";
  if (/^checkoutHoldWarning/.test(key)) return HOLDS[0];
  return SAID.includes(key) || REASONS.includes(key) || HOLDS.includes(key) || ALONE[key] || key === FIELDS_LINE || CODE.test(key) ? key : undefined;
}

/** The one the address names; anything else is the form as usual. */
export function troubleFrom(search: string): string | null {
  const state = new URLSearchParams(search).get("state") || "";
  return state === "empty" || state === "missing" || troubleOf(state) === state ? state : null;
}

export function checkoutTrouble(state: string | null, c: (key: string, vars?: Record<string, string | number>) => string, sample: { amount: string; title: string }): CheckoutTrouble | null {
  if (!state) return null;
  if (state === "empty") return { empty: true };
  if (state === "missing" || state === FIELDS_LINE) return { fields: Object.fromEntries(TOGETHER.map(([field, word]) => [field, c(word)])), notice: { tone: "error", text: c(FIELDS_LINE) } };
  if (ALONE[state]) return { fields: { [ALONE[state]]: c(state) }, notice: { tone: "error", text: c(FIELDS_LINE) } };
  if (state === "coHoldWarning") return { holds: [{ kind: "perBook", id: "sample", title: sample.title, count: 12, limit: 10 }] };
  if (state === "coHoldWarningUnits") return { holds: [{ kind: "units", count: 60, limit: 50 }] };
  const vars = { ...sample, items: sample.title, count: 3, domains: "example.com", categories: sample.title };
  if (CODE.test(state)) return { code: c(state, vars) };
  if (REASONS.includes(state)) return { notice: { tone: "error", text: c("coCheckoutFailed", { error: c(state, vars) }) } };
  const why: Record<string, string> = { coServerRefused: `“${sample.title}” just sold out.`, coGiftCardRejected: c("coGiftCardInvalid"), coDiscountRejected: c("coDiscountExpired") };
  return { notice: { tone: INFO.includes(state) ? "info" : "error", text: c(state, { ...vars, reason: why[state] || "", error: c("coStripeError") }) } };
}
