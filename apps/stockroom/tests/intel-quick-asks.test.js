// Pure unit, near-miss negative, and exact numeric parity tests for
// Stockroom Intelligence zero-AI quick asks (src/lib/intel-quick-asks.js).
// Runs 100% offline with zero network calls and zero AI tokens.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { matchIntelQuickAsk, formatQuickIntelAnswer } from '../src/lib/intel-quick-asks.js';
import { runIntelTool } from '../src/lib/publisher-intel-tools.js';

const NOW = new Date(2026, 5, 25, 14, 30, 0); // 2026-06-25 local time

function makeFixture(over = {}) {
  // Deliberately omit `.id` on book objects to verify Object.entries key resolution.
  const books = {
    harbour: {
      title: 'Harbour Lights',
      author: 'M. Author',
      isbn: '978-0-306-40615-7',
      currency: 'CA$',
      maxPrint: 100,
      listPrice: 25,
      productionCost: 500,
      threshold: 10,
      pubGratuity: 60,
      authorGratuity: 40,
    },
    fable: {
      title: 'Small Fables',
      author: 'C. Poet',
      isbn: '978-0-306-40616-4',
      currency: '€',
      maxPrint: 40,
      listPrice: 20,
      productionCost: 600,
      threshold: 12,
      pubGratuity: 50,
      authorGratuity: 50,
    },
    pamphlet: {
      title: 'Pocket Almanac',
      author: 'E. Essay',
      isbn: '978-0-306-40617-1',
      currency: 'CA$',
      maxPrint: 20,
      listPrice: 12,
      productionCost: 0,
      threshold: 5,
    },
  };

  const states = {
    harbour: {
      stock: 80,
      sold: 14,
      revenue: 560, // > 500 production cost -> broken even (112%)
      chStats: {
        Website: { txns: 2, units: 6, revenue: 150 },
        Fair: { txns: 1, units: 3, revenue: 75 },
      },
      hist: [
        { num: '1001', chan: 'Fair', qty: 3, price: 25, date: '2026-06-14', notes: 'City Book Fair', cur: 'CAD' },
        { num: '1002', chan: 'Website', qty: 6, price: 25, date: '2026-06-20', cur: 'CAD' },
        // Consignment mirror row — must NOT be double counted with ledger below.
        { num: 'C-1', chan: 'Consignment', qty: 5, price: 25, date: '2026-06-02', consignmentLink: true, cur: 'CAD' },
        // Gratuity & voided — excluded by default.
        { num: 'G-1', chan: 'Gratuity', qty: 2, price: 0, date: '2026-06-03', gratuity: true, cur: 'CAD' },
        { num: 'V-1', chan: 'Website', qty: 9, price: 25, date: '2026-06-05', voided: true, cur: 'CAD' },
        // Prior month sale to test date filtering.
        { num: '0990', chan: 'Website', qty: 2, price: 25, date: '2026-05-12', cur: 'CAD' },
      ],
      ledger: [
        { id: 1, type: 'Shipment', qty: 15, date: '2026-05-01', storeName: 'Corner Books' },
        { id: 2, type: 'Sale', qty: 5, amountDue: 75, date: '2026-06-02', storeName: 'Corner Books', cur: 'CAD', paid: 'paid' },
        { id: 3, type: 'Sale', qty: 4, amountDue: 60, date: '2026-06-18', storeName: 'Northside Books', cur: 'CAD', paid: 'pending' },
        { id: 4, type: 'Sale', qty: 3, amountDue: 45, date: '2026-06-19', storeName: 'Northside Books', cur: 'CAD', status: 'pending' },
        { id: 5, type: 'Sale', qty: 2, amountDue: 30, date: '2026-06-11', storeName: 'Void Shop', cur: 'CAD', paid: 'pending', voided: true },
      ],
      expenses: [
        { id: 'e1', desc: 'Table fee', cat: 'Events', amount: 150, currency: 'CAD', date: '2026-06-14', trip: 'City Book Fair' },
      ],
      stores: [],
    },
    fable: {
      stock: 8, // <= threshold 12 -> low stock!
      sold: 18,
      revenue: 360, // 60% of 600 production cost -> in progress
      chStats: { Website: { txns: 1, units: 4, revenue: 80 } },
      hist: [
        { num: 'E-1', chan: 'Website', qty: 4, price: 20, date: '2026-06-15', cur: 'EUR' },
      ],
      ledger: [
        { id: 10, type: 'Shipment', qty: 30, date: '2026-04-01', storeName: 'Atelier Livres' },
        { id: 11, type: 'Sale', qty: 10, amountDue: 120, date: '2026-06-17', storeName: 'Atelier Livres', cur: 'EUR', paid: 'pending' },
      ],
      expenses: [],
      stores: [],
    },
    pamphlet: {
      stock: 0, // out of stock!
      sold: 20,
      revenue: 240,
      chStats: { Direct: { txns: 1, units: 20, revenue: 240 } },
      hist: [
        { num: 'P-1', chan: 'Direct', qty: 20, price: 12, date: '2026-03-10', cur: 'CAD' },
      ],
      ledger: [],
      expenses: [],
      stores: [],
    },
  };

  const taxCenter = {
    settings: { baseCurrency: 'CAD' },
    tripBudgets: { 'City Book Fair': 400 },
    businessExpenses: [
      { id: 'b1', desc: 'Train ticket', cat: 'travel', amount: 120, currency: 'CAD', baseAmount: 120, date: '2026-06-13', trip: 'City Book Fair', receipt: 'r1' },
      { id: 'b2', desc: 'Train ticket', cat: 'Travel', amount: 120, currency: 'CAD', baseAmount: 120, date: '2026-06-13', trip: 'City Book Fair', receipt: 'r2' },
      { id: 'b3', desc: 'Hotel room', cat: 'Travel', amount: 200, currency: 'USD', date: '2026-06-13', trip: 'City Book Fair', fxMissing: true },
    ],
  };

  const tripsSummary = {
    'City Book Fair': {
      total: 240,
      count: 2,
      latestDate: '2026-06-14',
      categories: { Travel: 240 },
      items: [{ date: '2026-06-13' }, { date: '2026-06-14' }],
      record: { name: 'City Book Fair', destination: 'Montreal', startDate: '2026-06-13', endDate: '2026-06-15' },
    },
  };

  return {
    books,
    states,
    taxCenter,
    tripsSummary,
    recognizedRevenue: (s) => s.revenue,
    now: NOW,
    ...over,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('matchIntelQuickAsk — positive matches across all 9 intents', () => {
  const { books } = makeFixture();

  it('matches low_stock for catalog and specific books', () => {
    const m1 = matchIntelQuickAsk('Which books are low on stock?', books, NOW);
    expect(m1).toMatchObject({ kind: 'low_stock', tool: 'queryCatalog', args: { includeBreakEven: false } });

    const m2 = matchIntelQuickAsk('Please show me the low stock report', books, NOW);
    expect(m2).toMatchObject({ kind: 'low_stock', tool: 'queryCatalog' });

    const m3 = matchIntelQuickAsk('Is Small Fables running low?', books, NOW);
    expect(m3).toMatchObject({ kind: 'low_stock', tool: 'queryCatalog', args: { bookId: 'fable', includeBreakEven: false } });
  });

  it('matches inventory for catalog and specific books', () => {
    const m1 = matchIntelQuickAsk('What is my inventory?', books, NOW);
    expect(m1).toMatchObject({ kind: 'inventory', tool: 'queryCatalog', args: { includeBreakEven: false } });

    const m2 = matchIntelQuickAsk('How many copies of Harbour Lights are left?', books, NOW);
    expect(m2).toMatchObject({ kind: 'inventory', tool: 'queryCatalog', args: { bookId: 'harbour', includeBreakEven: false } });

    const m3 = matchIntelQuickAsk('Stock for Small Fables', books, NOW);
    expect(m3).toMatchObject({ kind: 'inventory', tool: 'queryCatalog', args: { bookId: 'fable', includeBreakEven: false } });
  });

  it('matches breakeven for catalog, starter prompt, and specific books', () => {
    const m1 = matchIntelQuickAsk('Which book is closest to covering its printing cost?', books, NOW);
    expect(m1).toMatchObject({ kind: 'breakeven', tool: 'queryCatalog', args: { includeBreakEven: true } });

    const m2 = matchIntelQuickAsk('Has Harbour Lights broken even?', books, NOW);
    expect(m2).toMatchObject({ kind: 'breakeven', tool: 'queryCatalog', args: { bookId: 'harbour', includeBreakEven: true } });

    const m3 = matchIntelQuickAsk('Could you show my break-even status, please?', books, NOW);
    expect(m3).toMatchObject({ kind: 'breakeven', tool: 'queryCatalog', args: { includeBreakEven: true } });
  });

  it('matches channel_mix for catalog, book, and period', () => {
    const m1 = matchIntelQuickAsk('What is my channel mix?', books, NOW);
    expect(m1).toMatchObject({ kind: 'channel_mix', tool: 'querySales', args: {} });

    const m2 = matchIntelQuickAsk('Sales by channel for Harbour Lights this month', books, NOW);
    expect(m2).toMatchObject({
      kind: 'channel_mix',
      tool: 'querySales',
      args: { bookId: 'harbour', dateFrom: '2026-06-01', dateTo: '2026-06-25' },
    });
  });

  it('matches sales_totals with deterministic local periods, books, and channels', () => {
    const mMonth = matchIntelQuickAsk('How much did I sell this month?', books, NOW);
    expect(mMonth).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { dateFrom: '2026-06-01', dateTo: '2026-06-25' },
    });

    const mLastMonth = matchIntelQuickAsk('Sales last month', books, NOW);
    expect(mLastMonth).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { dateFrom: '2026-05-01', dateTo: '2026-05-31' },
    });

    const mYear = matchIntelQuickAsk('Total sales in 2026', books, NOW);
    expect(mYear).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { dateFrom: '2026-01-01', dateTo: '2026-12-31' },
    });

    const mToday = matchIntelQuickAsk('What did I sell today?', books, NOW);
    expect(mToday).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { dateFrom: '2026-06-25', dateTo: '2026-06-25' },
    });

    const mBook = matchIntelQuickAsk('Sales for Harbour Lights this month', books, NOW);
    expect(mBook).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { bookId: 'harbour', dateFrom: '2026-06-01', dateTo: '2026-06-25' },
    });

    const mChannel = matchIntelQuickAsk('Website sales this year', books, NOW);
    expect(mChannel).toMatchObject({
      kind: 'sales_totals',
      tool: 'querySales',
      args: { channel: 'Website', dateFrom: '2026-01-01', dateTo: '2026-06-25' },
    });
  });

  it('matches expenses (general, business, category, missing receipts, reimbursements)', () => {
    expect(matchIntelQuickAsk('What are my total expenses?', books, NOW)).toMatchObject({
      kind: 'expenses', tool: 'queryExpenses', args: { scope: 'all' },
    });
    expect(matchIntelQuickAsk('Show my business expenses this year', books, NOW)).toMatchObject({
      kind: 'expenses', tool: 'queryExpenses', args: { scope: 'business', dateFrom: '2026-01-01', dateTo: '2026-06-25' },
    });
    expect(matchIntelQuickAsk('Expenses by category', books, NOW)).toMatchObject({
      kind: 'expenses', tool: 'queryExpenses', args: { scope: 'all' },
    });
    expect(matchIntelQuickAsk('Which expenses are missing receipts?', books, NOW)).toMatchObject({
      kind: 'expenses', tool: 'queryExpenses', args: { scope: 'all', missingReceiptOnly: true },
    });
    expect(matchIntelQuickAsk('Show outstanding expenses', books, NOW)).toMatchObject({
      kind: 'expenses', tool: 'queryExpenses', args: { scope: 'book' },
    });
  });

  it('matches missing_costs', () => {
    expect(matchIntelQuickAsk('What costs am I missing?', books, NOW)).toMatchObject({
      kind: 'missing_costs', tool: 'findMissingCosts', args: {},
    });
    expect(matchIntelQuickAsk('Show unrecorded expenses', books, NOW)).toMatchObject({
      kind: 'missing_costs', tool: 'findMissingCosts', args: {},
    });
  });

  it('matches anomalies including starter prompt and optional period', () => {
    expect(matchIntelQuickAsk('Is anything filed under the wrong category?', books, NOW)).toMatchObject({
      kind: 'anomalies', tool: 'findAnomalies', args: { scope: 'all' },
    });
    expect(matchIntelQuickAsk('Check for anomalies this month', books, NOW)).toMatchObject({
      kind: 'anomalies', tool: 'findAnomalies', args: { scope: 'all', dateFrom: '2026-06-01', dateTo: '2026-06-25' },
    });
    expect(matchIntelQuickAsk('Any duplicate expenses?', books, NOW)).toMatchObject({
      kind: 'anomalies', tool: 'findAnomalies', args: { scope: 'all' },
    });
  });

  it('matches unpaid_consignment for whole catalog and specific books', () => {
    expect(matchIntelQuickAsk('Who owes me money?', books, NOW)).toMatchObject({
      kind: 'unpaid_consignment', tool: 'querySales', args: { channel: 'Consignment' },
    });
    expect(matchIntelQuickAsk('Show unpaid consignment balances', books, NOW)).toMatchObject({
      kind: 'unpaid_consignment', tool: 'querySales', args: { channel: 'Consignment' },
    });
    expect(matchIntelQuickAsk('Unpaid consignments for Harbour Lights', books, NOW)).toMatchObject({
      kind: 'unpaid_consignment', tool: 'querySales', args: { channel: 'Consignment', bookId: 'harbour' },
    });
  });
});

