// The hidden alerts on the shop's account: the admin-only `adminPrefs/alertHides` (the same shape and rule as the
// Overview's boards: `{ data: JSON string, updatedAt }`). Loaded on first use, so the admin's first download stays small.
import { readHides, type AlertHides } from "./alertHides";

const remote = async () => {
  const [{ doc, getDoc, setDoc }, { db }] = await Promise.all([import("firebase/firestore"), import("../../lib/firebase")]);
  return { ref: doc(db, "adminPrefs", "alertHides"), getDoc, setDoc };
};

export const alertHidesStore = {
  /** null when nothing was ever saved. */
  async load(): Promise<AlertHides | null> {
    const { ref, getDoc } = await remote();
    const snap = await getDoc(ref);
    return snap.exists() ? readHides((snap.data() as { data?: unknown }).data) : null;
  },
  async save(hides: AlertHides): Promise<void> {
    const { ref, setDoc } = await remote();
    await setDoc(ref, { data: JSON.stringify(hides), updatedAt: Date.now() });
  },
};
export type AlertHidesStore = typeof alertHidesStore;
