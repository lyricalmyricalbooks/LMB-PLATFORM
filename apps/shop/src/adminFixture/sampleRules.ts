// Made-up rules for Settings › Rules and the order page in the admin fixture. Nothing here reaches a server.
import type { rulesApi, RuleRuns } from "../app/admin/rules/rulesApi";
import { cleanOwnerRules } from "../shared/ownerRules";
import { shopDayKey } from "../app/lib/shopDay";

/** `none`: nothing on yet, `all`: every rule on, `error`: they can't be read, otherwise three on. */
export function sampleRules(kind: string, orders: any[], products: any[]): Partial<typeof rulesApi> {
  const on = kind === "none" ? [] : kind === "all" ? ["big", "first", "regular", "soldOut", "late", "abroad"] : ["big", "first", "regular"];
  let rules = cleanOwnerRules(Object.fromEntries(on.map((id) => [id, { on: true }])));
  const runs: RuleRuns = { month: shopDayKey(Date.now()).slice(0, 7), counts: kind === "none" ? {} : { big: 2, first: 11 } };
  // The newest order to pack: a first, big one with its mark and reminder. Two products are sold out.
  const newest = orders.find((o) => o.paymentStatus === "paid" && o.status === "paid");
  if (newest && kind !== "none") newest.operations = { ...newest.operations, marks: ["Big order"], todo: { text: "Add a card" } };
  products.filter((p) => !p.variants?.length).slice(2, 4).forEach((p, i) => Object.assign(p, { trackInventory: true, stockLevel: 0, stock: 0, ...(kind === "all" && !i ? { status: "draft", hiddenSoldOut: new Date().toISOString() } : {}) }));
  return {
    load: async () => { if (kind === "error") throw new Error("offline"); return { rules, runs }; },
    save: async (next) => { rules = next; },
    remind: async (_id, done) => { if (newest?.operations?.todo) newest.operations = { ...newest.operations, todo: { text: newest.operations.todo.text, ...(done ? { doneAt: new Date().toISOString() } : {}) } }; },
  };
}
