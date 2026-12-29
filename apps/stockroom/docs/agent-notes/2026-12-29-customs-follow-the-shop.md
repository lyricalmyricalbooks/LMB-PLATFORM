# Customs words follow what the shop sells (29 December 2026)

- `src/lib/customs-defaults.js` is the only place a starting description or tariff code comes from. It follows `currentAnswer()` and matches
  the shop's `apps/shop/src/shared/kindDefaults.ts`; change both together. A books shop is exactly as before.
- "Other", "mixed" and services shops start with an empty code. Never fall back to 4901 for them: the live check, the Shippo form, a batch
  row and `buyCanadaPostLabel` ask for it instead.
- Every product used to be saved with 490199. In a shop with no books that saved code is ignored; in a mixed shop it stands, and a product
  with an ISBN counts as a book.
- The offline duty estimate says "Not known yet" for a US parcel of anything but print; only heading 4901 is duty-free.
