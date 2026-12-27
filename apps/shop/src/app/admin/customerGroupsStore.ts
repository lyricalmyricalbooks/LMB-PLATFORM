// Customers' saved groups, kept on the shop's account in the admin-only `adminPrefs/customerGroups` (the same shape and
// rule as the Overview's boards and the QR codes: `{ data: JSON string, updatedAt }`).
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { readGroups, type CustomerGroup } from "./customerGroups";

const REMOTE = () => doc(db, "adminPrefs", "customerGroups");

export const customerGroupsStore = {
  async load(): Promise<CustomerGroup[]> {
    const snap = await getDoc(REMOTE());
    return snap.exists() ? readGroups((snap.data() as { data?: unknown }).data) : [];
  },
  /** Each change starts from what is saved now: a page whose groups didn't load, or an older window, never wipes them. */
  async change(change: (was: CustomerGroup[]) => CustomerGroup[]): Promise<CustomerGroup[]> {
    const next = change(await customerGroupsStore.load());
    await setDoc(REMOTE(), { data: JSON.stringify(next), updatedAt: Date.now() });
    return next;
  },
};
