// What a parcel leaving the country is declared as when the owner hasn't said (29 December 2026).
//
// The stockroom was written for books, so every shop's customs form said "Printed books" with the tariff code for books.
// The words and code now follow what the shop sells (lib/shop-words.js). They match the shop's own list
// (apps/shop/src/shared/kindDefaults.ts), a starting point the owner can change. A shop whose answer names no one kind of
// thing starts with an empty code: a wrong code charges the customer the wrong duty, so the form asks for it instead.

import { currentAnswer, sellsBooks } from './shop-words.js';

const BOOKS = { description: 'Printed books', hsCode: '490199' };
const BY_ANSWER = {
  prints: { description: 'Art prints', hsCode: '491191' },
  clothing: { description: 'Clothing', hsCode: '610910' },
  shoes: { description: 'Footwear', hsCode: '640399' },
  jewelry: { description: 'Jewellery', hsCode: '711719' },
  music: { description: 'Music recordings', hsCode: '852349' },
};
const UNKNOWN = { description: '', hsCode: '' };

const clean = (value) => String(value ?? '').trim();
const digits = (value) => clean(value).replace(/\D/g, '');

/** True for a tariff code of printed books, newspapers and other print (heading 4901). */
export const isBookTariff = (code) => digits(code).startsWith('4901');

/** What this shop's parcels are declared as before a product is chosen. */
export function customsDefaults(answer = currentAnswer()) {
  return { ...(sellsBooks(answer) ? BOOKS : BY_ANSWER[answer] || UNKNOWN) };
}

/** What one product is declared as: its own saved words and code first. A product with an ISBN is a book in any shop. */
export function productCustoms(product = {}, answer = currentAnswer()) {
  const isBook = sellsBooks(answer) || /^97[89]\d{10}$/.test(digits(product.isbn));
  const start = isBook ? BOOKS : customsDefaults(answer);
  const title = clean(product.title);
  const named = title && start.description ? `${title} - ${start.description.toLowerCase()}` : title || start.description;
  // Every product used to be saved with the code for books. In a shop with none, nobody chose it.
  const saved = clean(product.shipHsCode);
  const kept = !isBook && answer !== 'mixed' && digits(saved) === BOOKS.hsCode ? '' : saved;
  return { description: clean(product.shipCustomsDesc) || named.slice(0, 80), hsCode: kept || start.hsCode };
}

/** Puts this shop's starting words and code in the page's customs boxes, leaving any the owner has typed in. */
export function applyCustomsDefaults(doc = document, answer = currentAnswer()) {
  const { description, hsCode } = customsDefaults(answer);
  const start = (id, value, example) => {
    const box = doc.getElementById(id);
    if (!box) return;
    if (box.value === box.defaultValue) box.value = value;
    box.defaultValue = value;
    box.placeholder = value || example;
  };
  start('sp-customs-description', description, 'What is in the parcel');
  start('sp-customs-hs', hsCode, '6 to 10 digits');
  start('nb-ship-hs', hsCode, '6 to 10 digits');
  for (const el of doc.querySelectorAll('[data-books-duty]')) el.hidden = !isBookTariff(hsCode);
}
