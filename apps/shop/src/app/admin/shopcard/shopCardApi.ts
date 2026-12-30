// Customers › Shop card: the figures come from the server (functions/customerCards.js); how it looks is saved with the website.
import { doc, setDoc } from "firebase/firestore";
import type { ShopCard } from "../../../shared/shopCard";
import { auth, db } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type CardFigures = { cards: number; joined: number; scans: number; salesMinor: number };

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample answers. */
export const shopCardApi = {
  look: async (): Promise<CardFigures> => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Sign in again to see your card.");
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "shopCardPage" }),
    });
    if (!res.ok) throw new Error("The card page didn't answer.");
    return res.json();
  },
  /** Only this writes `shopCard`, so a settings form holding an older copy never puts it back (api.ts updateSettings). */
  save: async (shopCard: ShopCard): Promise<void> => { await setDoc(doc(db, "settings", "website"), { shopCard }, { mergeFields: ["shopCard"] }); },
};
