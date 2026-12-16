export const PAGE_SIZE = 50;

// Advance by source rows even when every row in a page is hidden.
export function historyPage<T extends { id: string }>(docs: T[], existing: { id: string }[]) {
  const seen = new Set(existing.map(row => row.id));
  return {
    rows: docs.slice(0, PAGE_SIZE).filter(row => !seen.has(row.id)),
    next: docs.length > PAGE_SIZE ? docs[PAGE_SIZE - 1] : null,
  };
}
