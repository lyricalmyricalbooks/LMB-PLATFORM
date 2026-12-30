// The products Colophon took down, as the admin reads them (rules in src/shared/takenDown.ts). One object so the admin
// fixture can swap in a sample.
import { useCallback, useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { TAKEN_DOWN_DOC, takenDownOf } from "../../shared/takenDown";

type Listed = Parameters<typeof takenDownOf>[1];

export const takenDownData = {
  watch(onChange: (data: Listed) => void): () => void {
    return onSnapshot(doc(db, TAKEN_DOWN_DOC), (snap) => onChange(snap.exists() ? (snap.data() as Listed) : null), () => onChange(null));
  },
};

/** Looks a product up: `(bookId) => { at, why } | null`, kept up to date. */
export function useTakenDown() {
  const [data, setData] = useState<Listed>(null);
  useEffect(() => takenDownData.watch(setData), []);
  return useCallback((bookId: string | null | undefined) => takenDownOf(bookId, data), [data]);
}
