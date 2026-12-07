import { readQueue, writeQueue, type TillSale } from "./till";

export interface OfflineIdbAdapter {
  get(key: string): Promise<TillSale[] | null>;
  set(key: string, value: TillSale[]): Promise<void>;
}

export interface OfflineQueueStore {
  load(): Promise<TillSale[]>;
  enqueue(sale: TillSale): Promise<{ queue: TillSale[]; persisted: boolean }>;
  markLineStored(saleNum: string, rowId: string): Promise<TillSale[]>;
  pruneStored(): Promise<TillSale[]>;
}

export interface OfflineStockConflict {
  bookId: string;
  title: string;
  available: number;
  requested: number;
  shortfall: number;
}

export interface OfflineQueueReconciliation {
  readySales: TillSale[];
  deductions: Record<string, number>;
  projectedStock: Record<string, number>;
  conflicts: OfflineStockConflict[];
  duplicateRowIds: string[];
}

const DEFAULT_OFFLINE_KEY = "lm-admin-till-queue";

/**
 * Durable offline sale queue backed by IndexedDB when provided, with localStorage fallback.
 */
export function createOfflineQueueStore(opts?: {
  idb?: OfflineIdbAdapter;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  key?: string;
}): OfflineQueueStore {
  const key = opts?.key || DEFAULT_OFFLINE_KEY;
  const idb = opts?.idb;
  const storage = opts?.storage;

  async function load(): Promise<TillSale[]> {
    if (idb) {
      try {
        const items = await idb.get(key);
        if (Array.isArray(items)) return items;
      } catch {
        // Fall through to localStorage fallback
      }
    }
    return readQueue(storage, key);
  }

  async function save(queue: TillSale[]): Promise<boolean> {
    let persisted = false;
    if (idb) {
      try {
        await idb.set(key, queue);
        persisted = true;
      } catch {
        persisted = false;
      }
    }
    const localOk = writeQueue(queue, storage, key);
    return persisted || localOk;
  }

  async function enqueue(sale: TillSale): Promise<{ queue: TillSale[]; persisted: boolean }> {
    const current = await load();
    if (current.some((s) => s.num === sale.num && s.at === sale.at)) {
      return { queue: current, persisted: true };
    }
    const next = [...current, sale];
    const persisted = await save(next);
    return { queue: next, persisted };
  }

  async function markLineStored(saleNum: string, rowId: string): Promise<TillSale[]> {
    const current = await load();
    const next = current.map((sale) => {
      if (sale.num !== saleNum) return sale;
      return {
        ...sale,
        lines: sale.lines.map((line) => (line.rowId === rowId ? { ...line, stored: true } : line)),
      };
    });
    await save(next);
    return next;
  }

  async function pruneStored(): Promise<TillSale[]> {
    const current = await load();
    const next = current.filter((sale) => sale.lines.some((line) => !line.stored));
    await save(next);
    return next;
  }

  return { load, enqueue, markLineStored, pruneStored };
}

/**
 * Reconciles queued offline sales oldest-first, deduplicating rowIds and surfacing stock shortfalls
 * without dropping already handed-over sales.
 */
export function reconcileOfflineQueue(
  queue: TillSale[],
  liveStock: Record<string, number>,
): OfflineQueueReconciliation {
  const seenRowIds = new Set<string>();
  const duplicateRowIds: string[] = [];
  const deductions: Record<string, number> = {};
  const titles: Record<string, string> = {};

  const ordered = [...queue].sort((a, b) => a.at - b.at);
  const readySales: TillSale[] = [];

  for (const sale of ordered) {
    if (sale.problem) continue;
    const pendingLines = sale.lines.filter((line) => !line.stored);
    if (!pendingLines.length) continue;

    const uniqueLines = [];
    for (const line of pendingLines) {
      if (seenRowIds.has(line.rowId)) {
        duplicateRowIds.push(line.rowId);
        continue;
      }
      seenRowIds.add(line.rowId);
      uniqueLines.push(line);
      deductions[line.bookId] = (deductions[line.bookId] || 0) + Math.max(0, Math.floor(line.qty));
      if (!titles[line.bookId]) titles[line.bookId] = line.title;
    }

    if (uniqueLines.length) {
      readySales.push({ ...sale, lines: uniqueLines });
    }
  }

  const projectedStock: Record<string, number> = { ...liveStock };
  const conflicts: OfflineStockConflict[] = [];

  for (const [bookId, requested] of Object.entries(deductions)) {
    const available = Number.isFinite(liveStock[bookId]) ? Math.max(0, Math.floor(liveStock[bookId])) : 0;
    projectedStock[bookId] = Math.max(0, available - requested);
    if (requested > available) {
      conflicts.push({
        bookId,
        title: titles[bookId] || bookId,
        available,
        requested,
        shortfall: requested - available,
      });
    }
  }

  return {
    readySales,
    deductions,
    projectedStock,
    conflicts,
    duplicateRowIds,
  };
}
