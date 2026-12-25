// Replies the shop sends often, kept on the shop's account in the admin-only `adminPrefs/savedReplies` (the same shape
// and rule as Customers' saved groups: `{ data: JSON string, updatedAt }`). {name} becomes the person's first name.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { cleanReplies, type SavedReply } from "./savedReplyRules";

const REMOTE = () => doc(db, "adminPrefs", "savedReplies");

export const savedRepliesStore = {
  async load(): Promise<SavedReply[]> {
    const snap = await getDoc(REMOTE());
    return snap.exists() ? cleanReplies((snap.data() as { data?: unknown }).data) : [];
  },
  async save(list: SavedReply[]): Promise<void> {
    await setDoc(REMOTE(), { data: JSON.stringify(cleanReplies(list)), updatedAt: Date.now() });
  },
};
