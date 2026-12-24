// The shop page's search, sort and filters as pure rules (CatalogControls.tsx draws them; Products › Filters shows the owner
// what they give). Filters fill themselves from the products: any choice, any detail, the author or brand, format and price.
// Everything runs in the shopper's own browser on products the page already has, so filters cost a shop nothing.
import { displayPrice, showsSale } from "./displayPrice";
import { quickAddChoice } from "./buyable";
import { matchesSearch } from "./bookSearch";
import { compareShopOrder } from "./shopOrder";
import { comingSoonActive } from "./comingSoon";
import { isBookKind, productKind, productOptions } from "../../../shared/productOptions";
import { isSwatchOptionName, ownSwatch, swatchFor, type Swatch } from "../../../shared/productSwatches";
import { bookCreators } from "../../../shared/searchWords";
import { COLOUR_GROUPS, OWN_NAME, colourValue, isColourGroup, type ColourChoices, type ColourGroup } from "./colourGroups";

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
/** A book's format and its editions have the Format filter; "Title" is what other shop systems call a product with no choices. */
const NOT_A_FILTER = /^(formats?|editions?|title)$/i;

export type OptionValue = { key: string; label: string; dot?: Swatch; group?: ColourGroup };
export type OptionFilter = { key: string; name: string; values: OptionValue[] };

export function optionFilterKey(name: unknown): string | null {
  const plain = String(name ?? "").trim().toLowerCase();
  const key = SAME_OPTION[plain] ?? plain;
  return FILTER_OPTIONS.includes(key) ? key : null;
}

const slug = (name: unknown) => String(name ?? "").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** Any choice can be a filter: the known ones by their own key, everything else ("Leg length") as `d-leg-length`, the key
 *  a ready-made detail of that name has, so both land in one group. */
export function choiceFilterKey(name: unknown): string | null {
  const plain = String(name ?? "").trim();
  if (!plain || NOT_A_FILTER.test(plain)) return null;
  const own = slug(plain);
  return optionFilterKey(plain) ?? (own ? `d-${own}` : null);
}

const valueKey = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** What the owner set on Products › Filters (settings/website `shopFilters`). Anything left out follows the products. */
export type ShopFilterSettings = {
  /** Filter keys in the owner's order; a filter not named here comes after them. */
  order: string[];
  /** Only what the owner switched: a new filter from a later product still shows by itself. */
  shown: Record<string, boolean>;
  names: Record<string, string>;
  /** Shade → colour group, or "own" for its own name. */
  colours: ColourChoices;
};
export const NO_FILTER_SETTINGS: ShopFilterSettings = { order: [], shown: {}, names: {}, colours: {} };
export const FILTER_NAME_MAX = 40;
const FILTER_KEY = /^[\p{L}\p{N}-]{1,64}$/u;

/** The saved settings, tidied; NO_FILTER_SETTINGS when nothing was saved. */
export function shopFilterSettings(raw: unknown): ShopFilterSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return NO_FILTER_SETTINGS;
  const saved = raw as Record<string, any>;
  const entries = (v: unknown, max: number) => (v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>).slice(0, max) : []);
  return {
    order: [...new Set((Array.isArray(saved.order) ? saved.order : []).filter((k: unknown): k is string => typeof k === "string" && FILTER_KEY.test(k)))].slice(0, 100) as string[],
    shown: Object.fromEntries(entries(saved.shown, 100).filter(([k, v]) => FILTER_KEY.test(k) && typeof v === "boolean")) as Record<string, boolean>,
    names: Object.fromEntries(entries(saved.names, 100).map(([k, v]) => [k, typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, FILTER_NAME_MAX) : ""]).filter(([k, v]) => FILTER_KEY.test(k) && v)),
    colours: Object.fromEntries(entries(saved.colours, 500).filter(([k, v]) => k.length <= 60 && (v === OWN_NAME || isColourGroup(v)))) as ColourChoices,
  };
}

type Facet = { key: string; name: string; values: { label: string; handle: string }[] };
/** A product's ready-made details as the shop's filters read them (products round two, step 3): filter key → labels.
 *  A detail with the same meaning as an option filter (Colour, Material, Pattern…) joins that row. */
