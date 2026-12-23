import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { cleanTawkChat } from "../lib/tawkChat";

// tawk.to for the admin (Settings › Apps). Kept beside the other public IDs in settings/website.analytics, which
// adminApi.updateSettings never writes, so a settings form holding an older copy can't switch the chat back on or off.
export const tawkApi = {
  load: async (): Promise<string> => {
    const snap = await getDoc(doc(db, "settings", "website"));
    return snap.exists() ? cleanTawkChat(snap.data()?.analytics?.tawkChat) : "";
  },
  /** Saves the chat ("" switches it off). Only this one field is written. */
  save: (chat: string) =>
    setDoc(doc(db, "settings", "website"), { analytics: { tawkChat: cleanTawkChat(chat) } }, { mergeFields: ["analytics.tawkChat"] }),
};
