import { describedAlt } from "../features/site/photoAlt";
import { needsFreshnessRefresh } from "../features/site/geoAnswerBlocks";
import { flattenRedirectChains, type Redirect } from "../features/site/redirects";

export type SeoAuditIssue = {
  id: string;
  severity: "critical" | "warn" | "tip";
  title: string;
  detail: string;
  targetTab: string;
  count?: number;
};

export type ShopSeoAuditReport = {
  score: number;
  issues: SeoAuditIssue[];
  passedChecks: number;
  totalChecks: number;
};

function wordCount(raw: unknown): number {
  const plain = String(raw || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return plain ? plain.split(" ").length : 0;
}

/** Runs a store-wide plain-English SEO audit and returns a 0–100 score plus prioritized fixes. */
export function auditShopSeoHealth(input: {
  books?: any[];
  pages?: any[];
  settings?: any;
  redirects?: Redirect[];
  nowMs?: number;
}): ShopSeoAuditReport {
  const now = input.nowMs ?? Date.now();
  const liveBooks = (input.books || []).filter((b) => b && (!b.status || b.status === "published"));
  const livePages = (input.pages || []).filter((p) => p && p.status === "published");
  const issues: SeoAuditIssue[] = [];
  let passedChecks = 0;
  const totalChecks = 6;

  // 1. Missing or duplicate titles / descriptions
  const titleCounts = new Map<string, number>();
  let missingMeta = 0;
  for (const b of liveBooks) {
    const t = String(b.seoTitle || b.title || "").trim().toLowerCase();
    if (!t) missingMeta += 1;
    else titleCounts.set(t, (titleCounts.get(t) || 0) + 1);
    if (!String(b.seoDescription || b.description || "").trim()) missingMeta += 1;
  }
  const dupTitles = [...titleCounts.values()].filter((c) => c > 1).length;
  if (missingMeta > 0 || dupTitles > 0) {
    issues.push({
      id: "meta-titles",
      severity: "critical",
      title: "Missing or duplicate search titles and descriptions",
      detail: `${missingMeta} missing search field(s) and ${dupTitles} duplicate title(s) across live items.`,
      targetTab: "books",
      count: missingMeta + dupTitles,
    });
  } else {
    passedChecks += 1;
  }

  // 2. Photos missing descriptive alt text
  let missingAlt = 0;
  for (const b of liveBooks) {
    for (const p of Array.isArray(b.photos) ? b.photos : []) {
      if (p?.url && !describedAlt(p.altText)) missingAlt += 1;
    }
  }
  if (missingAlt > 0) {
    issues.push({
      id: "missing-alt",
      severity: "warn",
      title: `${missingAlt} product photo${missingAlt === 1 ? " is" : "s are"} missing a description`,
      detail: "Add plain photo descriptions so Google Images and screen readers understand each photo.",
      targetTab: "books",
      count: missingAlt,
    });
  } else {
    passedChecks += 1;
  }

  // 3. Thin descriptions (< 80 words)
  const thin = liveBooks.filter((b) => wordCount(b.description) < 80).length;
  if (thin > 0) {
    issues.push({
      id: "thin-descriptions",
      severity: "tip",
      title: `${thin} listing${thin === 1 ? " has" : "s have"} short descriptions (under 80 words)`,
      detail: "Adding a few concrete sentences about materials, sizing, or edition details helps shoppers and AI search.",
      targetTab: "books",
      count: thin,
    });
  } else {
    passedChecks += 1;
  }

  // 4. Redirect chains / loops
  const chainReport = flattenRedirectChains(input.redirects || []);
  if (chainReport.collapsedCount > 0 || chainReport.loopsRemoved > 0) {
    issues.push({
      id: "redirect-chains",
      severity: "warn",
      title: "Redirect chains or loops detected",
      detail: `${chainReport.collapsedCount} multi-hop chain(s) and ${chainReport.loopsRemoved} loop(s) can slow Google crawling.`,
      targetTab: "studio",
      count: chainReport.collapsedCount + chainReport.loopsRemoved,
    });
  } else {
    passedChecks += 1;
  }

  // 5. Stale catalog/pages (> 90 days)
  const staleCount = [...liveBooks, ...livePages].filter((x) => needsFreshnessRefresh(x.updatedAt, now, 90)).length;
  if (staleCount > 0 && liveBooks.length + livePages.length > 0) {
    issues.push({
      id: "stale-content",
      severity: "tip",
      title: `${staleCount} published page${staleCount === 1 ? "" : "s"} haven't been refreshed in 90+ days`,
      detail: "Refreshing descriptions or FAQs periodically helps both Google and AI answer engines trust your listings.",
      targetTab: "books",
      count: staleCount,
    });
  } else {
    passedChecks += 1;
  }

  // 6. Store identity / local area info
  const loc = input.settings?.info?.location || input.settings?.location || {};
  if (!String(loc.city || "").trim() || !String(loc.country || "").trim()) {
    issues.push({
      id: "local-profile",
      severity: "warn",
      title: "Add your shop city and country for Local Search",
      detail: "Helps nearby shoppers find you in Google Search and Maps.",
      targetTab: "settings",
    });
  } else {
    passedChecks += 1;
  }

  const penalty = issues.reduce((sum, i) => sum + (i.severity === "critical" ? 20 : i.severity === "warn" ? 12 : 6), 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const rank = { critical: 0, warn: 1, tip: 2 } as const;
  return {
    score,
    issues: issues.sort((a, b) => rank[a.severity] - rank[b.severity]),
    passedChecks,
    totalChecks,
  };
}

function truncateAtWord(text: string, max: number): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const sp = slice.lastIndexOf(" ");
  return (sp > max * 0.5 ? slice.slice(0, sp) : slice) + "…";
}

/** Computes realistic desktop & mobile Google SERP preview snippets with rich merchant pills. */
export function buildSerpPreview(input: {
  title: string;
  description: string;
  url: string;
  siteName?: string;
  price?: number;
  currency?: string;
  inStock?: boolean;
  rating?: number;
  reviewCount?: number;
  returnDays?: number;
}) {
  const badges: string[] = [];
  if (typeof input.rating === "number" && input.rating > 0 && Number(input.reviewCount) > 0) {
    badges.push(`${input.rating.toFixed(1)} ★ (${input.reviewCount})`);
  }
  if (typeof input.price === "number" && input.price > 0) {
    badges.push(`${input.price.toFixed(2)} ${String(input.currency || "CAD").toUpperCase()}`);
  }
  if (typeof input.inStock === "boolean") {
    badges.push(input.inStock ? "In stock" : "Out of stock");
  }
  if (typeof input.returnDays === "number" && input.returnDays > 0) {
    badges.push(`${input.returnDays}-day returns`);
  }

  return {
    desktop: {
      title: truncateAtWord(input.title, 60),
      description: truncateAtWord(input.description, 155),
    },
    mobile: {
      title: truncateAtWord(input.title, 55),
      description: truncateAtWord(input.description, 120),
    },
    breadcrumbUrl: String(input.url || "").replace(/^https?:\/\//i, ""),
    badges,
  };
}

function escapeXml(v: unknown): string {
  return String(v ?? "").replace(/[<>&"']/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[ch]!));
}

/** Generates a branded 1200×630 Open Graph SVG card for social link previews. */
export function buildDynamicOgCardSvg(input: {
  title: string;
  subtitle?: string;
  priceText?: string;
  shopName: string;
  badge?: string;
  bgColor?: string;
  fgColor?: string;
  accentColor?: string;
}): string {
  const bg = escapeXml(input.bgColor || "#0b0b0f");
  const fg = escapeXml(input.fgColor || "#ffffff");
  const accent = escapeXml(input.accentColor || "#e8402a");
  const shop = escapeXml(truncateAtWord(input.shopName || "Colophon Shop", 36));
  const title = escapeXml(truncateAtWord(input.title || "Featured Edition", 48));
  const sub = escapeXml(truncateAtWord(input.subtitle || "", 60));
  const price = escapeXml(input.priceText || "");
  const badge = escapeXml(input.badge || "");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">`,
    `  <rect width="1200" height="630" fill="${bg}" />`,
    `  <rect x="48" y="48" width="1104" height="534" rx="24" fill="none" stroke="${accent}" stroke-width="3" opacity="0.65" />`,
    `  <text x="90" y="128" fill="${accent}" font-family="system-ui, sans-serif" font-size="24" font-weight="700" letter-spacing="3">${shop}</text>`,
    ...(badge ? [`  <text x="1110" y="128" text-anchor="end" fill="${fg}" font-family="system-ui, sans-serif" font-size="22" font-weight="700" opacity="0.85">${badge}</text>`] : []),
    `  <text x="90" y="300" fill="${fg}" font-family="system-ui, sans-serif" font-size="56" font-weight="800">${title}</text>`,
    ...(sub ? [`  <text x="90" y="366" fill="${fg}" font-family="system-ui, sans-serif" font-size="30" opacity="0.78">${sub}</text>`] : []),
    ...(price ? [`  <text x="90" y="510" fill="${accent}" font-family="system-ui, sans-serif" font-size="40" font-weight="800">${price}</text>`] : []),
    `</svg>`,
  ].join("\n");
}

/** Aggregates storefront search queries that returned 0 results so merchants can add matching tags or products. */
export function zeroResultSearchOpportunities(
  searchEvents: Array<{ query?: string; resultCount?: number }>,
  { minCount = 2, limit = 15 }: { minCount?: number; limit?: number } = {},
): Array<{ query: string; searches: number }> {
  const counts = new Map<string, number>();
  for (const ev of searchEvents || []) {
    if (Number(ev?.resultCount) > 0) continue;
    const q = String(ev?.query || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (q.length < 2) continue;
    counts.set(q, (counts.get(q) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= minCount)
    .map(([query, searches]) => ({ query, searches }))
    .sort((a, b) => b.searches - a.searches || a.query.localeCompare(b.query))
    .slice(0, limit);
}
