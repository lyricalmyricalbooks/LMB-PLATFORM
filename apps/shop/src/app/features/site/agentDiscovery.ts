import { sellsBooks } from "../../../shared/shopSells";

export type AgentCatalogInput = {
  shopName: string;
  siteUrl: string;
  currency: string;
  sellsBooks?: unknown;
  books: any[];
  shippingCountries?: string[];
  returnDays?: number;
};

/**
 * Generates an agent-friendly JSON commerce manifest (`/agent-commerce.json`)
 * describing shop policies, supported currencies, checkout endpoint, and live inventory.
 */
export function buildAgentCatalogManifest(input: AgentCatalogInput) {
  const origin = String(input.siteUrl || "").replace(/\/+$/, "");
  const isBookshop = sellsBooks(input.sellsBooks as any);
  const currency = String(input.currency || "CAD").toUpperCase();
  const products = (input.books || [])
    .filter((b) => b && (b.status === "published" || !b.status))
    .map((b) => {
      const stock = b.stock === undefined || b.stock === null ? null : Number(b.stock);
      const inStock = stock === null || stock > 0 || b.backorder === true;
      const slug = encodeURIComponent(String(b.slug || b.id || ""));
      return {
        id: String(b.id || ""),
        title: String(b.title || ""),
        ...(b.subtitle || b.authorName ? { creator: String(b.subtitle || b.authorName) } : {}),
        ...(isBookshop && (b.isbn13 || b.isbn) ? { isbn13: String(b.isbn13 || b.isbn) } : {}),
        price: Number(b.price || b.retailPrice || 0),
        currency,
        availability: b.preorder ? "preorder" : inStock ? "in_stock" : "out_of_stock",
        url: origin ? `${origin}/${isBookshop ? "books" : "products"}/${slug}` : `/${isBookshop ? "books" : "products"}/${slug}`,
      };
    });

  return {
    schemaVersion: "1.0",
    shop: {
      name: String(input.shopName || "Independent Shop"),
      url: origin || "/",
      currency,
      category: isBookshop ? "books" : "goods",
      checkoutUrl: origin ? `${origin}/checkout` : "/checkout",
    },
    policies: {
      shippingCountries: input.shippingCountries?.length ? input.shippingCountries : ["CA", "US"],
      returnDays: Math.max(0, Math.floor(Number(input.returnDays) || 0)),
    },
    products,
  };
}

/** Generates an enhanced `llms.txt` directory pointing AI agents to machine-readable endpoints. */
export function buildEnhancedLlmsTxt(input: {
  shopName: string;
  siteUrl: string;
  description?: string;
  currency?: string;
  books?: any[];
  collections?: string[];
}): string {
  const origin = String(input.siteUrl || "").replace(/\/+$/, "");
  const lines = [
    `# ${input.shopName || "Independent Shop"}`,
    "",
    input.description ? `> ${input.description}` : "> Independent storefront powered by Colophon.",
    "",
    "## Machine-Readable Catalog & Discovery",
    `- Agent Commerce Manifest: ${origin}/agent-commerce.json`,
    `- Storefront Data: ${origin}/storefront-data.json`,
    `- Sitemap: ${origin}/sitemap.xml`,
    `- Currency: ${String(input.currency || "CAD").toUpperCase()}`,
  ];

  if (input.collections?.length) {
    lines.push("", "## Collections", ...input.collections.slice(0, 12).map((c) => `- ${c}`));
  }
  if (input.books?.length) {
    lines.push(
      "",
      "## Featured Catalog",
      ...input.books.slice(0, 20).map((b) => `- ${b.title || "Item"} (${Number(b.price || b.retailPrice || 0).toFixed(2)} ${String(input.currency || "CAD").toUpperCase()})`),
    );
  }
  return lines.join("\n") + "\n";
}
