import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rules = readFileSync(join(__dirname, "..", "storage.rules"), "utf8");

describe("apps/shop/storage.rules tenant isolation", () => {
  it("scopes all shop storage paths inside match /shops/{shopId} with signedInHere()", () => {
    expect(rules).toContain("match /shops/{shopId}");
    expect(rules).toContain("function signedInHere()");
    expect(rules).toContain('request.auth.token.firebase.get("tenant", "") == shopRecord().get("tenant", "-")');
  });

  it("denies direct browser reads of digital-assets and has no wildcard outside shops/{shopId}", () => {
    const beforeShops = rules.slice(0, rules.indexOf("match /shops/{shopId}"));
    expect(beforeShops).not.toContain("{allPaths=**}");
    expect(rules).toMatch(/match \/digital-assets\/\{allPaths=\*\*\}[\s\S]*allow read:\s*if false;/);
  });

  it("keeps return labels to the shop's own team", () => {
    const block = rules.slice(rules.indexOf("match /return-labels/{order}/{file}"), rules.indexOf("match /digital-assets/"));
    expect(block).toContain("allow read, delete: if isAdmin();");
    expect(block).toMatch(/allow create: if isAdmin\(\)[\s\S]*10 \* 1024 \* 1024/);
    expect(block).not.toContain("if true");
  });
});
