// Both apps export the same valued rows. Settlement cash is shown separately
// from accrued royalty credits, so a payment never becomes a second expense.
import { financialPeriod } from './financial-period.js';
import { dayLineRows, inPersonDailyLines, inPersonTaxOf, isInPersonSale } from './bookkeeping-days.js';
import { csvCell as esc, csvRow } from './csv.js';
import { payoutNetted } from './earnings.js';
import { fileStem } from './shop-profile.js';

export function taxSeasonFile(input, year, { pressName, today }, base) {
  const fin = financialPeriod(input, year, base);
  const titles = new Map(fin.bookStats.map(b => [b.id, b.title]));
  const waiting = fin.expenses.filter(e => e.hasRateError).length;
  const lines = [`${pressName} Tax Season Export`, `Generated on: ${today}`, `Tax Year: ${year === 'all' ? 'All Time' : year}`, '',
    '--- REVENUE BY BOOK ---', 'Book Title,Gross Revenue,Net Revenue (after expenses & royalty),Total Units Sold'];
  for (const b of fin.bookStats) {
    lines.push(`${esc(b.title)},${b.revenue.toFixed(2)},${(b.revenue - b.expenses - b.shares).toFixed(2)},${b.units}`);
  }
  if (fin.shipping) lines.push(`"Shipping customers paid",${fin.shipping.toFixed(2)},${fin.shipping.toFixed(2)},0`);
  const tax = inPersonTaxOf(input.taxCenter?.settings?.inPersonTax);
  const sales = fin.rows.filter(r => r.sourceType === 'sale' && isInPersonSale(r.record))
    // The shop knows each item's own rate (books at 5% beside mugs at 13%); this app has the one setting.
    .map(r => ({ date: r.date, amount: r.baseAmount, ...(input.saleTax ? { tax: input.saleTax(r) } : {}) }));
  lines.push('', "--- FAIR & IN-PERSON SALES BY DAY (same lines as the shop's bookkeeping file) ---",
    tax || input.saleTaxWords ? esc(`Tax: ${input.saleTaxWords || `${tax.name} at ${tax.rate}%`}, ${(input.saleTaxIncluded ?? tax?.included) ? 'included in the prices' : 'added on top of the prices'}.`)
      : esc('No tax on in-person sales set. All sales are shown before tax.'));
  for (const row of dayLineRows(inPersonDailyLines(sales, { tax, currency: base }))) lines.push(csvRow(row));

  lines.push('', '--- ALL EXPENSES & PAYOUTS ---', `Date,Book/Entity,Category,Description,Amount (${base}),Receipt Link`);
  const transfers = [];
  for (const row of fin.rows) {
    const e = row.record;
    const title = esc(titles.get(row.sourceId) || 'Publisher (General)');
    if (row.sourceType === 'bookExpense' || row.sourceType === 'businessExpense') {
      lines.push(`${row.date},${title},${esc(e.cat)},${esc(e.desc)},${row.baseAmount.toFixed(2)},${esc(e.receipt)}`);
    } else if (row.sourceType === 'artistPayout') {
      const netted = payoutNetted(e);
      const desc = e.settlement ? 'Royalty credit including earnings retained from held sales. See settlement cash below.'
        : [e.method || 'Payment to artist', netted > 0.005 ? `plus ${netted.toFixed(2)} ${row.origCurrency} netted against money owed` : ''].filter(Boolean).join(' — ');
      lines.push(`${row.date},${title},${esc(e.settlement ? 'Earnings settled' : 'Artist Payout')},${esc(desc)},${row.baseAmount.toFixed(2)},""`);
      const b = e.settlement?.balance;
      if (b) transfers.push([row.date, title, esc(e.settlement.cur), b.heldGross, b.heldShare, b.royaltiesOwed,
        b.expensesOwed || 0, b.otherDebt, b.overpaid, b.direction === 'to-publisher' ? b.amount : 0,
        b.direction === 'to-artist' ? b.amount : 0, esc(e.method || '')].join(','));
    }
  }
  lines.push('', '--- AUTHOR SETTLEMENT CASH (NOT ADDITIONAL SALES OR EXPENSES) ---',
    'Date,Book,Currency,Money Held,Author Cut Kept,Remaining Earnings,Expenses Repaid,Other Debt Repaid,Overpayment Recovered,Cash Received,Cash Sent,Method');
  for (const transfer of transfers) lines.push(transfer);
  if (fin.unconverted.length) {
    lines.push('', '--- ⚠ FX RATE WARNINGS ---', esc(`Amounts without a ${base} rate are excluded. Refresh rates and export again.`), 'Book Title,Currency,Rate Used');
    for (const w of fin.unconverted) lines.push(`${esc(w.title)},${esc(w.cur)},Missing`);
  }
  if (waiting) lines.push('', '--- ⚠ EXPENSES WAITING FOR AN EXCHANGE RATE ---',
    esc(`${waiting} expense${waiting === 1 ? ' is' : 's are'} still waiting for an exchange rate. Totals are incomplete. Refresh rates and export again.`));
  return { text: '\uFEFF' + lines.join('\n') + '\n',
    name: `${fileStem({}, { name: pressName })}_Tax_Season_${year === 'all' ? 'AllTime' : year}_Export.csv`,
    waiting, unconverted: fin.unconverted };
}
