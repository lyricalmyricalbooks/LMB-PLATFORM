// "Coming soon": a published book shoppers can see but not buy yet (Books › edit › Inventory ›
// Coming soon). It is never added to a bag and the server refuses it (functions/paymentGuards.js
// `purchaseProblem`, same `comingSoon === true` test). The product page shows a Coming soon button that
// opens the "email me" signup (stockAlerts); turning the switch off emails those shoppers
// (functions/index.js `onBookRestocked`). The optional Publication date is shown as "Coming <date>".
// Launch day (step 13): a launch time ends Coming soon by itself at that moment (shared/launchDay.ts).
// A pre-order sells before release; a coming-soon book doesn't sell at all, so it wins when both are on.

import { stillComingSoon } from "../../../shared/launchDay";

/** An example product (admin/exampleProducts.ts, `isExample: true`): shown so a new shop isn't empty, never sold.
 *  The server refuses it too (`purchaseProblem`). */
export function exampleProductOnly(book: any): boolean {
  return !!book && book.isExample === true;
}

/** Shown on the shop but never added to a bag: Coming soon books and example products. */
export function notForSale(book: any): boolean {
  return comingSoonActive(book) || exampleProductOnly(book);
}

/** Coming soon, until its launch time (if it has one) comes: shared/launchDay.ts, the server's own rule. */
export function comingSoonActive(book: any, now: number = Date.now()): boolean {
  return stillComingSoon(book, now);
}
