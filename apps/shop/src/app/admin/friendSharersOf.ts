// Marketing › Tell a friend: orders that earned a sharer their gift card, gathered by whose link it was. Pure and tested.
export type Sharer = { code: string; email: string; name: string; orders: any[]; sold: number; earned: number };

/** Paid orders that earned a reward: refunded and test ones don't count. */
export const friendOrders = (orders: any[]) => orders.filter((o) => o?.referralReward && !o.isTest && !o.sandboxPayment && ["paid", "partially_refunded"].includes(o.paymentStatus));

/** One gift card per share code: whose link it is stands on the card. */
export function sharerCards(orders: any[]): { code: string; cardId: string }[] {
  const cards = new Map<string, string>();
  for (const o of friendOrders(orders)) if (o.referralCode && o.referralReward.cardId && !cards.has(o.referralCode)) cards.set(o.referralCode, o.referralReward.cardId);
  return [...cards].map(([code, cardId]) => ({ code, cardId }));
}

/** The people behind the links, the one who brought the most first. `names`: a customer's name by lower-case email. */
export function sharersOf(orders: any[], emails: Record<string, string>, names: Map<string, string>): Sharer[] {
  const by = new Map<string, Sharer>();
  for (const o of friendOrders(orders)) {
    const code = String(o.referralCode || "");
    if (!code) continue;
    const email = emails[code] || "";
    const s = by.get(code) || { code, email, name: names.get(email) || email || "A customer", orders: [], sold: 0, earned: 0 };
    s.orders.push(o);
    s.sold = Math.round((s.sold + (Number(o.total) || 0)) * 100) / 100;
    s.earned = Math.round((s.earned + (Number(o.referralReward.minor) || 0) / 100) * 100) / 100;
    by.set(code, s);
  }
  for (const s of by.values()) s.orders.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return [...by.values()].sort((a, b) => b.orders.length - a.orders.length || b.sold - a.sold || a.name.localeCompare(b.name));
}
