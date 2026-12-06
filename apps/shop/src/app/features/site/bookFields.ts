// Custom book fields (Studio 2.7): the publisher defines extra details for every book (series, translator, awards,
// a sample PDF link…) in Books › Book fields; each book stores its answers in `book.custom[key]`. Definitions live in
// the public, admin-written `settings/bookFields` doc ({ fields: BookFieldDef[] }), so no new rules are needed.
// Pure and storefront-safe.

//
// Product details (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 4): fields can be yes or no, a
// photo or a file (both uploaded in the editor), can belong to some kinds of product only (`groups`: the product type
// groups of shared/productTypes, empty = every product) and can show as a row of the Details tab (`details`).
export type BookFieldKind = "text" | "multiline" | "number" | "date" | "url" | "image" | "yesno" | "file";
// `badge` (yes or no fields only): a product answered "yes" shows the field's name as a badge on shop cards and its page.
export type BookFieldDef = { key: string; label: string; kind: BookFieldKind; help?: string; groups?: string[]; details?: boolean; badge?: boolean };

export const BOOK_FIELDS_DOC = "bookFields";
export const MAX_BOOK_FIELDS = 30;
export const MAX_FIELD_VALUE = 2000;

export const BOOK_FIELD_KINDS: { value: BookFieldKind; label: string }[] = [
  { value: "text", label: "Short text" },
  { value: "multiline", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "url", label: "Web address (link)" },
  { value: "image", label: "Photo" },
  { value: "yesno", label: "Yes or no" },
  { value: "file", label: "File (PDF or other)" },
];

/** The groups a field may name: shared/productTypes' TYPE_GROUPS ids (kept here so the shop page needn't load that table). */
const GROUP_RE = /^[a-z][a-z-]{1,19}$/;

const KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

/** A stable key from a label ("Translated by" → "translated_by"), unique among `taken`. */
export function fieldKeyFor(label: string, taken: string[]): string {
  const base = (label || "field").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "f_$1").slice(0, 36) || "field";
  let key = base, n = 2;
  while (taken.includes(key)) key = `${base}_${n++}`;
  return key;
}

/** Definitions as saved: known kinds, valid unique keys, non-empty labels, at most MAX_BOOK_FIELDS. */
export function cleanBookFields(list: any): BookFieldDef[] {
  const out: BookFieldDef[] = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== "object") continue;
    const key = String(raw.key || "");
    const label = String(raw.label || "").trim().slice(0, 80);
    const kind = BOOK_FIELD_KINDS.some(k => k.value === raw.kind) ? raw.kind : "text";
    if (!KEY_RE.test(key) || !label || out.some(f => f.key === key)) continue;
    const groups = Array.isArray(raw.groups) ? [...new Set(raw.groups.filter((g: unknown) => typeof g === "string" && GROUP_RE.test(g)))].slice(0, 20) as string[] : [];
    out.push({ key, label, kind, ...(raw.help ? { help: String(raw.help).slice(0, 200) } : {}), ...(groups.length ? { groups } : {}), ...(raw.details === true ? { details: true } : {}), ...(raw.badge === true && kind === "yesno" ? { badge: true } : {}) });
    if (out.length >= MAX_BOOK_FIELDS) break;
  }
  return out;
}

/** A book's answers as saved: only defined keys, trimmed, capped, blanks dropped. */
export function cleanCustomValues(defs: BookFieldDef[], values: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const def of defs) {
    const raw = values?.[def.key];
    if (raw === undefined || raw === null) continue;
    const text = String(raw).trim().slice(0, MAX_FIELD_VALUE);
    if (!text) continue;
    if (def.kind === "number" && !Number.isFinite(Number(text))) continue;
    if (def.kind === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(text)) continue;
    if ((def.kind === "url" || def.kind === "image" || def.kind === "file") && !/^(https?:\/\/|\/)/i.test(text)) continue;
    if (def.kind === "yesno" && text !== "yes" && text !== "no") continue;
    out[def.key] = text;
  }
  return out;
}

/** Keeps answers for fields that were removed from the definitions (so removing a field by mistake loses nothing). */
export function mergeCustomValues(defs: BookFieldDef[], previous: any, edited: any): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [k, v] of Object.entries(previous || {})) if (!defs.some(d => d.key === k) && typeof v === "string") kept[k] = v;
  return { ...kept, ...cleanCustomValues(defs, edited) };
}

/** The fields that fit a product of this group (`null` = a product with no group, which gets only fields for every product). */
export function fieldsForGroup(defs: BookFieldDef[], group: string | null): BookFieldDef[] {
  return defs.filter(d => !d.groups?.length || (!!group && d.groups.includes(group)));
}

export type FieldShown = { text: string; href?: string; image?: string; download?: boolean };

/**
 * How a saved answer shows to shoppers: words as written, a yes or no in the shop's words, a photo, a file or web link.
 * `words` gives the Text & labels words (fieldYes, fieldNo, fieldOpenFile). Null when there is nothing to show.
 */
export function fieldShown(def: Pick<BookFieldDef, "kind">, raw: unknown, words: (key: string) => string): FieldShown | null {
  const text = raw === undefined || raw === null ? "" : String(raw).trim();
  if (!text) return null;
  switch (def.kind) {
    case "yesno": return text === "yes" ? { text: words("fieldYes") } : text === "no" ? { text: words("fieldNo") } : null;
    case "image": return /^(https?:\/\/|\/)/i.test(text) ? { text: "", image: text } : null;
    case "file": return /^(https?:\/\/|\/)/i.test(text) ? { text: words("fieldOpenFile"), href: text, download: true } : null;
    case "url": return /^(https?:\/\/|\/)/i.test(text) ? { text: text.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), href: text } : null;
    default: return { text };
  }
}

/** Details tab rows from the fields marked "Show in the Details tab", in the fields' order. */
export function detailFieldRows(defs: BookFieldDef[], book: any, words: (key: string) => string): { key: string; label: string; shown: FieldShown }[] {
  const out: { key: string; label: string; shown: FieldShown }[] = [];
  for (const def of defs) {
    if (!def.details) continue;
    const shown = fieldShown(def, book?.custom?.[def.key], words);
    if (shown) out.push({ key: `field:${def.key}`, label: def.label, shown });
  }
  return out;
}

/** Badges from yes-or-no details marked "Show as a badge": the field's name for each one this product answered yes. */
export function fieldBadges(defs: BookFieldDef[], book: any): { key: string; label: string }[] {
  return defs.filter(d => d.badge && d.kind === "yesno" && book?.custom?.[d.key] === "yes").map(d => ({ key: d.key, label: d.label }));
}
