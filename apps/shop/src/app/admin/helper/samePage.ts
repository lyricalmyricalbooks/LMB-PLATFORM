import { useEffect, useRef } from "react";

/** For a draft that waits in the chat: gives the page's values now if it is still open on the same product, else null. */
export function useSamePage<T extends { id?: unknown }>(values: T): () => T | null {
  const latest = useRef<T | null>(values);
  latest.current = values;
  // A product not saved yet has no id; it gets one on its first save and is still the same page.
  const first = useRef(values.id);
  if (first.current === undefined) first.current = values.id;
  useEffect(() => { latest.current = values; return () => { latest.current = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return () => (latest.current && latest.current.id === first.current ? latest.current : null);
}
