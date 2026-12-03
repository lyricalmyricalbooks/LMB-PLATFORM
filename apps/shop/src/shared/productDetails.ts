// Ready-made details (products round two, step 2, 3 December 2026): each product kind in Shopify's Standard Product
// Taxonomy comes with the details that kind of thing has (Shopify calls them attributes: colour, size, fabric, neckline…),
// each with a list of values. The admin loads them from public/product-kinds/details/<top kind>.en.json
// (scripts/build-product-kinds.mjs `compactDetails`), one file per top kind.
//
// Saved on a product: `kindDetails: { [detail handle]: string[] }`, only what the owner set. A value is the value's
// handle ("navy") or "~" + the owner's own words ("~Bone") when nothing in the list fits ("Other").
// Colour and size (and material, fabric, pattern when an option has that name) follow the product's own choices until
// the owner sets them here: `productDetails` adds those, so filters and Google read one answer.
// The shop may rename a value for every product (`settings/productDetails` { names: { "color__navy": "Ink" } }).

import { parentKind } from "./productKinds";

/** A detail: its name and its values as [handle, name]. */
export type DetailDef = readonly [name: string, values: ReadonlyArray<readonly [handle: string, name: string]>];
/** One top kind's details file. */
export type DetailsFile = { version: string; kinds: Record<string, string[]>; details: Record<string, DetailDef> };
export type KindDetails = Record<string, string[]>;
/** Shop-wide value names, keyed "<detail>__<value>". */
export type DetailNames = Record<string, string>;

export const OWN_VALUE = "~";
export const MAX_DETAILS = 60;
export const MAX_DETAIL_VALUES = 20;
export const MAX_DETAIL_TEXT = 60;

/** The details shown first, in this order; the rest fold under "More details". */
export const MAIN_DETAILS = ["color", "size", "material", "fabric", "pattern", "target-gender", "age-group"] as const;

/** Which product choice (option name) a detail follows. */
const FOLLOWS: Record<string, RegExp> = {
  color: /^(colou?rs?|shade|colourway|colorway)$/i,
  size: /^sizes?$/i,
  material: /^materials?$/i,
  fabric: /^fabrics?$/i,
  pattern: /^(patterns?|prints?)$/i,
};

/** The top kind a kind sits in ("aa-1-13" → "aa"). */
export const topKindOf = (id: string): string => id.split("-")[0];

/** The detail handles a kind has: its own entry, else the nearest kind above it with one. */
export function detailsForKind(file: DetailsFile | null | undefined, id: string): string[] {
  if (!file) return [];
  for (let at: string | null = id; at; at = parentKind(at)) {
    const list = file.kinds[at];
    if (list) return list.filter((h) => file.details[h]);
  }
  return [];
}

/** The kind's details in the order the editor shows them: main ones first, then A to Z by name. */
export function orderDetails(file: DetailsFile, handles: readonly string[]): { main: string[]; more: string[] } {
  const main = MAIN_DETAILS.filter((h) => handles.includes(h));
  const more = handles.filter((h) => !main.includes(h as any))
    .sort((a, b) => file.details[a][0].localeCompare(file.details[b][0]));
  return { main: [...main], more };
}

const clip = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, MAX_DETAIL_TEXT);

/** Saved details, tidied: known shapes only, short text, no repeats, limits kept. */
export function cleanKindDetails(v: unknown): KindDetails {
  const out: KindDetails = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [handle, list] of Object.entries(v as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_DETAILS) break;
    if (!/^[a-z0-9-]{1,60}$/.test(handle) || !Array.isArray(list)) continue;
    const seen = new Set<string>();
    const values: string[] = [];
    for (const raw of list) {
      if (typeof raw !== "string") continue;
      const own = raw.startsWith(OWN_VALUE);
      const text = own ? clip(raw.slice(1)) : raw.trim();
      if (!text || (!own && !/^[a-z0-9-]{1,80}$/.test(text))) continue;
      const value = own ? `${OWN_VALUE}${text}` : text;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      values.push(value);
      if (values.length >= MAX_DETAIL_VALUES) break;
    }
    out[handle] = values;
  }
  return out;
}

/** Shop-wide value names, tidied. */
export function cleanDetailNames(v: unknown): DetailNames {
  const out: DetailNames = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [key, name] of Object.entries(v as Record<string, unknown>)) {
    if (!/^[a-z0-9-]{1,60}__[a-z0-9-]{1,80}$/.test(key) || typeof name !== "string") continue;
    const text = clip(name);
    if (text) out[key] = text;
    if (Object.keys(out).length >= 500) break;
  }
  return out;
}

