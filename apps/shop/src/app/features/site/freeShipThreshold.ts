// The bag's "CA$X away from free shipping" bar must only promise what checkout charges,
// whatever the shopper's destination or chosen rate. So it only uses rules that apply
// everywhere a profile ships: the profile's own free-shipping-over amount (or the older
// `freeThreshold`), or a "free over" amount on every rate of every zone (the highest one).
// The bag mixes profiles, so the shop's threshold is the highest profile threshold, and a
// profile with no such rule means no bar. A fee that is still charged when a rate is free (packing on the profile, handling on
// a flat rate, shared/shippingEngine.ts) means no bar either. E-book-only bags never pay shipping → no bar.
function profileThreshold(profile: any): number | null {
  const num = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };
  const own = num(profile?.freeShippingOver) || num(profile?.freeThreshold);
  if (own) return own;
  const rates = (profile?.zones || []).map((zone: any) => zone?.rates || []);
  if (!rates.length || rates.some((list: any[]) => !list.length)) return null;
  if (num(profile?.handlingFee) || rates.flat().some((rate: any) => (rate?.type || "flat") === "flat" && num(rate?.handlingFee))) return null;
  const amounts = rates.flat().map((rate: any) => num(rate?.freeOver));
  return amounts.every(Boolean) ? Math.max(...amounts) : null;
}

/** The order total above which every shipping option is free, or null if there isn't one. */
export function shopFreeShipThreshold(profiles: any[]): number | null {
  if (!profiles?.length) return null;
  const each = profiles.map(profileThreshold);
  return each.every((t) => t != null) ? Math.max(...(each as number[])) : null;
}

/** null = don't show the bar (rules not loaded yet, no free-shipping rule, or nothing to ship). */
export function bagFreeShipThreshold(profiles: any[] | null, hasPhysicalItems: boolean): number | null {
  if (!profiles || !hasPhysicalItems) return null;
  return shopFreeShipThreshold(profiles);
}

/**
 * What counts toward free shipping: checkout quotes shipping on the printed (physical) lines only, so
 * e-books and gift cards in the bag must not fill the bar. `null` items (catalog not loaded) fall back
 * to the whole bag total.
 */
export function shippableBagTotal(items: Array<{ price: number; quantity: number; physical: boolean }> | null, bagTotal: number): number {
  if (!items) return bagTotal;
  const cents = items.filter((item) => item.physical).reduce((sum, item) => sum + Math.round(Number(item.price || 0) * 100) * (Number(item.quantity) || 0), 0);
  return cents / 100;
}

/**
 * A no-code "free shipping" offer (Discounts › automatic, type freeship) that every shopper gets once the bag reaches
 * its minimum. Checkout gives it only when no money-off automatic offer wins instead (pickAutomaticDiscount), so any
 * other automatic offer means no promise. Offers limited to some products, a number of items, some customers or one
 * use per customer are left out: the bag can't tell whether they'd apply. Returns the lowest minimum (0 = always free),
 * or null when no offer counts.
 */
export function offerFreeShipThreshold(offers: any[] | null | undefined): number | null {
  const list = (offers || []).filter(Boolean);
  if (!list.length || list.some((o) => o.type !== "freeship")) return null;
  const open = list.filter((o) =>
    (o.appliesTo == null || o.appliesTo === "all" || o.appliesTo === "catalog")
    && !(Number(o.minQuantity) > 0)
    && !o.restricted && !o.onePerCustomer && !o.restrictedToCustomers
    && !String(o.allowedCustomerEmails || "").trim() && !String(o.allowedEmailDomains || "").trim());
  if (!open.length) return null;
  return Math.min(...open.map((o) => (Number(o.minOrderAmount) > 0 ? Number(o.minOrderAmount) : 0)));
}

/** The lower of the shipping rule and the free-shipping offer: whichever the bag reaches first makes shipping free. */
export function bestFreeShipThreshold(fromShipping: number | null, fromOffer: number | null): number | null {
  if (fromShipping == null) return fromOffer;
  if (fromOffer == null) return fromShipping;
  return Math.min(fromShipping, fromOffer);
}