function facetsOf(item: any): Facet[] {
  const raw = item?.kindFacets;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const out: Facet[] = [];
  for (const [handle, f] of Object.entries(raw as Record<string, any>)) {
    if (!/^[a-z0-9-]{1,60}$/.test(handle) || !f || typeof f.name !== "string" || !Array.isArray(f.values)) continue;
    const values = f.values.map((v: unknown) => (Array.isArray(v) ? { handle: v[0] === "~" ? "" : String(v[0] ?? ""), label: String(v[1] ?? "").trim() } : { handle: "", label: "" })).filter((v: { label: string }) => v.label);
    if (values.length) out.push({ key: optionFilterKey(handle) ?? `d-${handle}`, name: f.name.trim(), values });
  }
  return out;
}

/** What one product can be found by. `every` holds for all of it (its details, author, brand); each of `made` is one
 *  combination a shopper can buy now, so a size that is sold out isn't in any. */
type Traits = { every: Map<string, Map<string, OptionValue>>; made: Map<string, OptionValue>[]; names: Map<string, string>; fromChoices: Set<string>; shades: { shade: string; dot: string; handle: string }[] };

const traitsCache = new WeakMap<object, { colours: ColourChoices; traits: Traits }>();
const NO_CHOICES: ColourChoices = {};

function variantHasStock(book: any, variant: any): boolean {
  if (comingSoonActive(book) || (book?.trackInventory && book?.allowBackorder)) return true;
  return (variant?.stockLevel ?? variant?.stock ?? 1) !== 0;
}

function traitsOf(item: any, colours: ColourChoices): Traits {
  const known = item && typeof item === "object" ? traitsCache.get(item) : undefined;
  if (known && known.colours === colours) return known.traits;
  const traits: Traits = { every: new Map(), made: [], names: new Map(), fromChoices: new Set(), shades: [] };
  const read = (key: string, optionName: string, label: string, handle = ""): OptionValue => {
    const own = optionName ? ownSwatch(item, optionName, label) : null;
    if (key !== "colour") {
      const dot = own ?? (isSwatchOptionName(optionName) || ["finish", "wood", "glaze", "stone", "metal"].includes(key) ? swatchFor(item, optionName, label) : null);
      return { key: valueKey(label), label, ...(dot ? { dot } : {}) };
    }
    if (!traits.shades.some((s) => valueKey(s.shade) === valueKey(label))) traits.shades.push({ shade: label, dot: own?.color ?? "", handle });
    const group = colourValue(label, own?.color, colours, handle);
    if (isColourGroup(group)) return { key: group, label: group[0].toUpperCase() + group.slice(1), group };
    const dot = own ?? swatchFor(item, optionName, label);
    return { key: group, label, ...(dot ? { dot } : {}) };
  };
  const all = (key: string, value: OptionValue) => {
    if (!value.key) return;
    const row = traits.every.get(key) ?? new Map<string, OptionValue>();
    if (!row.has(value.key)) row.set(value.key, value);
    traits.every.set(key, row);
  };
  for (const facet of facetsOf(item)) {
    if (!traits.names.has(facet.key)) traits.names.set(facet.key, facet.name);
    for (const v of facet.values) all(facet.key, read(facet.key, "", v.label, v.handle));
  }
  if (isBookKind(productKind(item))) for (const name of bookCreators(item)) all("author", { key: valueKey(name), label: name });
  else { const brand = String(item?.subtitle ?? "").replace(/\s+/g, " ").trim(); if (brand && brand.length <= 60) all("brand", { key: valueKey(brand), label: brand }); }

  const options = productOptions(item).flatMap((o) => { const key = choiceFilterKey(o.name); return key ? [{ ...o, key }] : []; });
  for (const o of options) { traits.names.set(o.key, o.name.trim()); traits.fromChoices.add(o.key); }
  const variants = (Array.isArray(item?.variants) ? item.variants : [])
    .filter((v: any) => v && v.notMade !== true && v.options && typeof v.options === "object" && Object.keys(v.options).length);
  if (variants.length) {
    const seen = new Set<string>();
    for (const variant of variants) {
      const one = new Map<string, OptionValue>();
      for (const [name, value] of Object.entries(variant.options)) {
        const key = choiceFilterKey(name);
        if (key && valueKey(value)) one.set(key, read(key, options.find((o) => o.key === key)?.name ?? name, String(value).trim()));
      }
      if (!variantHasStock(item, variant)) continue;
      const id = [...one].map(([k, v]) => `${k}:${v.key}`).join("|");
      if (!seen.has(id)) { seen.add(id); traits.made.push(one); }
    }
  } else if (options.length && !bookSoldOut(item)) {
    // Choices with no price or stock of their own: every combination can be bought.
    let combos: Map<string, OptionValue>[] = [new Map()];
    for (const o of options) combos = combos.flatMap((one) => o.values.map((v) => new Map(one).set(o.key, read(o.key, o.name, v))));
    traits.made = combos;
  }
  if (item && typeof item === "object") traitsCache.set(item, { colours, traits });
  return traits;
}

