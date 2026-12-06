const crypto = require("node:crypto");

const COLLECTION = "store-credit";

function emailDocId(email) {
  const norm = String(email || "").trim().toLowerCase();
  if (!norm || !norm.includes("@")) throw new Error("Valid customer email is required.");
  return crypto.createHash("sha256").update(norm).digest("hex");
}

async function getStoreCreditBalance(db, email) {
  const id = emailDocId(email);
  const snap = await db.collection(COLLECTION).doc(id).get();
  if (!snap.exists) return { balanceCents: 0, updatedAt: null, entries: [] };
  const data = snap.data() || {};
  return {
    balanceCents: Math.max(0, Math.round(Number(data.balanceCents) || 0)),
    updatedAt: data.updatedAt || null,
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

/**
 * Atomically adjusts a customer's store credit balance with idempotency on `refId`.
 * Prevents negative balances (overdrafts) and duplicates.
 */
async function adjustStoreCredit(db, { email, deltaCents, refId, reason = "", now = () => new Date().toISOString() }) {
  const id = emailDocId(email);
  const delta = Math.round(Number(deltaCents) || 0);
  const refKey = String(refId || "").trim();
  if (!refKey) throw new Error("Idempotency refId is required.");
  if (delta === 0) throw new Error("Credit adjustment must be non-zero.");

  const docRef = db.collection(COLLECTION).doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() || {} : {};
    const entries = Array.isArray(data.entries) ? data.entries : [];
    const current = Math.max(0, Math.round(Number(data.balanceCents) || 0));

    const existing = entries.find((e) => e && e.refId === refKey);
    if (existing) {
      return { applied: false, duplicate: true, balanceCents: current, entry: existing };
    }

    const nextBalance = current + delta;
    if (nextBalance < 0) {
      throw new Error("Insufficient store credit balance.");
    }

    const at = typeof now === "function" ? now() : String(now);
    const entry = { refId: refKey, deltaCents: delta, reason: String(reason || "").slice(0, 200), at };
    const nextEntries = [...entries.slice(-49), entry];
    tx.set(docRef, {
      email: String(email).trim().toLowerCase(),
      balanceCents: nextBalance,
      updatedAt: at,
      entries: nextEntries,
    });
    return { applied: true, duplicate: false, balanceCents: nextBalance, entry };
  });
}

module.exports = { getStoreCreditBalance, adjustStoreCredit, emailDocId };
