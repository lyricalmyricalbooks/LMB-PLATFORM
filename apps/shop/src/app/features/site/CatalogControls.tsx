import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { ga4FilterUse, priceFilterValue } from "../../lib/ga4";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { swatchColorFor } from "./colorSwatches";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { displayPrice, showsSale } from "./displayPrice";
import { quickAddChoice } from "./buyable";
import { matchesSearch } from "./bookSearch";
import { compareShopOrder } from "./shopOrder";
import { comingSoonActive } from "./comingSoon";
import { productOptions, usesOptionPicker, valueMade } from "../../../shared/productOptions";

export type SortKey = "featured" | "newest" | "oldest" | "price_asc" | "price_desc" | "title_az" | "title_za";

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "newest", label: "Newest" },
  { key: "oldest", label: "Oldest" },
  { key: "price_asc", label: "Price ↑" },
  { key: "price_desc", label: "Price ↓" },
  { key: "title_az", label: "A → Z" },
  { key: "title_za", label: "Z → A" },
];

export type FormatKey = "paperback" | "hardcover" | "ebook" | "audiobook" | "other";
export const FORMAT_ORDER: FormatKey[] = ["paperback", "hardcover", "ebook", "audiobook", "other"];

/** Which format bucket a catalog format / edition name belongs to (null when blank). */
export function formatKey(value: unknown): FormatKey | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/audio/i.test(text)) return "audiobook";
  if (/e-?book|epub|pdf|digital|kindle|mobi/i.test(text)) return "ebook";
  if (/hard ?cover|hardback|cloth/i.test(text)) return "hardcover";
  if (/paper ?back|soft ?cover|trade paper|perfect.?bound|zine|chapbook|pamphlet/i.test(text)) return "paperback";
  return "other";
}

/** Every format a book can be bought in: its own format plus each edition's. */
export function bookFormats(book: any): FormatKey[] {
  const keys = new Set<FormatKey>();
  const variants = Array.isArray(book?.variants) ? book.variants : [];
  for (const variant of variants) {
    const key = formatKey(variant?.format) || formatKey(variant?.name);
    if (key) keys.add(key);
  }
  const own = book?.isDigital === true || book?.digital === true ? "ebook" : formatKey(book?.format);
  if (own && (!variants.length || !keys.size)) keys.add(own);
  return FORMAT_ORDER.filter(key => keys.has(key));
}

/** Formats present in a list, in display order (the chips only appear when there are two or more). */
export function formatsIn(items: any[]): FormatKey[] {
  const keys = new Set(items.flatMap(bookFormats));
  return FORMAT_ORDER.filter(key => keys.has(key));
}

/** In stock the way the bag sees it: an edition that can be bought, or backorders allowed. */
export function bookInStock(book: any): boolean {
  if (book?.trackInventory && book?.allowBackorder) return true;
  return quickAddChoice(book).inStock;
}

/**
 * Studio › Style › Shop page heading & filters › Book order › "Put sold-out books last"
 * (`soldOutLast`, off by default). Coming soon books aren't sold out: they keep their place.
 */
export function soldOutLastOn(design: any): boolean {
  return design?.soldOutLast === true;
}

export function bookSoldOut(book: any): boolean {
  return !comingSoonActive(book) && !bookInStock(book);
}

/** Moves sold-out books to the end, keeping the chosen order inside each group. */
export function soldOutToEnd<T>(items: T[]): T[] {
  const soldOut = items.filter(bookSoldOut);
  if (!soldOut.length || soldOut.length === items.length) return items;
  return [...items.filter(item => !bookSoldOut(item)), ...soldOut];
}

export type CatalogFilterState = { formats: FormatKey[]; minPrice: string; maxPrice: string; onSale?: boolean; options?: Record<string, string[]> };
export const EMPTY_FILTERS: CatalogFilterState = { formats: [], minPrice: "", maxPrice: "", onSale: false };

