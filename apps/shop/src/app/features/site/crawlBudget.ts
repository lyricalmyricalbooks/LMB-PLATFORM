export const STRIP_TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "sort", "filter", "currency", "lang",
]);

/** Strips tracking, sort, and filter query parameters to produce a clean canonical URL. */
export function canonicalizeStorefrontUrl(rawUrl: string, fallbackOrigin = "https://example.com"): string {
  try {
    const u = new URL(rawUrl, fallbackOrigin);
    for (const key of [...u.searchParams.keys()]) {
      if (STRIP_TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        u.searchParams.delete(key);
      }
    }
    u.hash = "";
    const qs = u.searchParams.toString();
    const path = u.pathname === "/" ? "/" : u.pathname.replace(/\/+$/, "");
    return `${u.origin}${path}${qs ? `?${qs}` : ""}`;
  } catch {
    return rawUrl;
  }
}

/** Robots.txt rules blocking infinite faceted filter/sort/tracking URL combinations. */
export function buildFacetedRobotsDisallow(basePath = ""): string[] {
  const prefix = basePath.replace(/\/+$/, "");
  return [
    `Disallow: ${prefix}/*?*sort=`,
    `Disallow: ${prefix}/*?*filter=`,
    `Disallow: ${prefix}/*?*minPrice=`,
    `Disallow: ${prefix}/*?*maxPrice=`,
    `Disallow: ${prefix}/*?*utm_`,
  ];
}

const SCANNER_NOISE = /(\.php|\.env|wp-admin|wp-login|xmlrpc|\.git\/|cgi-bin)/i;

/** Aggregates real visitor 404 paths (excluding scanner noise) sorted by hit count descending. */
export function rankTop404Paths(
  logs: Array<{ path?: string; count?: number }>,
  { max = 20 }: { max?: number } = {},
): Array<{ path: string; hits: number }> {
  const counts = new Map<string, number>();
  for (const row of logs || []) {
    const raw = String(row?.path || "").split("?")[0].trim().toLowerCase();
    if (!raw || raw === "/" || SCANNER_NOISE.test(raw)) continue;
    const norm = raw.startsWith("/") ? raw.replace(/\/+$/, "") : `/${raw.replace(/\/+$/, "")}`;
    const hits = Math.max(1, Math.floor(Number(row?.count) || 1));
    counts.set(norm, (counts.get(norm) || 0) + hits);
  }
  return [...counts.entries()]
    .map(([path, hits]) => ({ path, hits }))
    .sort((a, b) => b.hits - a.hits || a.path.localeCompare(b.path))
    .slice(0, max);
}

/** Finds published storefront URLs with zero internal links pointing to them. */
export function findOrphanPages(input: {
  books?: Array<{ slug?: string; status?: string }>;
  pages?: Array<{ slug?: string; status?: string }>;
  collections?: Array<{ slug?: string; hidden?: boolean }>;
  journalPosts?: Array<{ slug?: string; status?: string }>;
  productBase?: "books" | "products";
  linkedPaths: string[];
}): string[] {
  const linked = new Set((input.linkedPaths || []).map((p) => String(p || "").split("?")[0].replace(/\/+$/, "").toLowerCase()));
  const base = input.productBase || "books";
  const candidates: string[] = [];

  for (const b of input.books || []) {
    if (b?.slug && (!b.status || b.status === "published")) candidates.push(`/${base}/${encodeURIComponent(b.slug)}`);
  }
  for (const p of input.pages || []) {
    if (p?.slug && p.status === "published") candidates.push(`/page/${encodeURIComponent(p.slug)}`);
  }
  for (const c of input.collections || []) {
    if (c?.slug && !c.hidden) candidates.push(`/collections/${encodeURIComponent(c.slug)}`);
  }
  for (const j of input.journalPosts || []) {
    if (j?.slug && (!j.status || j.status === "published")) candidates.push(`/journal/${encodeURIComponent(j.slug)}`);
  }

  return candidates.filter((path) => !linked.has(path.toLowerCase()));
}
