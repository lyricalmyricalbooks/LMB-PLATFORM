// The first shipping price is for the shop's own province or state, wherever the shop is.
import { describe, expect, it } from 'vitest';
import { homeRegion, pricingRegionOf, regionNames } from '../src/lib/home-region.js';

const slot = (home, shipCountry, shipProvince) => pricingRegionOf({ shipCountry, shipProvince }, home);

describe('the shop’s own region', () => {
  it('follows the saved sender address in Canada', () => {
    const home = homeRegion({ state: 'BC', country: 'CA' });
    expect(home).toEqual({ country: 'CA', code: 'BC', name: 'British Columbia' });
    expect(slot(home, 'Canada', 'British Columbia')).toBe('ON');
    expect(slot(home, 'Canada', 'Ontario')).toBe('CA');
    expect(slot(home, 'United States', 'NY')).toBe('US');
    expect(slot(home, 'France', '')).toBe('intl');
    expect(regionNames(home).title).toMatchObject({ ON: 'British Columbia', CA: 'Rest of Canada', US: 'United States' });
  });
  it('and in the United States', () => {
    const home = homeRegion({ state: 'New York', country: 'US' });
    expect(slot(home, 'US', 'NY')).toBe('ON');
    expect(slot(home, 'US', 'CA')).toBe('US');
    expect(slot(home, 'Canada', 'ON')).toBe('CA');
    expect(regionNames(home).title).toMatchObject({ ON: 'New York', CA: 'Canada', US: 'Rest of the United States' });
  });
  it('keeps an Ontario shop as it was', () => {
    const home = homeRegion({ state: 'ON', country: 'CA' });
    expect(home.name).toBe('Ontario');
    expect(slot(home, 'CA', 'ontario')).toBe('ON');
  });
  it('reads Québec with its accent, and names no province before one is saved', () => {
    expect(homeRegion({ state: 'Québec' }).code).toBe('QC');
    const none = homeRegion({});
    expect(regionNames(none).title.ON).toBe('Your province');
    expect(slot(none, 'CA', 'ON')).toBe('CA');
    expect(homeRegion({ state: 'YT' }).name).toBe('Yukon');
    expect(homeRegion({ state: 'NL' }).name).toBe('Newfoundland and Labrador');
  });
});
