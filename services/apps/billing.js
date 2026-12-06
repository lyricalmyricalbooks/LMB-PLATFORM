// App Store billing & revenue share calculation (code plan 26.7, docs/app-store.md).
// Records app charges to land on the press's Colophon bill and computes the platform share.

export const DEFAULT_PLATFORM_SHARE_PERCENT = 15;

export function cleanSharePercent(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_PLATFORM_SHARE_PERCENT;
  return Math.max(0, Math.min(50, Math.round(n * 100) / 100));
}

export function splitAppCharge(amountCents, sharePercent = DEFAULT_PLATFORM_SHARE_PERCENT) {
  const gross = Math.max(0, Math.round(Number(amountCents) || 0));
  const pct = cleanSharePercent(sharePercent);
  const platformCents = Math.round((gross * pct) / 100);
  return {
    grossCents: gross,
    platformCents,
    makerCents: gross - platformCents,
    sharePercent: pct,
  };
}

export async function recordAppCharge({ store, shopId, appId, amountCents, currency = "CAD", description = "", sharePercent = DEFAULT_PLATFORM_SHARE_PERCENT, now = () => new Date().toISOString() }) {
  if (!shopId || !appId) throw new Error("shopId and appId are required.");
  const split = splitAppCharge(amountCents, sharePercent);
  if (split.grossCents <= 0) throw new Error("Charge amount must be positive.");
  const record = {
    shopId: String(shopId),
    appId: String(appId),
    currency: String(currency || "CAD").toUpperCase(),
    description: String(description || "App charge").slice(0, 200),
    ...split,
    createdAt: now(),
    status: "pending",
  };
  await store.addCharge(record);
  return record;
}
