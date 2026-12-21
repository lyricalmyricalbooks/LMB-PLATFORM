// The payment guard saves each side independently. Never infer a missing charge from the order total.
export function paymentEvidence(order: any, fr: boolean) {
  const mismatch = order.paymentMismatch;
  const rows: string[] = [];
  function add(label: string, minor: unknown, code: unknown) {
    if (typeof minor !== "number" || !Number.isSafeInteger(minor) || typeof code !== "string" || !/^[a-z]{3}$/i.test(code)) return;
    const currency = code.toUpperCase();
    if (!["CAD", "USD"].includes(currency)) return;
    const amount = new Intl.NumberFormat(fr ? "fr-CA" : "en-CA", { style: "currency", currency, currencyDisplay: "code" });
    rows.push(label + " " + amount.format(minor / 100));
  }
  if (mismatch && !mismatch.resolvedAt && order.paymentStatus !== "paid") {
    add(fr ? "Prévu" : "Expected", mismatch.expected?.minor, mismatch.expected?.currency);
    add(fr ? "Reçu" : "Received", mismatch.paid?.minor, mismatch.paid?.currency);
  }
  if (Array.isArray(order.duplicatePayments)) {
    for (const item of order.duplicatePayments) {
      if (item && !item.resolvedAt && !item.refundedAt) add(fr ? "Paiement supplémentaire" : "Extra payment", item.amountMinor, item.currency);
    }
  }
  return rows.join(" · ");
}
