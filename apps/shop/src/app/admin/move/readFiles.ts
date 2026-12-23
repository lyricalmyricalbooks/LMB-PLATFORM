// What the owner drops on the bring-over page, read and sorted: spreadsheets of any kind, blog downloads, and photos,
// which wait for the end. Also the one line each file's row says about it.
import { parseCsv } from "../catalogImport";
import { readDiscountFile } from "../discountMove";
import { readGiftCardFile } from "../giftCardMove";
import { planPosts } from "../moveImports";
import { readPastOrders } from "../pastOrders";
import { rememberedColumns } from "../columnMemory";
import { planImport as planServices } from "../serviceImport";
import { readCustomerExport, readProductExport } from "../shopMove";
import { readProblem, readSpreadsheet } from "../spreadsheetFile";
import { fileKind, guessColumns, isOwnSheet, isStatement, sheetAsImport, type FileKind, type MoveFile } from "./sortFiles";
import { readStockFile, stockProducts } from "./stockFile";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const TEXT_FILE = /\.(json|xml|rss|atom)$/i;
const HEAD = (text: string) => parseCsv(text.slice(0, 20_000))[0] || [];

export function asMoveFile(name: string, text: string, kind: FileKind = fileKind(text)): MoveFile {
  const file: MoveFile = { id: crypto.randomUUID(), name, kind, text };
  return isOwnSheet(file) ? { ...file, columns: guessColumns(text, rememberedColumns(HEAD(text))) } : file;
}

/** True when a hand-made list needs a look: a heading we couldn't place, or no name or price at all. */
export const needsLook = (f: MoveFile) => isOwnSheet(f) && !f.checked && (!f.columns || !f.columns.includes("title") || f.columns.some((c) => !c));

export async function readDropped(list: File[]): Promise<{ files: MoveFile[]; problems: string[]; photos: File[] }> {
  const files: MoveFile[] = [], problems: string[] = [], photos: File[] = [];
  for (const f of list) {
    if (f.type.startsWith("image/")) { photos.push(f); continue; }
    if (f.size > MAX_FILE_BYTES) { problems.push(`${f.name} is larger than 25 MB. Split it into smaller files and drop those in.`); continue; }
    if (/\.zip$/i.test(f.name)) { problems.push(`${f.name} is a folder of files. Open it on your computer and drop in the files inside.`); continue; }
    try {
      if (TEXT_FILE.test(f.name)) { files.push(asMoveFile(f.name, await f.text())); continue; }
      const book = await readSpreadsheet(f);
      if (isStatement(book.text)) { problems.push(`${f.name} looks like a bank or payout statement, so there is nothing in it to bring over.`); continue; }
      files.push(asMoveFile(f.name, book.text));
      // A workbook with a sheet for each thing: the others join when they are plainly something we know.
      for (const sheet of book.sheets.filter((s) => s !== book.sheet).slice(0, 8)) {
        const extra = asMoveFile(`${f.name}, ${sheet}`, (await readSpreadsheet(f, sheet)).text);
        if (extra.kind !== "unknown" && !isOwnSheet(extra)) files.push(extra);
      }
    } catch (err) { problems.push(`${f.name}: ${readProblem(err)}`); }
  }
  return { files, problems, photos };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const today = () => new Date().toISOString().slice(0, 10);
const said = new WeakMap<MoveFile, { title: string; note: string; count: number; agreed: number }>();

/** "312 customers, 188 on your mailing list", worked out once for each file. */
export function fileWords(f: MoveFile): { title: string; note: string; count: number; agreed: number } {
  const known = said.get(f);
  if (known) return known;
  const made = ((): { title: string; note?: string; count: number; agreed?: number } => {
    switch (f.kind) {
      case "customers": {
        const people = readCustomerExport(f.text).customers, agreed = people.filter((p) => p.acceptsEmail === true).length;
        return { title: `${plural(people.length, "customer")}${agreed ? `, ${agreed.toLocaleString("en")} on your mailing list` : ""}`, count: people.length, agreed };
      }
      case "stock": { const n = stockProducts(readStockFile(f.text) || []); return { title: `Stock counts for ${plural(n, "product")}`, count: n }; }
      case "orders": { const n = readPastOrders(f.text).orders.length; return { title: `${plural(n, "past order")}, kept as history`, count: n }; }
      case "giftCards": { const n = readGiftCardFile(f.text, today()).cards.length; return { title: plural(n, "gift card"), count: n }; }
      case "discounts": { const n = readDiscountFile(f.text, today()).codes.length; return { title: n ? `${plural(n, "code")} still running` : "No codes still running", count: n }; }
      case "services": { const n = planServices(f.text).services.length; return { title: plural(n, "service"), count: n }; }
      case "posts": { const n = planPosts(f.text, []).lines.length; return { title: plural(n, "post"), count: n }; }
      case "products": { const n = readProductExport(f.text)?.books.length ?? readProductExport(sheetAsImport(f))?.books.length ?? Math.max(0, parseCsv(f.text).length - 1); return { title: plural(n, "product"), count: n }; }
      default: return { title: "What is in this one?", count: 0 };
    }
  })();
  const out = { title: made.title, note: made.note ?? f.name, count: made.count, agreed: made.agreed ?? 0 };
  said.set(f, out);
  return out;
}

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Photos matched to products by name: "clay-vase_front.jpg" is the Clay vase. The longest name that fits wins; one photo goes to one product. */
export function matchPhotos<P extends { id: string; title: string }, F extends { name: string }>(photos: F[], products: P[]): { pairs: { product: P; photos: F[] }[]; left: F[] } {
  const named = products.map((p) => ({ p, w: words(p.title) })).filter((x) => x.w).sort((a, b) => b.w.length - a.w.length);
  const got = new Map<string, { product: P; photos: F[] }>();
  const left: F[] = [];
  for (const f of [...photos].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))) {
    const name = ` ${words(f.name)} `;
    const hit = named.find(({ w }) => name.includes(` ${w} `)) ?? named.find(({ w }) => name.replace(/ /g, "").startsWith(w.replace(/ /g, "")));
    if (!hit) { left.push(f); continue; }
    const row = got.get(hit.p.id) ?? { product: hit.p, photos: [] };
    row.photos.push(f);
    got.set(hit.p.id, row);
  }
  return { pairs: [...got.values()], left };
}