/** Sizes smallest first, numbers in order; anything else keeps the order it came in (`null`). */
const LETTER_SIZES = ["one size", "xxxs", "xxs", "2xs", "xs", "xs/s", "s", "s/m", "m", "m/l", "l", "l/xl", "xl", "xxl", "2xl", "xxxl", "3xl", "4xl", "5xl", "6xl"];
function inOrder(values: OptionValue[], key: string): OptionValue[] {
  const letters = values.map((v) => LETTER_SIZES.indexOf(v.key));
  const numbers = values.map((v) => /^\d/.test(v.key) ? parseFloat(v.key.replace(",", ".")) : NaN);
  const ranked = (rank: (i: number) => number) => values.map((v, i) => ({ v, at: rank(i), i })).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.v);
  if (key === "colour") return ranked((i) => (values[i].group ? COLOUR_GROUPS.indexOf(values[i].group!) : 100 + i));
  if (key === "author" || key === "brand") return [...values].sort((a, b) => a.label.localeCompare(b.label));
  // Letters, then numbers, then the shop's own words, so a shop with both shirts and trousers reads in order.
  if (letters.some((n) => n >= 0) || numbers.every((n) => !Number.isNaN(n))) return ranked((i) => (letters[i] >= 0 ? letters[i] : Number.isNaN(numbers[i]) ? 10000 : 100 + numbers[i]));
  return values;
}

/** Every group of values the products can be narrowed by, whether or not the owner shows it. */
export type FilterGroup = OptionFilter & { products: number; fromChoices: boolean };
function groupsIn(items: any[], colours: ColourChoices): Map<string, FilterGroup> {
  const found = new Map<string, FilterGroup & { seen: Map<string, OptionValue> }>();
  for (const item of items) {
    const traits = traitsOf(item, colours);
    const mine = new Set<string>();
    const add = (key: string, value: OptionValue) => {
      const group = found.get(key) ?? { key, name: "", values: [], products: 0, fromChoices: false, seen: new Map<string, OptionValue>() };
      const had = group.seen.get(value.key);
      if (!had || (!had.dot && value.dot)) group.seen.set(value.key, value);
      if (!group.name) group.name = traits.names.get(key) ?? "";
      if (traits.fromChoices.has(key)) group.fromChoices = true;
      if (!mine.has(key)) { mine.add(key); group.products += 1; }
      found.set(key, group);
    };
    // A product's own order (its sizes as typed) first, then its details.
    for (const one of traits.made) for (const [key, value] of one) add(key, value);
    for (const [key, row] of traits.every) for (const value of row.values()) add(key, value);
  }
  return new Map([...found].map(([key, { seen, ...group }]) => [key, { ...group, values: inOrder([...seen.values()], key) }]));
}

/** At most this many other choices and details show by themselves, so a new shop's filters stay short; the owner can show more. */
const MAX_DETAIL_FILTERS = 6;

/** One row of the shop's filters, in the shop's order. `name` is empty for the built-in ones (their words are in Text & labels). */
export type FilterRow = { key: string; name: string; kind: "options" | "format" | "price"; shown: boolean; group?: FilterGroup };

