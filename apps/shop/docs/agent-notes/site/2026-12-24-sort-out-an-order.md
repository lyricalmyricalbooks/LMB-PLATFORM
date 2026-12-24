# Sorting out an order (24 December 2026, better customer accounts, stage 3)

A signed-in customer's order page (`account/AccountOrders.tsx` `OrderView`) and the tracking page (`OrderRequests.tsx`) open
the same side panels, `account/OrderPanels.tsx` inside `account/SidePanel.tsx` (also the sign-in panel's frame).

- **Asking, not doing.** A return or cancellation is a request (`orderRequest`); the shop decides in Orders. Only the address
  change (`orderAddress`, `functions/orderAddress.js`) takes effect at once.
- **What may be asked** is worked out in `orderRequestRules.ts` for the page and decided again on the server
  (`functions/customerRequests.js`, `src/shared/returnRequests.ts`). Reasons and wishes: `src/shared/orderChanges.ts`.
- **Changing the address** needs a verified sign-in with the order's own email. The tracking link is not enough, because it is
  forwarded. It works until packing starts, and province, country and (for the shop's own delivery round) postal code stay:
  shipping and tax were charged for them. The saved address loses its "verified" mark.
- **Button amount:** "Ask to return, $40" shows only when no discount or gift card paid part of the order, since the refund is
  worked out by the server.
- **Receipt** (`functions/orderPapers.js` `orderReceipt`) is a PDF made when asked for; nothing is stored. pdf-lib loads only then.
- **Return label:** the owner's file sits in `return-labels/<order>/` (team only in `storage.rules`). A customer gets it from
  `returnLabel` through the server, never by link; the order they read carries only `label.addedAt`. Replacing or removing a
  label deletes the old file, and a privacy erase deletes it too.
- `settings/website.accountChoices` (`accountChoices()`) turns the address change off. Its switch comes with the owner's
  Customer accounts page.
- After an ask is sent, focus moves to `[data-asked]`, because the button that opened the panel is gone.
- See the owner's side on made-up data: `/admin-fixture.html?return=asked&page=orders/o3` (or `return=approved`).
