import { SocialError } from "./social.js";

export const SOCIAL_CHANNELS = Object.freeze(["instagram", "tiktok", "pinterest"]);

function normalizeHttpsUrl(value, what) {
  let u;
  try {
    u = new URL(String(value ?? ""));
  } catch {
    throw new SocialError(400, "bad_request", `${what} must be a valid web address.`);
  }
  if (u.protocol !== "https:") {
    throw new SocialError(400, "bad_request", `${what} must use https.`);
  }
  return u;
}

/**
 * Builds channel-ready catalog rows for Instagram Shopping, TikTok Shop, or Pinterest,
 * skipping unpublished drafts or items missing photos.
 */
export function buildSocialCatalogRows(products, { channel, shopUrl, currency = "CAD", brand = "" } = {}) {
  if (!SOCIAL_CHANNELS.includes(channel)) {
    throw new SocialError(400, "bad_request", `channel must be one of ${SOCIAL_CHANNELS.join(", ")}`);
  }
  const base = normalizeHttpsUrl(shopUrl, "shopUrl").origin;
  const cur = String(currency || "CAD").toUpperCase();

  const rows = [];
  const skipped = [];

  for (const p of products || []) {
    if (!p || p.status === "draft" || p.published === false) {
      skipped.push({ id: p?.id || "unknown", reason: "draft" });
      continue;
    }
    const imageLink = String(p.imageUrl || p.coverUrl || "").trim();
    if (!/^https:\/\//i.test(imageLink)) {
      skipped.push({ id: p.id || "unknown", reason: "missing-image" });
      continue;
    }
    const slug = encodeURIComponent(String(p.slug || p.id || ""));
    const priceNum = Number(p.price ?? (Number(p.priceCents || 0) / 100));
    const stock = p.stock == null ? 1 : Number(p.stock);
    rows.push({
      id: String(p.id || slug),
      title: String(p.title || "Untitled").slice(0, 150),
      description: String(p.description || p.title || "").slice(0, 500),
      availability: stock > 0 ? "in stock" : "out of stock",
      price: `${(Number.isFinite(priceNum) ? Math.max(0, priceNum) : 0).toFixed(2)} ${cur}`,
      link: `${base}/book/${slug}`,
      imageLink,
      brand: String(p.brand || brand || "").trim(),
      channel,
    });
  }

  return { channel, rows, skipped };
}

/**
 * Builds a 1-tap direct-to-checkout Drop Link and matching QR payload for social posts/posters.
 */
export function buildDropLink({ shopUrl, slug, variantId = "", qty = 1, channel, campaign = "" } = {}) {
  if (!SOCIAL_CHANNELS.includes(channel)) {
    throw new SocialError(400, "bad_request", `channel must be one of ${SOCIAL_CHANNELS.join(", ")}`);
  }
  const cleanSlug = String(slug || "").trim();
  if (!cleanSlug) {
    throw new SocialError(400, "bad_request", "A product handle is required for a drop link.");
  }
  const base = normalizeHttpsUrl(shopUrl, "shopUrl").origin;
  const u = new URL(`${base}/checkout`);
  u.searchParams.set("add", cleanSlug);
  u.searchParams.set("qty", String(Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)))));
  if (variantId) u.searchParams.set("variant", String(variantId));
  u.searchParams.set("utm_source", channel);
  u.searchParams.set("utm_medium", "drop-link");
  if (campaign) u.searchParams.set("utm_campaign", String(campaign).trim());

  const url = u.toString();
  return {
    url,
    qrPayload: url,
    label: `${channel} drop link for ${cleanSlug}`,
  };
}

/**
 * Creates a validated creator/author affiliate profile with commission rate (1–50%).
 */
export function createAffiliateProfile({ creatorId, name, email, ratePercent }) {
  const rate = Number(ratePercent);
  if (!Number.isFinite(rate) || rate < 1 || rate > 50) {
    throw new SocialError(400, "bad_request", "Affiliate rate must be between 1% and 50%.");
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new SocialError(400, "bad_request", "A valid creator email is required.");
  }
  const code = String(creatorId || name || "creator")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return {
    creatorId: String(creatorId || code),
    name: String(name || code).trim(),
    email: cleanEmail,
    code,
    ratePercent: Math.round(rate * 100) / 100,
  };
}

/**
 * Attributes an order to a creator affiliate, blocking self-referrals and netting refunds.
 */
export function attributeAffiliateSale({
  orderId,
  subtotalCents,
  refundedCents = 0,
  buyerEmail,
  affiliate,
}) {
  const buyer = String(buyerEmail || "").trim().toLowerCase();
  if (buyer && buyer === affiliate.email) {
    throw new SocialError(409, "self_referral", "Self-referrals do not earn affiliate commission.");
  }
  const netSubtotalCents = Math.max(0, Math.round(subtotalCents) - Math.max(0, Math.round(refundedCents)));
  const commissionCents = Math.round(netSubtotalCents * (affiliate.ratePercent / 100));

  return {
    orderId,
    creatorId: affiliate.creatorId,
    code: affiliate.code,
    netSubtotalCents,
    ratePercent: affiliate.ratePercent,
    commissionCents,
  };
}

/**
 * Summarizes affiliate order counts, net sales, and commissions per creator.
 */
export function summarizeAffiliatePayouts(attributions) {
  const map = new Map();
  for (const a of attributions || []) {
    const cur = map.get(a.creatorId) || {
      creatorId: a.creatorId,
      orders: 0,
      netSalesCents: 0,
      commissionCents: 0,
    };
    cur.orders += 1;
    cur.netSalesCents += Math.max(0, Math.round(a.netSubtotalCents || 0));
    cur.commissionCents += Math.max(0, Math.round(a.commissionCents || 0));
    map.set(a.creatorId, cur);
  }
  return [...map.values()].sort((a, b) => b.commissionCents - a.commissionCents);
}
