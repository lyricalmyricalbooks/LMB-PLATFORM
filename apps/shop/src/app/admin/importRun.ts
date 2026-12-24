// Saves the rows of an import, shared by Books › Import (BookImportDialog.tsx) and the opener's Bring your whole shop
// (overview/BringShopStage.tsx): a few products at a time, one failure stops nothing else, the old shop's product
// addresses lead to the new pages, and the run is remembered so it can be taken back.
import { adminApi } from "./api";
import { runPool } from "./aiWriter";
import { rememberRun, runRecord, type ImportRun } from "./importUndo";
import { friendlyError } from "./settingsLayout";
import { importRedirects } from "./shopMove";
import { placeDetails } from "./movedDetails";
import type { ImportRow } from "./catalogImport";

/** How many books are saved at once: quick for a big catalog, gentle on a slow connection. */
const SAVE_AT_ONCE = 4;

export type ImportResult = { line: number; title: string; ok: boolean; message?: string };
export type LinkResult = { added: number; skipped: number; full: number; failed: boolean };

export async function saveImport({ work, books, fileName, oldPaths, linkOnly = [], made: madeWords = "added as drafts", clearExamples = true, onProgress }: {
  /** The rows to save: each a new product or a change to one the shop has. */
  work: ImportRow[];
  books: any[];
  fileName: string;
  /** Old shop addresses by the row's line, so old product links keep working (plan 3.2). */
  oldPaths: Map<number, string[]>;
  /** Rows already up to date: nothing to save, but they still get their old links. */
  linkOnly?: ImportRow[];
  /** How the audit log says what happened to the new ones. */
  made?: string;
  /** False for an import that promises to leave everything already in the shop as it is. */
  clearExamples?: boolean;
  onProgress?: (done: number) => void;
}): Promise<{ results: ImportResult[]; created: string[]; books: any[]; links: LinkResult | null; run: ImportRun | null }> {
  const byId = new Map(books.map(b => [b.id, b]));
  const results: ImportResult[] = [];
  const made: { line: number; id: string; title: string; book: any }[] = [];
  const changed: { id: string; title: string; patch: Record<string, any>; loaded: any }[] = [];
  const linked: { oldPaths: string[]; bookId: string }[] = [];
  const link = (row: ImportRow, bookId: string) => { if (oldPaths.has(row.line)) linked.push({ oldPaths: oldPaths.get(row.line)!, bookId }); };
  // The first real product clears the example products, once for the whole file.
  if (clearExamples && work.some(r => r.action === "create")) await adminApi.clearExampleProducts().catch(() => {});
  // A few at a time: a catalog of a couple of thousand saves in minutes, and a failure stops nothing else.
  await runPool(work, SAVE_AT_ONCE, async (row) => {
    try {
      if (row.action === "create") {
        const saved = await adminApi.createBook(await placeDetails(row.patch), { quiet: true });
        made.push({ line: row.line, id: saved.id, title: row.title, book: saved });
        link(row, saved.id);
      } else {
        const loaded = byId.get(row.bookId);
        await adminApi.updateBook(row.bookId!, { title: loaded?.title, ...row.patch }, loaded, { quiet: true });
        changed.push({ id: row.bookId!, title: row.title, patch: row.patch, loaded });
        link(row, row.bookId!);
      }
      results.push({ line: row.line, title: row.title, ok: true });
    } catch (err) {
      results.push({ line: row.line, title: row.title, ok: false, message: friendlyError(err, "save it") });
    }
    onProgress?.(results.length);
  });
  results.sort((a, b) => a.line - b.line);
  made.sort((a, b) => a.line - b.line);
  if (made.length || changed.length) await adminApi.recordAuditLog("catalog", `Imported ${fileName || "a file"}: ${made.length} ${madeWords}, ${changed.length} updated`).catch(() => {});
  let addedLinks: string[] = [];
  let links: LinkResult | null = null;
  for (const row of linkOnly) if (row.bookId) link(row, row.bookId);
  if (linked.length) {
    try {
      const next = importRedirects(await adminApi.getRedirects(), linked);
      if (next.added.length) {
        await adminApi.saveRedirects(next.items);
        addedLinks = next.added.map(r => r.from);
        await adminApi.recordAuditLog("catalog", `Old shop links: ${next.added.length} now lead to the imported books`).catch(() => {});
      }
      links = { added: next.added.length, skipped: next.skipped.length - next.full, full: next.full, failed: false };
    } catch {
      links = { added: 0, skipped: 0, full: 0, failed: true };
    }
  }
  const record = runRecord(`run-${crypto.randomUUID()}`, new Date().toISOString(), fileName, made.map(({ id, title }) => ({ id, title })), changed, addedLinks);
  const kept = record.created.length || record.updated.length ? record : null;
  if (kept) rememberRun(kept);
  return { results, created: made.map(m => m.id), books: made.map(m => m.book), links, run: kept };
}
