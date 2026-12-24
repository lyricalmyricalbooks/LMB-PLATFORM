// The folding groups inside the shop's filters: a name with + or −, then its values with a colour dot and how many
// products each leads to. Drawn the same beside the products, in the sheet and under the Filters button.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { groupDot } from "./colourGroups";
import type { CatalogFilterState, FormatKey, OptionFilter, OptionValue } from "./catalogFilters";

/** A longer list than this opens with its first ten and a "Show all" button (a bookshop's authors). */
const LONG_LIST = 14;
const FIRST = 10;

const BUILT_IN: Record<string, string> = { format: "filterFormatLabel", price: "filterPriceLabel", author: "filterAuthorLabel", brand: "filterBrandLabel" };

/** The words for a group and a value: the owner's name for the group, Text & labels for the built-in ones and the colour groups. */
export function filterLabels(design: any, optionFilters: OptionFilter[]) {
  const rowName = (key: string, name: string) => name || (BUILT_IN[key] ? getCopy(design, BUILT_IN[key]) : key);
  const usSpelling = optionFilters.some((f) => f.key === "colour" && /color/i.test(f.name));
  const valueLabel = (_key: string, value: OptionValue) => {
    if (!value.group) return value.label;
    const label = getCopy(design, `filterColour_${value.group}`);
    return usSpelling && label === "Grey" ? "Gray" : label;
  };
  return { rowName, valueLabel };
}

export function FilterDot({ value, size = 18 }: { value: Pick<OptionValue, "dot" | "group">; size?: number }) {
  const background = value.group ? groupDot(value.group) : value.dot?.image ? `center / cover url("${value.dot.image}")` : value.dot?.color;
  if (!background) return null;
  return <span aria-hidden="true" className="shrink-0 rounded-full" style={{ width: size, height: size, background, border: "1px solid color-mix(in srgb, currentColor 45%, transparent)" }} />;
}

