# Buying labels and valuing postage (28 December 2026)

- A label purchase whose answer never arrived is **unknown, not failed**. `src/lib/carriers/pending-purchases.js` remembers it
  on the device; the next purchase for that parcel looks it up in Shippo's transactions list first (`settleEarlierShippoPurchase`).
  Canada Post has no such lookup, so the owner is warned before buying again. Never add a retry around a purchase.
- A label that was bought while the books could not be saved (`saveTaxCenter()` answers `false`) stays in that same list, so a
  reload cannot make it look unbought; voiding it takes it out (`forgetBoughtLabel`). `'kept'` counts as saved.
- A price belongs to the parcel it was quoted for (`shippoQuoteKey`, `canadaPostQuoteKey`: address, size, weight, order).
  Buying compares the key again after every question the owner answers, and an answer to an older quote is dropped.
- Never fill a missing weight, size, postal code or company name with a stand-in.
- Rates in different currencies are compared through `comparableRatePrice`; customs forms are always in CAD.
- Every postage cost is valued by `valueInShopMoney` (saves `baseCurrency`, never 1 for 1). Read one with `postageWorth` and
  delivery money with `deliveryPaid`, not `baseAmount || amount`. Both follow the rules in `lib/sale-fx.js`.
- A Canada Post label for a parcel leaving Canada needs the customer's own phone number (29 December 2026). `assessLiveShippingReadiness`
  blocks it and `buyCanadaPostLabel` refuses it; the stand-in number is for practice labels only. The price card draws again as the
  number is typed (`refreshCanadaPostBuying`).
