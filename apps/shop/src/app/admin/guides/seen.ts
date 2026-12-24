// What an owner has been shown (guides/): the welcome, kept on the device and on the shop's account so it's offered once
// whichever device they open next, and the guides they finished, kept on the device. The account's document is
// `adminPrefs/combinedTour` (its name from the first tour); "tour-2" also counts for owners who saw the tour the guides replaced.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";

const KEY = "lm:admin-tour";
const DONE_KEY = "lm:guides-done";
export const TOUR_SEEN_VALUE = "tour-2";
const REMOTE = () => doc(db, "adminPrefs", "combinedTour");

type Store = Pick<Storage, "getItem" | "setItem">;
function safeStorage(): Store | null {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
}
export function tourSeen(store: Pick<Store, "getItem"> | null = safeStorage()): boolean {
  try { return store?.getItem(KEY) === TOUR_SEEN_VALUE; } catch { return false; }
}
export function markTourSeen(store: Pick<Store, "setItem"> | null = safeStorage()): void {
  try { store?.setItem(KEY, TOUR_SEEN_VALUE); } catch { /* private window: the welcome may show again */ }
}

/** Whether the welcome was seen on any device of this shop; false when it can't be read (offline, a member's sign-in). */
export async function tourSeenOnAccount(read: () => Promise<{ exists(): boolean; data(): unknown }> = () => getDoc(REMOTE())): Promise<boolean> {
  try {
    const snap = await read();
    return snap.exists() && (snap.data() as { data?: unknown } | undefined)?.data === TOUR_SEEN_VALUE;
  } catch { return false; }
}
/** Marks the welcome seen on the account; never throws (a member can't write here, and offline it just waits). */
export async function markTourSeenOnAccount(write: (value: { data: string; updatedAt: number }) => Promise<unknown> = (v) => setDoc(REMOTE(), v)): Promise<void> {
  try { await write({ data: TOUR_SEEN_VALUE, updatedAt: Date.now() }); } catch { /* the device's own mark still holds */ }
}

/** The guides finished on this device, for the ticks on Help. */
export function guidesDone(store: Pick<Store, "getItem"> | null = safeStorage()): string[] {
  try { const got: unknown = JSON.parse(store?.getItem(DONE_KEY) || "[]"); return Array.isArray(got) ? got.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
}
export function markGuideDone(id: string, store: Store | null = safeStorage()): string[] {
  const all = [...new Set([...guidesDone(store), id])];
  try { store?.setItem(DONE_KEY, JSON.stringify(all)); } catch { /* private window: no tick next time */ }
  return all;
}
