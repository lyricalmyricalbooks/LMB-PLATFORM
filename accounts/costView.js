// Amounts come formatted by the billing service, including the payer's currency.
export function alertAmount(value) {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= 1000000 ? cents : null;
}
export function costSummary(costs) {
  if (!costs?.estimate) return null;
  const { estimate, measured, monthWords, currency } = costs;
  const amount = measured && !estimate.freeTrial ? estimate.beforeTax?.text : null;
  return {
    amount: estimate.freeTrial ? "Trial" : amount || "Pending",
    label: monthWords + " · " + currency,
    explanation: estimate.freeTrial ? "The trial covers this month. Regular pricing is shown for reference."
      : !amount ? "Usage is not available yet. The estimate will appear when measurement is ready."
      : "Estimated plan and usage before tax. Other charges may apply. See invoices for final amounts.",
  };
}
