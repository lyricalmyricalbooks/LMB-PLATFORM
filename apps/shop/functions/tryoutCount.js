// "Try it first" in the designer: a paid order says which of the two looks its shopper saw, as `tryout: "<id>:A|B"` inside
// `acquisition` (src/app/features/site/tryout.ts). Counted once the payment is settled, never before, and never able to
// stop or change a payment: a test that is gone or can't be written is skipped.
const { cleanAcquisition } = require("./acquisition");

/** { id, side } or null. The id is one of the designer's own (adminApi.tryouts), so nothing else can be written to. */
function tryoutOf(order) {
  const m = /^([A-Za-z0-9_-]{8,40}):([AB])$/.exec(cleanAcquisition(order?.acquisition)?.tryout || "");
  return m ? { id: m[1], side: m[2] } : null;
}

async function countTryoutBuyer(db, order, increment) {
  const seen = tryoutOf(order);
  if (!seen) return false;
  try {
    await db.collection("designTests").doc(seen.id).update({ [`bought${seen.side}`]: increment(1) });
    return true;
  } catch (err) {
    console.warn("tryout: buyer not counted:", err.message);
    return false;
  }
}

module.exports = { tryoutOf, countTryoutBuyer };
