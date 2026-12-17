// Booking forms accept an ungrouped dollar amount. Never strip a sign or a decimal separator.
export function bookingAmountMinor(input: string): number | null {
  const match = /^(\d+)?(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const cents = Number((match[1] || "0") + (match[2] || "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
