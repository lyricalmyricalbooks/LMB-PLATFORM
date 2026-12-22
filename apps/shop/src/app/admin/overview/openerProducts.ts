// The products half of the opener (setup pages redesign, 22 December 2026): what is read out of an old shop or a list, what
// can go on the shelves straight away, and the drafts made from photos. Pure.
import { NEW_BOOK_DEFAULTS, type ImportPlan, type ImportRow } from "../catalogImport";
import { sellsBooks, startingKind } from "../sells";
import type { MovePlan } from "../shopMove";
import { typeById, typeStart } from "../../../shared/productTypes";

/** The Kind menu's Something else. */
export const OTHER_KIND = "other";

/** What a new product starts from: the type picked in Kind, or the shop's own usual kind. */
export function productBase(sells: string | null | undefined, kind = ""): Record<string, any> {
  const type = typeById(kind);
  if (type) return { ...NEW_BOOK_DEFAULTS, ...(type.kind === "book" ? { kind: "book" } : {}), ...typeStart(type) };
  const bookish = !sells || sellsBooks(sells);
  return { ...NEW_BOOK_DEFAULTS, ...(bookish && kind !== OTHER_KIND ? { kind: "book" } : { kind: kind === OTHER_KIND ? "other" : startingKind(sells), format: "" }) };
}

export type FoundRow = {
  row: ImportRow;
  title: string;
  photo: string;
  price: number;
  /** How many the old shop has; null when it didn't say, "uncounted" when it never counts them. */
  stock: number | null | "uncounted";
  /** What is missing before it can be sold; with nothing missing it goes straight on the shelves. */
  needs: "photo" | "price" | null;
};

/** The new products in a file, as the list shows them. */
export function foundRows({ plan, moved }: Pick<MovePlan, "plan" | "moved">): FoundRow[] {
  const products = new Map((moved?.books ?? []).map((b) => [b.line, b]));
  return plan.rows.filter((r) => r.action === "create").map((row) => {
    const p = row.patch, m = products.get(row.line);
    const variants: any[] = Array.isArray(p.variants) ? p.variants : [];
    const price = Number(p.retailPrice) || Math.min(...variants.map((v) => Number(v.price)).filter((n) => n > 0), Infinity);
    const counted = m && m.editions.length > 1 ? m.editions.some((e) => e.stock !== null) : row.changes.some((c) => c.field === "stockLevel");
    const stock = p.trackInventory === false ? "uncounted" as const
      : !counted ? null
      : variants.length ? variants.reduce((n, v) => n + (Number(v.stock) || 0), 0) : Number(p.stockLevel) || 0;
    const photo = String(p.photos?.[0]?.url || "");
    const fair = Number.isFinite(price) ? price : 0;
    return { row, title: row.title, photo, price: fair, stock, needs: fair <= 0 ? "price" : !photo ? "photo" : null };
  });
}

/** The row as it is saved: on sale when nothing is missing, a draft otherwise. `each` is the count for products the old shop didn't count. */
export function shelfRow(found: FoundRow, each: number): ImportRow {
  const patch: Record<string, any> = { ...found.row.patch, status: found.needs ? "draft" : "published" };
  if (found.photo) patch.coverImage = found.photo;
  if (found.stock === null) {
    if (patch.variants?.length) patch.variants = patch.variants.map((v: any) => ({ ...v, stock: each, stockLevel: each }));
    patch.stockLevel = patch.variants?.length ? each * patch.variants.length : each;
  }
  return { ...found.row, patch };
}

/** A list the importer's own window should read: columns to match, products already in the shop, or a file it can't use. */
export function needsImporter(plan: ImportPlan, moved: unknown): boolean {
  return plan.problems.length > 0 || plan.counts.update > 0 || plan.counts.create === 0 || (!moved && (plan.unknownColumns?.length ?? 0) > 0);
}

/** "the-inlet_front.jpg" as a name to start from: "The inlet front". A camera's own number says nothing, so it is left empty. */
export function nameFromFile(file: string): string {
  const words = file.replace(/\.[^.]+$/, "").replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words || /^(img|dsc|dscn|pxl|image|photo|screenshot|whatsapp)?[\s\d()]*$/i.test(words) || /^(img|dsc|pxl|screenshot|whatsapp)\b/i.test(words)) return "";
  return words[0].toUpperCase() + words.slice(1);
}

/** A price as typed, "24", "24.5" or "24,50"; NaN when it isn't one. */
export function typedPrice(value: string): number {
  const m = /^\$?\s*(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  return m ? Number(`${m[1]}.${m[2] || 0}`) : NaN;
}
