import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("dependency hygiene", () => {
  it("pins Node 22 and forbids wildcard or dev-only dependencies in functions/package.json", () => {
    const fnPkg = JSON.parse(readFileSync(join(__dirname, "package.json"), "utf8"));
    expect(fnPkg.engines?.node).toBe("22");
    const deps = fnPkg.dependencies || {};
    for (const [name, ver] of Object.entries(deps)) {
      expect(String(ver), `wildcard version on ${name}`).not.toMatch(/^(\*|latest)$/i);
    }
    const forbiddenDevInProd = ["vitest", "playwright", "oxlint", "typescript", "jsdom"];
    for (const bad of forbiddenDevInProd) {
      expect(deps[bad], `dev package ${bad} in functions/package.json`).toBeUndefined();
    }
  });

  it("forbids wildcard versions in apps/shop/package.json", () => {
    const appPkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));
    for (const group of [appPkg.dependencies || {}, appPkg.devDependencies || {}]) {
      for (const [name, ver] of Object.entries(group)) {
        expect(String(ver), `wildcard version on ${name}`).not.toMatch(/^(\*|latest)$/i);
      }
    }
  });
});