describe('matchIntelQuickAsk — strict near-miss rejection gate (MUST return null)', () => {
  const { books } = makeFixture();

  const negatives = [
    // Empty, whitespace, bare keywords, courtesy + single word
    '',
    '   ',
    'sales',
    'stock',
    'expenses',
    'help',
    'books',
    'please sales',
    'inventory please',
    // Too long (> 160 chars)
    `What are my sales this month ${'and more detail '.repeat(12)}?`,
    // Multi-sentence
    'What is my inventory? Also check anomalies.',
    // Analytical / why / advisory / comparative / forecast
    'How am I doing this year?',
    'Why did sales drop this month?',
    'Should I reprint Harbour Lights?',
    'Forecast my sales for next quarter',
    'Compare 2025 vs 2026 sales',
    'Compare Harbour Lights and Small Fables margins',
    'How can I increase website sales?',
    'What should I do about low stock?',
    'What did each fair cost me, and did it pay off?',
    // Generative / draft requests
    'Draft an email to Northside Books about their unpaid balance',
    'Write a newsletter about Harbour Lights',
    // Write / mutation requests
    'Fix the wrong categories',
    'Edit Harbour Lights list price to $25',
    'Update the ISBN for Harbour Lights',
    'Change my expenses from travel to Travel',
    'Set stock of Harbour Lights to 10',
    'Add an expense for $50',
    'Record a sale of 2 copies of Harbour Lights',
    'Delete the duplicate expense',
    // Multi-condition / compound / unsupported filters
    'What are my sales this month and also check for anomalies?',
    'Show low stock and unpaid consignment balances',
    'How much did I sell at City Book Fair and did it pay off?',
    'What are my sales this month in Ottawa excluding fairs?',
    'What are my sales this month in Ottawa?',
    'Sales this month and last month',
    // Historical period on snapshot-only inventory tool
    'What was my inventory last year?',
    // Unknown book titles MUST NOT fall back to whole catalog
    'How many copies of Unknown Book are left?',
    'Has Ghost Title broken even?',
    'Sales for Mystery Volume this month',
    'Stock for Nonexistent Novel',
    // Ambiguous pronouns without book name
    'Has it broken even?',
    'How many copies of that book are left?',
  ];

  it('returns null for every ambiguous, analytical, write, compound, or unknown-book prompt', () => {
    for (const q of negatives) {
      expect([q, matchIntelQuickAsk(q, books, NOW)]).toEqual([q, null]);
    }
  });
});

