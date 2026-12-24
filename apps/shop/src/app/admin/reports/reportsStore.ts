// The shop's saved reports and day notes, in the admin-only `adminPrefs/reports` and `adminPrefs/dayNotes` (the same
// shape and rule as Customers' saved groups). Never in settings/*, which anyone can read.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { readReports, type SavedReport } from "./reportModel";
import { readNotes, type DayNote } from "./dayNotes";

const read = async (id: string) => { const snap = await getDoc(doc(db, "adminPrefs", id)); return snap.exists() ? (snap.data() as { data?: unknown }).data : undefined; };
const write = (id: string, list: unknown[]) => setDoc(doc(db, "adminPrefs", id), { data: JSON.stringify(list), updatedAt: Date.now() });

/** Each change starts from what is saved now, so a second window open on the page never wipes the first one's. */
export const reportsStore = {
  loadReports: async (): Promise<SavedReport[]> => readReports(await read("reports")),
  loadNotes: async (): Promise<DayNote[]> => readNotes(await read("dayNotes")),
  async changeReports(change: (was: SavedReport[]) => SavedReport[]): Promise<SavedReport[]> {
    const next = change(await reportsStore.loadReports());
    await write("reports", next);
    return next;
  },
  async changeNotes(change: (was: DayNote[]) => DayNote[]): Promise<DayNote[]> {
    const next = change(await reportsStore.loadNotes());
    await write("dayNotes", next);
    return next;
  },
};
