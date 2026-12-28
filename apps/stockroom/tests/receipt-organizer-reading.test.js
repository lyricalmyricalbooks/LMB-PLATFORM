// "Read the unclear ones" on the receipt organizer: the AI is asked with the
// shop's own currency and day, and a total written "12,50" is a total.
import { describe, it, expect } from 'vitest';
import { buildHarness } from './helpers/extract-decl.js';
import { parseScannedAmount } from '../src/lib/receipt-scan-checks.js';

async function read(amount) {
  const asked = [], planned = [];
  const run = buildHarness({
    names: ['organizerReadUnclear', '_buildReceiptScanPrompt', 'RECEIPT_SCAN_SCHEMA'],
    deps: {
      $: () => null, showToast: () => {}, today: () => '2026-12-28',
      TAX_CENTER: { settings: { geminiKey: 'made-up' } }, TC_CATEGORIES: ['Other'], TAX_CATEGORIES: ['Other'], EXPENSE_CATEGORIES: ['Other'],
      _organizerPlans: [{ needsOcr: true, source: { name: 'scan1.jpg', handle: { getFile: async () => ({}) } } }],
      _receiptScanHome: () => 'GBP', _prepareReceiptUpload: async () => ({ mime: 'image/jpeg', base64: 'AAAA' }),
      _callAiForReceipts: async (_key, parts) => { asked.push(parts[0].text); return { text: JSON.stringify({ date: '2026-12-20', desc: 'Paper', amount }) }; },
      _parseReceiptJson: JSON.parse, _parseReceiptAmount: parseScannedAmount,
      organizerCandidateExpenses: () => [], planFile: enriched => { planned.push(enriched); return {}; },
      renderOrganizerTable: () => {}, console: { warn: () => {} },
    },
    returns: 'organizerReadUnclear',
  });
  await run();
  return { prompt: asked[0], file: planned[0] };
}

describe('the receipt organizer reading a file', () => {
  it('asks with the shop\'s own currency and today\'s date', async () => {
    const { prompt } = await read(12.5);
    expect(prompt).toContain('GBP only if nothing indicates otherwise');
    expect(prompt).toContain('Today is 2026-12-28');
    expect(prompt).not.toMatch(/book publisher/);
  });
  it('reads a total written with a comma', async () => {
    expect((await read('12,50')).file.amount).toBe(12.5);
    expect((await read('')).file.amount).toBeUndefined();
  });
});
