// Reject partial numbers, negative prices and missing amounts. Zero is a valid quote.
function carrierAmount(value) {
  if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim())) value = Number(value);
  return Number.isFinite(value) && value >= 0 ? value : NaN;
}

/**
 * A carrier quote's price in the shop's own currency (13 November 2026). A carrier answers in its own currency (a US
 * carrier in US dollars, Canada Post in Canadian), which is the shop's for nearly every quote. When it isn't: the
 * carrier's own figure in the other currency (`amount_local`) if that one is the shop's, else the day's rate
 * (`money.rates`: one unit of the shop's currency in cad / usd / eur, as checkout's rate reader gives them), else NaN,
 * and the callers leave that quote out rather than charge a number in the wrong currency. With no `money` (older
 * callers) or a quote that names no currency, the amount is taken as it is.
 */
function rateAmount(rate, money) {
  const amount = carrierAmount(rate?.amount);
  const shop = String(money?.currency || "").toUpperCase();
  const quoted = String(rate?.currency || "").toUpperCase();
  if (!shop || !quoted || quoted === shop) return Math.round(amount * 100) / 100;
  const local = carrierAmount(rate?.amount_local);
  if (String(rate?.currency_local || "").toUpperCase() === shop && Number.isFinite(local)) return Math.round(local * 100) / 100;
  const perShopUnit = Number(money?.rates?.[quoted.toLowerCase()]);
  return Number.isFinite(perShopUnit) && perShopUnit > 0 ? Math.round((amount / perShopUnit) * 100) / 100 : NaN;
}

/** Preserve the transit data belonging to this exact address/parcel/service quote. */
function checkoutRate(rate, money) {
  const price = rateAmount(rate, money);
  const rawDays = rate?.estimated_days;
  const days = (typeof rawDays === "number" || (typeof rawDays === "string" && rawDays.trim() !== ""))
    ? Number(rawDays) : NaN;
  return {
    name: `${rate?.provider || ""} ${rate?.servicelevel?.name || rate?.servicelevel?.token || "Shipping"}`.trim(),
    price,
    base: price,
    additional: 0,
    deliveryDays: Number.isFinite(days) && days >= 0 ? String(days) : null,
    durationTerms: typeof rate?.duration_terms === "string" ? rate.duration_terms.trim() : "",
    carrierEstimate: true,
  };
}
module.exports = { checkoutRate, rateAmount };
