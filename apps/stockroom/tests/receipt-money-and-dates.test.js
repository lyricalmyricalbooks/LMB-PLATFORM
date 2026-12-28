// Figures and dates read off a receipt or an email, wherever the shop is.
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseScannedAmount } from '../src/lib/receipt-scan-checks.js';
import { readMoney, readDate } from '../src/lib/postage-intake.js';
import { datePart } from '../src/lib/receipt-naming.js';
import { amountFromName, bestMatch } from '../src/lib/receipt-match.js';
import { deductibleAmount } from '../src/lib/deductibility.js';

describe('a refund never reads as a cost', () => {
  it.each([
    ['$-12.00', -12], ['CAD -12.00', -12], ['12.00-', -12], ['$(12.00)', -12], ['-$12.00', -12], ['(12.00)', -12], ['−€12,50', -12.5],
  ])('%s', (text, n) => expect(parseScannedAmount(text)).toBe(n));

  it('leaves the European "12,-" (twelve even) a cost', () => expect(parseScannedAmount('12,-')).toBe(12));
});

describe('a currency written with a dot is not a decimal point', () => {
  it.each([['Rs. 500', 500], ['Rs.1,250.50', 1250.5], ['Fr. 45.00', 45], ['45.00.', 45], ['.50', 0.5]])('%s', (text, n) =>
    expect(parseScannedAmount(text)).toBe(n));
});

describe('postage read off an email', () => {
  it('reads a comma decimal as a decimal, not a hundred times the price', () => {
    expect(readMoney('12,50 $')).toBe(12.5);
    expect(readMoney('1.234,56 €')).toBe(1234.56);
    expect(readMoney('1,234.56')).toBe(1234.56);
  });
  it('still refuses a refund, a zero and words', () => {
    expect(readMoney('-5.00')).toBeNull();
    expect(readMoney('$-5.00')).toBeNull();
    expect(readMoney('0.00')).toBeNull();
    expect(readMoney('free')).toBeNull();
  });
});

// The timezone cannot be changed inside a test worker, so these run in a child process.
const inZone = (TZ) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const at = (f) => import(${JSON.stringify(pathToFileURL(resolve(import.meta.dirname, '../src/lib')).href + '/')} + f);
  const { readDate } = await at('postage-intake.js');
  const { datePart } = await at('receipt-naming.js');
  console.log(JSON.stringify({ email: readDate('January 1, 2027'), file: datePart('January 1, 2027'), undated: datePart('', new Date('2027-01-01T02:00:00Z')) }));
`], { env: { ...process.env, TZ }, encoding: 'utf8' }).trim().split('\n').pop());

describe('a written-out date stays on its own day, wherever the shop is', () => {
  it.each(['Australia/Sydney', 'Europe/Paris', 'America/Toronto'])('in %s', (zone) => {
    expect(inZone(zone)).toMatchObject({ email: '2027-01-01', file: '2027-01-01' });
  });
  it('files an undated receipt under the shop\'s own year on New Year\'s Eve', () => {
    expect(inZone('America/Toronto').undated).toBe('2026-12-31');
  });
});

it('reads the whole amount from a file name with a thousands comma', () => {
  expect(amountFromName('2026-05-10_Uber_CAD-1,234.56.pdf')).toEqual({ amount: 1234.56, currency: 'CAD' });
  expect(amountFromName('Uber $1,234.56.pdf').amount).toBe(1234.56);
  expect(amountFromName('Printer EUR-220,00.pdf').amount).toBe(220);
});

it('a refunded meal cancels the meal to the cent', () => {
  const cat = 'Meals & Entertainment';
  expect(deductibleAmount(cat, 0.05) + deductibleAmount(cat, -0.05)).toBe(0);
});

it('does not file a US dollar receipt against a Canadian expense of the same figure', () => {
  const file = { name: '2026-05-10_scan_USD-45.00.pdf' };
  expect(bestMatch(file, [{ id: 1, date: '2026-05-10', desc: 'Paper', amount: 45, currency: 'CAD' }]).confident).toBe(false);
  expect(bestMatch(file, [{ id: 1, date: '2026-05-10', desc: 'Paper', amount: 61, currency: 'CAD', origAmount: 45, origCurrency: 'USD' }]).confident).toBe(true);
});
