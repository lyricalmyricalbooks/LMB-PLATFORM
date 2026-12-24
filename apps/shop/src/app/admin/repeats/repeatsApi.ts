// Orders › Repeat deliveries: what the admin asks the server for (functions/repeatDeliveries.js). The records are
// server-only, so every read and change goes through the `repeatsAdmin` action.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type RepeatLineRow = { id: string; variantId?: string | null; title: string; variantName?: string; photoUrl?: string; quantity: number; price: number };
/** One shopper's repeat delivery as the owner sees it. Days are the shop's own calendar days (YYYY-MM-DD). */
export type RepeatRow = {
  id: string; state: "active" | "paused" | "ended"; every: string; nextDay: string; lines: RepeatLineRow[];
  /** Products and shipping of one delivery, before tax. */
  beforeTaxMinor: number; /** In the shop's own money. */ monthlyMinor: number; currency: string; count: number; upcoming: string[]; test?: boolean; sending?: boolean;
  name: string; email: string; firstOrderId: string; lastOrderId: string; lastSentDay: string; dueDay: string;
  problem: { kind: "card" | "stock" | "other" | "checking"; tries?: number } | null;
};
export type RepeatList = { today: string; currency: string; deliveries: RepeatRow[]; more: boolean };
export type RepeatChange = "skip" | "sooner" | "pause" | "resume" | "stop";

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample deliveries. */
export const repeatsApi = {
  list: () => ask("list") as Promise<RepeatList>,
  change: async (id: string, op: RepeatChange) => (await ask(op, { id }) as { delivery: RepeatRow }).delivery,
};

async function ask(op: string, body: Record<string, unknown> = {}): Promise<unknown> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ action: "repeatsAdmin", op, ...body }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || "That didn't save just now. Please try again."), { code: result.code });
  return result;
}