describe('formatQuickIntelAnswer — exact numeric parity with publisher-intel-tools.js & zero fetch', () => {
  it('matches runIntelTool outputs verbatim across all 9 intents with zero fetch calls', () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('network disabled')));
    vi.stubGlobal('fetch', fetchSpy);

    const ctx = makeFixture();
    const ask = (q) => {
      const match = matchIntelQuickAsk(q, ctx.books, NOW);
      expect(match, `expected match for "${q}"`).not.toBeNull();
      const toolResult = runIntelTool(match.tool, match.args, ctx);
      const answer = formatQuickIntelAnswer(match, toolResult);
      expect(answer.canEscalateToAi).toBe(true);
      expect(typeof answer.headline).toBe('string');
      expect(Array.isArray(answer.rows)).toBe(true);
      expect(typeof answer.summary).toBe('string');
      expect(answer.headline).not.toMatch(/\bNaN\b|\bundefined\b/);
      expect(answer.summary).not.toMatch(/\bNaN\b|\bundefined\b/);
      return { match, toolResult, answer };
    };

    // 1. low_stock: Pocket Almanac (0 onHand) and Small Fables (0 derived onHand: 40 - 4 - 10 - 20 = 6 <= 12)
    const low = ask('Which books are low on stock?');
    const expectedFlagged = low.toolResult.rows.filter(
      r => r.onHand === 0 || (r.lowStockThreshold > 0 && r.onHand <= r.lowStockThreshold)
    );
    expect(low.answer.rows).toHaveLength(expectedFlagged.length);
    for (const r of expectedFlagged) {
      const row = low.answer.rows.find(x => x.label === r.title);
      expect(row).toBeDefined();
      expect(row.value).toContain(String(r.onHand));
    }

    // 2. inventory: exact on-hand, direct sold, consignment sold parity (voids excluded, consignment deduped)
    const inv = ask('What is my inventory?');
    expect(inv.answer.rows).toHaveLength(inv.toolResult.rows.length);
    for (const r of inv.toolResult.rows) {
      const row = inv.answer.rows.find(x => x.label === r.title);
      expect(row.value).toBe(`${r.onHand} on hand`);
      expect(row.detail).toContain(`${r.directSold} direct sold`);
      expect(row.detail).toContain(`${r.consignSold} consignment sold`);
    }

    // 3. breakeven: Harbour Lights broken even (112%), Small Fables 60% (in progress first), Pocket Almanac cost=0
    const be = ask('Which book is closest to covering its printing cost?');
    const fableTool = be.toolResult.rows.find(r => r.bookId === 'fable');
    const harbourTool = be.toolResult.rows.find(r => r.bookId === 'harbour');
    expect(be.answer.rows[0].label).toBe('Small Fables');
    expect(be.answer.rows[0].value).toBe(`${fableTool.breakEven.percentRecovered}%`);
    expect(be.answer.rows[0].detail).toContain(`${fableTool.breakEven.copiesNeededAtListPrice} copies at list`);
    const harbourRow = be.answer.rows.find(x => x.label === 'Harbour Lights');
    expect(harbourRow.value).toContain(`${harbourTool.breakEven.percentRecovered}%`);
    const pamphletRow = be.answer.rows.find(x => x.label === 'Pocket Almanac');
    expect(pamphletRow.value).toMatch(/not set/i);

    // 4. channel_mix: Website has BOTH CAD and EUR -> MUST NOT sum CAD + EUR into one dollar amount!
    const mix = ask('What is my channel mix this month?');
    const webTool = mix.toolResult.byChannel.find(c => c.channel === 'Website');
    expect(webTool.currencies.length).toBeGreaterThan(1);
    const webRow = mix.answer.rows.find(r => r.label === 'Website');
    expect(webRow.value).toBe(`${webTool.units} copies`);
    expect(webRow.detail).toContain('mixed currencies');
    expect(webRow.value).not.toContain('$');
    expect(webRow.value).not.toContain('€');

    // 5. sales_totals: CAD and EUR kept strictly separate; consignment uses amountDue (not shelf price)
    const sales = ask('How much did I sell this month?');
    const cadTotal = sales.toolResult.totalsByCurrency.find(t => t.code === 'CAD');
    const eurTotal = sales.toolResult.totalsByCurrency.find(t => t.code === 'EUR');
    // Harbour Lights June: 3*25 (75) + 6*25 (150) + consignment amountDue (75 + 60 + 45 = 180) = 405 CAD (21 units)
    expect(cadTotal.revenue).toBe(405);
    expect(cadTotal.units).toBe(21);
    // Small Fables June: 4*20 (80) + consignment amountDue (120) = 200 EUR (14 units)
    expect(eurTotal.revenue).toBe(200);
    expect(eurTotal.units).toBe(14);
    expect(sales.answer.headline).toContain('CA$405.00');
    expect(sales.answer.headline).toContain('€200.00');
    expect(sales.answer.headline).not.toContain('605');

    // 6. expenses: reads totalsByCurrency[].revenue (NOT .total!), USD fxMissing not silently combined into CAD
    const exp = ask('What are my total expenses?');
    const cadExp = exp.toolResult.totalsByCurrency.find(t => t.code === 'CAD');
    const usdExp = exp.toolResult.totalsByCurrency.find(t => t.code === 'USD');
    expect(cadExp.revenue).toBe(390); // 150 + 120 + 120
    expect(usdExp.revenue).toBe(200);
    expect(exp.answer.headline).toContain('CA$390.00');
    expect(exp.answer.headline).toContain('US$200.00');
    expect(exp.answer.summary).toContain('CA$240.00'); // stamped CAD total (b1 + b2)
    // Travel category has mixed CAD + fxMissing USD -> must NOT print a merged $440 CAD total
    const travelRow = exp.answer.rows.find(r => r.label === 'Travel');
    expect(travelRow.detail).toMatch(/Mixed currencies/i);

    // 7. missing_costs: matches findMissingCosts count & estimate, NEVER describes as deductible/claimable
    const gaps = ask('What costs am I missing?');
    expect(gaps.answer.summary.toLowerCase()).not.toMatch(/\b(deductible|claimable)\b/);
    expect(gaps.answer.headline.toLowerCase()).not.toMatch(/\b(deductible|claimable)\b/);
    if (gaps.toolResult.matched > 0) {
      expect(gaps.answer.headline).toContain(String(gaps.toolResult.matched));
    }

    // 8. anomalies: matches findAnomalies count and kinds (category-alias, missing-exchange-rate, possible-duplicate, missing-receipt)
    const anom = ask('Is anything filed under the wrong category?');
    expect(anom.answer.headline).toContain(String(anom.toolResult.matched));
    expect(anom.toolResult.byKind['category-alias']).toBeGreaterThanOrEqual(1);
    expect(anom.toolResult.byKind['missing-exchange-rate']).toBe(1);
    expect(anom.toolResult.byKind['possible-duplicate']).toBe(1);
    expect(anom.answer.summary).toContain(`${anom.toolResult.byKind['category-alias']} inconsistent category spelling`);
    expect(anom.answer.summary).toContain('1 missing exchange rate');
    expect(anom.answer.summary).toContain('1 possible duplicate');

    // 9. unpaid_consignment: includes unpaid Northside Books (60 + 45 = 105 CAD) & Atelier Livres (120 EUR),
    //    excludes paid Corner Books (75 CAD) and voided Void Shop (30 CAD), never sums CAD + EUR.
    const unpaid = ask('Who owes me money?');
    expect(unpaid.answer.headline).toContain('CA$105.00');
    expect(unpaid.answer.headline).toContain('€120.00');
    expect(unpaid.answer.headline).not.toContain('225');
    expect(unpaid.answer.rows.find(r => r.label === 'Northside Books')?.value).toBe('CA$105.00');
    expect(unpaid.answer.rows.find(r => r.label === 'Atelier Livres')?.value).toBe('€120.00');
    expect(unpaid.answer.rows.find(r => r.label === 'Corner Books')).toBeUndefined();
    expect(unpaid.answer.rows.find(r => r.label === 'Void Shop')).toBeUndefined();

    // ZERO network / AI calls across all 9 quick asks
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('handles empty datasets and error tool results gracefully without NaN or undefined', () => {
    const emptyCtx = {
      books: {},
      states: {},
      taxCenter: { settings: { baseCurrency: 'CAD' }, businessExpenses: [] },
      tripsSummary: {},
      recognizedRevenue: () => 0,
      now: NOW,
    };

    const prompts = [
      'Which books are low on stock?',
      'What is my inventory?',
      'What is my break-even status?',
      'What is my channel mix?',
      'What are my total sales?',
      'What are my total expenses?',
      'What costs am I missing?',
      'Check for anomalies',
      'Who owes me money?',
    ];

    for (const q of prompts) {
      const match = matchIntelQuickAsk(q, emptyCtx.books, NOW);
      expect(match, `expected match for "${q}"`).not.toBeNull();
      const res = runIntelTool(match.tool, match.args, emptyCtx);
      const ans = formatQuickIntelAnswer(match, res);
      expect(ans.canEscalateToAi).toBe(true);
      expect(ans.rows).toEqual([]);
      expect(ans.headline.length).toBeGreaterThan(0);
      expect(ans.summary.length).toBeGreaterThan(0);
      expect(ans.headline).not.toMatch(/\bNaN\b|\bundefined\b/);
      expect(ans.summary).not.toMatch(/\bNaN\b|\bundefined\b/);
    }

    // Error tool result
    const match = matchIntelQuickAsk('What is my inventory?', {}, NOW);
    const errAns = formatQuickIntelAnswer(match, { error: 'Records are temporarily unavailable.' });
    expect(errAns).toEqual({
      headline: match.title,
      rows: [],
      summary: 'Records are temporarily unavailable.',
      canEscalateToAi: true,
    });
  });

  it('notes truncation when unpaid_consignment rows are truncated', () => {
    const match = matchIntelQuickAsk('Who owes me money?', {}, NOW);
    const ans = formatQuickIntelAnswer(match, {
      rows: [
        { kind: 'consignment', store: 'Paper Mill', qty: 2, revenue: 30, currency: 'CAD', paid: 'pending' },
      ],
      matched: 250,
      returned: 200,
      truncated: true,
    });
    expect(ans.headline).toContain('CA$30.00');
    expect(ans.summary).toContain('200 of 250');
  });
});
