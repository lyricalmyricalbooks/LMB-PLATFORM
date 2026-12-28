// Prices compared like for like, and customs values, codes and addresses that
// say what is really in the parcel and where it goes.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildHarness } from './helpers/extract-decl.js';
import { batchCustomsDeclaration, isCosmeticCorrection, pickCheapestRate, scaledParcel } from '../src/lib/batch-shipping.js';
import { orderParcelPlan, parcelLinesFromLedgerEntry } from '../src/lib/order-parcel-prefill.js';
import { buildNonContractShipmentJson } from '../src/lib/carriers/canadapost.js';
import { hasNoPostalCodes } from '../src/lib/countries.js';

afterEach(() => vi.unstubAllGlobals());

describe('the cheapest rate', () => {
  it('compares prices in different currencies by what they cost', () => {
    const rates = [{ object_id: 'usd', amount: '10.00', currency: 'USD' }, { object_id: 'cad', amount: '12.00', currency: 'CAD' }];
    expect(pickCheapestRate(rates, { USD: 1.4, CAD: 1 }).object_id).toBe('cad');
    expect(pickCheapestRate(rates, { USD: 1.1, CAD: 1 }).object_id).toBe('usd');
    // No rate known: only the price in the shop's own scale can be ranked.
    expect(pickCheapestRate(rates, { CAD: 1 }).object_id).toBe('cad');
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

describe('customs value', () => {
  const convert = rate => buildHarness({
    names: ['planCustomsInCad'],
    deps: { fetchLiveRate: async () => (rate ? { rate } : { error: 'network' }), roundCents: n => Math.round(n * 100) / 100 },
    returns: 'planCustomsInCad',
  });
  const plan = (entry, book) => {
    const books = { b: { id: 'b', title: 'Book', ...book } };
    return orderParcelPlan(parcelLinesFromLedgerEntry({ qty: 1, ...entry }, 'b', books), books);
  };

  it('turns a sale in US dollars into the CAD the form declares', async () => {
    expect(await convert(1.4)(plan({ price: 25 }, { currency: 'USD' }))).toMatchObject({ customsUnitValue: 35, customsCurrency: 'CAD' });
    expect(await convert(1.4)(plan({ price: 25, cur: 'CAD' }, { currency: 'USD' }))).toMatchObject({ customsUnitValue: 25, customsCurrency: 'CAD' });
  });
  it('keeps a saved customs value, which is typed in CAD', async () => {
    expect(await convert(1.4)(plan({}, { currency: 'USD', shipCustomsVal: 20 }))).toMatchObject({ customsUnitValue: 20, customsCurrency: 'CAD' });
  });
  it('says so when no exchange rate is known, so the batch can hold the order', async () => {
    expect(await convert(0)(plan({ price: 25 }, { currency: 'USD' }))).toMatchObject({ customsCurrency: 'USD' });
  });
});

it('a batch parcel uses the tariff code saved on the item', async () => {
  let sent;
  vi.stubGlobal('fetch', vi.fn(async (_, o) => { sent = JSON.parse(o.body); return new Response('{"rates":[]}'); }));
  const fetchBatchRates = buildHarness({
    names: ['fetchBatchRates'],
    deps: {
      BOOKS: { mug: { shipHsCode: '691200' } }, scaledParcel, batchCustomsDeclaration, normalizeCountryCode: c => c, getFallbackShippingPhone: v => v,
      resolveBookPresetSpecs: () => ({ specs: { length: 1, width: 1, height: 1, weight: 1 } }),
    },
    returns: 'fetchBatchRates',
  });
  await fetchBatchRates('k', { name: 'Test Goods', country: 'CA' }, { orderNumber: '#WEB-1', entry: {}, plan: { presetBookId: 'mug', totalQty: 1, customsUnitValue: 5 } }, { country: 'US' });
  expect(sent.customs_declaration.items[0].tariff_number).toBe('691200');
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

it('a US shop’s orders and sender with no country saved are in the US, not Canada', () => {
  const { savedShippingOrigin, recentOrderShippingAddress } = buildHarness({
    names: ['savedShippingOrigin', 'recentOrderShippingAddress'],
    deps: { HOME_COUNTRY: 'US', resolveCountryCode: c => c, getFallbackShippingPhone: v => v },
    returns: '{ savedShippingOrigin, recentOrderShippingAddress }',
  });
  expect(savedShippingOrigin().country).toBe('US');
  expect(recentOrderShippingAddress({ num: '#WEB-1', shipName: 'Buyer', shipPostal: '10001' }, []).country).toBe('US');
});
