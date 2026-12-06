// The shop's own product details (Books › edit › More details) for the shop page: the copy kept in settings/website
// (`bookFields`, written with the definitions since 2 December 2026, so the catalog file and Studio's preview carry it),
// else, for a shop that saved its fields before then, one read of settings/bookFields, kept for the visit. Only asked
// for on a product that has answers. Read-only.
import { useEffect, useState } from "react";
import { lite } from "../../../lib/lite";
import { BOOK_FIELDS_DOC, cleanBookFields, type BookFieldDef } from "./bookFields";

let fetched: Promise<BookFieldDef[]> | null = null;

function readDefs(): Promise<BookFieldDef[]> {
  if (!fetched) {
    fetched = lite()
      .then(({ doc, getDoc, liteDb }) => getDoc(doc(liteDb, "settings", BOOK_FIELDS_DOC)))
      .then(snap => cleanBookFields(snap.exists() ? (snap.data() as any).fields : []))
      .catch(() => { fetched = null; return []; });
  }
  return fetched;
}

export function useBookFieldDefs(settings: any, needed: boolean): BookFieldDef[] {
  const kept = Array.isArray(settings?.bookFields) ? settings.bookFields : null;
  const [loaded, setLoaded] = useState<BookFieldDef[]>([]);
  useEffect(() => {
    if (kept || !needed) return;
    let live = true;
    void readDefs().then(list => { if (live) setLoaded(list); });
    return () => { live = false; };
  }, [!!kept, needed]);
  return kept ? cleanBookFields(kept) : loaded;
}
