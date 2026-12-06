export type AnswerFirstSummary = {
  tldr: string;
  specs: Array<{ label: string; value: string }>;
  bestFor: string[];
};

/**
 * Generates an extractable "Answer-First" GEO summary block (TL;DR, key specs, and "Best for" bullets)
 * designed for clean citation by Google AI Overviews, ChatGPT Search, and Perplexity.
 */
export function buildAnswerFirstSummary(
  book: any,
  opts: { currency?: string; returnDays?: number; shipsInDays?: number } = {},
): AnswerFirstSummary {
  const title = String(book?.title || "This edition").trim();
  const creator = String(book?.subtitle || book?.authorName || "").trim();
  const price = Number(book?.isOnSale && Number(book?.salePrice) > 0 ? book.salePrice : (book?.price ?? book?.retailPrice ?? 0));
  const currency = String(opts.currency || "CAD").toUpperCase();
  const format = String(book?.format || "").trim();

  const parts = [`${title}${creator ? ` by ${creator}` : ""}`];
  if (format) parts.push(`in ${format}`);
  if (Number.isFinite(price) && price > 0) parts.push(`priced at ${price.toFixed(2)} ${currency}`);
  const tldr = `${parts.join(" ")}.`;

  const specs: Array<{ label: string; value: string }> = [];
  if (format) specs.push({ label: "Format", value: format });
  if (book?.isbn13 || book?.isbn) specs.push({ label: "ISBN", value: String(book.isbn13 || book.isbn) });
  if (book?.pages) specs.push({ label: "Length", value: `${book.pages} pages` });
  if (book?.material) specs.push({ label: "Material", value: String(book.material) });
  if (opts.shipsInDays) specs.push({ label: "Dispatch", value: `Ships in ${opts.shipsInDays} business days` });
  if (typeof opts.returnDays === "number" && opts.returnDays > 0) {
    specs.push({ label: "Returns", value: `${opts.returnDays}-day returns` });
  }

  const bestFor = Array.isArray(book?.categories) && book.categories.length
    ? book.categories.slice(0, 4).map((c: string) => `Readers interested in ${c}`)
    : ["Independent press collectors and thoughtful gifting"];

  return { tldr, specs, bestFor };
}

/** Returns true when a high-value page has not been reviewed/refreshed in `maxAgeDays` (default 90 days). */
export function needsFreshnessRefresh(updatedAt: unknown, nowMs: number = Date.now(), maxAgeDays = 90): boolean {
  const ms = Date.parse(String(updatedAt || ""));
  if (!Number.isFinite(ms)) return true;
  return (nowMs - ms) >= maxAgeDays * 86_400_000;
}
