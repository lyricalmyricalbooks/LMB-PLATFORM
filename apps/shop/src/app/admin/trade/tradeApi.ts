// Customers › Trade accounts: the shops that pay trade prices (`stockists/{lower-case email}`), the shop-wide prices
// (`tradeRules/main`) and their orders. All three are the owner's only; the server reads them again for every order.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where } from "firebase/firestore";
import { cleanTradeRules, type TradeRules } from "../../../shared/tradeRules";
import { auth, db } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import type { TradeShop } from "./tradeView";

export const MOST_SHOPS = 500;
export const MOST_ORDERS = 1000;
export type TradePage = { shops: TradeShop[]; rules: TradeRules; orders: any[]; more: boolean };

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample shops. */
export const tradeApi = {
  load: async (): Promise<TradePage> => {
    const [shops, rules, orders] = await Promise.all([
      getDocs(query(collection(db, "stockists"), limit(MOST_SHOPS))),
      getDoc(doc(db, "tradeRules", "main")),
      getDocs(query(collection(db, "orders"), where("stockistId", ">", ""), limit(MOST_ORDERS))),
    ]);
    return {
      shops: shops.docs.map((d) => ({ ...(d.data() as Omit<TradeShop, "id">), id: d.id })), rules: cleanTradeRules(rules.data()),
      orders: orders.docs.map((d) => ({ ...d.data(), id: d.id })), more: shops.size >= MOST_SHOPS || orders.size >= MOST_ORDERS,
    };
  },
  /** Only what changed, so when they asked, what they wrote and the welcome email's date stay. */
  saveShop: (id: string, change: Partial<Omit<TradeShop, "id">>): Promise<void> => setDoc(doc(db, "stockists", id), change, { merge: true }),
  removeShop: (id: string): Promise<void> => deleteDoc(doc(db, "stockists", id)),
  saveRules: (rules: TradeRules): Promise<void> => setDoc(doc(db, "tradeRules", "main"), cleanTradeRules(rules)),
  /** Emails an approved shop where to order; once each. */
  welcome: async (email: string): Promise<{ sent: boolean }> => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("You must be signed in as admin.");
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "tradeWelcome", email }),
    });
    if (!res.ok) throw new Error("The email didn't go.");
    return res.json();
  },
};
