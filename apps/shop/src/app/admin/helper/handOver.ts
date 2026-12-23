import { useEffect, useRef } from "react";

// What the helper filled in for a page the owner finishes on (a newsletter to send, a refund to make): the chat puts it
// here and opens the page, and the page takes it once, whether it was open already or opens now. Nothing is saved.
const waiting = new Map<string, unknown>();
const listeners = new Set<() => void>();

export function handOver(page: string, filled: unknown) { waiting.set(page, filled); listeners.forEach((l) => l()); }

export function useHandOver<T>(page: string, take: (filled: T) => void) {
  const latest = useRef(take);
  latest.current = take;
  useEffect(() => {
    const look = () => { if (!waiting.has(page)) return; const filled = waiting.get(page) as T; waiting.delete(page); latest.current(filled); };
    look();
    listeners.add(look);
    return () => { listeners.delete(look); };
  }, [page]);
}
