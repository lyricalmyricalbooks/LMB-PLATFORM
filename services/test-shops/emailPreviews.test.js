import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildTestShopEmailPreviews } from "./emailPreviews.js";

const { banned: BANNED } = JSON.parse(readFileSync(new URL("../../plain-words/banned.json", import.meta.url), "utf8"));

test("buildTestShopEmailPreviews renders 6 plain-English lifecycle emails in the shop currency", () => {
  const previews = buildTestShopEmailPreviews(
    { shopId: "test-press-us", pressName: "Test Press US", ownerEmail: "owner@example.com", testShop: true, currency: "USD", freeAddress: "test-press-us.shops.example", domains: [{ name: "test-press-us.shops.example", free: true }] },
    { now: new Date("2026-12-06T12:00:00Z") },
  );
  assert.equal(previews.length, 6);
  for (const email of previews) {
    assert.ok(email.subject.includes("Test Press US"));
    assert.ok(email.ctaUrl.includes("/admin"));
    const allText = [email.subject, email.previewText, ...email.bodyLines, email.ctaLabel].join(" ");
    for (const entry of BANNED) {
      const term = typeof entry === "string" ? entry : entry.word;
      if (!term) continue;
      assert.equal(new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(allText), false, `banned word "${term}" in ${email.id}`);
    }
  }
  assert.match(previews.find((e) => e.id === "monthly-invoice").previewText, /US\$/);
});

test("buildTestShopEmailPreviews refuses non-test shops", () => {
  assert.throws(() => buildTestShopEmailPreviews({ shopId: "moth-press", testShop: false }));
});
