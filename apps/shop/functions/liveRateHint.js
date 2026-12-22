// The countries where checkout shows live carrier prices, kept on the public website settings (`liveRateCountries`), so a
// product page never tells Google a delivery price there that checkout won't charge (src/app/lib/bookSeo.ts
// shippingDetailsList). Only the server writes it. Best effort: it never fails the change the owner made.
function liveRateCountries(config) {
  if (config?.dynamicRatesEnabled !== true || !Array.isArray(config.dynamicRateCountries)) return [];
  return [...new Set(config.dynamicRateCountries.filter(c => typeof c === "string" && /^[A-Z]{2}$/.test(c)))].sort();
}

async function tellWebsiteLiveRates(db, config) {
  try {
    const ref = db.collection("settings").doc("website");
    const snap = await ref.get();
    const had = snap.exists ? snap.data()?.liveRateCountries : undefined;
    const next = liveRateCountries(config);
    if (JSON.stringify(Array.isArray(had) ? had : []) !== JSON.stringify(next)) await ref.set({ liveRateCountries: next }, { merge: true });
  } catch (err) {
    console.warn("shippo: the website's live price list wasn't updated:", err?.message || err);
  }
}

module.exports = { liveRateCountries, tellWebsiteLiveRates };
