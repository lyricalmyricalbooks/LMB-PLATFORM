const { nextDueFlowStep } = require("./shared/emailFlows");

const COLLECTION = "flow-enrollments";

/**
 * Advances an enrollment by one step atomically, guaranteeing each (enrollmentId, stepId)
 * sends at most once and honoring marketing opt-outs.
 */
async function advanceEnrollment(
  db,
  { flow, enrollmentId, enrollment, context = {}, sendEmail, isOptedOut, nowMs = Date.now() },
) {
  const due = nextDueFlowStep(flow, enrollment, nowMs);
  if (!due) return { status: "idle" };

  if (typeof isOptedOut === "function" && (await isOptedOut(enrollment.email))) {
    await db.collection(COLLECTION).doc(enrollmentId).set({
      ...enrollment,
      completed: true,
      stoppedReason: "opted_out",
      updatedAt: new Date(nowMs).toISOString(),
    });
    return { status: "opted_out" };
  }

  const ref = db.collection(COLLECTION).doc(enrollmentId);
  const { step, index } = due;

  if (step.kind === "condition") {
    const min = Number(step.minOrderAmount || 0);
    const amount = Number(context.orderTotal || 0);
    const passed = amount >= min;
    await ref.set({
      ...enrollment,
      stepIndex: passed ? index + 1 : flow.steps.length,
      completed: !passed || index + 1 >= flow.steps.length,
      updatedAt: new Date(nowMs).toISOString(),
    });
    return { status: passed ? "condition_passed" : "condition_stopped" };
  }

  if (step.kind === "delay") {
    const nextMs = nowMs + Math.max(0, Number(step.delayHours || 0)) * 3_600_000;
    const nextIndex = index + 1;
    await ref.set({
      ...enrollment,
      stepIndex: nextIndex,
      nextEligibleAtMs: nextMs,
      completed: nextIndex >= flow.steps.length,
      updatedAt: new Date(nowMs).toISOString(),
    });
    return { status: "delayed", nextEligibleAtMs: nextMs };
  }

  if (step.kind === "tag_customer") {
    const nextIndex = index + 1;
    await ref.set({
      ...enrollment,
      stepIndex: nextIndex,
      completed: nextIndex >= flow.steps.length,
      appliedTags: [...(enrollment.appliedTags || []), step.tag].filter(Boolean),
      updatedAt: new Date(nowMs).toISOString(),
    });
    return { status: "tagged", tag: step.tag };
  }

  if (step.kind === "send_email") {
    const claimed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const cur = snap.exists ? snap.data() || {} : enrollment;
      const sentIds = Array.isArray(cur.sentStepIds) ? cur.sentStepIds : [];
      if (sentIds.includes(step.id)) return { duplicate: true };
      const nextIndex = index + 1;
      tx.set(ref, {
        ...cur,
        sentStepIds: [...sentIds, step.id],
        stepIndex: nextIndex,
        completed: nextIndex >= flow.steps.length,
        updatedAt: new Date(nowMs).toISOString(),
      });
      return { duplicate: false };
    });

    if (claimed.duplicate) return { status: "duplicate_skipped" };
    if (typeof sendEmail === "function") {
      await sendEmail({ to: enrollment.email, templateKey: step.templateKey, context });
    }
    return { status: "sent", templateKey: step.templateKey };
  }

  return { status: "idle" };
}

module.exports = { advanceEnrollment };
