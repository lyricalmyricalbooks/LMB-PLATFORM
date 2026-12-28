// What an owner has half typed on a new shop's first pages (27 December 2026), kept on this device until it is saved, so
// Finish later, a closed tab or a lost connection never loses it. The words are in localStorage and a chosen photo in the
// browser's own file store. Best effort: with neither (a private window) the page works as it always did.
import { useEffect, useRef, useState } from "react";
import { auth } from "../../../lib/firebase";
import { shopProfile } from "../../../lib/shopProfile";
import type { Drafts } from "./startCards";

export type DraftPage = "product" | "service";
export type DraftWords = { name?: string } & Record<string, unknown>;

// Kept for this shop and this person: two people who share a computer don't see each other's.
const key = (page: DraftPage) => `colophon:start:${shopProfile.shopId}:${auth?.currentUser?.uid || ""}:${page}`;

export function readDraft<T extends DraftWords>(page: DraftPage): T | null {
  try {
    const got = JSON.parse(localStorage.getItem(key(page)) || "null");
    return got && typeof got === "object" && !Array.isArray(got) ? got as T : null;
  } catch { return null; }
}
/** Keeps it, or lets go of it (`null`). True when it is kept. */
export function keepDraft(page: DraftPage, words: DraftWords | null): boolean {
  try {
    if (words) localStorage.setItem(key(page), JSON.stringify(words)); else localStorage.removeItem(key(page));
    return !!words;
  } catch { return false; }
}
/** The pages left half done, for Home. */
export function draftsNow(): Drafts {
  const of = (page: DraftPage) => { const d = readDraft(page); return d ? { name: String(d.name || "").trim() } : null; };
  return { product: of("product"), service: of("service") };
}

/** One small store of files in the browser. Every call answers null when there isn't one. */
function files<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((done) => {
    try {
      const open = indexedDB.open("colophon-start", 1);
      open.onupgradeneeded = () => { open.result.createObjectStore("photos"); };
      open.onerror = () => done(null);
      open.onsuccess = () => {
        const db = open.result, asked = run(db.transaction("photos", mode).objectStore("photos"));
        asked.onsuccess = () => { done(asked.result ?? null); db.close(); };
        asked.onerror = () => { done(null); db.close(); };
      };
    } catch { done(null); }
  });
}
export const keepPhoto = (page: DraftPage, file: File | null) => files("readwrite", (s) => (file ? s.put(file, key(page)) : s.delete(key(page))) as IDBRequest<any>).then(() => {});
export const keptPhoto = (page: DraftPage) => files("readonly", (s) => s.get(key(page))).then((f) => (f instanceof Blob ? f as File : null));

/**
 * Keeps a page's words as they change, so Home already knows them when the page closes. `words` is null while
 * there is nothing worth keeping. Answers whether they are kept now, and `drop` for once they are saved for real.
 */
export function useKeptDraft(page: DraftPage, words: DraftWords | null, on: boolean): [kept: boolean, drop: () => void] {
  const [kept, setKept] = useState(() => on && !!readDraft(page));
  const latest = useRef(words), dropped = useRef(false), text = JSON.stringify(words);
  latest.current = words;
  useEffect(() => {
    if (!on || dropped.current) return;
    setKept(keepDraft(page, latest.current));
  }, [on, page, text]);
  return [kept, () => { dropped.current = true; keepDraft(page, null); void keepPhoto(page, null); setKept(false); }];
}
