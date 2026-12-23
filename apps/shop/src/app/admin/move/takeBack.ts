// Takes a whole move back: everything it made goes, and what it filled in or added to is as it was. What the owner has
// changed or sold since is left alone and said. Stock is never touched. Safe to run again after stopping half way.
import { adminApi } from "../api";
import { runPool } from "../aiWriter";
import { bookingsAdmin } from "../bookingsApi";
import { removePastOrders } from "../oldShopApi";
import { publishWebsite } from "../overview/publishWebsite";
import type { MoveRecord } from "./moveTypes";

const AT_ONCE = 4;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** The products someone has really bought: a brought-over order is only history. */
export function soldProducts(orders: any[]): Set<string> {
  const out = new Set<string>();
  for (const o of orders) if (o?.source !== "import" && o?.isTest !== true) for (const i of Array.isArray(o?.items) ? o.items : []) for (const id of [i?.bookId, i?.productId, i?.id]) if (id) out.add(String(id));
  return out;
}

export async function takeBack(move: MoveRecord, onStep: () => void): Promise<string[]> {
  const { made } = move;
  const kept: string[] = [];
  const all = async <T,>(list: T[], work: (item: T) => Promise<unknown>) => {
    const { firstError } = await runPool(list, AT_ONCE, async (x) => { await work(x); onStep(); });
    if (firstError) throw firstError;
  };
  if (made.redirects.length) {
    const mine = new Set(made.redirects.map((r) => `${r.from}\n${r.to}`));
    const live = await adminApi.getRedirects();
    const left = live.filter((r) => !mine.has(`${r.from}\n${r.to}`));
    if (left.length !== live.length) await adminApi.saveRedirects(left);
  }
  if (made.orders) await removePastOrders(move.id);
  onStep();
  if (made.collections.length) {
    const mine = new Set(made.collections.map((c) => c.id));
    await adminApi.changeCollections((list) => list.filter((c) => !mine.has(c.id)), "Took the old shop's collections back");
  }
  if (made.products.length) {
    const [books, orders] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getAllOrders()]);
    const live = new Set((books as any[]).map((b) => b.id)), sold = soldProducts(orders);
    const here = made.products.filter((p) => live.has(p.id));
    const stay = here.filter((p) => sold.has(p.id));
    await all(here.filter((p) => !sold.has(p.id)), (p) => adminApi.deleteBook(p.id, { quiet: true }));
    if (stay.length) kept.push(`${plural(stay.length, "product")} someone has already bought here`);
  }
  for (const [ids, list, remove] of [
    [made.pages, () => adminApi.getPages(), (id: string) => adminApi.deletePage(id)],
    [made.posts, () => adminApi.getPosts(), (id: string) => adminApi.deletePost(id)],
    [made.discounts, () => adminApi.getDiscounts(), (id: string) => adminApi.deleteDiscount(id)],
  ] as [string[], () => Promise<any[]>, (id: string) => Promise<unknown>][]) {
    if (!ids.length) continue;
    const live = new Set((await list()).map((x) => x.id));
    await all(ids.filter((id) => live.has(id)), remove);
  }
  for (const id of made.services) await bookingsAdmin("deleteService", { id }).catch(() => { kept.push("a service with bookings"); });
  // A gift card is never deleted: someone may hold it. It is switched off, and can be switched on again in Gift cards.
  for (const id of made.giftCards) await adminApi.giftCardAdmin("setEnabled", { id, enabled: false } as any);
  if (made.giftCards.length) kept.push(`${plural(made.giftCards.length, "gift card")}, switched off`);
  let changed = 0;
  await all(made.notes, async (n) => { if (!(await adminApi.takeBackCustomerNote(n.id, n.wrote, n.before))) changed++; });
  if (changed) kept.push(`${plural(changed, "customer")} you have changed since`);
  await all(made.joiners, (email) => adminApi.removeImportedSubscriber(email));
  if (made.details.length) {
    const settings: any = await adminApi.getSettings();
    const back: Record<string, any> = {};
    for (const g of ["info", "social"] as const) {
      const mine = made.details.filter((d) => d.group === g && settings?.[g]?.[d.field] === d.value);
      if (mine.length) back[g] = { ...settings[g], ...Object.fromEntries(mine.map((d) => [d.field, ""])) };
    }
    if (Object.keys(back).length) await adminApi.updateSettings(back);
    const logo = made.details.find((d) => d.group === "design");
    if (logo && !move.open && settings?.design?.logoUrl === logo.value) await publishWebsite(settings, (d) => (d.logoUrl === logo.value ? { ...d, logoUrl: "" } : d));
  }
  await adminApi.recordAuditLog("catalog", "Took back everything a move from the old shop brought over").catch(() => {});
  return kept;
}
