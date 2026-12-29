// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { applyCustomsDefaults, customsDefaults, isBookTariff, productCustoms } from '../src/lib/customs-defaults.js';
import { assessLiveShippingReadiness } from '../src/lib/shipping-readiness.js';
import { batchCustomsDeclaration } from '../src/lib/batch-shipping.js';
import { SELLS, sellsBooks } from '../src/lib/shop-words.js';
import { estimateOfflineLandedCost } from '../src/lib/zonos.js';

describe('what a parcel is declared as', () => {
  it('stays printed books for a shop that sells books, and never for one that does not', () => {
    for (const answer of [undefined, ...SELLS]) {
      expect(isBookTariff(customsDefaults(answer).hsCode), String(answer)).toBe(sellsBooks(answer));
      expect(/book/i.test(customsDefaults(answer).description), String(answer)).toBe(sellsBooks(answer));
    }
    expect(productCustoms({ title: 'Altrove' }, 'books')).toEqual({ description: 'Altrove - printed books', hsCode: '490199' });
  });

  it('names the product and what kind of thing it is', () => {
    expect(productCustoms({ title: 'Linen shirt' }, 'clothing')).toEqual({ description: 'Linen shirt - clothing', hsCode: '610910' });
    expect(productCustoms({ title: 'Blue mug' }, 'other')).toEqual({ description: 'Blue mug', hsCode: '' });
  });

  it('keeps what the owner saved, but not the books code every product used to get', () => {
    expect(productCustoms({ title: 'Mug', shipCustomsDesc: 'Stoneware mug', shipHsCode: '6912.00' }, 'other')).toEqual({ description: 'Stoneware mug', hsCode: '6912.00' });
    expect(productCustoms({ title: 'Mug', shipHsCode: '490199' }, 'other').hsCode).toBe('');
    expect(productCustoms({ title: 'Zine', shipHsCode: '490199' }, 'mixed').hsCode).toBe('490199');
  });

  it('knows a book by its ISBN in a shop of many things', () => {
    expect(productCustoms({ title: 'Altrove', isbn: '978-1-234567-89-7' }, 'mixed')).toEqual({ description: 'Altrove - printed books', hsCode: '490199' });
    expect(productCustoms({ title: 'Mug', isbn: 'MUG-BLU' }, 'mixed').hsCode).toBe('');
  });

  it('fills the page boxes and leaves what the owner typed', () => {
    document.body.innerHTML = '<input id="sp-customs-description" value="Printed books"><input id="sp-customs-hs" value="490199"><p data-books-duty>Books carry no duty</p>';
    const desc = document.getElementById('sp-customs-description'), hs = document.getElementById('sp-customs-hs');
    applyCustomsDefaults(document, 'clothing');
    expect([desc.value, hs.value]).toEqual(['Clothing', '610910']);
    expect(document.querySelector('[data-books-duty]').hidden).toBe(true);
    desc.value = 'Wool scarf';
    applyCustomsDefaults(document, 'shoes');
    expect([desc.value, hs.value]).toEqual(['Wool scarf', '640399']);
  });
});

describe('before a label is bought', () => {
  const customsCheck = (customs, over = {}) => assessLiveShippingReadiness({ destination: { countryCode: 'FR', phone: '1' }, customs, ...over }).checks.find(c => c.id === 'customs');
  it('asks for the words and code on a parcel leaving Canada', () => {
    expect(customsCheck({ description: 'Mug', hsCode: '' })).toMatchObject({ status: 'blocked', detail: expect.stringContaining('Add the tariff code') });
    expect(customsCheck({ description: 'Mug', hsCode: '' }, { settings: { cpTestMode: true } }).status).toBe('warn');
    expect(customsCheck({ description: 'Mug', hsCode: '691200' }).status).toBe('ok');
    expect(customsCheck({ description: '', hsCode: '' }, { destination: { countryCode: 'CA' } })).toBeUndefined();
  });

  it('declares what is in the box on a batch label', () => {
    expect(batchCustomsDeclaration({ signer: 'A', destCountry: 'FR', parcel: { weight: 1, mass_unit: 'lb' }, qty: 1, unitValue: 20, description: 'Blue mug', hsCode: '691200' }))
      .toMatchObject({ contents_explanation: 'Blue mug', items: [{ description: 'Blue mug', tariff_number: '691200' }] });
  });

  it('never says a parcel of other things is duty-free because books are', () => {
    expect(estimateOfflineLandedCost({ destCountryCode: 'US', declaredValueCad: 40, hsCode: '691200' })).toMatchObject({ dutyUnknown: true, isDutyFree: false });
    expect(estimateOfflineLandedCost({ destCountryCode: 'GB', declaredValueCad: 40, hsCode: '691200' }).taxesAmount).toBeGreaterThan(0);
    expect(estimateOfflineLandedCost({ destCountryCode: 'US', declaredValueCad: 40, hsCode: '4901.99' }).isDutyFree).toBe(true);
  });
});
