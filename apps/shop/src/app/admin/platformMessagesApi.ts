// Reads the platform's messages to the press (platform/messages, written only by the platform; see
// platformMessages.ts) and follows their changes, so a message added or ended in the control room shows or goes
// within moments, without a reload. Admin only: the storefront never imports this.
import { useEffect, useState } from "react";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";

/** One place for the reads and writes, so a page can be opened without a shop behind it (adminFixture). */
export const platformMessagesSource = {
  watch: (next: (raw: unknown) => void): (() => void) => onSnapshot(doc(db, "platform", "messages"), (snap) => next(snap.exists() ? snap.data() : null), () => next(null)),
  /** What this shop did with the news on Home: { seen, pressed, closed }, each { [message id]: when }. */
  readNews: async (): Promise<Record<string, unknown> | null> => { const snap = await getDoc(doc(db, "adminSecrets", "colophonNews")); return snap.exists() ? snap.data() : null; },
  noteNews: (what: "seen" | "pressed" | "closed", id: string): Promise<void> => setDoc(doc(db, "adminSecrets", "colophonNews"), { [what]: { [id]: new Date().toISOString() } }, { merge: true }),
};

/** The raw document while `enabled` (a signed-in admin), or null. A failed read shows no banner. */
export function usePlatformMessagesDoc(enabled: boolean): unknown {
  const [raw, setRaw] = useState<unknown>(null);
  useEffect(() => {
    if (!enabled) return;
    return platformMessagesSource.watch(setRaw);
  }, [enabled]);
  return raw;
}