const FILTER_OPTIONS = ["size", "colour", "metal", "scent", "material", "stone", "finish", "wood", "glaze", "width", "length", "flavour", "weight"];
const SAME_OPTION: Record<string, string> = { color: "colour", colours: "colour", colors: "colour", sizes: "size", flavor: "flavour", scents: "scent" };
export type OptionFilter = { key: string; name: string; values: { key: string; label: string }[] };

export function optionFilterKey(name: unknown): string | null {
  const plain = String(name ?? "").trim().toLowerCase();
  const key = SAME_OPTION[plain] ?? plain;
  return FILTER_OPTIONS.includes(key) ? key : null;
}

const valueKey = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** A product's ready-made details as the shop's filters read them (products round two, step 3): filter key → labels.
 *  A detail with the same meaning as an option filter (Colour, Material, Pattern…) joins that row. */
function facetsOf(item: any): Array<{ key: string; name: string; labels: string[] }> {
  const raw = item?.kindFacets;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const out: Array<{ key: string; name: string; labels: string[] }> = [];
  for (const [handle, f] of Object.entries(raw as Record<string, any>)) {
    if (!/^[a-z0-9-]{1,60}$/.test(handle) || !f || typeof f.name !== "string" || !Array.isArray(f.values)) continue;
    const labels = f.values.map((v: unknown) => (Array.isArray(v) ? String(v[1] ?? "").trim() : "")).filter(Boolean);
    if (labels.length) out.push({ key: optionFilterKey(handle) ?? `d-${handle}`, name: f.name.trim(), labels });
  }
  return out;
}

/** At most this many detail rows (beyond size, colour and the other option rows), so the filters stay short. */
const MAX_DETAIL_FILTERS = 6;

export function optionFiltersIn(items: any[]): OptionFilter[] {
  const found = new Map<string, { name: string; values: Map<string, string> }>();
  for (const item of items) {
    const picker = usesOptionPicker(item);
    for (const option of productOptions(item)) {
      const key = optionFilterKey(option.name);
      if (!key) continue;
      const entry = found.get(key) ?? { name: option.name.trim(), values: new Map() };
      for (const value of option.values) {
        // A value no combination is made in (sizes and colours plan step 2) isn't offered as a filter.
        if (picker && !valueMade(item, option.name, value)) continue;
        const v = valueKey(value); if (v && !entry.values.has(v)) entry.values.set(v, String(value).trim());
      }
      found.set(key, entry);
    }
    for (const facet of facetsOf(item)) {
      const entry = found.get(facet.key) ?? { name: facet.name, values: new Map() };
      for (const label of facet.labels) { const v = valueKey(label); if (v && !entry.values.has(v)) entry.values.set(v, label); }
      found.set(facet.key, entry);
    }
  }
  const row = (key: string): OptionFilter[] => {
    const entry = found.get(key);
    return entry && entry.values.size >= 2 ? [{ key, name: entry.name, values: [...entry.values].map(([k, label]) => ({ key: k, label })) }] : [];
  };
  const details = [...found.keys()].filter((k) => k.startsWith("d-"))
    .sort((a, b) => found.get(a)!.name.localeCompare(found.get(b)!.name))
    .flatMap(row).slice(0, MAX_DETAIL_FILTERS);
  return [...FILTER_OPTIONS.flatMap(row), ...details];
}

