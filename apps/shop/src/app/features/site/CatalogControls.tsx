import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { ga4FilterUse, priceFilterValue } from "../../lib/ga4";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { FilterDot, FilterGroups, filterLabels } from "./FilterGroups";
import { EMPTY_FILTERS, SORT_OPTIONS, appliedOptions, filtersActive, type CatalogFilterState, type FormatKey, type OptionFilter, type SortKey } from "./catalogFilters";

export * from "./catalogFilters";

/** Style › Shop page heading & filters › Filters. "beside" (the default) keeps them open next to the products on a
 *  computer; phones always get the slide-up sheet there and in "drawer". */
export type FilterLayout = "beside" | "drawer" | "button" | "open";
export function filterLayout(design: any): FilterLayout {
  const v = design?.catalogFilterLayout;
  return v === "drawer" || v === "button" || v === "open" ? v : "beside";
}

export type CatalogControlsProps = {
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
  /** The groups in the shop's order with the owner's names (filterView); left out, the usual order. */
  rows?: { key: string; name: string }[];
  /** Products each value leads to (filterCounts); left out, no counts show. */
  counts?: Record<string, Record<string, number>>;
  /** Lowest and highest price in the shopper's currency, and how to write one. */
  priceBounds?: [number, number];
  formatPrice?: (amount: number) => string;
  /** "beside" only: whether the panel next to the products is open on a computer. */
  besideOpen?: boolean;
  setBesideOpen?: (open: boolean) => void;
};

