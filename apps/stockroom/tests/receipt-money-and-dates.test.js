// Figures and dates read off a receipt or an email, wherever the shop is.
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseScannedAmount } from '../src/lib/receipt-scan-checks.js';
import { readMoney, readDate } from '../src/lib/postage-intake.js';
import { datePart } from '../src/lib/receipt-naming.js';
import { amountFromName, bestMatch } from '../src/lib/receipt-match.js';
import { buildHarness } from './helpers/extract-decl.js';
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

describe('text pasted or attached from an email', () => {
  const read = buildHarness({ names: ['parseEmlOrText'], deps: { DOMParser, TextDecoder }, returns: 'parseEmlOrText' });

  it('leaves a pasted figure after an equals sign alone', () => {
    expect(read('Order total=45.00\nTax=20')).toBe('Order total=45.00\nTax=20');
  });
  it('keeps the total when a pasted receipt starts with it', () => {
    expect(read(`Total: $45.00\n\n${'Thank you for your order. '.repeat(5)}`)).toContain('Total: $45.00');
  });
  it('reads a saved email: who, when, and a euro price', () => {
    const eml = 'Received: from mx.example.com\r\nMIME-Version: 1.0\r\nFrom: Shop <hello@example.com>\r\nDate: Mon, 2 Nov 2026 10:00:00 +0000\r\nSubject: Receipt\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nTotal =E2=82=AC45,00 for caf=\r\n=C3=A9';
    const text = read(eml);
    expect(text).toContain('Total €45,00 for café');
    expect(text).toContain('Date: Mon, 2 Nov 2026');
    expect(text).toContain('hello@example.com');
    expect(text).not.toContain('MIME-Version');
  });
  it('still reads an old-style encoded email and web-page text', () => {
    expect(read('Content-Transfer-Encoding: quoted-printable\n\n<p>Caf=E9 =3D 5</p>')).toContain('Café = 5');
  });
});
