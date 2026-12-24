// The products of a move, from everywhere they were found: the old shop's address (read in parts), its own product file,
// and the owner's spreadsheets. One product found in two places is one product: the file wins, because it knows the
// stock, and what it leaves blank is filled from the address. Pure; nothing here saves.
import { foundRows, type FoundRow } from "../overview/openerProducts";
import { productSlug } from "./moveIds";
import { HIDDEN_NOTE, planMoved, planShopMove, readProductExport, type MovedBook, type MovePlan, type ProductMove } from "../shopMove";
import type { ImportOptions } from "../catalogImport";
import { withoutBrokenPhotos } from "../photoLinks";
import { sheetAsImport, type MoveFile } from "./sortFiles";
import { withStock, type StockLine } from "./stockFile";

export interface MoveItem extends FoundRow {
  /** The same for this product every time the same shop is read: its old address, or its name. */
  key: string;
  oldPaths: string[];
  /** It wasn't on sale in the old shop, so it waits here too. */
  hidden: boolean;
  noPhoto: boolean;
  noPrice: boolean;
}

export interface MoveProducts {
  items: MoveItem[];
  /** Products the shop already has: left exactly as they are, but their old links lead to them. */
  here: { bookId: string; oldPaths: string[] }[];
  /** What couldn't be read, by name. */
  unread: { title: string; why: string }[];
  notices: string[];
  problems: string[];
  /** Somewhere among them the old shop didn't say how many there are. */
  uncounted: boolean;
}

const title = (b: MovedBook) => (b.cells.Title || "").trim().toLowerCase().replace(/\s+/g, " ");
const clean = (p: string) => p.trim().toLowerCase().replace(/\/+$/, "");

/** `file`'s products with what only `address` knows, then the ones only the address has. */
export function mergeMoves(moves: ProductMove[]): ProductMove | null {
  if (!moves.length) return null;
  const books: MovedBook[] = [];
  const byPath = new Map<string, number>(), byTitle = new Map<string, number | null>();
  const index = (b: MovedBook, at: number) => {
    for (const p of b.oldPaths) if (!byPath.has(clean(p))) byPath.set(clean(p), at);
    const t = title(b);
    // Two products of the same name can't be told apart by it.
    if (t) byTitle.set(t, byTitle.has(t) && byTitle.get(t) !== at ? null : at);
  };
  moves.forEach((move, m) => {
    const before = books.length;
    for (const raw of move.books) {
      const b: MovedBook = { ...raw, blankIsUncounted: raw.blankIsUncounted ?? move.blankIsUncounted };
      const at = m === 0 ? undefined : b.oldPaths.map((p) => byPath.get(clean(p))).find((n) => n !== undefined) ?? byTitle.get(title(b)) ?? undefined;
      if (at === undefined || at >= before) { books.push(b); continue; }
      const was = books[at];
      const cells = { ...b.cells };
      for (const [k, v] of Object.entries(was.cells)) if (String(v ?? "").trim()) cells[k] = v;
      const editions = was.editions.length > 1 ? was.editions.map((e) => (e.photoUrl ? e : { ...e, photoUrl: b.editions.find((x) => x.name === e.name)?.photoUrl || e.photoUrl })) : b.editions.length > 1 ? b.editions : was.editions;
      books[at] = {
        ...was, ...(was.details ?? b.details ? { details: was.details ?? b.details } : {}), cells, editions, options: was.editions.length > 1 ? was.options : b.editions.length > 1 ? b.options : was.options,
        oldPaths: [...new Set([...was.oldPaths, ...b.oldPaths])], notes: cells["Image URL"] ? was.notes.filter((n) => !/photo/.test(n)) : was.notes,
      };
    }
    // Looked up only against the files before this one: a file may well hold two products of one name.
    for (let i = m === 0 ? 0 : before; i < books.length; i++) index(books[i], i);
  });
  // A code can belong to one product: later ones keep everything but the repeated code.
  const used: Record<string, Set<string>> = { ISBN: new Set(), "Barcode / UPC": new Set(), SKU: new Set() };
  const numbered = books.map((b, i) => {
    const cells = { ...b.cells };
    for (const [k, seen] of Object.entries(used)) {
      const v = (cells[k] || "").trim().toLowerCase();
      if (v && seen.has(v)) cells[k] = ""; else if (v) seen.add(v);
    }
    return { ...b, cells, line: i + 2 };
  });
  return { shape: moves[0].shape, books: numbered, problems: [], notices: [...new Set(moves.flatMap((m) => m.notices))], blankIsUncounted: false };
}

/** A price in another currency at `rate`, made tidy: whole from ten up, the nearest quarter below. Never nothing. */
export const changedPrice = (price: number, rate: number): number => {
  if (!(price > 0) || rate === 1) return price;
  const now = price * rate;
  return now >= 10 ? Math.round(now) : Math.max(0.25, Math.round(now * 4) / 4);
};
/** A move's prices at `rate`: the product's, its sale price and every choice's. */
function atRate(move: ProductMove, rate: number): ProductMove {
  if (rate === 1) return move;
  const cell = (v: string | undefined) => { const n = Number(v); return v?.trim() && Number.isFinite(n) ? String(changedPrice(n, rate)) : v ?? ""; };
  return {
    ...move, books: move.books.map((b) => ({
      ...b, cells: { ...b.cells, ...("Price" in b.cells ? { Price: cell(b.cells.Price) } : {}), ...("Sale price" in b.cells ? { "Sale price": cell(b.cells["Sale price"]) } : {}) },
      editions: b.editions.map((e) => ({ ...e, price: changedPrice(e.price, rate), ...(e.salePrice ? { salePrice: changedPrice(e.salePrice, rate) } : {}) })),
    })),
  };
}

