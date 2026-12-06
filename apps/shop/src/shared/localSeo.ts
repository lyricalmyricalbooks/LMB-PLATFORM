// Local SEO & Google Local Product Inventory Feed helpers, shared between storefront, build, and Cloud Functions.
// Pure: no Firebase, no DOM, no network.

function escapeXml(value: unknown): string {
  return String(value ?? "").replace(/[<>&"']/g, (ch) => {
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === "&") return "&amp;";
    if (ch === '"') return "&quot;";
    return "&apos;";
  });
}

/**
 * Generates Google Merchant Center Local Product Inventory Feed XML (`local-inventory-feed.xml`)
 * so nearby shoppers searching "in stock near me" see live shelf stock & pickup availability.
 */
export function buildLocalInventoryFeedXml(input: {
  storeCode: string;
  siteUrl: string;
  currency?: string;
  books: any[];
  pickupEnabled?: boolean;
  sameDayCutoffHour?: number;
}): string {
  const storeCode = String(input.storeCode || "").trim();
  const base = String(input.siteUrl || "").replace(/\/+$/, "");
  const currency = String(input.currency || "CAD").toUpperCase();
  const pickupMethod = input.pickupEnabled ? "buy" : "not supported";
  const pickupSla = input.pickupEnabled ? "same_day" : "";

  const items = (input.books || [])
    .filter((b) => b && (!b.status || b.status === "published") && !b.isDigital)
    .map((book) => {
      const qty = Math.max(0, Math.floor(Number(book.stock) || 0));
      const avail = qty <= 0 ? "out_of_stock" : qty <= 3 ? "limited_availability" : "in_stock";
      const priceVal = Number(book.isOnSale && Number(book.salePrice) > 0 ? book.salePrice : (book.price ?? book.retailPrice ?? 0));
      const price = `${Math.max(0, priceVal).toFixed(2)} ${currency}`;
      return [
        "    <item>",
        `      <g:store_code>${escapeXml(storeCode)}</g:store_code>`,
        `      <g:id>${escapeXml(book.id)}</g:id>`,
        `      <g:quantity>${qty}</g:quantity>`,
        `      <g:availability>${avail}</g:availability>`,
        `      <g:price>${escapeXml(price)}</g:price>`,
        `      <g:pickup_method>${escapeXml(pickupMethod)}</g:pickup_method>`,
        ...(pickupSla ? [`      <g:pickup_sla>${escapeXml(pickupSla)}</g:pickup_sla>`] : []),
        "    </item>",
      ].join("\n");
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${escapeXml(storeCode || "Local Inventory")}</title>`,
    `    <link>${escapeXml(base || "/")}</link>`,
    ...items,
    "  </channel>",
    "</rss>",
  ].join("\n");
}

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const normPhone = (v: unknown) => String(v ?? "").replace(/[^0-9+]/g, "");

/** Audits Name, Address, Phone, and City consistency across Footer, Schema JSON-LD, and Merchant Profile. */
export function auditNapConsistency(input: {
  footer?: { name?: string; address?: string; phone?: string; city?: string };
  schema?: { name?: string; address?: string; phone?: string; city?: string };
  profile?: { name?: string; address?: string; phone?: string; city?: string };
}): { consistent: boolean; issues: Array<{ field: string; detail: string }> } {
  const issues: Array<{ field: string; detail: string }> = [];
  const check = (field: string, normalizer: (v: unknown) => string) => {
    const vals = [
      { src: "Footer", val: normalizer((input.footer as any)?.[field]) },
      { src: "Search markup", val: normalizer((input.schema as any)?.[field]) },
      { src: "Shop settings", val: normalizer((input.profile as any)?.[field]) },
    ].filter((x) => x.val !== "");
    if (vals.length < 2) return;
    const unique = new Set(vals.map((v) => v.val));
    if (unique.size > 1) {
      issues.push({
        field,
        detail: `${field} differs across ${vals.map((v) => v.src).join(", ")}. Match them identically for Local Search.`,
      });
    }
  };

  check("name", norm);
  check("address", norm);
  check("phone", normPhone);
  check("city", norm);

  return { consistent: issues.length === 0, issues };
}

/** Builds a Google Business Profile review invite URL & plain-English prompt when `googlePlaceId` is valid. */
export function buildLocalReviewPrompt(input: {
  shopName: string;
  googlePlaceId: string;
  customerName?: string;
  itemTitle?: string;
}): { url: string; message: string } | null {
  const placeId = String(input.googlePlaceId || "").trim();
  if (!/^[A-Za-z0-9_-]{10,120}$/.test(placeId)) return null;
  const shop = String(input.shopName || "our shop").trim();
  const who = String(input.customerName || "").trim();
  const item = String(input.itemTitle || "").trim();
  const greeting = who ? `Hi ${who}, thanks` : "Thanks";
  const about = item ? ` for picking up ${item} at ${shop}` : ` for visiting ${shop}`;
  const url = `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
  return {
    url,
    message: `${greeting}${about}! If you have 30 seconds, a quick Google review helps neighbors find us: ${url}`,
  };
}
