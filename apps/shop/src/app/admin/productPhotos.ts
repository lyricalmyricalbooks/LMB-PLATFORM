// Photos for lists and tiles across the admin (richer admin, 23 December 2026): the product's own first photo, found by
// its id, its web address or (for the stockroom's records, which keep their own ids) its title. One read of the catalog
// per session, shared with the Orders page (ordersStore.loadOrderBooks). A shop whose photos can't be read still works:
// every place that shows one draws a plain tile with the product's first letter instead (riso/board.tsx `Photo`).
import { useEffect, useMemo, useState } from "react";
import { loadOrderBooks } from "./ordersStore";
import { productPhoto } from "./productPhoto";

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const titleKey = (v: unknown) => text(v).toLowerCase().replace(/\s+/g, " ");

export type PhotoFinder = (item: { id?: unknown; title?: unknown }) => string;

export function photoFinder(books: any[] | null): PhotoFinder {
  const byId = new Map<string, string>();
  const byTitle = new Map<string, string>();
  for (const b of books || []) {
    const url = productPhoto(b);
    if (!url) continue;
    for (const id of [b.id, b.slug]) if (id && !byId.has(String(id))) byId.set(String(id), url);
    const key = titleKey(b.title);
    if (key && !byTitle.has(key)) byTitle.set(key, url);
  }
  return ({ id, title }) => byId.get(String(id ?? "")) || byTitle.get(titleKey(title)) || "";
}

/** Looks a product's photo up; "" until the catalog is read. */
export function usePhotoFinder(): PhotoFinder {
  const [books, setBooks] = useState<any[] | null>(null);
  useEffect(() => {
    let alive = true;
    void loadOrderBooks().then((b) => { if (alive && b) setBooks(b); });
    return () => { alive = false; };
  }, []);
  return useMemo(() => photoFinder(books), [books]);
}

/** Three of the shop's own photos for the drawings on empty pages (riso/components.tsx `EmptyState`). */
export async function shopPhotos(): Promise<string[]> {
  const books = await loadOrderBooks();
  return [...new Set((books || []).map((b) => productPhoto(b)).filter(Boolean))].slice(0, 3);
}