export function matchesOptions(item: any, picked: Record<string, string[]>): boolean {
  const wanted = Object.entries(picked).filter(([, values]) => values.length);
  if (!wanted.length) return true;
  const fits = (own: Map<string, Set<string>>) => wanted.every(([key, values]) => values.some((v) => own.get(key)?.has(v)));
  const variants = (Array.isArray(item?.variants) ? item.variants : [])
    .filter((v: any) => v && v.options && typeof v.options === "object" && Object.keys(v.options).length);
  // The product's details apply to every one of its combinations.
  const withFacets = (own: Map<string, Set<string>>) => {
    for (const facet of facetsOf(item)) own.set(facet.key, new Set([...(own.get(facet.key) ?? []), ...facet.labels.map(valueKey)]));
    return own;
  };
  if (variants.length) {
    return variants.some((v: any) => {
      const own = new Map<string, Set<string>>();
      for (const [name, value] of Object.entries(v.options)) {
        const key = optionFilterKey(name);
        if (key) own.set(key, new Set([...(own.get(key) ?? []), valueKey(value)]));
      }
      return fits(withFacets(own));
    });
  }
  const own = withFacets(new Map<string, Set<string>>());
  for (const option of productOptions(item)) {
    const key = optionFilterKey(option.name);
    if (key) own.set(key, new Set([...(own.get(key) ?? []), ...option.values.map(valueKey)]));
  }
  return fits(own);
}

export function priceRangeFor(filters: CatalogFilterState, rate = 1): [number, number] {
  const bound = (value: string, fallback: number) => {
    const n = Number(String(value).replace(",", "."));
    return String(value).trim() && Number.isFinite(n) && n >= 0 ? n / (rate > 0 ? rate : 1) : fallback;
  };
  return [Math.max(0, bound(filters.minPrice, 0) - 0.005), bound(filters.maxPrice, Infinity) + 0.005];
}

export function filterView(items: any[]): { availableFormats: FormatKey[]; showPrice: boolean; hasSale: boolean; optionFilters: OptionFilter[] } {
  return { availableFormats: formatsIn(items), showPrice: new Set(items.map(item => displayPrice(item))).size >= 2, hasSale: items.some(item => showsSale(item)), optionFilters: optionFiltersIn(items) };
}

function appliedOptions(filters: CatalogFilterState, view: { optionFilters?: OptionFilter[] }): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const filter of view.optionFilters ?? []) {
    const values = (filters.options?.[filter.key] ?? []).filter((v) => filter.values.some((x) => x.key === v));
    if (values.length) out[filter.key] = values;
  }
  return out;
}

export function appliedFilters(filters: CatalogFilterState, view: { availableFormats: FormatKey[]; showPrice: boolean; hasSale?: boolean; optionFilters?: OptionFilter[] }, rate = 1): { formats: FormatKey[]; priceRange: [number, number]; onSale: boolean; options: Record<string, string[]> } {
  const formats = view.availableFormats.length >= 2 ? filters.formats.filter(key => view.availableFormats.includes(key)) : [];
  return { formats, priceRange: view.showPrice ? priceRangeFor(filters, rate) : [0, Infinity], onSale: Boolean(filters.onSale && view.hasSale), options: appliedOptions(filters, view) };
}

export function filtersActive(filters: CatalogFilterState, query = "", inStockOnly = false, view?: { availableFormats: FormatKey[]; showPrice: boolean; hasSale?: boolean; optionFilters?: OptionFilter[] }): boolean {
  const formats = view ? appliedFilters(filters, view).formats : filters.formats;
  const options = Object.keys(view ? appliedOptions(filters, view) : Object.fromEntries(Object.entries(filters.options ?? {}).filter(([, v]) => v.length))).length > 0;
  if (options) return true;
  const onSale = Boolean(filters.onSale && (!view || view.hasSale));
  const price = (!view || view.showPrice) && Boolean(filters.minPrice.trim() || filters.maxPrice.trim());
  return Boolean(query.trim() || inStockOnly || formats.length || price || onSale);
}

