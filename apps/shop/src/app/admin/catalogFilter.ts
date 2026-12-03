import { isExampleProduct } from "./exampleProducts";
import { hasTag } from "./productTags";
import { publicationState, type StockInfo } from "./catalogList";

export type CatalogViewFilter =
  | "all"
  | "published"
  | "draft"
  | "low"
  | "soldOut"
  | "attention"
  | "noPhoto"
  | "unsold";

export type CatalogFilterCounts = Record<CatalogViewFilter, number>;

export function catalogFilterCounts(
  rows: readonly any[],
  {
    reasons,
    stockOf,
    unsold,
  }: {
    reasons: ReadonlyMap<string, string[]>;
    stockOf: (b: any) => StockInfo;
    unsold: ReadonlyMap<string, number | null> | null;
  },
): CatalogFilterCounts {
  const counts: CatalogFilterCounts = {
    all: rows.length,
    published: 0,
    draft: 0,
    low: 0,
    soldOut: 0,
    attention: 0,
    noPhoto: 0,
    unsold: unsold?.size ?? 0,
  };
  for (const b of rows) {
    const pub = publicationState(b);
    if (pub === "published") counts.published += 1;
    else if (pub === "draft") counts.draft += 1;
    const stock = stockOf(b);
    if (stock.kind === "low") counts.low += 1;
    else if (stock.kind === "soldout") counts.soldOut += 1;
    const r = reasons.get(b.id) || [];
    if (r.length > 0) counts.attention += 1;
    if (!isExampleProduct(b) && r.includes("No photo")) counts.noPhoto += 1;
  }
  return counts;
}

export function filterCatalogBooks(
  rows: readonly any[],
  {
    view,
    query,
    tag,
    reasons,
    stockOf,
    unsold,
  }: {
    view: CatalogViewFilter;
    query: string;
    tag: string;
    reasons: ReadonlyMap<string, string[]>;
    stockOf: (b: any) => StockInfo;
    unsold: ReadonlyMap<string, number | null> | null;
  },
): any[] {
  const q = query.trim().toLowerCase();
  let list = rows;

  if (view === "published") list = list.filter((b) => publicationState(b) === "published");
  else if (view === "draft") list = list.filter((b) => publicationState(b) === "draft");
  else if (view === "low") list = list.filter((b) => stockOf(b).kind === "low");
  else if (view === "soldOut") list = list.filter((b) => stockOf(b).kind === "soldout");
  else if (view === "attention") list = list.filter((b) => (reasons.get(b.id) || []).length > 0);
  else if (view === "noPhoto") list = list.filter((b) => !isExampleProduct(b) && (reasons.get(b.id) || []).includes("No photo"));
  else if (view === "unsold" && unsold) list = list.filter((b) => unsold.has(b.id));

  if (tag) list = list.filter((b) => hasTag(b, tag));

  if (q) {
    list = list.filter((b) => {
      const tags = Array.isArray(b.tags) ? b.tags.join(" ") : "";
      return [b.title, b.author, b.isbn, b.sku, tags].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }

  return [...list];
}
