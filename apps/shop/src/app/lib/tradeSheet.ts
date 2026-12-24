// A trade account's own prices (functions/tradeDesk.js): asked for by the trade order page and by checkout, only for a
// signed-in shopper. They are for show: the server works every trade price out again when the order is made.
import { restoredUser } from "../../lib/authSession";
import type { TradeStep } from "../../shared/tradeRules";
import { functionFetch } from "./functionsBase";

export type TradePrices = { state: "approved"; name: string; terms: number; percentOff: number; steps: TradeStep[]; minimum: number; own: Record<string, number> };
export type TradeSheet = TradePrices | { state: "asked" | "none"; asks: boolean };

async function ask(action: string, body: Record<string, unknown>): Promise<any> {
  const user = await restoredUser().catch(() => null);
  if (!user?.email) throw new Error("sign_in");
  const res = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ action, ...body }),
  });
  if (!res.ok) throw new Error(`trade ${res.status}`);
  return res.json();
}

/** Every product's trade price, or only those of `ids` (checkout's bag). */
export const loadTradeSheet = (ids?: string[]): Promise<TradeSheet> => ask("tradeSheet", ids ? { ids } : {});
export const askForTrade = (name: string, note: string): Promise<unknown> => ask("tradeAsk", { name, note });

/** Checkout's version: the signed-in shop's prices, or null for everyone else. Never throws. */
export async function tradePricesFor(ids: string[]): Promise<TradePrices | null> {
  try {
    const sheet = await loadTradeSheet(ids);
    return sheet.state === "approved" ? sheet : null;
  } catch { return null; }
}

// The number the shop gives its own order, kept from the order page to checkout for this visit.
const KEY = "fm_trade_number";
export function savedTradeNumber(): string {
  try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; }
}
export function rememberTradeNumber(value: string) {
  try { if (value.trim()) sessionStorage.setItem(KEY, value.slice(0, 40)); else sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