export function applyCatalogControls(
  items: any[],
  query: string,
  sort: SortKey,
  inStockOnly: boolean,
  priceRange: [number, number],
  formats: FormatKey[] = [],
  onSale = false,
  soldOutLast = false,
  options: Record<string, string[]> = {},
) {
  const q = query.trim().toLowerCase();

  const filtered = items.filter(item => {
    if (q && !matchesSearch(item, q)) return false;
    if (inStockOnly && !bookInStock(item)) return false;
    if (onSale && !showsSale(item)) return false;
    const price = displayPrice(item);
    if (price < priceRange[0] || price > priceRange[1]) return false;
    if (formats.length) {
      const own = bookFormats(item);
      if (!formats.some(key => own.includes(key))) return false;
    }
    if (!matchesOptions(item, options)) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const pa = displayPrice(a);
    const pb = displayPrice(b);
    switch (sort) {
      case "price_asc": return pa - pb;
      case "price_desc": return pb - pa;
      case "title_az": return (a.title || "").localeCompare(b.title || "");
      case "title_za": return (b.title || "").localeCompare(a.title || "");
      case "featured": return compareShopOrder(a, b) || (b.createdAt || "").localeCompare(a.createdAt || "");
      case "oldest": return (a.createdAt || "").localeCompare(b.createdAt || "");
      case "newest":
      default:
        return (b.createdAt || "").localeCompare(a.createdAt || "");
    }
  });

  return soldOutLast ? soldOutToEnd(sorted) : sorted;
}

