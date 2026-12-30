// Customers › Shop card: the figures come from the server (functions/customerCards.js); how it looks is saved with the website.
import { doc, setDoc } from "firebase/firestore";
import type { NoteTo, ShopCard } from "../../../shared/shopCard";
import { auth, db } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type CardFigures = { cards: number; joined: number; scans: number; salesMinor: number; /** Whose phones hold the card in a wallet; missing while it can't go to one. */ phones?: CardPhones | null };
/** `nearly` is null in a shop without points; `nextAt` is when the next note may go, "" for now. */
export type CardPhones = { all: number; nearly: number | null; away: number; note: { text: string; at: string; cameIn: number } | null; nextAt: string };

async function ask(body: object, failed: string) {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again to see your card.");
  const res = await functionFetch("createStripeCheckoutSession", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify(body) });
  const answer = await res.json().catch(() => null);
  if (!res.ok || !answer) throw new Error(answer?.error || failed);
  return answer;
}

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample answers. */
export const shopCardApi = {
  look: (): Promise<CardFigures> => ask({ action: "shopCardPage" }, "The card page didn't answer."),
  /** A note to phones (functions/cardNotes.js): to everyone, or one of the smaller groups. */
  say: (text: string, to: NoteTo): Promise<{ sent: number }> => ask({ action: "shopCardNote", text, to }, "Try again in a moment."),
  /** Only this writes `shopCard`, so a settings form holding an older copy never puts it back (api.ts updateSettings). */
  save: async (shopCard: ShopCard): Promise<void> => { await setDoc(doc(db, "settings", "website"), { shopCard }, { mergeFields: ["shopCard"] }); },
};
