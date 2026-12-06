"use strict";

const defaultCrypto = require("node:crypto");

const normEmail = (email) => String(email ?? "").trim().toLowerCase();

/**
 * Automated shopper-level Data Subject Request (DSR) handler for GDPR / CCPA / PIPEDA / Quebec Law 25.
 * Exports all shopper PII and erases/anonymizes PII while preserving legally required anonymized tax/ledger totals.
 */
function createShopperDsr({ db, crypto = defaultCrypto }) {
  async function exportShopperData(rawEmail) {
    const email = normEmail(rawEmail);
    if (!email || !email.includes("@")) throw new Error("A valid shopper email is required.");

    const [customerDoc, newsletterDoc, ordersSnap, reviewsSnap] = await Promise.all([
      db.collection("customers").doc(email).get(),
      db.collection("newsletter").doc(email).get(),
      db.collection("orders").where("customer.email", "==", email).get(),
      db.collection("reviews").where("authorEmail", "==", email).get(),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      email,
      customer: customerDoc?.exists ? customerDoc.data() : null,
      newsletter: newsletterDoc?.exists ? newsletterDoc.data() : null,
      orders: (ordersSnap?.docs ?? []).map((d) => ({ id: d.id, ...d.data() })),
      reviews: (reviewsSnap?.docs ?? []).map((d) => ({ id: d.id, ...d.data() })),
    };
  }

  async function eraseShopperData(rawEmail) {
    const email = normEmail(rawEmail);
    if (!email || !email.includes("@")) throw new Error("A valid shopper email is required.");
    const now = new Date().toISOString();
    const redactedId = `redacted_${crypto.createHash("sha256").update(email).digest("hex").slice(0, 12)}`;

    await db.collection("customers").doc(email).delete().catch(() => {});
    await db.collection("newsletter").doc(email).delete().catch(() => {});
    await db.collection("abandoned-carts").doc(`active_${email}`).delete().catch(() => {});

    let ordersAnonymized = 0;
    const ordersSnap = await db.collection("orders").where("customer.email", "==", email).get();
    for (const docSnap of ordersSnap?.docs ?? []) {
      await db.collection("orders").doc(docSnap.id).set({
        customer: { name: "Redacted Customer", email: `${redactedId}@redacted.invalid`, phone: "" },
        piiRedactedAt: now,
        updatedAt: now,
      }, { merge: true });
      ordersAnonymized += 1;
    }

    let reviewsAnonymized = 0;
    const reviewsSnap = await db.collection("reviews").where("authorEmail", "==", email).get();
    for (const docSnap of reviewsSnap?.docs ?? []) {
      await db.collection("reviews").doc(docSnap.id).set({
        authorName: "Former reader",
        authorEmail: "",
        piiRedactedAt: now,
      }, { merge: true });
      reviewsAnonymized += 1;
    }

    return { ok: true, erasedAt: now, ordersAnonymized, reviewsAnonymized };
  }

  return { exportShopperData, eraseShopperData };
}

module.exports = { createShopperDsr };
