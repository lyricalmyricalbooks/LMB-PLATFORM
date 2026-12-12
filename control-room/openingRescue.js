import { OWNER_WELCOME } from "../setup/later-steps.js";

/**
 * Control Room operator tools for inspecting and rescuing stuck shop openings.
 */
export function createOpeningRescue({ signups, registry, email = null, now = () => new Date() }) {
  async function forceResume(shopId) {
    const row = await signups.get(shopId);
    if (!row) throw new Error(`Signup not found for ${shopId}`);
    if (row.status === "ready") return { ok: true, shopId, status: "ready", alreadyReady: true };

    const lock = (await registry.readLock?.(shopId)) ?? null;
    if (lock?.runId && !(Date.parse(lock.expiresAt) <= now().getTime())) {
      throw new Error("Shop setup is still running. Wait for the current attempt to finish.");
    }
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
    if (!email?.send) {
      throw new Error("Platform email client is not configured.");
    }
    const idempotencyKey = `welcome-resend/${shopId}/${now().toISOString()}`;
    if (!row.openUrl) throw new Error("This shop has no opening address yet.");
    // openUrlOf already includes /admin, or the stockroom address on older plans.
    const links = row.builtPlan === "stockroom" ? { stockroom: row.openUrl } : { shopAdmin: row.openUrl };
    await email.send(shopId, { kind: OWNER_WELCOME, to: row.ownerEmail, pressName: row.pressName, links, idempotencyKey });
    return { ok: true, shopId, to: row.ownerEmail };
  }

  return { forceResume, resendWelcome };
}
