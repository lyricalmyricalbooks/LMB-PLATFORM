import { BillingError } from "./billing.js";
import { LEAVING_REASONS } from "./leaving.js";

export const SEASONAL_PAUSE_MONTHS = Object.freeze([1, 2, 3]);
/** The share of the monthly fee a paused shop pays. */
export const SEASONAL_PAUSE_FEE_PERCENT = 20;
export const DUNNING_SCHEDULE_DAYS = Object.freeze([1, 3, 7, 14]);

/**
 * Plans a 1–3 month seasonal hibernation pause that keeps the shop's web address, catalog,
 * and search listings alive at a reduced monthly fee.
 */
export function planSeasonalPause({
  status,
  months,
  monthlyCents,
  pauseFeePercent = SEASONAL_PAUSE_FEE_PERCENT,
  now = new Date(),
}) {
  if (!["active", "trialing"].includes(status)) {
    throw new BillingError(409, "Only an open shop plan can be paused for the season.");
  }
  if (!SEASONAL_PAUSE_MONTHS.includes(months)) {
    throw new BillingError(400, "Choose a pause of 1, 2, or 3 months.");
  }
  const baseCents = Math.max(0, Math.round(Number(monthlyCents) || 0));
  const feeCents = Math.round(baseCents * (pauseFeePercent / 100));
  const pausedDate = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  const resumeDate = new Date(pausedDate.getTime());
  // The same day some months on, or that month's last day when it has no such day: a month from 31 January is 28
  // February, never 3 March.
  const day = resumeDate.getUTCDate();
  resumeDate.setUTCDate(1);
  resumeDate.setUTCMonth(resumeDate.getUTCMonth() + months);
  resumeDate.setUTCDate(Math.min(day, new Date(Date.UTC(resumeDate.getUTCFullYear(), resumeDate.getUTCMonth() + 1, 0)).getUTCDate()));

  return {
    months,
    hibernationFeeCents: feeCents,
    pausedAt: pausedDate.toISOString(),
    resumeAt: resumeDate.toISOString(),
    keepsAlive: ["domain", "catalog", "search-listings"],
  };
}

export function isSeasonalPauseActive(pause, now = new Date()) {
  if (!pause?.pausedAt || !pause?.resumeAt) return false;
  const t = now instanceof Date ? now.getTime() : Date.parse(now);
  return t >= Date.parse(pause.pausedAt) && t < Date.parse(pause.resumeAt);
}

export function shouldAutoResumePause(pause, now = new Date()) {
  if (!pause?.resumeAt || pause?.resumedAt) return false;
  const t = now instanceof Date ? now.getTime() : Date.parse(now);
  return t >= Date.parse(pause.resumeAt);
}

const DUNNING_TONES = Object.freeze(["gentle", "reminder", "urgent", "final"]);

/**
 * Computes the next automated billing retry and plain-English dunning notice step.
 */
export function nextDunningStep({ failedAt, attemptCount = 0, now = new Date() }) {
  const startMs = Date.parse(failedAt);
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  const index = Math.max(0, Math.min(DUNNING_SCHEDULE_DAYS.length - 1, Math.floor(attemptCount)));
  const dayOffset = DUNNING_SCHEDULE_DAYS[index];
  const retryDueAt = new Date(startMs + dayOffset * 86_400_000).toISOString();
  const dueNow = nowMs >= Date.parse(retryDueAt);
  const tone = DUNNING_TONES[index];
  const shouldPause = attemptCount >= DUNNING_SCHEDULE_DAYS.length;

  const subjects = {
    gentle: "Quick heads-up: your shop card didn't go through",
    reminder: "Reminder: update your card to keep your shop open",
    urgent: "Action needed: your shop will pause soon without a new card",
    final: "Last day before your shop pauses — update your card",
  };

  return {
    attemptNumber: index + 1,
    retryDueAt,
    dueNow,
    tone,
    graceOpen: !shouldPause,
    shouldPause,
    subject: subjects[tone],
    summary: shouldPause
      ? "All scheduled payment retries finished; pause the shop until a card is updated."
      : `Retry ${index + 1} of ${DUNNING_SCHEDULE_DAYS.length} scheduled for day ${dayOffset}.`,
  };
}

/**
 * Maps each cancellation reason from leaving.js to a plain-English save offer.
 */
export function saveOfferForLeavingReason(reason) {
  if (reason && !Object.hasOwn(LEAVING_REASONS, reason)) {
    throw new BillingError(400, "Unknown leaving reason.");
  }
  switch (reason) {
    case "price":
      return {
        offer: "pause-shop",
        headline: "Take a quiet season instead of closing?",
        detail: "Pause your shop for 1 to 3 months at a low hold rate while keeping your catalog and web address.",
      };
    case "closed-press":
      return {
        offer: "export-records",
        headline: "Download a full copy of your shop first",
        detail: "Save your orders, customer list, and product records before you close.",
      };
    case "missing-feature":
      return {
        offer: "share-request",
        headline: "Tell us what was missing",
        detail: "Share what you needed and we'll let you know as soon as it lands.",
      };
    case "moving":
      return {
        offer: "export-records",
        headline: "Export your catalog and orders cleanly",
        detail: "Take your product list, customer notes, and records with you in one click.",
      };
    default:
      return {
        offer: "talk-to-us",
        headline: "Need a hand before you go?",
        detail: "Reply anytime if something broke or slowed you down.",
      };
  }
}
