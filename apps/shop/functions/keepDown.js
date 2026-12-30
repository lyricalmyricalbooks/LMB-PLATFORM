// A product Colophon took down stays off sale (platform/takenDown; rules in shared/takenDown). The browser is refused by
// firestore.rules; this holds every server path that writes a product (rules, imports, app requests, a restore): one
// that went on sale is archived again within a moment. Reads the list only when a product goes on sale.
"use strict";
const { TAKEN_DOWN_DOC, goesOnSale, takenDownOf } = require("./shared/takenDown");

function createKeepDown({ db, now = () => new Date() }) {
  const [folder, id] = TAKEN_DOWN_DOC.split("/");
  /** True when it was archived again. `after` is the product's snapshot. */
  return async function keepDown(before, after) {
    if (!goesOnSale(before, after.data())) return false;
    const held = db.collection(folder).doc(id);
    if (!takenDownOf(after.id, (await held.get()).data())) return false;
    // Read again together with the write: Colophon may put it back while this runs, and then it stays on sale.
    return db.runTransaction(async (tx) => {
      const [list, book] = [await tx.get(held), await tx.get(after.ref)];
      if (!book.exists || !takenDownOf(after.id, list.data()) || !goesOnSale(null, book.data())) return false;
      tx.update(after.ref, { status: "archived", updatedAt: now().toISOString() });
      return true;
    });
  };
}
module.exports = { createKeepDown };
