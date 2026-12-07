import { randomBytes } from "node:crypto";
import { alertSignature } from "./alerts.js";
import { TOPICS } from "./topics.js";

export const SANDBOX_TTL_DAYS = 14;

/**
 * Builds an isolated developer test-shop specification with live payments disabled.
 */
export function createSandboxShop({
  makerId,
  label,
  seededProducts = 12,
  now = new Date(),
}) {
  if (!String(makerId || "").trim()) {
    throw new Error("A maker id is required to create a test shop.");
  }
  const cleanLabel = String(label || "Test Shop").trim().slice(0, 80);
  const created = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  const expires = new Date(created.getTime() + SANDBOX_TTL_DAYS * 86_400_000);
  const sandboxId = `sbx_${randomBytes(6).toString("hex")}`;

  return {
    sandboxId,
    makerId: String(makerId).trim(),
    label: cleanLabel,
    isolated: true,
    livePaymentsDisabled: true,
    seededProducts: Math.max(0, Math.min(200, Math.floor(Number(seededProducts) || 0))),
    createdAt: created.toISOString(),
    expiresAt: expires.toISOString(),
  };
}

/**
 * Builds a signed sample alert delivery for app makers to test their alerts receiver.
 */
export function buildSampleAlertEvent({
  topic,
  shopId = "shop_sandbox",
  installId = "inst_sandbox",
  secretFingerprintHex,
  now = new Date(),
}) {
  if (!Object.hasOwn(TOPICS, topic)) {
    throw new Error(`Unknown alert topic: ${topic}`);
  }
  const createdAt = (now instanceof Date ? now : new Date(now)).toISOString();
  const id = `alert_sample_${randomBytes(6).toString("hex")}`;
  const sampleDataByTopic = {
    "orders/paid": { orderId: "ord_sample_1", totalCents: 2400, currency: "CAD" },
    "orders/shipped": { orderId: "ord_sample_1", trackingCode: "TRACK-12345" },
    "orders/refunded": { orderId: "ord_sample_1", refundedCents: 2400, currency: "CAD" },
    "products/changed": { productId: "book_sample_1", title: "Sample Book" },
    "inventory/changed": { productId: "book_sample_1", stock: 9 },
    "app/uninstalled": { installId },
    "shopper/redact": { shopperEmail: "sample@example.com" },
    "customers/data_request": { customerId: "cust_sample_1" },
    "customers/redact": { customerId: "cust_sample_1" },
    "shop/redact": { shopId },
  };

  const event = {
    id,
    topic,
    shopId,
    createdAt,
    data: sampleDataByTopic[topic] || {},
  };
  const body = JSON.stringify(event);
  const signature = alertSignature(secretFingerprintHex || "0".repeat(64), body);

  return {
    event,
    body,
    headers: {
      "X-Colophon-Topic": topic,
      "X-Colophon-Shop": shopId,
      "X-Colophon-Alert-Id": id,
      "X-Colophon-Signature": signature,
    },
  };
}

/**
 * Resets up to maxBatch failed or given-up alerts back to waiting for replay, leaving delivered alerts untouched.
 */
export function planAlertReplay(alerts, { maxBatch = 25, now = new Date() } = {}) {
  const nowIso = (now instanceof Date ? now : new Date(now)).toISOString();
  const limit = Math.max(1, Math.floor(Number(maxBatch) || 25));
  const replayed = [];
  const untouched = [];

  for (const alert of alerts || []) {
    const canReplay = alert?.status === "failed" || alert?.status === "given_up";
    if (canReplay && replayed.length < limit) {
      replayed.push({
        ...alert,
        status: "waiting",
        tries: 0,
        nextAt: nowIso,
        replayedAt: nowIso,
      });
    } else {
      untouched.push(alert);
    }
  }

  return { replayed, untouched };
}
