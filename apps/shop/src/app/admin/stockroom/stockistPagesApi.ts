// The owner's side of stockists' own pages (functions/stockistPages.js, improvements plan item 31). The admin fixture
// swaps these calls.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import type { CountLine, CountTotal } from "./stockistShelf";

export type SentCount = { id: number; at: string; copies: number; lines: CountLine[]; totals: CountTotal[]; unpriced: boolean; paid: boolean; payLink: string };
export type AskedMore = { at: string; lines: Array<{ bookId: string; title: string; qty: number }> };
export type StockistPageLink = { key: string; url: string; countedAt: string; count: SentCount | null; more: AskedMore | null };

async function post(body: Record<string, unknown>): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again, then try once more.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "stockistPages", ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || "That didn't save. Please try again."), { code: data.code });
  return data;
}

export const stockistPagesApi = {
  /** Every open page. `shops` keeps each page to the titles that shop carries now. */
  list: async (shops: Array<{ name: string; bookIds: string[] }>): Promise<StockistPageLink[]> => (await post({ op: "list", shops })).pages || [],
  open: async (name: string, bookIds: string[]): Promise<{ key: string; url: string }> => (await post({ op: "open", name, bookIds })).page,
  close: async (name: string): Promise<void> => { await post({ op: "close", name }); },
  /** Stops the count changing or being paid, and says for good whether it was paid. */
  take: async (name: string, id: number): Promise<{ paid: boolean }> => ({ paid: (await post({ op: "take", name, id })).paid === true }),
  done: async (name: string, id: number): Promise<void> => { await post({ op: "done", name, id }); },
  clear: async (name: string, id: number): Promise<void> => { await post({ op: "clear", name, id }); },
  moreDone: async (name: string, at: string): Promise<void> => { await post({ op: "moreDone", name, at }); },
};
