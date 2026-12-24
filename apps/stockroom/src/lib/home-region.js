// Where the shop posts from, for the four shipping prices: its own province or state, the rest of its country, the
// neighbour, and everywhere else. The first slot is stored as 'ON' in every shop's saved settings (the first shop was in
// Ontario), so the key stays; what it means and what it is called follow the saved sender address.
import { shipmentRegion } from './countries.js';
import { CA_PROVINCES, US_STATES, normalizeStateOrProvince } from './carriers/canadapost.js';

const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const codeOf = (value, country) => normalizeStateOrProvince(fold(value), country);
const titled = name => name.toLowerCase().replace(/\b(?!and\b|of\b)[a-z]/g, letter => letter.toUpperCase());

/** `{ country: 'CA' | 'US', code: 'BC', name: 'British Columbia' }`; code and name are '' until a province is saved. */
export function homeRegion(origin = {}) {
  const country = shipmentRegion(origin?.country || 'CA') === 'US' ? 'US' : 'CA';
  const code = codeOf(origin?.state, country);
  // The last spelling in the list is the usual one ("Newfoundland and Labrador"), except the Yukon's old name.
  const found = Object.entries(country === 'US' ? US_STATES : CA_PROVINCES).filter(([name, c]) => c === code && name !== 'YUKON TERRITORY').pop();
  return { country, code: found ? code : '', name: found ? titled(found[0]) : '' };
}

/** What each price slot is called: `title` for a heading, `inline` for the middle of a sentence. */
export function regionNames(home) {
  const us = home.country === 'US';
  const own = home.name || (us ? 'Your state' : 'Your province');
  const ownInline = home.name || (us ? 'your own state' : 'your own province');
  return {
    title: { ON: own, CA: us ? 'Canada' : 'Rest of Canada', US: us ? 'Rest of the United States' : 'United States', intl: 'International' },
    inline: { ON: ownInline, CA: us ? 'Canada' : 'the rest of Canada', US: us ? 'the rest of the United States' : 'the United States', intl: 'other countries' },
  };
}

/** The price slot an order's address falls in. Rows keep the province as `shipProvince`; `shipState` is the older spelling. */
export function pricingRegionOf(entry = {}, home) {
  const bucket = shipmentRegion(entry.shipCountry);
  if (bucket === home.country && home.code && codeOf(entry.shipProvince || entry.shipState, home.country) === home.code) return 'ON';
  return bucket;
}
