import { describe, it, expect } from "vitest";
import { STARTER_EMAIL_FLOWS, validateEmailFlow, nextDueFlowStep } from "./emailFlows";

describe("emailFlows", () => {
  it("validates all starter email flows cleanly", () => {
    for (const flow of STARTER_EMAIL_FLOWS) {
      expect(validateEmailFlow(flow)).toEqual({ ok: true });
    }
  });

  it("rejects invalid triggers, duplicate step ids, or missing send templates", () => {
    expect(
      validateEmailFlow({
        id: "bad",
        name: "Bad",
        trigger: "order_paid",
        enabled: true,
        steps: [{ id: "a", kind: "send_email", templateKey: "" }],
      }).ok,
    ).toBe(false);
  });

  it("evaluates nextDueFlowStep respecting delay timestamps and enabled state", () => {
    const flow = { ...STARTER_EMAIL_FLOWS[0], enabled: true };
    const now = 1_000_000;
    expect(nextDueFlowStep(flow, { flowId: flow.id, email: "a@b.com", stepIndex: 0 }, now)?.step.id).toBe("s1");
    expect(
      nextDueFlowStep(flow, { flowId: flow.id, email: "a@b.com", stepIndex: 1, nextEligibleAtMs: now + 5000 }, now),
    ).toBeNull();
    expect(
      nextDueFlowStep(flow, { flowId: flow.id, email: "a@b.com", stepIndex: 1, nextEligibleAtMs: now + 5000 }, now + 5000)?.step.id,
    ).toBe("s2");
  });
});
