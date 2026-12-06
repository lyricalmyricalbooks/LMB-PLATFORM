const { shopDate, releaseDateOf } = require("./shared/preorder");

/**
 * Automatically flips pre-order books to standard in-stock listings once their
 * `publishDate` has arrived in the shop's calendar. Idempotent and batched.
 */
async function flipReleasedPreorders(db, now = new Date()) {
  const today = shopDate(now);
  const snap = await db.collection("books").where("preorder", "==", true).get();
  if (snap.empty) return { flippedIds: [], checkedCount: 0 };

  const toFlip = [];
  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const pubDate = releaseDateOf(data);
    if (pubDate && pubDate <= today) {
      toFlip.push(doc);
    }
  }

  for (let i = 0; i < toFlip.length; i += 300) {
    const chunk = toFlip.slice(i, i + 300);
    const batch = db.batch();
    for (const doc of chunk) {
      batch.update(doc.ref, { preorder: false, releasedAt: today });
    }
    await batch.commit();
  }

  return { flippedIds: toFlip.map((d) => d.id), checkedCount: snap.size };
}

module.exports = { flipReleasedPreorders };
