const MILESTONES = Object.freeze([
  {
    id: "add-first-item",
    afterHours: 12,
    subject: "Ready to add your first item?",
    body: "Your shop is open and waiting. Add your first item or upload your catalog file to see it live.",
  },
  {
    id: "try-practice-order",
    afterHours: 24,
    subject: "Try a quick practice order on your shop",
    body: "Walk through your own checkout in practice mode so you can see the receipt and order screen before going live.",
  },
  {
    id: "go-live",
    afterHours: 36,
    subject: "Your shop is nearly ready to take real orders",
    body: "Check your 5-point launch checklist in your shop admin and connect payments whenever you're ready.",
  },
]);

/**
 * Selects at most one plain-English first-48-hour activation nudge for the next unfinished milestone.
 * Stops immediately once the shop is live.
 */
export function planActivationNudge(
  shop,
  {
    hasProducts = false,
    hasPracticeOrder = false,
    isLive = false,
    createdAt,
    sentMilestones = [],
    now = Date.now(),
  } = {},
) {
  if (isLive) return null;
  const startedMs = Date.parse(createdAt ?? shop?.createdAt ?? "");
  if (!Number.isFinite(startedMs)) return null;

  const nowMs = typeof now === "number" ? now : Date.parse(now);
  const hours = (nowMs - startedMs) / 3600_000;
  if (hours < 12 || hours > 48) return null;

  const sent = new Set(sentMilestones);
  const unfinishedId = !hasProducts
    ? "add-first-item"
    : !hasPracticeOrder
      ? "try-practice-order"
      : "go-live";

  const milestone = MILESTONES.find((m) => m.id === unfinishedId);
  if (!milestone || hours < milestone.afterHours || sent.has(milestone.id)) {
    return null;
  }

  return {
    shopId: shop?.shopId || "",
    milestone: milestone.id,
    subject: milestone.subject,
    body: milestone.body,
  };
}
