// An old shop's separate stock download (bring-over page, 23 December 2026): only counts, for products that come over from
// its address or its product file. Two shapes: a line for each place with an Available column, or a column for each place.
// It never adds a product of its own. Pure.
import { parseCsv } from "../catalogImport";
import type { MovedBook } from "../shopMove";

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const FIXED = /^(handle|title|option ?\d (name|value)|sku|hs code|coo|location|bin name|incoming|unavailable|committed|available|on hand|variant packed)( |$)/;
const NOT_STOCK = /price|body|vendor|image|published|status|description/;

export interface StockLine { handle: string; title: string; picks: string[]; sku: string; count: number }

/** The counts in a stock download, places added together; null when the file is something else. */
export function readStockFile(text: string): StockLine[] | null {
  const [heads = [], ...rows] = parseCsv(text);
  const h = heads.map(norm), at = (re: RegExp) => h.findIndex((x) => re.test(x));
  const handle = at(/^handle$/), title = at(/^title$/), sku = at(/^sku$/);
  if (handle < 0 || h.some((x) => NOT_STOCK.test(x))) return null;
  const place = at(/^location$/), available = at(/^available( |$)/), hand = at(/^on hand( current)?$/);
  const counts = place >= 0 ? [available >= 0 ? available : hand].filter((i) => i >= 0)
    : h.map((_, i) => i).filter((i) => h[i] && !FIXED.test(h[i]) && rows.some((r) => String(r[i] ?? "").trim()) && rows.every((r) => /^(-?\d+|not stocked|)$/i.test(String(r[i] ?? "").trim())));
  if (!counts.length) return null;
  const options = [1, 2, 3].map((n) => at(new RegExp(`^option ?${n} value$`))).filter((i) => i >= 0);
  const out = new Map<string, StockLine>();
  for (const r of rows) {
    const cell = (i: number) => (i < 0 ? "" : String(r[i] ?? "").trim());
    if (!cell(handle)) continue;
    const numbers = counts.map(cell).filter((v) => /^-?\d+$/.test(v)).map(Number);
    if (!numbers.length) continue;
    const picks = options.map(cell).filter((v) => v && v.toLowerCase() !== "default title");
    const key = [cell(handle), ...picks].join("\u0000").toLowerCase();
    const was = out.get(key) ?? { handle: cell(handle).toLowerCase(), title: cell(title), picks, sku: cell(sku), count: 0 };
    was.count += numbers.reduce((a, b) => a + b, 0);
    out.set(key, was);
  }
  return [...out.values()].map((l) => ({ ...l, count: Math.max(0, l.count) }));
}

/** How many different products it counts. */
export const stockProducts = (lines: StockLine[]) => new Set(lines.map((l) => l.handle)).size;

const same = (a: string[], b: string[]) => a.length === b.length && [...a].map((x) => x.toLowerCase()).sort().join("\u0000") === [...b].map((x) => x.toLowerCase()).sort().join("\u0000");

/** Puts the counts on the products they belong to. */
export function withStock(books: MovedBook[], lines: StockLine[]): MovedBook[] {
  if (!lines.length) return books;
  const by = new Map<string, StockLine[]>(), named = new Map<string, StockLine[]>();
  for (const l of lines) {
    by.set(l.handle, [...(by.get(l.handle) || []), l]);
    const t = l.title.toLowerCase();
    if (t) named.set(t, [...(named.get(t) || []), l]);
  }
  return books.map((b) => {
    const handles = b.oldPaths.map((p) => p.split("/").filter(Boolean).pop()?.toLowerCase() || "");
    const mine = handles.map((x) => by.get(x)).find(Boolean) ?? named.get((b.cells.Title || "").trim().toLowerCase());
    if (!mine) return b;
    if (b.editions.length < 2) return { ...b, cells: { ...b.cells, Stock: String(mine.reduce((n, l) => n + l.count, 0)) } };
    return { ...b, editions: b.editions.map((e) => {
      const line = mine.find((l) => (e.picks ? same(l.picks, Object.values(e.picks)) : l.picks.join(" / ").toLowerCase() === (e.name || "").toLowerCase())) ?? (e.sku ? mine.find((l) => l.sku === e.sku) : undefined);
      return line ? { ...e, stock: line.count } : e;
    }) };
  });
}
