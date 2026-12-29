// Who this shop is to the people it writes to: the address replies should reach, and the name on what it sends.
// Neither may ever be a made-up one. "owner@example.com" as a reply address means a customer's answer (or their
// unsubscribe) reaches nobody, so a placeholder counts as no address at all and the caller has to ask.
import { shopProfile } from './shop-profile.js';

const INVOICE_SETTINGS_KEY = 'lm-invoice-settings';
const EMAIL = /^[^@\s,;<>"']+@[^@\s,;<>"']+\.[^@\s,;<>"']+$/;
const MADE_UP = /[@.]example(\.(com|org|net))?$/i;
/** Names the app itself fills in before the owner types theirs. */
const NOT_A_NAME = new Set(['', 'your press', 'your shop']);

/** A real address, trimmed, or '' for a blank, broken or placeholder one. */
export function realEmail(value) {
  const email = String(value ?? '').trim();
  return EMAIL.test(email) && !MADE_UP.test(email) ? email : '';
}

/** The first real address in the list, or ''. */
export function firstRealEmail(...values) {
  for (const value of values) {
    const email = realEmail(value);
    if (email) return email;
  }
  return '';
}

function invoiceDetails() {
  try { return JSON.parse(globalThis.localStorage?.getItem(INVOICE_SETTINGS_KEY) || '{}') || {}; }
  catch { return {}; }
}

/** Where the shop reads its mail: the address on its invoices, or the one its owner signed in with. '' when neither. */
export function shopContactEmail() {
  const signedIn = typeof window !== 'undefined' && typeof window._fbUserEmail === 'function' ? window._fbUserEmail() : '';
  return firstRealEmail(invoiceDetails().email, signedIn);
}

/** The shop's name as customers know it: the one on its invoices, or the one it signed up with; `fallback` when neither. */
export function shopDisplayName(fallback = '', profile = shopProfile) {
  for (const value of [invoiceDetails().name, profile?.name]) {
    const name = String(value ?? '').trim();
    if (!NOT_A_NAME.has(name.toLowerCase())) return name;
  }
  return fallback;
}
