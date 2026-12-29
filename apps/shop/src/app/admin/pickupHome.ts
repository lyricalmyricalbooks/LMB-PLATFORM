// Where a shop's pickup starts, and who is near it: read from the shop's own address (Settings › General), never from
// one city. Used by LocalFulfillmentSettings.tsx.
import type { DeliveryZone, LocalFulfillmentConfig, PickupLocation } from '../../shared/localFulfillment';
import { normalizePostalCode } from '../../shared/localFulfillment';
import { US_SHOP } from './moneySign';

export type ShopHome = { street: string; city: string; state: string; zip: string; country: 'CA' | 'US' };

/** The shop's address as saved. A country other than these two falls back to the shop's own currency's. */
export function shopHome(location: any, us: boolean = US_SHOP): ShopHome {
  const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
  const named = text(location?.country).toUpperCase();
  return {
    street: text(location?.street), city: text(location?.city), state: text(location?.state), zip: text(location?.zip),
    country: /^(US|USA|UNITED STATES( OF AMERICA)?)$/.test(named) ? 'US' : /^(CA|CANADA)$/.test(named) ? 'CA' : us ? 'US' : 'CA',
  };
}

/**
 * The area around a postal or ZIP code, as the start of one: the first three digits of a ZIP code ("972" is Portland),
 * the first two characters of a Canadian code ("V6" is Vancouver). M and H are one city each, so one letter is enough.
 */
export function nearArea(code: string, country: 'CA' | 'US'): string {
  const clean = normalizePostalCode(code);
  if (country === 'US') return /^\d{3,5}$/.test(clean) ? clean.slice(0, 3) : '';
  if (/^[MH]\d/.test(clean)) return clean[0];
  return /^[ABCEGHJ-NPRSTVXY]\d/.test(clean) ? clean.slice(0, 2) : '';
}

/** What a pickup spot made for the owner says until they write their own. */
export const PICKUP_WORDS = 'Free pickup. We’ll email you the pickup details.';

/** A first pickup: free, off, open to everyone, in the shop's own city. The street stays out until the owner adds it. */
export const newPickup = (home: ShopHome, withStreet = false): PickupLocation => ({
  id: crypto.randomUUID(), enabled: false, name: 'Local pickup', price: 0, postalPrefixes: [],
  address: { street: withStreet ? home.street : '', city: home.city, state: home.state, zip: withStreet ? home.zip : '', country: home.country === 'US' ? 'United States' : 'Canada' },
  instructions: PICKUP_WORDS, hours: '', estimate: '',
});

/** A delivery area to fill in: free and off, with no areas yet. */
export const newZone = (): DeliveryZone => ({ id: crypto.randomUUID(), enabled: false, name: '', price: 0, minimumSubtotal: 0, postalPrefixes: [], postalCodes: [], instructions: '', estimate: '' });

/** Pickup switched on: the first spot, or a new one in the shop's own city. */
export function pickupOnHere(base: LocalFulfillmentConfig, home: ShopHome): LocalFulfillmentConfig {
  const [first, ...rest] = base.pickupLocations.length ? base.pickupLocations : [newPickup(home)];
  return { ...base, enabled: true, pickupLocations: [{ ...first, enabled: true, address: { ...first.address, state: first.address.state || home.state, country: first.address.country || (home.country === 'US' ? 'United States' : 'Canada') } }, ...rest] };
}

/** The areas or codes typed in a box, separated by commas or new lines. */
export const codeList = (text: string): string[] => text.split(/[,\n]/).map(value => value.trim()).filter(Boolean);
