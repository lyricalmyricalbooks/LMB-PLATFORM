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
    const list = (await db.collection(folder).doc(id).get()).data();
    if (!takenDownOf(after.id, list)) return false;
    await after.ref.update({ status: "archived", updatedAt: now().toISOString() });
    return true;
  };
}
module.exports = { createKeepDown };