/** Every filter these products give, in order, with the owner's names and what is switched on. */
export function filterRowsIn(items: any[], settings: ShopFilterSettings = NO_FILTER_SETTINGS): FilterRow[] {
  const groups = groupsIn(items, settings.colours);
  const ready = [...groups.values()].filter((g) => g.values.length >= 2);
  const extra = ready.filter((g) => g.key.startsWith("d-")).sort((a, b) => b.products - a.products || a.name.localeCompare(b.name));
  const byItself = new Set(extra.slice(0, MAX_DETAIL_FILTERS).map((g) => g.key));
  const row = (key: string): FilterRow[] => {
    const group = ready.find((g) => g.key === key);
    return group ? [{ key, name: settings.names[key] ?? group.name, kind: "options", shown: settings.shown[key] ?? (!key.startsWith("d-") || byItself.has(key)), group }] : [];
  };
  const builtIn = (key: "format" | "price", there: boolean): FilterRow[] => (there ? [{ key, name: settings.names[key] ?? "", kind: key, shown: settings.shown[key] ?? true }] : []);
  const rows = [
    ...FILTER_OPTIONS.flatMap(row), ...builtIn("format", formatsIn(items).length >= 2), ...row("author"), ...row("brand"),
    ...builtIn("price", new Set(items.map((item) => displayPrice(item))).size >= 2), ...extra.flatMap((g) => row(g.key)),
  ];
  const place = (key: string) => { const i = settings.order.indexOf(key); return i < 0 ? settings.order.length : i; };
  return rows.map((r, i) => ({ r, i })).sort((a, b) => place(a.r.key) - place(b.r.key) || a.i - b.i).map((x) => x.r);
}

/** The groups of values shoppers see. */
export function optionFiltersIn(items: any[], settings: ShopFilterSettings = NO_FILTER_SETTINGS): OptionFilter[] {
  return filterRowsIn(items, settings).filter((r) => r.shown && r.group).map((r) => ({ key: r.key, name: r.name, values: r.group!.values }));
}

/** Every shade these products come in and the value it counts under now: a group, or its own name. */
export function shadesIn(items: any[], settings: ShopFilterSettings = NO_FILTER_SETTINGS): { shade: string; dot: string; value: string }[] {
  const out = new Map<string, { shade: string; dot: string; value: string }>();
  for (const item of items) for (const { shade, dot, handle } of traitsOf(item, settings.colours).shades) {
    if (!out.has(valueKey(shade))) out.set(valueKey(shade), { shade, dot: dot || swatchFor(item, "Colour", shade)?.color || "", value: colourValue(shade, dot, settings.colours, handle) });
  }
  return [...out.values()].sort((a, b) => a.shade.localeCompare(b.shade));
}

type Wanted = [key: string, values: string[]][];
const wantedOf = (picked: Record<string, string[]>): Wanted => Object.entries(picked).filter(([, values]) => values.length);

/** What is left to find in one combination once the product's details answered theirs. */
const leftFor = (traits: Traits, wanted: Wanted): Wanted => wanted.filter(([key, values]) => !values.some((v) => traits.every.get(key)?.has(v)));
const comboFits = (one: Map<string, OptionValue>, wanted: Wanted) => wanted.every(([key, values]) => { const own = one.get(key); return !!own && values.includes(own.key); });

/** Whether a shopper can buy this product with every pick at once: one combination that has them all, in stock. */
export function matchesOptions(item: any, picked: Record<string, string[]>, colours: ColourChoices = NO_CHOICES): boolean {
  const wanted = wantedOf(picked);
  if (!wanted.length) return true;
  const traits = traitsOf(item, colours);
  const left = leftFor(traits, wanted);
  return !left.length || traits.made.some((one) => comboFits(one, left));
}

export function priceRangeFor(filters: CatalogFilterState, rate = 1): [number, number] {
  const bound = (value: string, fallback: number) => {
    const n = Number(String(value).replace(",", "."));
    return String(value).trim() && Number.isFinite(n) && n >= 0 ? n / (rate > 0 ? rate : 1) : fallback;
  };
  return [Math.max(0, bound(filters.minPrice, 0) - 0.005), bound(filters.maxPrice, Infinity) + 0.005];
}

