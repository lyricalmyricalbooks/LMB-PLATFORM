import { isExampleProduct } from "../exampleProducts";
import { attentionReasons } from "../needsAttention";
import { publicationState, stockInfo } from "../catalogList";
import type { ReadinessItem } from "../launchReadiness";

export type StoreHealthItem = {
  id: string;
  label: string;
  detail: string;
  actionLabel: string;
  targetTab: string;
};

/**
 * Pure store-health check for Home: turns silent catalog/setup gaps into
 * plain-English, 1-click fix items without duplicating alerts already shown.
 */
export function buildStoreHealth({
  books,
  readiness,
  services = false,
  w = (s: string) => s,
}: {
  books: any[] | null;
  readiness: ReadinessItem[] | null;
  services?: boolean;
  w?: (s: string) => string;
}): StoreHealthItem[] {
  const items: StoreHealthItem[] = [];

  if (!services && Array.isArray(books)) {
    const byId = new Map<string, any>(books.map((b) => [b.id, b]));
    const real = books.filter((b) => !isExampleProduct(b));

    let missingPhotos = 0;
    let drafts = 0;
    let outOfStock = 0;

    for (const b of real) {
      const pub = publicationState(b);
      if (pub === "draft") drafts += 1;
      if (pub !== "published") continue;
      const stock = stockInfo(b, (id) => byId.get(id));
      const reasons = attentionReasons(b, stock, true);
      if (reasons.includes("No photo")) missingPhotos += 1;
      if (stock.kind === "soldout") outOfStock += 1;
    }

    if (missingPhotos > 0) {
      items.push({
        id: "missing-photos",
        label: w(missingPhotos === 1 ? "1 live book has no photo" : `${missingPhotos} live books have no photo`),
        detail: "Adding a photo makes shoppers much more likely to click.",
        actionLabel: "Add photos",
        targetTab: "catalog",
      });
    }

    if (outOfStock > 0) {
      items.push({
        id: "out-of-stock",
        label: w(outOfStock === 1 ? "1 live book is sold out" : `${outOfStock} live books are sold out`),
        detail: "Update stock counts or hide items you won't restock.",
        actionLabel: "Check stock",
        targetTab: "inventory",
      });
    }

    if (drafts > 0) {
      items.push({
        id: "drafts",
        label: w(drafts === 1 ? "1 draft book isn't on your shop yet" : `${drafts} draft books aren't on your shop yet`),
        detail: "Publish drafts when you're ready for shoppers to buy them.",
        actionLabel: "Review drafts",
        targetTab: "catalog",
      });
    }
  }

  if (Array.isArray(readiness)) {
    const SKIP_READY = new Set(["books", "first-sale", "deployment", "hosting"]);
    for (const r of readiness) {
      if (r.status === "ok") continue;
      // Avoid duplicating product/service count items already covered above, and the things the setup guide or Grow
      // your shop already lists (a first sale; the shop's own hosting is the platform's, never the owner's job).
      if (SKIP_READY.has(r.id)) continue;
      items.push({
        id: `ready-${r.id}`,
        label: r.label,
        detail: r.detail || "Finish this so shoppers have everything they need.",
        actionLabel: r.action || "Fix",
        targetTab: r.tab,
      });
    }
  }

  return items;
}
