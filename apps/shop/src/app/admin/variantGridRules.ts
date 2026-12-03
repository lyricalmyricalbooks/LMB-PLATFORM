// Every combination at a glance (11 November 2026): the product editor's grid for a product sold in options (size,
// colour…). Pure: the figures over the grid and "same for every row". Only variants made from the options are here;
// a books shop's plain editions never reach it (BookEditor shows the grid only when `usesOptionPicker`).

export type GridVariant = { id: string; price?: unknown; stock?: unknown; stockLevel?: unknown; [key: string]: any };

/** A variant's stock read the way the server does: stockLevel first, then stock. */
export const gridStock = (v: GridVariant): number => {
  const n = Math.floor(Number(v?.stockLevel !== undefined && v?.stockLevel !== "" ? v.stockLevel : v?.stock));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const okPrice = (p: number) => Number.isFinite(p) && p >= 0;

export type GridSummary = { count: number; units: number; soldOut: number; low: number; minPrice: number | null; maxPrice: number | null; notMade: number };

/** A combination the shop doesn't make (sizes and colours plan step 2): left out of the figures and of "every row". */
export const notMadeRow = (v: GridVariant): boolean => v?.notMade === true;

/** The figures over the grid: combinations, units on hand, how many are sold out or low, and the price range. */
export function gridSummary(variants: GridVariant[], lowLine: number): GridSummary {
  const all = Array.isArray(variants) ? variants.filter((v) => v && v.id) : [];
  const list = all.filter((v) => !notMadeRow(v));
  const prices = list.filter((v) => v.price !== "" && v.price != null).map((v) => Number(v.price)).filter((p) => okPrice(p));
  const stocks = list.map(gridStock);
  return {
    count: list.length,
    units: stocks.reduce((a, b) => a + b, 0),
    soldOut: stocks.filter((n) => n <= 0).length,
    low: stocks.filter((n) => n > 0 && n <= lowLine).length,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    notMade: all.length - list.length,
  };
}

/** A field "same for every row" can write (sizes and colours plan step 5 adds the sale price). */
export type FillField = "price" | "stock" | "salePrice";

/**
 * "Same for every row": one price, sale price or stock count written on every combination, or only on the ticked
 * ones (`only`, sizes and colours plan step 5). Stock counted in the stockroom (`locked`) is left alone, as the
 * editor's own stock box is, and not-made rows are skipped. A value that isn't a whole, non-negative number (stock)
 * or a non-negative amount (prices) changes nothing: the editor keeps the button off until it is one.
 */
export function fillEvery(variants: GridVariant[], field: FillField, raw: string, locked: (id: string) => boolean = () => false, only?: ReadonlySet<string> | null): GridVariant[] {
  const value = parseFill(field, raw);
  if (value === null) return variants;
  return (variants || []).map((v) => {
    if (!v?.id || notMadeRow(v) || (only && only.size && !only.has(v.id))) return v;
    if (field !== "stock") return { ...v, [field]: value };
    if (locked(v.id)) return v;
    return { ...v, stock: value, stockLevel: value };
  });
}

/** The rows with one choice ("All Red", "All M"): the quick ticks over the grid. */
export function rowsWith(variants: GridVariant[], optionName: string, value: string): string[] {
  return (variants || []).filter((v) => v?.id && v.options && typeof v.options === "object" && v.options[optionName] === value).map((v) => v.id);
}

/** A combination's sale price that the shop would charge: a positive amount below its own price, else null. */
export function rowSalePrice(v: GridVariant): number | null {
  const sale = Number(v?.salePrice), own = Number(v?.price);
  return v?.salePrice !== "" && v?.salePrice != null && sale > 0 && Number.isFinite(own) && sale < own ? sale : null;
}

/** The typed "same for every row" value, or null when it can't be used. */
export function parseFill(field: FillField, raw: string): number | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0) return null;
  if (field === "stock") return Number.isInteger(n) && n <= 1_000_000 ? n : null;
  return Math.round(n * 100) / 100;
}

/** The option that holds sizes ("Size", "Ring size", "Shoe size"), or null when the product has none. */
export function sizeOptionOf(options: { name: string; values: string[] }[]): { name: string; values: string[] } | null {
  return options.find((o) => /size/i.test(o.name) && o.values.length > 1) || null;
}

/**
 * Adding products round 3, "a price bump for bigger sizes": every combination gets `base`, and those whose size is
 * `from` or bigger (later in the size list) get `base + extra`. Running it again gives the same prices, never stacked.
 * Rows whose size isn't on the list keep their price.
 */
export function bumpBySize(variants: GridVariant[], size: { name: string; values: string[] }, from: string, base: number, extra: number): GridVariant[] {
  const start = size.values.indexOf(from);
  if (start < 0 || !okPrice(base) || !okPrice(extra)) return variants;
  const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
  return (variants || []).map((v) => {
    if (!v?.id) return v;
    const at = size.values.findIndex((s) => norm(s) === norm(v.options?.[size.name]));
    if (at < 0) return v;
    return { ...v, price: Math.round((base + (at >= start ? extra : 0)) * 100) / 100 };
  });
}

/**
 * Turns a combination on ("Sold") or off ("Not made"). Off empties its stock, as a combination the shop doesn't make
 * holds none; its price and item code stay, so turning it back on is one tap.
 */
export function setMade(variants: GridVariant[], id: string, made: boolean): GridVariant[] {
  return (variants || []).map((v) => {
    if (!v || v.id !== id) return v;
    if (made) { const { notMade: _off, ...rest } = v; return rest as GridVariant; }
    return { ...v, notMade: true, stock: 0, stockLevel: 0 };
  });
}
