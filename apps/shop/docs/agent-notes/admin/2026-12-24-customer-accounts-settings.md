# Settings › Customer accounts (24 December 2026)

Stage 5 of better customer accounts (plan https://claude.ai/artifact/JBmzMRNNwTewQUMjnBoXob).

- `CustomerAccounts.tsx` at `#settings/accounts`. What customers can do and see is `settings/website.accountChoices` (`src/shared/orderChanges.ts` `ACCOUNT_CHOICES`), written only by `adminApi.saveCustomerAccounts`; `updateSettings` strips it so an older form never puts one back.
- The open/closed switch is the designer's own `customerAccounts` value, not a second one. Saving writes it live and into the designer's working copy, and into the `storefront` override only where a design has one.
- Every choice is enforced twice: the page hides it, and the server refuses it (`functions/orderAddress.js`, `customerRequests.js` for cancelling, `paymentLinks.js handleCustomerAddOn` for adding). Turning off "Add something" also hides the thank-you page's offer, because that uses the same call. The owner's own payment links are not affected.
- Returns stay in Settings › Shipping › Returns; the page only shows how long they are open and links there.
- "148 of 612" counts people who bought from the website (`buildCustomers`), so its number doesn't move with fairs or bookings.
- Customers › Filter › Has an account (`#customers?has=account`). It can't be saved in a group: newsletters work groups out on the server, which doesn't know who has an account.
- Control room: a shop's What it uses has a Customer accounts line (open or closed, how many, what is off, sign-in codes sent and failed in 30 days), and Product tools in use counts shops whose customers have accounts. Counts only, never an address.
- **Hidden way in**: `accountLinkShown` (`features/site/customerAccounts.ts`) reads the design's `hideHeaderAccount` (storefront copy first,
  like the header). When it is hidden the page says so and links to the designer. Test Goods and the homeware website hide it.
