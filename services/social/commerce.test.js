import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  attributeAffiliateSale,
  buildDropLink,
  buildSocialCatalogRows,
  createAffiliateProfile,
  summarizeAffiliatePayouts,
} from "./commerce.js";

describe("social commerce & creator affiliates (BB 13.5)", () => {
  it("builds channel catalog rows for Instagram, TikTok, and Pinterest while skipping drafts", () => {
    const products = [
      { id: "b1", slug: "winter-poems", title: "Winter Poems", price: 24, stock: 5, imageUrl: "https://cdn.example.com/1.jpg" },
      { id: "b2", slug: "sold-zine", title: "Sold Zine", price: 12, stock: 0, imageUrl: "https://cdn.example.com/2.jpg" },
      { id: "b3", slug: "draft-book", title: "Draft Book", price: 30, status: "draft", imageUrl: "https://cdn.example.com/3.jpg" },
    ];

    for (const channel of ["instagram", "tiktok", "pinterest"]) {
      const res = buildSocialCatalogRows(products, { channel, shopUrl: "https://mothpress.ca", currency: "CAD" });
      assert.equal(res.rows.length, 2);
      assert.equal(res.rows[0].availability, "in stock");
      assert.equal(res.rows[1].availability, "out of stock");
      assert.equal(res.skipped.length, 1);
      assert.equal(res.skipped[0].reason, "draft");
    }
  });

  it("creates direct checkout Drop Links with UTM tracking and QR payload", () => {
    const drop = buildDropLink({
      shopUrl: "https://mothpress.ca",
      slug: "winter-poems",
      variantId: "signed",
      qty: 2,
      channel: "instagram",
      campaign: "launch-day",
    });
    assert.ok(drop.url.startsWith("https://mothpress.ca/checkout?"));
    assert.ok(drop.url.includes("add=winter-poems"));
    assert.ok(drop.url.includes("variant=signed"));
    assert.ok(drop.url.includes("utm_source=instagram"));
    assert.equal(drop.qrPayload, drop.url);
  });

  it("attributes affiliate sales, blocks self-referrals, nets refunds, and summarizes payouts", () => {
    const affiliate = createAffiliateProfile({
      creatorId: "author_1",
      name: "Nadia Chen",
      email: "nadia@example.com",
      ratePercent: 15,
    });

    assert.throws(() =>
      attributeAffiliateSale({
        orderId: "ord_self",
        subtotalCents: 4000,
        buyerEmail: "NADIA@example.com",
        affiliate,
      }),
    );

    const s1 = attributeAffiliateSale({
      orderId: "ord_1",
      subtotalCents: 4000,
      refundedCents: 1000,
      buyerEmail: "reader@example.com",
      affiliate,
    });
    assert.equal(s1.netSubtotalCents, 3000);
    assert.equal(s1.commissionCents, 450);

    const summary = summarizeAffiliatePayouts([s1]);
    assert.deepEqual(summary, [
      { creatorId: "author_1", orders: 1, netSalesCents: 3000, commissionCents: 450 },
    ]);
  });
});
