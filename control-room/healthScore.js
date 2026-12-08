// Composite shop health score (0-100) and Support SLA aging helpers for the Control Room (E5).

/**
 * Computes a deterministic 0-100 health score and itemized deductions for one shop view row.
 */
export function computeShopHealthScore(shop) {
  let score = 100;
  const deductions = [];
  const take = (points, reason) => {
    score -= points;
    deductions.push({ points, reason });
  };

  if (shop?.health?.level === "problem") take(35, shop.health.reasons?.[0] || "Health check problem");
  else if (shop?.health?.level === "watch") take(15, shop.health.reasons?.[0] || "Needs a look");

  if (shop?.billingStatus === "past_due") take(25, "Plan payment failing");
  else if (shop?.billingStatus === "paused" || shop?.billingStatus === "unpaid") take(20, "Plan paused or unpaid");
  else if (shop?.billingStatus === "canceled") take(15, "Plan ended");

  if (shop?.closed) take(30, "Shop closed");
  if (shop?.payoutsPaused === true) take(15, "Stripe payouts paused");
  if (shop?.paymentsSwitch) take(10, "Payment switch not finished");

  if (shop?.drift?.level === "drifting") take(15, "Orders or sign-ins drifting");
  else if (shop?.drift?.level === "watch") take(8, "Activity slowing down");

  if (shop?.moveStuck) take(10, "Store move left part-way");
  if (shop?.sells?.mismatch) take(5, "Stripe category doesn't match");

  const clamped = Math.max(0, Math.min(100, score));
  const grade = clamped >= 80 ? "healthy" : clamped >= 55 ? "watch" : "critical";
  return { score: clamped, grade, deductions };
}

/**
 * Computes SLA aging and triage state for a support ticket.
 */
export function ticketSla(ticket, nowMs = Date.now()) {
  if (!ticket || ticket.status !== "open") {
    return { ageHours: 0, state: "ok", label: ticket?.status ?? "done" };
  }
  const ref = Date.parse(ticket.updatedAt || ticket.openedAt || "");
  if (!Number.isFinite(ref)) return { ageHours: 0, state: "ok", label: "waiting" };
  const ageHours = Math.max(0, Math.floor((nowMs - ref) / 3_600_000));
  if (ageHours >= 24) return { ageHours, state: "breached", label: `${ageHours}h · SLA breached` };
  if (ageHours >= 4) return { ageHours, state: "warn", label: `${ageHours}h waiting` };
  return { ageHours, state: "ok", label: `${ageHours < 1 ? "<1h" : `${ageHours}h`} waiting` };
}
