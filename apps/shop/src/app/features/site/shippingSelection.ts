type Rate = {
  id: string;
  name: string;
  price: number;
  deliveryDays?: string | number;
  durationTerms?: string;
  carrierEstimate?: boolean;
};

// Use only shopper-visible terms. Carrier request IDs can change on every refresh.
export function shippingTerms(rates: Rate[], optionId: string): string | null {
  if (!optionId) return null;
  const matches = rates.filter(rate => (rate.id || rate.name) === optionId);
  if (matches.length !== 1) return null;
  const rate = matches[0];
  if (!Number.isFinite(rate.price) || rate.price < 0) return null;
  return JSON.stringify([optionId, rate.name, rate.price, String(rate.deliveryDays ?? ""),
    rate.durationTerms || "", Boolean(rate.carrierEstimate)]);
}
