// Prices compared like for like, and customs values, codes and addresses that
// say what is really in the parcel and where it goes.
import { describe, expect, it } from 'vitest';
import { isCosmeticCorrection, pickCheapestRate } from '../src/lib/batch-shipping.js';
import { buildNonContractShipmentJson } from '../src/lib/carriers/canadapost.js';
import { hasNoPostalCodes } from '../src/lib/countries.js';

describe('the cheapest rate', () => {
  it('compares prices in different currencies by what they cost', () => {
    const rates = [{ object_id: 'usd', amount: '10.00', currency: 'USD' }, { object_id: 'cad', amount: '12.00', currency: 'CAD' }];
    expect(pickCheapestRate(rates, { USD: 1.4, CAD: 1 }).object_id).toBe('cad');
    expect(pickCheapestRate(rates, { USD: 1.1, CAD: 1 }).object_id).toBe('usd');
    // No rate known: only the price in the shop's own scale can be ranked.
    expect(pickCheapestRate(rates, { CAD: 1 }).object_id).toBe('cad');
    // No rates at all: nothing can be called the cheapest.
    expect(pickCheapestRate(rates, {})).toBeNull();
  });
});

describe('an address correction held back or waved through', () => {
  it('holds a ZIP with a digit missing', () => {
    expect(isCosmeticCorrection({ field: 'zip', from: '9021', to: '90210' })).toBe(false);
    expect(isCosmeticCorrection({ field: 'zip', from: '90210', to: '90210-1234' })).toBe(true);
  });
  it('holds a real change written in another alphabet, and ignores accents', () => {
    expect(isCosmeticCorrection({ field: 'city', from: '東京', to: '大阪' })).toBe(false);
    expect(isCosmeticCorrection({ field: 'city', from: 'Montréal', to: 'MONTREAL' })).toBe(true);
  });
});

describe('a destination without postal codes', () => {
  const spec = destination => JSON.parse(buildNonContractShipmentJson({ sender: {}, destination, parcel: {}, serviceCode: 'INT.TP', customerNumber: '0007654321' })).deliverySpec;
  it('is known, and never gets a made-up one', () => {
    expect(hasNoPostalCodes('Hong Kong')).toBe(true);
    expect(hasNoPostalCodes('US')).toBe(false);
    expect(spec({ countryCode: 'HK' }).destination.addressDetails).not.toHaveProperty('postalZipCode');
    expect(spec({ countryCode: 'FR', postalCode: '75001' }).destination.addressDetails.postalZipCode).toBe('75001');
  });
});
