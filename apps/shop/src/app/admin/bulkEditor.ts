export type BulkChangeOp =
  | { kind: "set_price"; ids: string[]; value: number }
  | { kind: "adjust_price_pct"; ids: string[]; value: number }
  | { kind: "set_stock"; ids: string[]; value: number }
  | { kind: "adjust_stock"; ids: string[]; value: number }
  | { kind: "add_tag"; ids: string[]; value: string }
  | { kind: "remove_tag"; ids: string[]; value: string }
  | { kind: "set_status"; ids: string[]; value: "published" | "draft" | "archived" };

export type BulkEditableItem = {
  id: string;
  price?: number;
  stock?: number;
  tags?: string[];
  status?: string;
  [key: string]: any;
};

const round2 = (n: number) => Math.max(0, Math.round(n * 100) / 100);

/**
 * Applies a batch operation across selected catalog items while capturing an exact
 * undo snapshot of every touched item. Rejects negative prices or stock counts.
 */
export function applyBulkChanges<T extends BulkEditableItem>(
  items: T[],
  change: BulkChangeOp,
): {
  updated: T[];
  undoSnapshot: Record<string, T>;
  changedCount: number;
  skippedIds: string[];
} {
  const targetIds = new Set(change.ids || []);
  const undoSnapshot: Record<string, T> = {};
  const skippedIds: string[] = [];
  let changedCount = 0;

  if ((change.kind === "set_price" || change.kind === "set_stock") && (!Number.isFinite(Number(change.value)) || Number(change.value) < 0)) {
    throw new Error("Bulk value must be a non-negative number.");
  }

  const updated = (items || []).map((item) => {
    if (!targetIds.has(item.id)) return item;

    const copy: any = { ...item, ...(Array.isArray(item.tags) ? { tags: [...item.tags] } : {}) };
    let changed = false;

    if (change.kind === "set_price") {
      const next = round2(Number(change.value));
      if (copy.price !== next) {
        copy.price = next;
        changed = true;
      }
    } else if (change.kind === "adjust_price_pct") {
      const pct = Number(change.value);
      if (!Number.isFinite(pct) || pct <= -100) {
        skippedIds.push(item.id);
        return item;
      }
      const next = round2(Math.max(0, Number(copy.price || 0) * (1 + pct / 100)));
      if (copy.price !== next) {
        copy.price = next;
        changed = true;
      }
    } else if (change.kind === "set_stock") {
      const next = Math.max(0, Math.floor(Number(change.value)));
      if (copy.stock !== next) {
        copy.stock = next;
        changed = true;
      }
    } else if (change.kind === "adjust_stock") {
      const delta = Math.trunc(Number(change.value) || 0);
      const next = Math.max(0, Math.floor(Number(copy.stock || 0)) + delta);
      if (copy.stock !== next) {
        copy.stock = next;
        changed = true;
      }
    } else if (change.kind === "add_tag") {
      const tag = String(change.value || "").trim();
      const tags = Array.isArray(copy.tags) ? copy.tags : [];
      if (tag && !tags.includes(tag)) {
        copy.tags = [...tags, tag];
        changed = true;
      }
    } else if (change.kind === "remove_tag") {
      const tag = String(change.value || "").trim();
      const tags = Array.isArray(copy.tags) ? copy.tags : [];
      if (tag && tags.includes(tag)) {
        copy.tags = tags.filter((t: string) => t !== tag);
        changed = true;
      }
    } else if (change.kind === "set_status") {
      if (copy.status !== change.value) {
        copy.status = change.value;
        changed = true;
      }
    }

    if (!changed) return item;
    undoSnapshot[item.id] = item;
    changedCount += 1;
    return copy as T;
  });

  return { updated, undoSnapshot, changedCount, skippedIds };
}
