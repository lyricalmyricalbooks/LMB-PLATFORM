"use strict";

function isAlreadyExists(err) {
  return err?.code === 6
    || err?.code === "already-exists"
    || err?.code === "ALREADY_EXISTS"
    || /ALREADY_EXISTS/i.test(String(err?.message || ""));
}

/**
 * Atomically claim a payment webhook event doc so concurrent duplicate deliveries
 * cannot both pass an existence check and run side effects twice.
 */
async function claimWebhookEvent(ref, meta = {}) {
  const payload = {
    ...meta,
    status: "processing",
    claimedAt: new Date().toISOString(),
  };
  if (typeof ref.create === "function") {
    try {
      await ref.create(payload);
      return { claimed: true };
    } catch (err) {
      if (isAlreadyExists(err)) return { claimed: false };
      throw err;
    }
  }
  if ((await ref.get()).exists) return { claimed: false };
  await ref.set(payload);
  return { claimed: true };
}

async function completeWebhookEvent(ref, meta = {}) {
  await ref.set({ ...meta, status: "done" }, { merge: true });
}

async function releaseWebhookEvent(ref) {
  await ref.delete().catch(() => {});
}

module.exports = {
  isAlreadyExists,
  claimWebhookEvent,
  completeWebhookEvent,
  releaseWebhookEvent,
};
