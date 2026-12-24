// Details that come over from an old shop's product file (shopper filters, 24 December 2026): "Fabric: Cotton",
// "Fit: Regular". Reading is pure and works on any of the files shopMove.ts knows, by column heading. `placeDetails`
// then matches each one to the ready-made details of the product's own kind (shared/productDetails.ts), so it fills in
// the editor's boxes, the shop's filters and Google; a name the list doesn't have is kept as the shop's own detail.
import { MAX_DETAIL_TEXT, MAX_DETAIL_VALUES, OWN_VALUE, cleanKindFacets, detailFromChoices, detailsForKind, kindFacets, topKindOf, type DetailsFile, type KindDetails, type KindFacets } from "../../shared/productDetails";
import { isBookKind, productKind } from "../../shared/productOptions";
import { effectiveKind, loadKinds } from "./ProductKindField";
import { loadDetailsFile } from "./KindDetailsCard";
import { US_SHOP } from "./moneySign";

export type MovedDetail = { name: string; values: string[] };
export const MAX_MOVED_DETAILS = 30;

const words = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Names this shop keeps somewhere else, or that aren't a detail a shopper would pick by. */
const ELSEWHERE = /^(title|formats?|editions?|isbn( \d+)?|ean|gtin|upc|mpn|sku|barcodes?|price|sale price|stock|weight|tags?|categor(y|ies)|condition|(google )?product category|custom product|custom label \d+|ratings?( count)?|review.*)$/;
/** Old shops' own names for the same thing. */
const SAME: Record<string, string> = { gender: "Target gender", "age group": "Age group", materials: "Material", fabrics: "Fabric" };
const SAME_VALUE: Record<string, string> = { adult: "Adults", kid: "Kids", toddler: "Toddlers", infant: "Babies" };

/** One short value, or "" for anything that isn't one: links, lists of ids, long text, code. */
function plainValue(raw: string): string {
  const text = raw.replace(/[_\s]+/g, " ").replace(/&amp;/g, "&").trim();
  if (!text || text.length > MAX_DETAIL_TEXT || /[<>{}[\]]|:\/\/|^gid\b|@/.test(text) || /^(true|false|yes|no|n\/a|none|null|-+)$/i.test(text)) return "";
  const same = SAME_VALUE[text.toLowerCase()];
  if (same) return same;
  // A value written the way an address is ("cotton-blend") reads as words again.
  return /^[a-z][a-z0-9]*([ -][a-z0-9]+)*$/.test(text) ? text[0].toUpperCase() + (text.includes(" ") ? text.slice(1) : text.slice(1).replace(/-/g, " ")) : text;
}
const split = (raw: string, by: RegExp) => [...new Set(raw.split(by).map(plainValue).filter(Boolean))];

/** Fabric=Cotton;Fit=Regular, or the same as a list of { name, value }. */
function pairs(cell: string): [string, string][] {
  if (/^\s*\[/.test(cell)) {
    try { return (JSON.parse(cell) as any[]).map((p) => [String(p?.name ?? ""), String(p?.value ?? "")]); } catch { return []; }
  }
  return cell.split(/[;\n]/).map((p) => p.split("=")).filter((p) => p.length === 2).map(([n, v]) => [n, v]);
}

/** The details a product's own line in the file gives, in the file's order. `taken`: names that are choices already. */
export function detailsInRow(headings: string[], row: string[], taken: string[] = []): MovedDetail[] {
  const out = new Map<string, MovedDetail>();
  const skip = new Set(taken.map(words));
  const add = (rawName: string, values: string[]) => {
    const plain = words(rawName);
    const name = SAME[plain] ?? rawName.replace(/[_\s]+/g, " ").trim();
    const key = words(name);
    if (!key || key.length > 40 || ELSEWHERE.test(plain) || skip.has(plain) || skip.has(key) || !values.length) return;
    const was = out.get(key);
    if (was) was.values = [...new Set([...was.values, ...values])].slice(0, MAX_DETAIL_VALUES);
    else if (out.size < MAX_MOVED_DETAILS) out.set(key, { name: name[0].toUpperCase() + name.slice(1), values: values.slice(0, MAX_DETAIL_VALUES) });
  };
  headings.forEach((heading, i) => {
    const cell = String(row[i] ?? "").trim();
    if (!cell) return;
    const h = heading.trim();
    // "Fabric (product.metafields.shopify.fabric)"
    const field = /^(.+?)\s*\(product\.metafields\.([\w-]+)\.[\w-]+\)$/i.exec(h);
    if (field) { if (/^(shopify|custom|descriptors|my_fields)$/i.test(field[2])) add(field[1], split(cell.replace(/^\[|\]$/g, "").replace(/"/g, ""), /[;,|]/)); return; }
    const ad = /^google shopping \/ (gender|age group)$/i.exec(h);
    if (ad) { add(ad[1], split(cell, /[;,|]/)); return; }
    // "Attribute 1 value(s)" is named by "Attribute 1 name".
    const attribute = /^attribute (\d+) value\(s\)$/i.exec(h);
    if (attribute) { const at = headings.findIndex((x) => x.trim().toLowerCase() === `attribute ${attribute[1]} name`); if (at >= 0) add(String(row[at] ?? ""), split(cell, /[,|]/)); return; }
    if (/^materials$/i.test(h)) { add("Material", split(cell, /[,;]/)); return; }
    if (/^(product )?custom fields$/i.test(h)) { for (const [name, value] of pairs(cell)) add(name, split(value, /[,|]/)); }
  });
  return [...out.values()];
}

const handleOf = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** The details as the shop reads them, each value in the old shop's own words. */
export function ownFacets(details: MovedDetail[]): KindFacets {
  return cleanKindFacets(Object.fromEntries(details.map((d) => [handleOf(d.name), { name: d.name, values: d.values.map((v) => [OWN_VALUE, v]) }])));
}

/** Details matched to the kind's ready-made ones by name; the rest stay the shop's own. */
export function matchFacets(facets: KindFacets, file: DetailsFile, kindId: string, us: boolean): { kindDetails: KindDetails; kindFacets: KindFacets } {
  const american = (s: string) => words(s).replace(/colour/g, "color");
  const allowed = detailsForKind(file, kindId);
  const kindDetails: KindDetails = {};
  const own: KindFacets = {};
  for (const [handle, facet] of Object.entries(facets)) {
    const hit = allowed.find((h) => h === handle || american(file.details[h][0]) === american(facet.name));
    if (hit) kindDetails[hit] = [...new Set([...(kindDetails[hit] ?? []), ...detailFromChoices(file, hit, facet.values.map(([, label]) => label))])];
    else own[handle] = facet;
  }
  return { kindDetails, kindFacets: { ...own, ...kindFacets(file, kindId, kindDetails, {}, us) } };
}

/** A product about to be made from an old shop's file, its details put where this shop keeps them. A list that can't
 *  load right now changes nothing: the details still come over in the old shop's words. */
export async function placeDetails<T extends Record<string, any>>(patch: T): Promise<T> {
  if (!patch.kindFacets || !Object.keys(patch.kindFacets).length) return patch;
  if (isBookKind(productKind(patch))) { const { kindFacets: _notForBooks, ...rest } = patch; return rest as unknown as T; }
  try {
    const kind = effectiveKind(patch, await loadKinds());
    if (kind.id === "na") return patch;
    return { ...patch, ...matchFacets(patch.kindFacets, await loadDetailsFile(topKindOf(kind.id)), kind.id, US_SHOP) };
  } catch { return patch; }
}
