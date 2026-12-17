// Booking forms accept an ungrouped dollar amount. Never strip a sign or a decimal separator.
export function bookingAmountMinor(input: string): number | null {
  const match = /^(\d+)?(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const cents = Number((match[1] || "0") + (match[2] || "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

// Optional service fields use zero only for a blank entry or an explicit zero.
export function serviceAmountMinor(value: string, field: string): number {
  if (!value.trim()) return 0;
  const amount = bookingAmountMinor(value);
  if (amount === null) throw new Error(field + ": enter a non-negative amount with at most two decimal places (12.50 or 12,50).");
  return amount;
}