export function FilterGroups({ rows, design, filters, counts, optionFilters, formats, showPrice, priceBounds, money, priceBoxes, toggleOption, toggleFormat, setPrice }: {
  rows: { key: string; name: string }[]; design: any; filters: CatalogFilterState; counts?: Record<string, Record<string, number>>;
  optionFilters: OptionFilter[]; formats: FormatKey[]; showPrice: boolean; priceBounds?: [number, number]; money: (amount: number) => string; priceBoxes: ReactNode;
  toggleOption: (key: string, value: string) => void; toggleFormat: (key: FormatKey) => void; setPrice: (min: string, max: string) => void;
}) {
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const { rowName, valueLabel } = filterLabels(design, optionFilters);
  const base = useId();
  const pickedIn = (key: string) => key === "price" ? (filters.minPrice.trim() || filters.maxPrice.trim() ? 1 : 0) : key === "format" ? filters.formats.length : filters.options?.[key]?.length ?? 0;
  const there = rows.flatMap((row): { key: string; name: string; values: OptionValue[] | null }[] => {
    if (row.key === "price") return showPrice ? [{ ...row, values: null }] : [];
    if (row.key === "format") return formats.length ? [{ ...row, values: formats.map((f): OptionValue => ({ key: f, label: c("filterFormat_" + f) })) }] : [];
    const filter = optionFilters.find((f) => f.key === row.key);
    return filter ? [{ ...row, values: filter.values.map((v) => ({ ...v, label: valueLabel(row.key, v) })) }] : [];
  });
  // Colour starts open (else the first group); a group the shopper picked in opens with it, so a shared link shows its picks.
  const first = there.find((r) => r.key === "colour")?.key ?? there[0]?.key;
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const [whole, setWhole] = useState<Record<string, boolean>>({});
  const isOpen = (key: string) => folded[key] === undefined ? key === first || pickedIn(key) > 0 : !folded[key];
  const radius = Math.max(0, Math.min(999, design?.buttonRadius ?? 999));
  const line: CSSProperties = { borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.25)" };

  return (
    <div className="fm-filter-groups border-t" style={line}>
      {there.map((row) => {
        const open = isOpen(row.key);
        const title = rowName(row.key, row.name);
        const picked = pickedIn(row.key);
        const id = `${base}-${row.key}`;
        const long = row.values && row.values.length > LONG_LIST && !whole[row.key];
        // What is picked never hides behind "Show all".
        const values = !row.values ? [] : long ? row.values.filter((v, i) => i < FIRST || filters.options?.[row.key]?.includes(v.key)) : row.values;
        return (
          <div key={row.key} {...regionProps(row.key === "price" ? "catalogPrice" : "catalogFormat")} data-option-filter={row.key} className="border-b" style={line}>
            <button type="button" className="fm-filter-title flex min-h-14 w-full items-center gap-2 text-left text-base font-medium" aria-expanded={open} aria-controls={id}
              onClick={() => setFolded((was) => ({ ...was, [row.key]: open }))}>
              <span>{title}</span>
              {picked > 0 && <span className="fm-active inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px]">{picked}</span>}
              <span className="ml-auto" aria-hidden="true">{open ? <Minus size={16} /> : <Plus size={16} />}</span>
            </button>
            <div id={id} hidden={!open} className="pb-5">
              {/* A folded group draws nothing: a shop with many details stays light on a phone. */}
              {!open ? null : row.values ? (
                <div role="group" aria-label={title} className="flex flex-wrap gap-2">
                  {values.map((value) => {
                    const on = row.key === "format" ? filters.formats.includes(value.key as FormatKey) : !!filters.options?.[row.key]?.includes(value.key);
                    const count = counts?.[row.key] ? counts[row.key][value.key] ?? 0 : undefined;
                    return (
                      <button key={value.key} type="button" aria-pressed={on} disabled={!on && count === 0}
                        onClick={() => row.key === "format" ? toggleFormat(value.key as FormatKey) : toggleOption(row.key, value.key)}
                        className={`fm-filter-value inline-flex min-h-11 items-center gap-2 border px-3.5 text-left text-sm transition-colors disabled:cursor-default disabled:opacity-45 ${on ? "fm-active border-white" : "border-white/30 hover:border-white"}`}
                        style={{ borderRadius: radius }}>
                        <FilterDot value={value} />
                        <span>{value.label}{count !== undefined && <span className="text-[0.86em]"> ({count})</span>}</span>
                      </button>
                    );
                  })}
                  {long && (
                    <button type="button" className="min-h-11 px-2 text-sm underline underline-offset-4 hover:opacity-70" onClick={() => setWhole((was) => ({ ...was, [row.key]: true }))}>
                      {c("filterShowAll", { count: row.values.length })}
                    </button>
                  )}
                </div>
              ) : priceBounds && priceBounds[1] > priceBounds[0]
                ? <PriceSlider bounds={priceBounds} min={filters.minPrice} max={filters.maxPrice} money={money} setPrice={setPrice} words={c} title={title} />
                : <div role="group" aria-label={title} className="flex flex-wrap items-center gap-2">{priceBoxes}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const amount = (text: string, fallback: number) => { const n = Number(text.replace(",", ".")); return text.trim() && Number.isFinite(n) ? n : fallback; };

/** Two handles on one line. The products follow when the shopper lets go, so dragging stays smooth in a big shop. */
function PriceSlider({ bounds: [low, high], min, max, money, setPrice, words, title }: {
  bounds: [number, number]; min: string; max: string; money: (amount: number) => string; setPrice: (min: string, max: string) => void;
  words: (key: string, vars?: Record<string, string | number>) => string; title: string;
}) {
  const clamp = (n: number) => Math.max(low, Math.min(high, n));
  const saved: [number, number] = [clamp(amount(min, low)), clamp(amount(max, high))];
  const [draft, setDraft] = useState<[number, number] | null>(null);
  const [from, to] = draft ?? saved;
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(later.current), []);
  const move = (next: [number, number]) => {
    setDraft(next);
    clearTimeout(later.current);
    later.current = setTimeout(() => { setPrice(next[0] <= low ? "" : String(next[0]), next[1] >= high ? "" : String(next[1])); setDraft(null); }, 200);
  };
  const at = (n: number) => `${((n - low) / (high - low)) * 100}%`;
  return (
    <div role="group" aria-label={title}>
      <div className="fm-price-slider relative h-11">
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2" style={{ backgroundColor: "rgba(var(--fg-rgb, 255, 255, 255), 0.25)" }} />
        <span aria-hidden="true" className="absolute top-1/2 h-0.5 -translate-y-1/2" style={{ left: at(from), right: `calc(100% - ${at(to)})`, backgroundColor: "rgb(var(--fg-rgb, 255, 255, 255))" }} />
        <input type="range" min={low} max={high} step={1} value={from} aria-label={`${title} ${words("filterPriceMin")}`} aria-valuetext={money(from)}
          style={{ zIndex: from > (low + high) / 2 ? 2 : 1 }} onChange={(e) => move([Math.min(Number(e.target.value), to), to])} />
        <input type="range" min={low} max={high} step={1} value={to} aria-label={`${title} ${words("filterPriceMax")}`} aria-valuetext={money(to)}
          style={{ zIndex: 1 }} onChange={(e) => move([from, Math.max(Number(e.target.value), from)])} />
      </div>
      <p className="text-sm" translate="no">{words("filterPriceBetween", { low: money(from), high: money(to) })}</p>
    </div>
  );
}