/** A value as the shop shows it: own words, the shop's own name for it, else the list's name. */
export function valueLabel(file: DetailsFile | null | undefined, handle: string, value: string, names: DetailNames = {}): string {
  if (value.startsWith(OWN_VALUE)) return value.slice(1);
  const renamed = names[`${handle}__${value}`];
  if (renamed) return renamed;
  const found = file?.details[handle]?.[1].find(([h]) => h === value);
  return found ? found[1] : value;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The list value a word means: by name, by the short form in brackets ("M" for "Medium (M)"), by handle, or a
 *  shop-wide new name. null when nothing fits. */
export function matchValue(file: DetailsFile, handle: string, word: string, names: DetailNames = {}): string | null {
  const want = norm(word);
  if (!want) return null;
  const values = file.details[handle]?.[1] ?? [];
  for (const [h, name] of values) {
    if (norm(name) === want || norm(h) === want || norm(names[`${handle}__${h}`] || "") === want) return h;
  }
  for (const [h, name] of values) {
    const short = /\(([^)]+)\)\s*$/.exec(name)?.[1];
    if (short && norm(short) === want) return h;
  }
  if (handle === "color" && want === "grey") return values.some(([h]) => h === "gray") ? "gray" : null;
  return null;
}

/** The option a detail follows on this product, if any. */
export function followedOption(options: ReadonlyArray<{ name: string; values: string[] }>, handle: string): { name: string; values: string[] } | null {
  const re = FOLLOWS[handle];
  return re ? options.find((o) => re.test(o.name.trim())) ?? null : null;
}

/** A detail's values taken from the product's choices: list values where they fit, own words where they don't. */
export function detailFromChoices(file: DetailsFile, handle: string, values: readonly string[], names: DetailNames = {}): string[] {
  const out: string[] = [];
  for (const v of values) {
    const hit = matchValue(file, handle, v, names);
    const value = hit ?? `${OWN_VALUE}${clip(v)}`;
    if (value !== OWN_VALUE && !out.includes(value)) out.push(value);
  }
  return out.slice(0, MAX_DETAIL_VALUES);
}

/** Every detail a product has now: what the owner set, plus what its choices give the details it follows.
 *  `from` names the details that come from choices (so the editor can say so). */
export function productDetails(
  file: DetailsFile | null | undefined, kindId: string, own: KindDetails,
  options: ReadonlyArray<{ name: string; values: string[] }>, names: DetailNames = {},
): { details: KindDetails; from: Record<string, string> } {
  const details: KindDetails = {};
  const from: Record<string, string> = {};
  if (!file) return { details: { ...own }, from };
  for (const handle of detailsForKind(file, kindId)) {
    if (own[handle]) { if (own[handle].length) details[handle] = own[handle]; continue; }
    const option = followedOption(options, handle);
    if (option?.values.length) {
      details[handle] = detailFromChoices(file, handle, option.values, names);
      from[handle] = option.name;
    }
  }
  return { details, from };
}

/** The list is written in US spelling; a shop outside the US reads "Colour" and "Grey". */
export function spelled(text: string, us: boolean): string {
  if (us) return text;
  return text.replace(/\b([Cc])olor/g, "$1olour").replace(/\b([Gg])ray\b/g, "$1rey");
}

/** The details as saved on a product for the shop's filters, search and Google (step 3): only details the owner set
 *  here (colour and size from choices already reach them through the options), each with its shown name and labels.
 *  A value is [list handle or "~", label]. */
export type KindFacets = Record<string, { name: string; values: Array<[value: string, label: string]> }>;

export function kindFacets(
  file: DetailsFile | null | undefined, kindId: string, own: KindDetails, names: DetailNames = {}, us = false,
): KindFacets {
  const out: KindFacets = {};
  if (!file) return out;
  const allowed = new Set(detailsForKind(file, kindId));
  for (const [handle, values] of Object.entries(own)) {
    if (!allowed.has(handle) || !values.length) continue;
    out[handle] = {
      name: spelled(file.details[handle][0], us),
      values: values.map((v) => [v.startsWith(OWN_VALUE) ? OWN_VALUE : v, spelled(valueLabel(file, handle, v, names), us)]),
    };
  }
  return out;
}

/** Saved facets, tidied (the shop reads them, so nothing else gets through). */
export function cleanKindFacets(v: unknown): KindFacets {
  const out: KindFacets = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [handle, raw] of Object.entries(v as Record<string, any>)) {
    if (Object.keys(out).length >= MAX_DETAILS) break;
    if (!/^[a-z0-9-]{1,60}$/.test(handle) || !raw || typeof raw !== "object") continue;
    const name = typeof raw.name === "string" ? clip(raw.name) : "";
    const values = (Array.isArray(raw.values) ? raw.values : [])
      .filter((x: unknown): x is [string, string] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string"
        && (x[0] === OWN_VALUE || /^[a-z0-9-]{1,80}$/.test(x[0])) && !!clip(x[1]))
      .slice(0, MAX_DETAIL_VALUES)
      .map(([h, label]: [string, string]) => [h, clip(label)] as [string, string]);
    if (name && values.length) out[handle] = { name, values };
  }
  return out;
}

/** New labels after the shop renames values: null when nothing changes. `labelFor` returns null to keep a label. */
export function relabelFacets(facets: KindFacets, labelFor: (handle: string, value: string) => string | null): KindFacets | null {
  let changed = false;
  const out: KindFacets = {};
  for (const [handle, f] of Object.entries(facets)) {
    out[handle] = {
      name: f.name,
      values: f.values.map(([v, label]) => {
        const next = v === OWN_VALUE ? null : labelFor(handle, v);
        if (next && next !== label) { changed = true; return [v, next]; }
        return [v, label];
      }),
    };
  }
  return changed ? out : null;
}