export function planMoveProducts({ csvs, files, stock = [], books, categories = [], options = {}, keepOptions = false, broken = [], rate = 1 }: {
  /** The old shop's products as its address answered them, one file for each part. */
  csvs: string[];
  /** The product files, the old shop's own and the owner's spreadsheets. */
  files: MoveFile[];
  /** Counts from the old shop's own stock download; they win over every other. */
  stock?: StockLine[];
  books: any[];
  categories?: string[];
  options?: ImportOptions;
  keepOptions?: boolean;
  /** Photo addresses that no longer show anything: a product with only those needs a photo. */
  broken?: string[];
  /** What to multiply the old shop's prices by (its currency into this shop's). The owner's own spreadsheets are never changed. */
  rate?: number;
}): MoveProducts {
  const gone = new Set(broken);
  const out: MoveProducts = { items: [], here: [], unread: [], notices: [], problems: [], uncounted: false };
  const own: { text: string; name: string }[] = [];
  const moves: ProductMove[] = [];
  for (const f of files) {
    const move = readProductExport(f.text);
    if (move?.books.length) { moves.push(atRate(move, rate)); continue; }
    if (move) { out.problems.push(`${f.name}: ${move.problems[0] || "there are no products in it."}`); continue; }
    const text = sheetAsImport(f);
    const shaped = readProductExport(text);
    if (shaped?.books.length) moves.push({ ...shaped, books: shaped.books.map((b) => ({ ...b, oldPaths: [] })) });
    else own.push({ text, name: f.name });
  }
  // A big catalog comes in parts, read as one: a product can't be told apart from its twin in another part otherwise.
  const parts = csvs.map((c) => readProductExport(c)).filter((m): m is ProductMove => !!m);
  if (parts.length) moves.push(atRate({ ...parts[0], books: parts.flatMap((p) => p.books), notices: parts.flatMap((p) => p.notices) }, rate));

  const taken = new Set<string>();
  const slugs = new Set(books.map((b) => String(b.slug || "")).filter(Boolean));
  const take = (read: MovePlan, only?: (name: string) => boolean) => {
    const plan = gone.size ? { ...read, plan: withoutBrokenPhotos(read.plan, gone) } : read;
    const lines = new Map((plan.moved?.books ?? []).map((b) => [b.line, b]));
    out.problems.push(...plan.plan.problems);
    const found = new Map(foundRows(plan).map((f) => [f.row.line, f]));
    for (const row of plan.plan.rows) {
      if (only && !only(row.title)) continue;
      const oldPaths = plan.oldPaths.get(row.line) || [];
      if (row.action === "error") { out.unread.push({ title: row.title || `Line ${row.line}`, why: row.errors[0] || "It couldn't be read." }); continue; }
      if (row.action !== "create") { if (row.bookId) out.here.push({ bookId: row.bookId, oldPaths }); continue; }
      const f = found.get(row.line);
      if (!f) continue;
      let key = oldPaths[0] ? clean(oldPaths[0]) : `name:${row.title.trim().toLowerCase()}`;
      for (let n = 2; taken.has(key); n++) key = `${key.replace(/#\d+$/, "")}#${n}`;
      taken.add(key);
      // Its old address word stays its address here, so a link to it anywhere keeps working without a redirect.
      const slug = productSlug(oldPaths[0]);
      const patch = slug && !slugs.has(slug) ? { ...row.patch, slug } : row.patch;
      if (slug) slugs.add(slug);
      out.items.push({
        ...f, row: { ...row, patch }, key, oldPaths, noPhoto: !f.photo, noPrice: f.price <= 0,
        hidden: !!lines.get(row.line)?.notes.includes(HIDDEN_NOTE),
      });
    }
  };
  const merged = mergeMoves(moves);
  if (merged) {
    merged.books = withStock(merged.books, stock);
    out.notices.push(...merged.notices);
    take(planMoved(merged, books, categories, options, { keepOptions }));
  }
  // The owner's plain spreadsheets, each on its own: a product already found above is left as it was found.
  for (const o of own) {
    const known = new Set(out.items.map((i) => i.title.trim().toLowerCase()));
    take(planShopMove(o.text, books, categories, options, { keepOptions }), (name) => !known.has(name.trim().toLowerCase()));
  }
  out.uncounted = out.items.some((i) => i.stock === null);
  return out;
}

export const needsWords = (i: Pick<MoveItem, "noPhoto" | "noPrice">): string => (i.noPhoto && i.noPrice ? "Needs a photo and a price" : i.noPhoto ? "Needs a photo" : i.noPrice ? "Needs a price" : "");
