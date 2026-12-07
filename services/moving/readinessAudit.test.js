import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { auditMigrationReadiness, verifyMigrationMedia } from "./readinessAudit.js";

describe("pre-import readiness & media safety verification (M5 & M6)", () => {
  it("flags missing, relative, insecure http, and placeholder images", () => {
    const res = verifyMigrationMedia([
      { handle: "ok", title: "Good Book", images: ["https://cdn.example.com/1.jpg"] },
      { handle: "no-img", title: "Missing", images: [] },
      { handle: "rel", title: "Relative", images: ["/img/cover.jpg"] },
      { handle: "http", title: "Insecure", images: ["http://cdn.example.com/2.jpg"] },
      { handle: "ph", title: "Placeholder", images: ["https://cdn.example.com/placeholder.png"] },
    ]);

    assert.equal(res.validCount, 1);
    assert.deepEqual(
      res.issues.map((i) => i.reason),
      ["missing-image", "relative-url", "insecure-http", "placeholder"],
    );
  });

  it("audits full migration readiness, duplicate codes, and gift-card liability", () => {
    const audit = auditMigrationReadiness({
      products: [
        { handle: "b1", title: "Book 1", priceCents: 2000, sku: "BK-1", images: ["https://cdn.example.com/1.jpg"], variants: [{ title: "PB" }] },
        { handle: "b2", title: "Book 2", priceCents: 0, sku: "BK-1", images: [], variants: [] },
      ],
      customers: [{ email: "a@example.com", acceptsMarketing: true }],
      giftCards: [{ balanceCents: 2500 }, { balanceCents: 1500 }],
      redirects: [{ from: "/products/b1", to: "/book/b1", status: 301 }],
    });

    assert.equal(audit.readyToImport, false);
    assert.deepEqual(audit.issues.missingPrice, ["Book 2"]);
    assert.deepEqual(audit.issues.duplicateCodes, ["BK-1"]);
    assert.equal(audit.counts.activeGiftCardLiabilityCents, 4000);
    assert.ok(audit.summaryLines.length >= 4);
  });
});
