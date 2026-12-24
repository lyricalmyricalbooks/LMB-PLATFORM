# Everything in one place in the customer account (24 December 2026, better customer accounts, stage 4)

- **Server**: `functions/customerAccount.js`, three actions on `createStripeCheckoutSession`: `accountHome` (saved ids, addresses,
  gift cards, points, trade account, reviewed ids), `accountSaved` ({add, remove}), `accountAddresses` ({addresses}). All need a
  verified email. `customerLists/{uid}` holds saved ids and addresses and is server only (no rule = closed; checked in
  `firestore-rules-emulator.mjs`). It is in the privacy export and erased with the customer.
- The first address is copied to `customers/{uid}.defaultAddress` (with its name), which checkout and the admin read. The browser
  still writes name and phone there itself, merged, never the address.
- **Gift cards** show only when `recipientEmail` is theirs: never cards they bought for someone, and never empty, expired, test or
  switched-off ones. Checkout offers the next unused one (`coGiftCardYours`); the server still prices and debits it.
- **Points** follow `bookingSettings/main.loyalty`. A reward code already spent or past its day is left out.
- **Saved products** stay in the browser (`lib/wishlist.ts`). `lib/savedSync.ts` agrees them with the account: only this
  device's own changes are sent, so two devices never undo each other. It loads only where someone signed in before
  (`fm_wishlist_synced`), or from the account page and checkout. Signing out on purpose clears the list from the device.
- **Reviews**: `reviewAsk` picks the newest arrived product with no review. A review sent without an email leaves nothing on the
  server, so `lib/reviewed.ts` also remembers it here. The link opens the product at its form (`#write-a-review`).
- **What shows** follows `accountChoices` on `settings/website` (`shared/orderChanges.ts`); suggestions start off.
- Everything here is an extra: if it can't be read, the account's orders and checkout work as before.
- `AccountLoyaltyHub` (never given a balance, so it never showed one) and its words are gone.
- Studio's preview shows a made-up gift card, points and second address (`accountPreview.ts` `sampleHome`), and saves nothing.
