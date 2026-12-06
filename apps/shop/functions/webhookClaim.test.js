import { describe, it, expect } from "vitest";
import { claimWebhookEvent, completeWebhookEvent, releaseWebhookEvent } from "./webhookClaim.js";

function makeMemoryRef() {
  let doc = null;
  return {
    get data() { return doc; },
    async create(payload) {
      if (doc !== null) {
        const err = new Error("6 ALREADY_EXISTS: document already exists");
        err.code = 6;
        throw err;
      }
      doc = { ...payload };
    },
    async get() {
      return { exists: doc !== null, data: () => doc };
    },
    async set(payload, opts) {
      doc = opts?.merge && doc ? { ...doc, ...payload } : { ...payload };
    },
    async delete() {
      doc = null;
    },
  };
}

describe("webhookClaim", () => {
  it("allows only one winner on concurrent claims", async () => {
    const ref = makeMemoryRef();
    const [first, second] = await Promise.all([
      claimWebhookEvent(ref, { eventType: "checkout.session.completed" }),
      claimWebhookEvent(ref, { eventType: "checkout.session.completed" }),
    ]);
    expect([first.claimed, second.claimed].filter(Boolean)).toHaveLength(1);
    expect(ref.data.status).toBe("processing");
  });

  it("marks completed and supports release on 5xx retry", async () => {
    const ref = makeMemoryRef();
    const first = await claimWebhookEvent(ref, { stripeEventId: "evt_1" });
    expect(first.claimed).toBe(true);

    await releaseWebhookEvent(ref);
    expect(ref.data).toBeNull();

    const retry = await claimWebhookEvent(ref, { stripeEventId: "evt_1" });
    expect(retry.claimed).toBe(true);

    await completeWebhookEvent(ref, { processedAt: "2026-12-06T00:00:00.000Z" });
    expect(ref.data.status).toBe("done");
    expect(ref.data.processedAt).toBe("2026-12-06T00:00:00.000Z");
  });
});
