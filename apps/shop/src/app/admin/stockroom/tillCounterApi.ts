// The till's calls to the server for a customer's credit, gift cards and rewards (functions/tillTabs.js, action "till").
import { restoredUser } from "../../../lib/authSession";
import { functionFetch } from "../../lib/functionsBase";
import type { TillCan, TillPerson, UsePart } from "./tillCounter";

/** The server said no (a used card, a finished sale): asking again won't change it. */
export class TillRefusal extends Error {}
/** Shorter than TRYING_MS, so a sale that got no answer is never given back while one is still on its way. */
const WAIT_MS = 30_000;

async function ask<T>(body: Record<string, unknown>): Promise<T> {
  const token = await (await restoredUser())?.getIdToken();
  if (!token) throw new Error("Sign in again to use this at the till.");
  const res = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "till", ...body }), signal: AbortSignal.timeout(WAIT_MS),
  });
  const answer = await res.json().catch(() => ({}));
  if (res.ok) return answer as T;
  throw answer.refused ? new TillRefusal(answer.error) : new Error(answer.error || "The shop didn't answer.");
}

/** Everyone the shop knows: website orders, notes and moved customers, and people who bought in person. */
async function people(): Promise<TillPerson[]> {
  const [{ getOrdersCached }, { adminApi }, insights, { stockroomApi }, { buildCustomers }] = await Promise.all([
    import("../ordersCache"), import("../api"), import("../customerInsights"), import("./stockroomData"), import("./customers"),
  ]);
  const [orders, notes, buyers] = await Promise.all([
    getOrdersCached(), adminApi.listCustomerNotes().catch(() => []), stockroomApi.load().then((r) => buildCustomers(r).customers).catch(() => []),
  ]);
  const phones = new Map<string, string>();
  for (const o of orders as any[]) { const phone = o?.customer?.phone || o?.shippingAddress?.phone; if (phone && o?.customer?.email) phones.set(String(o.customer.email).trim().toLowerCase(), String(phone)); }
  for (const n of notes) if (n.phone && n.email) phones.set(n.email.trim().toLowerCase(), n.phone);
  return insights.withInPerson(insights.withMovedCustomers(insights.buildCustomers(orders), notes), buyers)
    .map((c) => ({ email: c.email, name: c.name, phone: phones.get(c.key), buys: c.orderCount + (c.inPerson?.sales || 0) }));
}

/** One object so the admin fixture (src/adminFixture/main.ts) and the tests can swap in sample answers. */
export const tillCounterApi = {
  people,
  look: (email: string) => ask<TillCan>({ op: "look", email }),
  /** Whose shop card this is (Customers › Shop card), with what they can use. */
  person: (code: string) => ask<{ email: string; name: string; can: TillCan }>({ op: "person", code }),
  card: (code: string) => ask<{ id: string; last4: string; leftMinor: number }>({ op: "card", code }),
  spend: (key: string, who: { email: string; name: string } | null, parts: UsePart[]) =>
    ask<{ parts: UsePart[] }>({ op: "spend", key, ...(who || {}), parts: parts.map(({ kind, id, minor }) => ({ kind, id, minor })) }),
  back: (key: string) => ask<{ ok: true }>({ op: "back", key }),
  sold: (key: string, sale: Record<string, unknown>) => ask<{ ok: true; points: number }>({ op: "sold", key, ...sale }),
};
