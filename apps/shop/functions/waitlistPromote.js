/**
 * Atomically claims an offered waitlist slot so concurrent clicks never double-book.
 */
async function claimWaitlistSpot(db, { slotId, entryId, nowMs = Date.now() }) {
  const slotRef = db.collection("booking-slots").doc(slotId);
  const entryRef = db.collection("booking-waitlist").doc(entryId);

  return db.runTransaction(async (tx) => {
    const [slotSnap, entrySnap] = await Promise.all([tx.get(slotRef), tx.get(entryRef)]);
    if (!slotSnap.exists) throw new Error("This time slot is no longer available.");
    if (!entrySnap.exists) throw new Error("Waitlist entry not found.");

    const slot = slotSnap.data() || {};
    const entry = entrySnap.data() || {};

    if (slot.status !== "open") {
      throw new Error("This time slot has already been claimed.");
    }
    if (entry.status !== "offered" || entry.offeredSlotId !== slotId) {
      throw new Error("This waitlist offer is not active.");
    }
    const expMs = Date.parse(entry.claimExpiresAt || "");
    if (!Number.isFinite(expMs) || nowMs > expMs) {
      throw new Error("This waitlist offer has expired.");
    }

    const claimedAt = new Date(nowMs).toISOString();
    tx.update(slotRef, { status: "claimed", claimedByEntryId: entryId, claimedAt });
    tx.update(entryRef, { status: "claimed", claimedAt });
    return { claimed: true, slotId, entryId, claimedAt };
  });
}

module.exports = { claimWaitlistSpot };
