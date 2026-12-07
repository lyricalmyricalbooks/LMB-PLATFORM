import { parseCsvRows } from "./migrator.js";

const toCents = (raw) => {
  const cleaned = String(raw ?? "").replace(/[^0-9.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
};

const toHandle = (raw) =>
  String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function columnReader(headers) {
  const idx = new Map();
  headers.forEach((h, i) => {
    const k = String(h ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (k && !idx.has(k)) idx.set(k, i);
  });
  return (row, ...names) => {
    for (const n of names) {
      const k = n.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const i = idx.get(k);
      if (i !== undefined && String(row[i] ?? "").trim() !== "") {
        return String(row[i]).trim();
      }
    }
    return "";
  };
}

/**
 * Normalizes promo/discount code CSV exports, skipping expired, disabled, or invalid codes.
 */
export function normalizeDiscountsCsv(csvText, { now = new Date() } = {}) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return { discounts: [], skipped: [] };
  const get = columnReader(rows[0]);
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  const byCode = new Map();
  const skipped = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const code = get(r, "Code", "Discount Code").replace(/\s+/g, "").toUpperCase();
    if (!code) {
      skipped.push({ row: i + 1, reason: "missing-code" });
      continue;
    }
    const status = get(r, "Status").toLowerCase();
    if (status && ["disabled", "expired", "inactive"].includes(status)) {
      skipped.push({ code, reason: "inactive" });
      continue;
    }
    const endsAtRaw = get(r, "Ends At", "Expires At");
    if (endsAtRaw && Number.isFinite(Date.parse(endsAtRaw)) && Date.parse(endsAtRaw) < nowMs) {
      skipped.push({ code, reason: "expired" });
      continue;
    }

    const typeRaw = get(r, "Type", "Discount Type").toLowerCase();
    const rawVal = get(r, "Value", "Amount").replace(/[^0-9.-]/g, "");
    const numVal = Number(rawVal);
    if (!Number.isFinite(numVal) || numVal <= 0) {
      skipped.push({ code, reason: "invalid-value" });
      continue;
    }

    const isPercent = typeRaw.includes("percent") || get(r, "Value", "Amount").includes("%");
    if (isPercent && numVal > 100) {
      skipped.push({ code, reason: "percent-over-100" });
      continue;
    }

    const limitRaw = get(r, "Usage Limit");
    const limitNum = Number(limitRaw);
    const usageLimit = limitRaw && Number.isFinite(limitNum) && limitNum > 0 ? Math.floor(limitNum) : null;

    byCode.set(code, {
      code,
      kind: isPercent ? "percent" : "fixed",
      ...(isPercent ? { percentOff: Math.round(numVal * 100) / 100 } : { amountOffCents: Math.round(numVal * 100) }),
      minOrderCents: toCents(get(r, "Minimum Order", "Minimum Purchase")),
      usageLimit,
      startsAt: get(r, "Starts At") || null,
      endsAt: endsAtRaw || null,
    });
  }

  return { discounts: [...byCode.values()], skipped };
}

/**
 * Groups multi-line historical order exports into clean order records.
 */
export function normalizeOrdersCsv(csvText, { defaultCurrency = "CAD" } = {}) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return { orders: [], skipped: 0 };
  const get = columnReader(rows[0]);
  const byNum = new Map();
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const orderNumber = get(r, "Order Number", "Name", "Order ID");
    if (!orderNumber) {
      skipped += 1;
      continue;
    }
    let order = byNum.get(orderNumber);
    if (!order) {
      order = {
        orderNumber,
        email: get(r, "Email", "Customer Email").toLowerCase(),
        createdAt: get(r, "Created At", "Order Date") || null,
        paymentStatus: (get(r, "Financial Status", "Payment Status") || "paid").toLowerCase(),
        shippingStatus: (get(r, "Fulfillment Status", "Shipping Status") || "shipped").toLowerCase(),
        currency: (get(r, "Currency") || defaultCurrency).toUpperCase(),
        subtotalCents: toCents(get(r, "Subtotal")),
        shippingCents: toCents(get(r, "Shipping")),
        taxCents: toCents(get(r, "Taxes", "Tax")),
        totalCents: toCents(get(r, "Total")),
        lineItems: [],
      };
      byNum.set(orderNumber, order);
    }

    const lineTitle = get(r, "Lineitem name", "Item Name", "Product Name");
    if (lineTitle) {
      const qtyRaw = Number(get(r, "Lineitem quantity", "Quantity") || 1);
      order.lineItems.push({
        title: lineTitle,
        quantity: Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.floor(qtyRaw) : 1,
        priceCents: toCents(get(r, "Lineitem price", "Item Price")),
        sku: get(r, "Lineitem sku", "SKU"),
      });
    }
  }

  return { orders: [...byNum.values()], skipped };
}

/**
 * Extracts deduplicated collections from imported products and builds category 301 redirects.
 */
export function extractCollectionsFromProducts(products) {
  const bySlug = new Map();

  for (const p of products || []) {
    const handle = toHandle(p?.handle || p?.title);
    if (!handle) continue;
    const labels = [p.type, ...(Array.isArray(p.tags) ? p.tags : [])]
      .map((s) => String(s || "").trim())
      .filter(Boolean);

    for (const label of labels) {
      const slug = toHandle(label);
      if (!slug) continue;
      let col = bySlug.get(slug);
      if (!col) {
        col = { slug, title: label, productHandles: [] };
        bySlug.set(slug, col);
      }
      if (!col.productHandles.includes(handle)) {
        col.productHandles.push(handle);
      }
    }
  }

  const collections = [...bySlug.values()];
  const redirects = [];
  for (const col of collections) {
    const to = `/collection/${col.slug}`;
    redirects.push({ from: `/collections/${col.slug}`, to, status: 301 });
    redirects.push({ from: `/product-category/${col.slug}`, to, status: 301 });
  }

  return { collections, redirects };
}