export function CatalogControls({
  query,
  setQuery,
  sort,
  setSort,
  inStockOnly,
  setInStockOnly,
  resultCount,
  design,
  filters = EMPTY_FILTERS,
  setFilters,
  availableFormats = [],
  showPrice = false,
  hasSale = false,
  optionFilters = [],
}: {
  query: string;
  setQuery: (v: string) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
  inStockOnly: boolean;
  setInStockOnly: (v: boolean) => void;
  resultCount: number;
  design?: any;
  filters?: CatalogFilterState;
  setFilters?: (next: CatalogFilterState) => void;
  availableFormats?: FormatKey[];
  showPrice?: boolean;
  hasSale?: boolean;
  optionFilters?: OptionFilter[];
}) {
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const showFormats = !!setFilters && availableFormats.length >= 2;
  const showPriceBoxes = !!setFilters && showPrice;
  const showSale = !!setFilters && hasSale;
  const showOptions = !!setFilters && optionFilters.length > 0;
  const toggleOption = (key: string, value: string) => {
    const now = filters.options?.[key] ?? [];
    if (!now.includes(value)) ga4FilterUse("option", `${key}: ${value}`);
    setFilters?.({ ...filters, options: { ...(filters.options ?? {}), [key]: now.includes(value) ? now.filter(v => v !== value) : [...now, value] } });
  };
  const toggleFormat = (key: FormatKey) => {
    if (!filters.formats.includes(key)) ga4FilterUse("format", key);
    setFilters?.({ ...filters, formats: filters.formats.includes(key) ? filters.formats.filter(k => k !== key) : [...filters.formats, key] });
  };
  const sentPrice = useRef(`${filters.minPrice}|${filters.maxPrice}`);
  const priceDone = () => {
    const key = `${filters.minPrice}|${filters.maxPrice}`;
    if (key === sentPrice.current) return;
    sentPrice.current = key;
    const which = priceFilterValue(filters.minPrice, filters.maxPrice);
    if (which) ga4FilterUse("price", which);
  };
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const drawerMode = design?.catalogFilterLayout === "drawer";
  useFocusTrap(drawerRef, drawerMode && open, () => setOpen(false));
  useEffect(() => {
    if (!drawerMode || !open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerMode, open]);

  const pickedCount = (query.trim() ? 1 : 0) + (inStockOnly ? 1 : 0) + (showSale && filters.onSale ? 1 : 0)
    + (showFormats ? filters.formats.length : 0) + (showPriceBoxes && (filters.minPrice.trim() || filters.maxPrice.trim()) ? 1 : 0)
    + Object.values(showOptions ? appliedOptions(filters, { optionFilters }) : {}).reduce((n, v) => n + v.length, 0);
  const clearAll = () => { setQuery(""); setInStockOnly(false); setFilters?.(EMPTY_FILTERS); };
  const chip = (active: boolean) => `px-4 py-3 rounded-full text-[10px] tracking-widest uppercase border transition-colors ${
    active ? "fm-active border-white" : "bg-white/[0.04] text-white/60 border-white/10 hover:border-white/30"
  }`;
  const searchBox = (
    <div {...regionProps("catalogSearch")} className="relative flex-1">
      <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder={c("filterSearchPlaceholder")}
        aria-label={c("filterSearchAria")}
        className="w-full bg-white/[0.04] border border-white/10 rounded-full py-3 pl-11 pr-10 text-xs text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30 transition-all"
      />
      {query && (
        <button
          onClick={() => setQuery("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 max-md:before:absolute max-md:before:-inset-2.5 max-md:before:content-[''] rounded-full hover:bg-white/10"
          aria-label={c("filterClearAria")}
        >
          <X size={12} className="text-white/40" />
        </button>
      )}
    </div>
  );
  const sortSelect = (
    <select {...regionProps("catalogSort")}
      value={sort}
      onChange={e => { setSort(e.target.value as SortKey); ga4FilterUse("sort", e.target.value); }}
      aria-label={c("filterSortAria")}
      className="bg-white/[0.04] border border-white/10 rounded-full py-3 px-5 text-[10px] tracking-widest uppercase text-white/70 outline-none focus:border-white/30 cursor-pointer"
    >
      {SORT_OPTIONS.map(o => (
        <option key={o.key} value={o.key} className="fm-surface-2">
          {c("sort_" + o.key)}
        </option>
      ))}
    </select>
  );
  const stockChips = <>
    <button {...regionProps("catalogStock")}
      type="button"
      aria-pressed={inStockOnly}
      onClick={() => { ga4FilterUse("in_stock", inStockOnly ? "off" : "on"); setInStockOnly(!inStockOnly); }}
      className={chip(inStockOnly)}
    >
      {c("filterInStock")}
    </button>
    {showSale && (
      <button {...regionProps("catalogSale")}
        type="button"
        aria-pressed={!!filters.onSale}
        onClick={() => { ga4FilterUse("on_sale", filters.onSale ? "off" : "on"); setFilters?.({ ...filters, onSale: !filters.onSale }); }}
        className={chip(!!filters.onSale)}
      >
        {c("filterOnSale")}
      </button>
    )}
  </>;
  const filterRows = (
    <>
      {(showFormats || showPriceBoxes || showOptions) && (
        <div className={drawerMode ? "flex flex-col gap-6" : "flex flex-wrap items-center gap-x-6 gap-y-3"}>
          {showOptions && optionFilters.map(filter => (
            <div key={filter.key} {...regionProps("catalogFormat")} role="group" aria-label={filter.name} className="flex flex-wrap items-center gap-2" data-option-filter={filter.key}>
              <span className={`${drawerMode ? "w-full mb-1" : "mr-1"} text-[10px] tracking-widest uppercase text-white/30`} aria-hidden="true">{filter.name}</span>
              {filter.values.map(value => {
                const on = (filters.options?.[filter.key] ?? []).includes(value.key);
                const swatch = swatchColorFor(value.label);
                return (
                  <button key={value.key} type="button" aria-pressed={on} onClick={() => toggleOption(filter.key, value.key)} className={`${chip(on)} inline-flex items-center gap-2`}>
                    {swatch && (
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: swatch, border: "1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.35)" }}
                      />
                    )}
                    {value.label}
                  </button>
                );
              })}
            </div>
          ))}
          {showFormats && (
            <div {...regionProps("catalogFormat")} role="group" aria-label={c("filterFormatLabel")} className="flex flex-wrap items-center gap-2">
              <span className={`${drawerMode ? "w-full mb-1" : "mr-1"} text-[10px] tracking-widest uppercase text-white/30`} aria-hidden="true">{c("filterFormatLabel")}</span>
              {availableFormats.map(key => (
                <button key={key} type="button" aria-pressed={filters.formats.includes(key)} onClick={() => toggleFormat(key)} className={chip(filters.formats.includes(key))}>
                  {c("filterFormat_" + key)}
                </button>
              ))}
            </div>
          )}
          {showPriceBoxes && (
            <div {...regionProps("catalogPrice")} role="group" aria-label={c("filterPriceLabel")} className="flex flex-wrap items-center gap-2">
              <span className={`${drawerMode ? "w-full mb-1" : "mr-1"} text-[10px] tracking-widest uppercase text-white/30`} aria-hidden="true">{c("filterPriceLabel")}</span>
              {(["minPrice", "maxPrice"] as const).map(field => (
                <input
                  key={field}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={filters[field]}
                  onChange={e => setFilters?.({ ...filters, [field]: e.target.value })}
                  onBlur={priceDone}
                  placeholder={c(field === "minPrice" ? "filterPriceMin" : "filterPriceMax")}
                  aria-label={`${c("filterPriceLabel")} ${c(field === "minPrice" ? "filterPriceMin" : "filterPriceMax")}`}
                  className="w-24 bg-white/[0.04] border border-white/10 rounded-full py-3 px-4 text-xs text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30 transition-all"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
  const active = filtersActive(filters, query, inStockOnly, { availableFormats: showFormats ? availableFormats : [], showPrice: showPriceBoxes, hasSale: showSale, optionFilters: showOptions ? optionFilters : [] });
  const resultsRow = <div className="flex flex-wrap items-center gap-4">
    <p {...regionProps("catalogResults")} className="text-[10px] tracking-widest uppercase text-white/30" aria-live="polite">{c("filterResults", { count: resultCount })}</p>
    {active && (
      <button {...regionProps("catalogClear")} type="button" onClick={clearAll} className="relative max-md:before:absolute max-md:before:-inset-x-1 max-md:before:-inset-y-3 max-md:before:content-[''] text-[10px] tracking-widest uppercase text-white/60 underline underline-offset-4 hover:text-white transition-colors">
        {c("filterClear")}
      </button>
    )}
  </div>;

  const activePills: { key: string; label: string; onRemove: () => void }[] = [];
  if (query.trim()) activePills.push({ key: "q", label: query.trim(), onRemove: () => setQuery("") });
  if (inStockOnly) activePills.push({ key: "stock", label: c("filterInStock"), onRemove: () => setInStockOnly(false) });
  if (showSale && filters.onSale) activePills.push({ key: "sale", label: c("filterOnSale"), onRemove: () => setFilters?.({ ...filters, onSale: false }) });
  if (showFormats) {
    for (const f of filters.formats) activePills.push({ key: `fmt:${f}`, label: c("filterFormat_" + f), onRemove: () => toggleFormat(f) });
  }
  if (showPriceBoxes && (filters.minPrice.trim() || filters.maxPrice.trim())) {
    const label = `${filters.minPrice.trim() || "0"} – ${filters.maxPrice.trim() || "∞"}`;
    activePills.push({ key: "price", label, onRemove: () => setFilters?.({ ...filters, minPrice: "", maxPrice: "" }) });
  }
  if (showOptions) {
    for (const f of optionFilters) {
      for (const valKey of filters.options?.[f.key] ?? []) {
        const label = f.values.find((v) => v.key === valKey)?.label || valKey;
        activePills.push({ key: `opt:${f.key}:${valKey}`, label: `${f.name}: ${label}`, onRemove: () => toggleOption(f.key, valKey) });
      }
    }
  }

  if (drawerMode) {
    const buttonBg = design?.buttonColor || design?.primaryColor || "var(--accent, #111111)";
    const buttonText = design?.buttonTextColor || "var(--on-accent, #ffffff)";
    return (
      <div className="mb-10" data-studio-target="style:catalog|copy:Search & filters" data-studio-label="Search, sort & stock bar" data-filter-layout="drawer">
        <div className="flex items-center justify-between gap-4 border-y border-white/10 py-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 text-[11px] font-semibold uppercase tracking-widest hover:opacity-70"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            {c("filterToggle")}
            {pickedCount > 0 && <span className="fm-active inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px]">{pickedCount}</span>}
          </button>
          <div className="flex items-center gap-5">
            <div className="max-md:hidden">{resultsRow}</div>
            {sortSelect}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-3 md:hidden">{resultsRow}</div>
        {activePills.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3" data-active-filter-pills>
            {activePills.map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={pill.onRemove}
                aria-label={c("filterActiveRemove", { filter: pill.label })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] tracking-[0.06em] border transition-opacity hover:opacity-75"
                style={{
                  borderRadius: "9999px",
                  borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.35)",
                  backgroundColor: "var(--surface, transparent)",
                }}
              >
                <span>{pill.label}</span>
                <X size={12} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {open && typeof document !== "undefined" && createPortal(
          <div data-fm-store style={{ display: "contents" }}>
            <div
              className="fixed inset-0 z-[290] bg-black/60 flex justify-end"
              onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
            >
              <div
                id={panelId}
                ref={drawerRef}
                role="dialog"
                aria-modal="true"
                aria-label={c("filterDrawerTitle")}
                tabIndex={-1}
                data-filter-drawer
                className="relative w-full max-w-md h-full flex flex-col overflow-hidden"
                style={{
                  backgroundColor: design?.backgroundColor || "var(--bg-color, #111111)",
                  color: "rgb(var(--fg-rgb, 255, 255, 255))",
                  borderLeft: "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.25)",
                }}
              >
                <div className="flex items-center justify-between gap-4 px-6 py-5 border-b" style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.2)" }}>
                  <h2 className="text-lg font-bold tracking-tight" style={{ fontFamily: "var(--heading-font, inherit)" }}>
                    {c("filterDrawerTitle")}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={c("filterDrawerClose")}
                    className="w-10 h-10 flex items-center justify-center border transition-opacity hover:opacity-75"
                    style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.25)" }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                  {searchBox}
                  <div className="flex flex-wrap items-center gap-2">{stockChips}</div>
                  {filterRows}
                </div>
                <div className="px-6 py-4 border-t flex items-center gap-3" style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.2)" }}>
                  {active && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="min-h-[44px] px-4 text-[11px] font-bold uppercase tracking-[0.14em] border transition-opacity hover:opacity-75"
                      style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.3)" }}
                    >
                      {c("filterClear")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex-1 min-h-[44px] px-5 text-[11px] font-bold uppercase tracking-[0.16em] transition-opacity hover:opacity-90"
                    style={{ backgroundColor: buttonBg, color: buttonText }}
                  >
                    {c("filterDrawerShowResults", { count: resultCount })}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
      </div>
    );
  }

  if (design?.catalogFilterLayout === "button") return (
    <div className="mb-10" data-studio-target="style:catalog|copy:Search & filters" data-studio-label="Search, sort & stock bar" data-filter-layout="button">
      <div className="flex items-center justify-between gap-4 border-y border-white/10 py-2">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}
          className="inline-flex min-h-11 items-center gap-2 text-[11px] font-semibold uppercase tracking-widest hover:opacity-70">
          <SlidersHorizontal size={15} aria-hidden="true" />
          {c("filterToggle")}{pickedCount > 0 && <span className="fm-active inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px]">{pickedCount}</span>}
        </button>
        <div className="flex items-center gap-5">
          <div className="max-md:hidden">{resultsRow}</div>
          {sortSelect}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 pt-3 md:hidden">{resultsRow}</div>
      {open && (
        <div id={panelId} className="space-y-4 pt-5">
          {searchBox}
          <div className="flex flex-wrap items-center gap-2">{stockChips}</div>
          {filterRows}
        </div>
      )}
    </div>
  );
  return (
    <div className="mb-10 space-y-4" data-studio-target="style:catalog|copy:Search & filters" data-studio-label="Search, sort & stock bar">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        {searchBox}
        <div className="flex items-center gap-2">
          {sortSelect}
          {stockChips}
        </div>
      </div>
      {filterRows}
      {resultsRow}
    </div>
  );
}
