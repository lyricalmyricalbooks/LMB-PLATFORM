// Safe batch executor for Control Room fleet bulk actions (E1).
import { randomUUID } from "node:crypto";
import { ControlError } from "./controlRoom.js";

export const MAX_BULK = 50;

/**
 * Runs `handler(shopId)` sequentially over up to MAX_BULK unique shopIds, isolating per-shop failures
 * so one failing shop never aborts the rest of the batch.
 */
export async function runBulk({ shopIds, action, handler, newId = () => randomUUID() }) {
  if (!Array.isArray(shopIds)) throw new ControlError(400, "Send a list of shop ids.");
  const unique = [...new Set(shopIds.map((id) => (typeof id === "string" ? id.trim() : "")).filter(Boolean))];
  if (!unique.length) throw new ControlError(400, "Select at least one shop first.");
  if (unique.length > MAX_BULK) throw new ControlError(400, `Pick at most ${MAX_BULK} shops at once.`);

  const results = [];
  let succeeded = 0;
  let failed = 0;

  for (const shopId of unique) {
    try {
      const outcome = await handler(shopId);
      succeeded += 1;
      results.push({ shopId, ok: true, ...(outcome && typeof outcome === "object" ? outcome : {}) });
    } catch (err) {
      failed += 1;
      results.push({ shopId, ok: false, error: err?.message ?? "Failed" });
    }
  }

  return { batchId: newId(), action, total: unique.length, succeeded, failed, results };
}
