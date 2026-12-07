const PLACEHOLDER_RE = /(placeholder|no-image|default-product|missing-photo)/i;

/**
 * Verifies imported product image URLs for missing, relative, insecure, or placeholder photos.
 */
export function verifyMigrationMedia(products) {
  let totalImages = 0;
  let validCount = 0;
  const issues = [];

  for (const p of products || []) {
    const imgs = Array.isArray(p?.images) ? p.images : [];
    if (!imgs.length) {
      issues.push({
        handle: p?.handle || "",
        title: p?.title || "Untitled",
        url: "",
        reason: "missing-image",
      });
      continue;
    }

    for (const raw of imgs) {
      totalImages += 1;
      const url = String(raw || "").trim();
      if (!url) {
        issues.push({ handle: p.handle, title: p.title, url, reason: "missing-image" });
      } else if (url.startsWith("/")) {
        issues.push({ handle: p.handle, title: p.title, url, reason: "relative-url" });
      } else if (/^http:\/\//i.test(url)) {
        issues.push({ handle: p.handle, title: p.title, url, reason: "insecure-http" });
      } else if (PLACEHOLDER_RE.test(url)) {
        issues.push({ handle: p.handle, title: p.title, url, reason: "placeholder" });
      } else if (/^https:\/\//i.test(url)) {
        validCount += 1;
      } else {
        issues.push({ handle: p.handle, title: p.title, url, reason: "relative-url" });
      }
    }
  }

  return { totalImages, validCount, issues };
}

/**
 * Produces a plain-English pre-import readiness report across products, customers,
 * gift cards, discounts, orders, journal posts, and 301 redirects.
 */
export function auditMigrationReadiness({
  products = [],
  customers = [],
  giftCards = [],
  discounts = [],
  orders = [],
  posts = [],
  redirects = [],
} = {}) {
  const missingPrice = [];
  const missingImage = [];
  const seenCodes = new Set();
  const duplicateCodes = [];
  let variants = 0;

  for (const p of products) {
    const label = p?.title || p?.handle || "Untitled item";
    if (!Number.isFinite(p?.priceCents) || p.priceCents <= 0) {
      missingPrice.push(label);
    }
    if (!Array.isArray(p?.images) || p.images.length === 0) {
      missingImage.push(label);
    }
    if (p?.sku) {
      const code = String(p.sku).trim().toUpperCase();
      if (seenCodes.has(code)) duplicateCodes.push(code);
      else seenCodes.add(code);
    }
    variants += Array.isArray(p?.variants) ? p.variants.length : 0;
  }

  const marketingOptIns = customers.filter((c) => c?.acceptsMarketing === true).length;
  const activeGiftCardLiabilityCents = giftCards.reduce(
    (sum, g) => sum + Math.max(0, Math.round(Number(g?.balanceCents) || 0)),
    0,
  );
  const media = verifyMigrationMedia(products);

  const counts = {
    products: products.length,
    variants,
    customers: customers.length,
    marketingOptIns,
    giftCards: giftCards.length,
    activeGiftCardLiabilityCents,
    discounts: discounts.length,
    orders: orders.length,
    posts: posts.length,
    redirects: redirects.length,
  };

  const readyToImport = products.length > 0 && missingPrice.length === 0;
  const summaryLines = [
    `${counts.products} items (${counts.variants} options) ready to preview.`,
    `${counts.customers} customers (${counts.marketingOptIns} newsletter subscribers).`,
    `${counts.redirects} old-link forwards ready so search links stay alive.`,
  ];
  if (missingPrice.length) {
    summaryLines.push(`${missingPrice.length} items need a price before going live.`);
  }
  if (duplicateCodes.length) {
    summaryLines.push(`${duplicateCodes.length} duplicate item codes found.`);
  }
  if (media.issues.length) {
    summaryLines.push(`${media.issues.length} product photos need attention.`);
  }

  return {
    readyToImport,
    counts,
    issues: {
      missingPrice,
      missingImage,
      duplicateCodes,
      mediaIssues: media.issues,
    },
    summaryLines,
  };
}
