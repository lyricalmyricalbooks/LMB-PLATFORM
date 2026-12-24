// What a customer keeps in their account besides their orders (better customer accounts, stage 4): the products they saved
// and the addresses they send to. One copy of the rules for the page and the server. Pure: no Firebase, no clock.

export type SavedAddress = { name: string; phone: string; street: string; unit: string; city: string; state: string; zip: string; country: string };

export const MAX_SAVED = 200;
export const MAX_ADDRESSES = 10;
const LIMITS: Record<keyof SavedAddress, number> = { name: 200, phone: 60, street: 300, unit: 100, city: 120, state: 120, zip: 40, country: 80 };
export const SAVED_ADDRESS_FIELDS = Object.keys(LIMITS) as (keyof SavedAddress)[];
const NEEDED: (keyof SavedAddress)[] = ["name", "street", "city", "country"];
const ID = /^[A-Za-z0-9_-]{1,128}$/;

/** Product ids as kept: real ones, each once, the newest MAX_SAVED. */
export function cleanSaved(ids: unknown): string[] {
  const list = (Array.isArray(ids) ? ids : []).filter((id): id is string => typeof id === "string" && ID.test(id));
  return [...new Set(list)].slice(-MAX_SAVED);
}

/** What changed on this device since it last agreed with the account. */
export function savedChanges(now: string[], agreed: string[]): { add: string[]; remove: string[] } {
  return { add: now.filter((id) => !agreed.includes(id)), remove: agreed.filter((id) => !now.includes(id)) };
}

/** The account's list after one device's changes. A heart taken off on one device stays off; one put on is kept. */
export function applySaved(list: unknown, change: { add?: unknown; remove?: unknown }): string[] {
  const gone = new Set(cleanSaved(change.remove));
  return cleanSaved([...cleanSaved(list).filter((id) => !gone.has(id)), ...cleanSaved(change.add)]);
}

/** One address as kept, or null when the parts a parcel needs are missing. */
export function cleanAddress(value: unknown): SavedAddress | null {
  const from = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const out = {} as SavedAddress;
  for (const key of SAVED_ADDRESS_FIELDS) out[key] = String(from[key] ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITS[key]);
  return NEEDED.every((key) => out[key]) ? out : null;
}

const place = (a: SavedAddress) => [a.name, a.street, a.unit, a.city, a.zip].join("|").toLowerCase();

/** The list as kept: whole addresses, none twice, at most MAX_ADDRESSES. The first is where parcels go unless they say so. */
export function cleanAddresses(value: unknown): SavedAddress[] {
  const out: SavedAddress[] = [];
  for (const raw of Array.isArray(value) ? value : []) {
    const address = cleanAddress(raw);
    if (address && !out.some((a) => place(a) === place(address))) out.push(address);
    if (out.length >= MAX_ADDRESSES) break;
  }
  return out;
}

/** Whether two addresses are the same door, however they were typed. */
export const samePlace = (a: Partial<SavedAddress>, b: Partial<SavedAddress>): boolean =>
  (["street", "unit", "city", "zip"] as const).every((key) => String(a[key] || "").replace(/\s+/g, "").toLowerCase() === String(b[key] || "").replace(/\s+/g, "").toLowerCase());

/** "18 Alder Lane, Unit 2, Halifax" */
export const addressLine = (a: SavedAddress): string => [a.street, a.unit, a.city].filter(Boolean).join(", ");
