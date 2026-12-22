import { expect, it } from 'vitest';
import { isSectionRoute, sectionRequest } from './prerenderSections.mjs';

const profile = { functionsRegion: 'us-central1', firebase: { projectId: 'demo-press' } };
const LOCAL = 'http://127.0.0.1:5001/demo-press/us-central1/validateDiscountCode';
const ask = (action: unknown, url = LOCAL) => sectionRequest(url, JSON.stringify({ action }), profile);

it('passes on only the questions that read what is on', () => {
  expect(ask('bookingInfo')).toEqual({ url: 'https://us-central1-demo-press.cloudfunctions.net/validateDiscountCode', action: 'bookingInfo', main: true });
  expect(ask('bookingTimes')?.main).toBe(false);
  for (const action of ['bookingCreate', 'eventCheckout', 'constructor', undefined]) expect(ask(action), String(action)).toBeNull();
  expect(ask('bookingInfo', LOCAL.replace('validateDiscountCode', 'createCheckoutSession'))).toBeNull();
  expect(ask('bookingInfo', 'https://elsewhere.example/validateDiscountCode')).toBeNull();
  expect(sectionRequest(LOCAL, 'not json', profile)).toBeNull();
});
it('knows which routes it draws', () => {
  expect(isSectionRoute('/book')).toBe(true);
  expect(isSectionRoute('/book/cut-and-style')).toBe(true);
  expect(isSectionRoute('/book/a/b')).toBe(false);
  expect(isSectionRoute('/books/x')).toBe(false);
});
