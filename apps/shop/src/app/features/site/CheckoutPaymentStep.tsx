// Checkout's payment step: the total, the payment choices (the card form comes in as `stripeOption`, wired in
// Checkout.tsx), code boxes, hold and error notices, the policy tick box and the Pay button. Display only: the charge,
// its amount and every payment check stay in Checkout.tsx and on the server.
import type React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { regionProps } from "./storefrontRegions";
import type { HoldWarning } from "./holdLimits";
import { SectionHead } from "./CheckoutFields";

type Copy = (key: string, vars?: Record<string, string | number>) => string;

export function CheckoutPaymentStep({ c, mark, checkoutDesign, needsDeliveryChoice, formatPrice, finalTotal, payTabs, stripeOption, hasStripe, hasPaypal, isCompleting, selectedPaymentMethod, setSelectedPaymentMethod, enabledManualMethods, hasCodeBoxes, codeBoxes, holdIssues, notice, noticeRef, catalogState, termsRequired, termsAccepted, setTermsAccepted, termsError, policyLinks, payDisabled, payLabel, payTotal, checkoutPolicies, digitalConsentNeeded = false, digitalConsent = false, setDigitalConsent = () => {}, digitalConsentError = false, newsTickShown = false, joinNews = false, setJoinNews = () => {}, tipBox = null, repeatNote = null, soldBy = "" }: {
  c: Copy; mark: (key: string) => string | null; checkoutDesign: any; needsDeliveryChoice: boolean;
  formatPrice: (priceInCAD: number) => string; finalTotal: number; payTabs: boolean; stripeOption: React.ReactNode;
  hasStripe: boolean; hasPaypal: boolean; isCompleting: boolean; selectedPaymentMethod: string; setSelectedPaymentMethod: (method: string) => void;
  enabledManualMethods: any[]; hasCodeBoxes: boolean; codeBoxes: React.ReactNode; holdIssues: HoldWarning[];
  notice: null | { tone: "error" | "info"; text: string }; noticeRef: React.RefObject<HTMLDivElement | null>;
  catalogState: "loading" | "ready" | "failed"; termsRequired: boolean; termsAccepted: boolean; setTermsAccepted: (accepted: boolean) => void;
  termsError: boolean; policyLinks: React.ReactNode; payDisabled: boolean; payLabel: string; payTotal: string; checkoutPolicies: string[];
  digitalConsentNeeded?: boolean; digitalConsent?: boolean; setDigitalConsent?: (agreed: boolean) => void; digitalConsentError?: boolean;
  /** A free download (Digital D2c): an optional tick to join the shop's mailing list (double opt-in after the order). */
  newsTickShown?: boolean; joinNews?: boolean; setJoinNews?: (join: boolean) => void;
  /** The tip line (Donations & tips, beta), when the shop asks for one. */
  tipBox?: React.ReactNode;
  /** What a repeat delivery charges later (CheckoutRepeatNote). */
  repeatNote?: React.ReactNode;
  /** "You're buying from Moth Press Inc.": who sells (legal protection plan, part 2). */
  soldBy?: string;
}) {
  return (
    <section className="fm-co-section">
      <SectionHead marker={mark("pay")} title={c("coPayment")} />
      {c("coPaymentNote") && <p className="fm-co-note">{c("coPaymentNote")}</p>}
      {!checkoutDesign.hideCheckoutPaymentTotal && <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Payment total" className="fm-co-mono flex items-baseline justify-between gap-4" aria-live="polite"><span className="fm-co-muted">{c("summaryTotal")}</span><strong className="font-normal" translate="no">{needsDeliveryChoice ? c("coPaymentTotalPending") : formatPrice(finalTotal)}</strong></div>}
      <div className="fm-co-pay" data-pay-tabs={payTabs ? "tabs" : "list"}>
        {stripeOption}
        {hasPaypal && (
          <label className="fm-co-pay-tab fm-co-mono" data-studio-target="copy:Checkout" data-studio-label="PayPal option">
            <input type="radio" name="payment-method" disabled={isCompleting} checked={selectedPaymentMethod === "paypal"} onChange={() => setSelectedPaymentMethod("paypal")} />
            <span>{c("coPaypalOption")}</span>
          </label>
        )}
        {enabledManualMethods.map((method: any) => (
          <label key={method.id} className="fm-co-pay-tab fm-co-mono">
            <input type="radio" name="payment-method" disabled={isCompleting} checked={selectedPaymentMethod === `manual_${method.id}`} onChange={() => setSelectedPaymentMethod(`manual_${method.id}`)} />
            <span>{method.name}</span>
          </label>
        ))}
        {!hasStripe && !hasPaypal && enabledManualMethods.length === 0 && (
          <div className="fm-co-empty fm-co-pay-body flex items-start gap-3">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            {c("coNoPayment")}
          </div>
        )}
      </div>
      {repeatNote}
      {hasCodeBoxes && <div className="fm-co-codes fm-co-pay-codes">{codeBoxes}</div>}
      {tipBox}

      {holdIssues.length > 0 && (
        <div {...regionProps("checkoutHoldWarning")} role="status" className="space-y-2 border px-4 py-3 text-sm" style={{ borderColor: "var(--warning, #b45309)", color: "var(--warning, #b45309)" }}>
          {holdIssues.map(issue => (
            <p key={issue.kind === "perBook" ? issue.id : "units"}><span aria-hidden="true">⚠ </span>{issue.kind === "perBook"
              ? c("coHoldWarning", { count: issue.count, title: issue.title, limit: issue.limit })
              : c("coHoldWarningUnits", { count: issue.count, limit: issue.limit })}</p>
          ))}
        </div>
      )}
      {notice && (
        <div ref={noticeRef} role={notice.tone === "error" ? "alert" : "status"} className="border px-4 py-3 text-sm"
          style={{ borderColor: notice.tone === "error" ? "var(--danger, #b4271a)" : "var(--muted, #94a3b8)", color: notice.tone === "error" ? "var(--danger, #b4271a)" : "inherit", background: notice.tone === "error" ? "rgba(var(--danger-rgb, 232, 64, 42), .08)" : "transparent" }}>
          <span aria-hidden="true">{notice.tone === "error" ? "✕ " : "ℹ "}</span>{notice.text}
        </div>
      )}
      {catalogState === "failed" && !notice && (
        <p role="alert" className="text-sm" style={{ color: "var(--danger, #b4271a)" }}>{c("coCatalogFailed")}</p>
      )}
      {termsRequired && (
        <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Policy tick box" className="text-sm leading-6">
          <label htmlFor="checkout-terms" className="flex items-start gap-2.5">
            <input id="checkout-terms" type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)}
              aria-invalid={termsError || undefined} aria-describedby={termsError ? "checkout-terms-error" : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent)]" />
            <span>{c("coTermsAgree")}{" "}{policyLinks}</span>
          </label>
          {termsError && <p id="checkout-terms-error" className="mt-1 text-xs" style={{ color: "var(--danger, #b4271a)" }}>{c("coErrTerms")}</p>}
        </div>
      )}
      {digitalConsentNeeded && (
        <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Download consent tick box" className="text-sm leading-6">
          <label htmlFor="checkout-digital-consent" className="flex items-start gap-2.5">
            <input id="checkout-digital-consent" type="checkbox" checked={digitalConsent} onChange={e => setDigitalConsent(e.target.checked)}
              aria-invalid={digitalConsentError || undefined} aria-describedby={digitalConsentError ? "checkout-digital-consent-error" : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent)]" />
            <span>{c("coDigitalConsent")}</span>
          </label>
          {digitalConsentError && <p id="checkout-digital-consent-error" className="mt-1 text-xs" style={{ color: "var(--danger, #b4271a)" }}>{c("coErrDigitalConsent")}</p>}
        </div>
      )}
      {newsTickShown && c("coNewsletterTick") && (
        <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Newsletter tick box" className="text-sm leading-6">
          <label htmlFor="checkout-join-news" className="flex items-start gap-2.5">
            <input id="checkout-join-news" type="checkbox" checked={joinNews} onChange={e => setJoinNews(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent)]" />
            <span>{c("coNewsletterTick")}</span>
          </label>
        </div>
      )}
      {/* The button's name is its visible words (accessibility check, plan 8.8): the space between them is ignored by
          the flex layout but read out, so "Pay now $20.00" is both what shoppers see and what a screen reader says. */}
      <button type="submit" disabled={payDisabled}
        className={`fm-co-paybtn fm-co-paybtn-main${isCompleting ? " fm-co-paybtn-busy" : ""}`}>
        {isCompleting
          ? <><Loader2 size={20} className="animate-spin" aria-hidden="true" /> {c("coProcessing")}</>
          : <><span>{payLabel}</span>{payTotal && <>{" "}<span translate="no">{payTotal}</span></>}</>}
      </button>
      {c("coGuarantee") && (
        <p {...regionProps("checkoutPromise")} className="fm-co-note text-center">{c("coGuarantee")}</p>
      )}
      <div className="flex flex-col gap-2">
        {soldBy && <p className="fm-co-fine fm-co-mono" data-studio-target="copy:Checkout" data-studio-label="Who sells" data-studio-copy="coSoldBy">{soldBy}</p>}
        {c("coPrivacyNote") && <p className="fm-co-fine fm-co-mono" data-studio-target="copy:Checkout" data-studio-label="Payment privacy note">{c("coPrivacyNote")}</p>}
        {!termsRequired && !checkoutDesign.hideCheckoutPolicyLinks && checkoutPolicies.length > 0 && (
          // Card networks and PayPal expect the refund/terms policies to be visible where shoppers pay.
          <p data-studio-target="copy:Checkout|style:checkout" data-studio-label="Checkout policy links" className="fm-co-fine fm-co-mono">
            {c("coPolicyAgree")}{" "}{policyLinks}
          </p>
        )}
      </div>
    </section>
  );
}