export type FilterView = { availableFormats: FormatKey[]; showPrice: boolean; hasSale: boolean; optionFilters: OptionFilter[]; rows: { key: string; name: string }[]; colours: ColourChoices };
export function filterView(items: any[], settings: ShopFilterSettings = NO_FILTER_SETTINGS): FilterView {
  const rows = filterRowsIn(items, settings).filter((r) => r.shown);
  return {
    availableFormats: rows.some((r) => r.key === "format") ? formatsIn(items) : [], showPrice: rows.some((r) => r.key === "price"), hasSale: items.some(item => showsSale(item)),
    optionFilters: rows.filter((r) => r.group).map((r) => ({ key: r.key, name: r.name, values: r.group!.values })),
    rows: rows.map(({ key, name }) => ({ key, name })), colours: settings.colours,
  };
}

/** The lowest and highest price in the list, in whole units of the shopper's currency. */
export function priceBounds(items: any[], rate = 1): [number, number] {
  const prices = items.map((item) => displayPrice(item) * (rate > 0 ? rate : 1)).filter((n) => Number.isFinite(n));
  return prices.length ? [Math.floor(Math.min(...prices)), Math.ceil(Math.max(...prices))] : [0, 0];
}

/** How many products each value leads to, given everything else that is picked (its own group's picks don't count
 *  against it, since picking two sizes shows both). Filter key → value key → products. */
export function filterCounts(
  items: any[], view: FilterView,
  picked: { query: string; inStockOnly: boolean; formats: FormatKey[]; priceRange: [number, number]; onSale: boolean; options: Record<string, string[]> },
): Record<string, Record<string, number>> {
  const counts: Record<string, Record<string, number>> = {};
  const rows = [...view.optionFilters.map((f) => f.key), ...(view.availableFormats.length ? ["format"] : [])];
  for (const key of rows) counts[key] = {};
  const wanted = wantedOf(picked.options);
  const q = picked.query.trim().toLowerCase();
  for (const item of items) {
    if (!passesBasics(item, q, picked.inStockOnly, picked.priceRange, picked.onSale)) continue;
    const formats = bookFormats(item);
    const formatFits = !picked.formats.length || picked.formats.some((f) => formats.includes(f));
    if ("format" in counts && matchesOptions(item, picked.options, view.colours)) for (const f of formats) counts.format[f] = (counts.format[f] ?? 0) + 1;
    if (!formatFits) continue;
    const traits = traitsOf(item, view.colours);
    for (const { key } of view.optionFilters) {
      const left = leftFor(traits, wanted.filter(([k]) => k !== key));
      const fits = left.length ? traits.made.filter((one) => comboFits(one, left)) : traits.made;
      if (left.length && !fits.length) continue;
      const found = new Set<string>(traits.every.get(key)?.keys());
      for (const one of fits) { const own = one.get(key); if (own) found.add(own.key); }
      for (const v of found) counts[key][v] = (counts[key][v] ?? 0) + 1;
    }
  }
  return counts;
}

export function appliedOptions(filters: CatalogFilterState, view: { optionFilters?: OptionFilter[] }): Record<string, string[]> {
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

function passesBasics(item: any, q: string, inStockOnly: boolean, priceRange: [number, number], onSale: boolean): boolean {
  if (q && !matchesSearch(item, q)) return false;
  if (inStockOnly && !bookInStock(item)) return false;
  if (onSale && !showsSale(item)) return false;
  const price = displayPrice(item);
  return price >= priceRange[0] && price <= priceRange[1];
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
  colours: ColourChoices = NO_CHOICES,
) {
  const q = query.trim().toLowerCase();

  const filtered = items.filter(item => {
    if (!passesBasics(item, q, inStockOnly, priceRange, onSale)) return false;
    if (formats.length) {
      const own = bookFormats(item);
      if (!formats.some(key => own.includes(key))) return false;
    }
    if (!matchesOptions(item, options, colours)) return false;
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
