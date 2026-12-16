import { findCountry } from "./shippingZones";
type PreviewRate = { id: string; name: string; price: number; signature: string; deliveryDays?: string };
export type CartDestination = { country: string; postalCode: string; rate?: PreviewRate };
export function parcelSignature(cart: { id: string; variantId?: string | null; quantity: number }[]) {
  return JSON.stringify(cart.map(item => ({ id: item.id, variantId: item.variantId || null, quantity: item.quantity })));
}

function validRate(rate: unknown): rate is PreviewRate {
  const r = rate as PreviewRate;
  return !!r && typeof r.id === "string" && !!r.id && r.id.length <= 256 &&
    typeof r.name === "string" && !!r.name && r.name.length <= 256 &&
    (r.deliveryDays === undefined || typeof r.deliveryDays === "string") && Number.isFinite(r.price) && r.price >= 0 && typeof r.signature === "string" && r.signature.length <= 32768;
}

// A saved estimate is only a preference. Only an exact, unique live option may supply its ID.
export function preferredShipping(destination: CartDestination | null, signature: string,
  address: { country?: string; zip?: string }, rates: { id: string; name: string; price: number; deliveryDays?: string }[]) {
  const rate = destination?.rate;
  if (!destination || !validRate(rate) || rate.signature !== signature) return null;
  const postal = (value: string) => value.replace(/\s/g, "").toUpperCase();
  const country = findCountry(destination.country)?.code;
  if (!country || country !== findCountry(address.country || "")?.code ||
      postal(destination.postalCode) !== postal(address.zip || "")) return "";
  const matching = rates.filter(r => r.id === rate.id);
  const live = matching[0];
  return matching.length === 1 && live.name === rate.name && live.price === rate.price && (!rate.deliveryDays || rate.deliveryDays === String(live.deliveryDays ?? "")) ? live.id : "";
}

const KEY = "lm-cart-destination-v1";
export function clearCartDestination() {
  try { sessionStorage.removeItem(KEY); } catch { /* The cart can still reset its local fields. */ }
}
export function readCartDestination(): CartDestination | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && typeof saved.country === "string" && saved.country.length <= 100 && typeof saved.postalCode === "string" && saved.postalCode.length <= 20 && saved.country.trim() && saved.postalCode.trim()) return { country: saved.country, postalCode: saved.postalCode, ...(validRate(saved.rate) ? { rate: saved.rate } : {}) };
  } catch { /* Storage can be unavailable. */ }
  return null;
}
export function saveCartDestination(destination: CartDestination) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ country: destination.country.trim(), postalCode: destination.postalCode.trim(), ...(validRate(destination.rate) ? { rate: destination.rate } : {}) })); } catch { /* Checkout still works without storage. */ }
}

/** Preserve the preview destination; reuse saved street details only for that destination. */
export function prefillCartAddress<T extends Record<string, string>>(current: T, source: any, destination: CartDestination | null): T {
  const address = source || {};
  if (destination) {
    const country = findCountry(address.country || "")?.code;
    const postal = (value: string) => String(value || "").replace(/\s/g, "").toUpperCase();
    if (!country || country !== findCountry(current.country || destination.country)?.code || postal(address.zip) !== postal(current.zip || destination.postalCode)) return current;
    return Object.fromEntries(Object.keys(current).map(key => [key, current[key] || address[key] || ""])) as T;
  }
  return Object.fromEntries(Object.keys(current).map(key => [key, address[key] || current[key] || ""])) as T;
}
