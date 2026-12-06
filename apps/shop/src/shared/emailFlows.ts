// Visual Lifecycle Email Automation rules & starter templates shared between admin & server.
// Pure: no Firebase, no DOM, no network.

export type FlowTrigger =
  | "order_paid"
  | "first_order"
  | "cart_abandoned"
  | "customer_inactive"
  | "booking_completed";

export type FlowStep = {
  id: string;
  kind: "delay" | "condition" | "send_email" | "tag_customer";
  delayHours?: number;
  templateKey?: string;
  tag?: string;
  minOrderAmount?: number;
};

export type EmailFlow = {
  id: string;
  name: string;
  trigger: FlowTrigger;
  enabled: boolean;
  steps: FlowStep[];
};

const VALID_TRIGGERS = new Set<FlowTrigger>([
  "order_paid",
  "first_order",
  "cart_abandoned",
  "customer_inactive",
  "booking_completed",
]);

export const STARTER_EMAIL_FLOWS: EmailFlow[] = [
  {
    id: "welcome-series",
    name: "Welcome new buyers",
    trigger: "first_order",
    enabled: false,
    steps: [
      { id: "s1", kind: "send_email", templateKey: "welcome_story" },
      { id: "s2", kind: "delay", delayHours: 72 },
      { id: "s3", kind: "send_email", templateKey: "welcome_picks" },
    ],
  },
  {
    id: "post-purchase-review",
    name: "Post-purchase care & review ask",
    trigger: "order_paid",
    enabled: false,
    steps: [
      { id: "p1", kind: "delay", delayHours: 168 },
      { id: "p2", kind: "send_email", templateKey: "review_request" },
    ],
  },
  {
    id: "win-back-60",
    name: "60-day quiet customer check-in",
    trigger: "customer_inactive",
    enabled: false,
    steps: [
      { id: "w1", kind: "send_email", templateKey: "winback_note" },
    ],
  },
  {
    id: "vip-appreciation",
    name: "VIP repeat buyer thank-you",
    trigger: "order_paid",
    enabled: false,
    steps: [
      { id: "v1", kind: "condition", minOrderAmount: 100 },
      { id: "v2", kind: "tag_customer", tag: "vip" },
      { id: "v3", kind: "send_email", templateKey: "vip_thank_you" },
    ],
  },
];

export function validateEmailFlow(flow: EmailFlow): { ok: boolean; error?: string } {
  if (!flow || !String(flow.id || "").trim()) return { ok: false, error: "Flow id is required." };
  if (!String(flow.name || "").trim()) return { ok: false, error: "Flow name is required." };
  if (!VALID_TRIGGERS.has(flow.trigger)) return { ok: false, error: "Unsupported flow trigger." };
  if (!Array.isArray(flow.steps) || flow.steps.length === 0 || flow.steps.length > 10) {
    return { ok: false, error: "Flow must have between 1 and 10 steps." };
  }
  const seen = new Set<string>();
  for (const step of flow.steps) {
    if (!step || !String(step.id || "").trim() || seen.has(step.id)) {
      return { ok: false, error: "Each step must have a unique id." };
    }
    seen.add(step.id);
    if (step.kind === "delay") {
      const h = Number(step.delayHours);
      if (!Number.isFinite(h) || h < 0 || h > 8760) return { ok: false, error: "Delay hours must be 0..8760." };
    }
    if (step.kind === "send_email" && !String(step.templateKey || "").trim()) {
      return { ok: false, error: "Send email steps require a template key." };
    }
  }
  return { ok: true };
}

export type FlowEnrollment = {
  flowId: string;
  email: string;
  stepIndex: number;
  nextEligibleAtMs?: number;
  completed?: boolean;
  sentStepIds?: string[];
};

/** Returns the next step due to execute for an enrollment at `nowMs`, or null if paused/waiting/done. */
export function nextDueFlowStep(
  flow: EmailFlow,
  enrollment: FlowEnrollment,
  nowMs: number = Date.now(),
): { step: FlowStep; index: number } | null {
  if (!flow || !flow.enabled || !enrollment || enrollment.completed) return null;
  if (enrollment.nextEligibleAtMs && nowMs < enrollment.nextEligibleAtMs) return null;
  const idx = Math.max(0, Math.floor(Number(enrollment.stepIndex) || 0));
  if (idx >= flow.steps.length) return null;
  return { step: flow.steps[idx], index: idx };
}
