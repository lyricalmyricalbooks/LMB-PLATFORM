import { isStaleMaking } from "../signup/shopMaker.js";

/**
 * Control Room operator tools for inspecting and rescuing stuck shop openings.
 */
export function createOpeningRescue({ signups, registry, email = null, now = () => new Date() }) {
  async function inspectStuck(shopId) {
    const row = await signups.get(shopId);
    if (!row) return null;
    const steps = (await registry.readSteps?.(shopId)) ?? [];
    const lock = (await registry.readLock?.(shopId)) ?? null;
    const nowMs = now().getTime();
    const staleMaking = isStaleMaking(row, nowMs);
    const lockExpired = Boolean(lock?.expiresAt && Date.parse(lock.expiresAt) <= nowMs);

    let recommendedAction = "wait";
    if (staleMaking || row.status === "waiting" || row.status === "needs-help") {
      recommendedAction = "force-resume";
    } else if (row.status === "ready") {
      recommendedAction = "none";
    }

    return {
      shopId,
      status: row.status,
      failedStep: row.failedStep ?? null,
      error: row.error ?? null,
      staleMaking,
      lock,
      lockExpired,
      stepsCompleted: steps.filter((s) => s.status === "done").length,
      recommendedAction,
    };
  }

  async function forceResume(shopId) {
    const row = await signups.get(shopId);
    if (!row) throw new Error(`Signup not found for ${shopId}`);
    if (row.status === "ready") return { ok: true, shopId, status: "ready", alreadyReady: true };

    const lock = (await registry.readLock?.(shopId)) ?? null;
    if (lock?.runId && typeof registry.releaseLock === "function") {
      await registry.releaseLock(shopId, lock.runId);
    }

    await signups.set(shopId, {
      ...row,
      status: "queued",
      attempts: 0,
      canRetry: false,
      nextTryAt: null,
      message: null,
      waitingReason: null,
    });

    return { ok: true, shopId, status: "queued" };
  }

  async function resendWelcome(shopId) {
    const row = await signups.get(shopId);
    if (!row || row.status !== "ready") {
      throw new Error("Welcome email can only be resent once the shop is ready.");
    }
    if (!email?.sendPlatform) {
      throw new Error("Platform email client is not configured.");
    }
    const idempotencyKey = `welcome-resend/${shopId}/${now().toISOString()}`;
    await email.sendPlatform({
      kind: "shop-ready",
      to: row.ownerEmail,
      data: { shopId, pressName: row.pressName, openUrl: row.openUrl },
      idempotencyKey,
    });
    return { ok: true, shopId, to: row.ownerEmail };
  }

  return { inspectStuck, forceResume, resendWelcome };
}
