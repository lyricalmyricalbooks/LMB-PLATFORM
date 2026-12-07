import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  diagnoseDomainSetup,
  estimatePropagation,
  isProxyIp,
  planWwwPartner,
  sanitizeDomainInput,
  verifyRecordProgress,
} from "./diagnostics.js";

describe("domain setup diagnostics & helpers (D2, D3, D5, D6)", () => {
  it("cleans pasted URLs and catches common domain typos", () => {
    assert.equal(sanitizeDomainInput("https://Shop.MothPress.ca/books?x=1").cleaned, "shop.mothpress.ca");
    assert.equal(sanitizeDomainInput("mothpress,ca").suggestion, "mothpress.ca");
    assert.equal(sanitizeDomainInput("mothpress.con").suggestion, "mothpress.com");
    assert.equal(sanitizeDomainInput("mothpress.ogr").suggestion, "mothpress.org");
    assert.equal(sanitizeDomainInput("mothpress.ca").suggestion, null);
  });

  it("detects proxy IP traps, stale lines, CAA lockouts, and preserves email safety", () => {
    assert.equal(isProxyIp("104.21.10.5"), true);
    assert.equal(isProxyIp("199.36.158.100"), false);

    const diag = diagnoseDomainSetup({
      domain: "mothpress.ca",
      zone: "mothpress.ca",
      seller: "Cloudflare",
      observedTtlSeconds: 7200,
      desiredRecords: [
        { action: "add", host: "mothpress.ca", type: "A", value: "199.36.158.100" },
        { action: "remove", host: "mothpress.ca", type: "A", value: "104.21.10.5" },
      ],
      observedRecords: [
        { host: "mothpress.ca", type: "A", value: "104.21.10.5" },
        { host: "mothpress.ca", type: "MX", value: "aspmx.l.google.com" },
        { host: "mothpress.ca", type: "CAA", value: '0 issue "digicert.com"' },
      ],
    });

    assert.equal(diag.proxyTrap, true);
    assert.equal(diag.staleRecords.length, 1);
    assert.equal(diag.caaBlocked, true);
    assert.equal(diag.emailSafety.hasBusinessEmail, true);
    assert.equal(diag.blockers.length, 3);
    assert.equal(diag.propagation.bucket, "slow");
    assert.equal(diag.progress.items[0].status, "missing");
    assert.equal(diag.progress.items[1].status, "conflict");
  });

  it("verifies per-line progress, plans www companion, and estimates propagation", () => {
    const prog = verifyRecordProgress(
      [{ action: "add", host: "shop.mothpress.ca", type: "CNAME", value: "moth-press.web.app" }],
      [{ host: "shop.mothpress.ca", type: "CNAME", value: "moth-press.web.app." }],
    );
    assert.equal(prog.allMatched, true);
    assert.equal(prog.matchedCount, 1);

    assert.equal(planWwwPartner("mothpress.ca", []).partner, "www.mothpress.ca");
    assert.equal(planWwwPartner("www.mothpress.ca", ["mothpress.ca"]).partnerConnected, true);
    assert.equal(planWwwPartner("shop.mothpress.ca", []).partner, null);

    assert.equal(estimatePropagation(300).bucket, "fast");
    assert.equal(estimatePropagation(86400).bucket, "day");
  });
});
