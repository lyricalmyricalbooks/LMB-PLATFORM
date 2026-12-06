export type MergeConflict = {
  key: string;
  localValue: unknown;
  serverValue: unknown;
};

const stableEq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 3-way shallow-key merge between `base`, `local`, and `server` Studio drafts.
 * Non-overlapping edits merge automatically; simultaneous different edits to the same key
 * are surfaced in `conflicts` while preserving `server` as safe default.
 */
export function mergeDraftChanges<T extends Record<string, any>>(input: {
  base: T;
  local: T;
  server: T;
}): { merged: T; conflicts: MergeConflict[] } {
  const base = input.base || ({} as T);
  const local = input.local || ({} as T);
  const server = input.server || ({} as T);
  const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(server)]);
  const merged: Record<string, any> = {};
  const conflicts: MergeConflict[] = [];

  for (const key of keys) {
    const bVal = base[key];
    const lVal = local[key];
    const sVal = server[key];
    const localChanged = !stableEq(lVal, bVal);
    const serverChanged = !stableEq(sVal, bVal);

    if (!localChanged) {
      if (sVal !== undefined) merged[key] = sVal;
    } else if (!serverChanged || stableEq(lVal, sVal)) {
      if (lVal !== undefined) merged[key] = lVal;
    } else {
      if (sVal !== undefined) merged[key] = sVal;
      conflicts.push({ key, localValue: lVal, serverValue: sVal });
    }
  }

  return { merged: merged as T, conflicts };
}

export type DraftComment = {
  id: string;
  author: string;
  targetId: string;
  body: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
};

export function addDraftComment(
  comments: DraftComment[],
  input: { author: string; targetId: string; body: string; now?: string },
): DraftComment[] {
  const body = String(input.body || "").trim().slice(0, 1000);
  const author = String(input.author || "").trim().slice(0, 120);
  if (!body || !author) throw new Error("Comment author and text are required.");
  const next: DraftComment = {
    id: `c_${Date.now()}_${(comments || []).length + 1}`,
    author,
    targetId: String(input.targetId || "global"),
    body,
    createdAt: input.now || new Date().toISOString(),
  };
  return [...(comments || []), next];
}

export function resolveDraftComment(
  comments: DraftComment[],
  id: string,
  resolvedBy: string,
  now?: string,
): DraftComment[] {
  const at = now || new Date().toISOString();
  return (comments || []).map((c) => (c.id === id ? { ...c, resolvedBy, resolvedAt: at } : c));
}
