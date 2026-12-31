# What a mixed bag is offered for delivery (Dec 31, 2026)

- `shared/shippingEngine.ts`: a group that goes free (free over an amount) never leads, so it can't make the rest dearer.
- A "Free delivery" way that ends up with a price, because something else in the bag still pays, is offered under the name of the way
  that pays, at the lower of the two prices. A lower price brings its own days with it: the cheap way is the slow one. Two free ways with only a packing fee on top both stay: dropping both left nothing to pick.
- Weight limits compare the whole parcel in whole grams. Never round one item's weight: ten half pounds are 2267.96 g, not 2270.
- Settings › Shipping (new pages): `amount()` is NaN for words and minus amounts, and `wrongWith` stops Save on them. An empty or
  unreadable price must never save as 0, which is free.