/** `part="panel"` draws only the panel's inside, for the column next to the products (MainSite). */
export function CatalogControls({ part = "bar", ...props }: CatalogControlsProps & { part?: "bar" | "panel" }) {
  const {
    query, setQuery, sort, setSort, inStockOnly, setInStockOnly, resultCount, design, filters = EMPTY_FILTERS, setFilters,
    availableFormats = [], showPrice = false, hasSale = false, optionFilters = [], counts, besideOpen = true, setBesideOpen,
  } = props;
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
  const layout = filterLayout(design);
  const sheetMode = part === "bar" && (layout === "drawer" || layout === "beside");
  useFocusTrap(drawerRef, sheetMode && open, () => setOpen(false));
  useEffect(() => {
    if (!sheetMode || !open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [sheetMode, open]);

  const pickedCount = (query.trim() ? 1 : 0) + (inStockOnly ? 1 : 0) + (showSale && filters.onSale ? 1 : 0)
    + (showFormats ? filters.formats.length : 0) + (showPriceBoxes && (filters.minPrice.trim() || filters.maxPrice.trim()) ? 1 : 0)
    + Object.values(showOptions ? appliedOptions(filters, { optionFilters }) : {}).reduce((n, v) => n + v.length, 0);
  const rows = useMemo(() => props.rows ?? [
    ...optionFilters.map(({ key, name }) => ({ key, name })), ...(showFormats ? [{ key: "format", name: "" }] : []), ...(showPriceBoxes ? [{ key: "price", name: "" }] : []),
  ], [props.rows, optionFilters, showFormats, showPriceBoxes]);
  const { rowName, valueLabel } = filterLabels(design, optionFilters);
  const money = (amount: number) => props.formatPrice?.(amount) ?? String(amount);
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
      className={`fm-filter-toggle ${chip(inStockOnly)}`}
    >
      {c("filterInStock")}
    </button>
    {showSale && (
      <button {...regionProps("catalogSale")}
        type="button"
        aria-pressed={!!filters.onSale}
        onClick={() => { ga4FilterUse("on_sale", filters.onSale ? "off" : "on"); setFilters?.({ ...filters, onSale: !filters.onSale }); }}
        className={`fm-filter-toggle ${chip(!!filters.onSale)}`}
      >
        {c("filterOnSale")}
      </button>
    )}
  </>;
  const priceBoxes = (
    <>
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
    </>
  );
  // "All filters showing": every group as a row of buttons, nothing folded.
  const rowLabel = "mr-1 text-[10px] tracking-widest uppercase text-white/60";
  const countOf = (key: string, value: string) => counts?.[key] ? counts[key][value] ?? 0 : undefined;
  const openRows = rows.length > 0 && (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {rows.map(({ key, name }) => {
        const title = rowName(key, name);
        if (key === "price") return showPriceBoxes && (
          <div key={key} {...regionProps("catalogPrice")} role="group" aria-label={title} className="flex flex-wrap items-center gap-2">
            <span className={rowLabel} aria-hidden="true">{title}</span>{priceBoxes}
          </div>
        );
        const filter = optionFilters.find(f => f.key === key);
        const values = key === "format" ? (showFormats ? availableFormats.map(f => ({ key: f as string, label: c("filterFormat_" + f), dot: undefined, group: undefined })) : [])
          : showOptions && filter ? filter.values.map(v => ({ ...v, label: valueLabel(key, v) })) : [];
        return values.length > 0 && (
          <div key={key} {...regionProps("catalogFormat")} role="group" aria-label={title} className="flex flex-wrap items-center gap-2" data-option-filter={key === "format" ? undefined : key}>
            <span className={rowLabel} aria-hidden="true">{title}</span>
            {values.map(value => {
              const on = key === "format" ? filters.formats.includes(value.key as FormatKey) : (filters.options?.[key] ?? []).includes(value.key);
              return (
                <button key={value.key} type="button" aria-pressed={on} disabled={!on && countOf(key, value.key) === 0} className={`${chip(on)} inline-flex items-center gap-2 disabled:opacity-45`}
                  onClick={() => key === "format" ? toggleFormat(value.key as FormatKey) : toggleOption(key, value.key)}>
                  <FilterDot value={value} size={12} />
                  {value.label}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
  const groups = (
    <FilterGroups rows={rows} design={design} filters={filters} counts={counts} optionFilters={showOptions ? optionFilters : []} formats={showFormats ? availableFormats : []}
      showPrice={showPriceBoxes} priceBounds={props.priceBounds} money={money} priceBoxes={priceBoxes}
      toggleOption={toggleOption} toggleFormat={toggleFormat} setPrice={(minPrice, maxPrice) => {
        setFilters?.({ ...filters, minPrice, maxPrice });
        const which = priceFilterValue(minPrice, maxPrice);
        if (which) ga4FilterUse("price", which);
      }} />
  );
  const panel = <>
    {searchBox}
    <div className="fm-filter-toggles flex flex-wrap items-center gap-2 py-4">{stockChips}</div>
    {groups}
  </>;
  if (part === "panel") return <div className="fm-filter-panel" data-studio-target="style:catalog|copy:Search & filters" data-studio-label="Filters">{panel}</div>;

  const active = filtersActive(filters, query, inStockOnly, { availableFormats: showFormats ? availableFormats : [], showPrice: showPriceBoxes, hasSale: showSale, optionFilters: showOptions ? optionFilters : [] });
  const clearButton = (
    <button {...regionProps("catalogClear")} type="button" onClick={clearAll} className="relative max-md:before:absolute max-md:before:-inset-x-1 max-md:before:-inset-y-3 max-md:before:content-[''] text-[10px] tracking-widest uppercase text-white/60 underline underline-offset-4 hover:text-white transition-colors">
      {c("filterClear")}
    </button>
  );
  const count = <p {...regionProps("catalogResults")} className="text-[10px] tracking-widest uppercase text-white/60" aria-live="polite">{c(resultCount === 1 ? "filterResultsOne" : "filterResults", { count: resultCount })}</p>;

  const activePills: { key: string; label: string; onRemove: () => void }[] = [];
  if (query.trim()) activePills.push({ key: "q", label: query.trim(), onRemove: () => setQuery("") });
  if (inStockOnly) activePills.push({ key: "stock", label: c("filterInStock"), onRemove: () => setInStockOnly(false) });
  if (showSale && filters.onSale) activePills.push({ key: "sale", label: c("filterOnSale"), onRemove: () => setFilters?.({ ...filters, onSale: false }) });
  for (const { key, name } of rows) {
    if (key === "format" && showFormats) {
      for (const f of filters.formats.filter(f => availableFormats.includes(f))) activePills.push({ key: `fmt:${f}`, label: c("filterFormat_" + f), onRemove: () => toggleFormat(f) });
    } else if (key === "price" && showPriceBoxes) {
      const [low, high] = [filters.minPrice.trim(), filters.maxPrice.trim()];
      const amount = (text: string) => Number.isFinite(Number(text)) ? money(Number(text)) : text;
      if (low || high) activePills.push({
        key: "price", onRemove: () => setFilters?.({ ...filters, minPrice: "", maxPrice: "" }),
        label: low && high ? c("filterPriceBetween", { low: amount(low), high: amount(high) }) : low ? c("filterPriceFrom", { low: amount(low) }) : c("filterPriceUpTo", { high: amount(high) }),
      });
    } else if (showOptions) {
      const filter = optionFilters.find(f => f.key === key);
      for (const picked of filters.options?.[key] ?? []) {
        const value = filter?.values.find(v => v.key === picked);
        if (value) activePills.push({ key: `opt:${key}:${picked}`, label: `${rowName(key, name)}: ${valueLabel(key, value)}`, onRemove: () => toggleOption(key, picked) });
      }
    }
  }
  const pills = activePills.length > 0 && (
    <div className="flex flex-wrap items-center gap-2 pt-3" data-active-filter-pills>
      {activePills.map((pill) => (
        <button
          key={pill.key}
          type="button"
          onClick={pill.onRemove}
          aria-label={c("filterActiveRemove", { filter: pill.label })}
          className="relative inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 text-[13px] border transition-opacity hover:opacity-75 before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']"
          style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.35)", backgroundColor: "var(--surface, transparent)" }}
        >
          <span>{pill.label}</span>
          <X size={12} aria-hidden="true" />
        </button>
      ))}
      <span className="pl-2">{clearButton}</span>
    </div>
  );
  const pickedBadge = pickedCount > 0 && <span className="fm-active inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px]">{pickedCount}</span>;
  const barButton = (label: string, expanded: boolean, onClick: () => void, extra = "", controls?: string): ReactNode => (
    <button type="button" aria-expanded={expanded} aria-controls={controls} onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 text-[11px] font-semibold uppercase tracking-widest hover:opacity-70 ${extra}`}>
      <SlidersHorizontal size={15} aria-hidden="true" />
      {label}{pickedBadge}
    </button>
  );
  const bar = (button: ReactNode) => (
    <div className="flex items-center justify-between gap-4 border-y border-white/10 py-2">
      <div>{button}</div>
      <div className="flex items-center gap-5"><div className="max-md:hidden">{count}</div>{sortSelect}</div>
    </div>
  );
  const target = { "data-studio-target": "style:catalog|copy:Search & filters", "data-studio-label": "Search, sort & stock bar" };

  if (sheetMode) {
    const buttonBg = design?.buttonColor || design?.primaryColor || "var(--accent, #111111)";
    const buttonText = design?.buttonTextColor || "var(--on-accent, #ffffff)";
    return (
      <div className={layout === "beside" ? "mb-6" : "mb-10"} {...target} data-filter-layout={layout}>
        {bar(layout === "drawer" ? barButton(c("filterToggle"), open, () => setOpen(true), "", open ? panelId : undefined) : <>
          {barButton(c("filterToggle"), open, () => setOpen(true), "lg:hidden", open ? panelId : undefined)}
          {barButton(c(besideOpen ? "filterHide" : "filterToggle"), besideOpen, () => setBesideOpen?.(!besideOpen), "max-lg:hidden", FILTER_PANEL_ID)}
        </>)}
        <div className="pt-3 md:hidden">{count}</div>
        {pills}
        {open && typeof document !== "undefined" && createPortal(
          <div data-fm-store style={{ display: "contents" }}>
            <div
              className="fixed inset-0 z-[290] bg-black/60 flex justify-end max-md:items-end"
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
                className="relative w-full md:max-w-md h-full max-md:h-[88dvh] max-md:rounded-t-[22px] flex flex-col overflow-hidden"
                style={{
                  backgroundColor: design?.backgroundColor || "var(--bg-color, #111111)",
                  color: "rgb(var(--fg-rgb, 255, 255, 255))",
                }}
              >
                <div className="flex items-center justify-between gap-4 px-6 py-4 border-b" style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.2)" }}>
                  <h2 className="text-lg font-bold tracking-tight" style={{ fontFamily: "var(--heading-font, inherit)" }}>
                    {c("filterDrawerTitle")}
                  </h2>
                  <button type="button" onClick={() => setOpen(false)} aria-label={c("filterDrawerClose")} className="w-11 h-11 flex items-center justify-center transition-opacity hover:opacity-75">
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">{panel}</div>
                <div className="px-6 py-4 border-t flex items-center gap-3" style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.2)" }}>
                  {active && (
                    <button type="button" onClick={clearAll} className="min-h-[48px] px-4 text-sm font-semibold border transition-opacity hover:opacity-75" style={{ borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.3)" }}>
                      {c("filterClear")}
                    </button>
                  )}
                  <button type="button" onClick={() => setOpen(false)} className="flex-1 min-h-[48px] px-5 text-sm font-semibold transition-opacity hover:opacity-90" style={{ backgroundColor: buttonBg, color: buttonText }}>
                    {c(resultCount === 1 ? "filterDrawerShowOne" : "filterDrawerShowResults", { count: resultCount })}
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

  if (layout === "button") return (
    <div className="mb-10" {...target} data-filter-layout="button">
      {bar(barButton(c("filterToggle"), open, () => setOpen(!open), "", panelId))}
      <div className="pt-3 md:hidden">{count}</div>
      {pills}
      {open && <div id={panelId} className="pt-5">{panel}</div>}
    </div>
  );
  return (
    <div className="mb-10 space-y-4" {...target}>
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        {searchBox}
        <div className="flex items-center gap-2">
          {sortSelect}
          {stockChips}
        </div>
      </div>
      {openRows}
      <div className="flex flex-wrap items-center gap-4">{count}{active && clearButton}</div>
    </div>
  );
}

/** The column next to the products (MainSite), so the bar's button can say what it opens. */
export const FILTER_PANEL_ID = "fm-filter-panel";
