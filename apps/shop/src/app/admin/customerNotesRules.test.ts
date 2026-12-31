import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const rules = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");
const block = (name: string) => {
  const start = rules.indexOf(`match /${name}/`);
  return start < 0 ? "" : rules.slice(start, rules.indexOf("\n      match /", start + 1));
};

describe("admin-only customer data rules", () => {
  it("customerNotes are admin-only with a bounded shape", () => {
    const b = block("customerNotes");
    expect(b).toMatch(/allow read: if isAdminReader\(\);/);
    expect(b).toMatch(/allow delete: if isAdmin\(\);/);
    expect(b).toMatch(/allow create, update: if isAdmin\(\)/);
    expect(b).toMatch(/hasOnly\(\["email", "note", "tags", "updatedAt", "name", "place", "phone"\]\)/);
    expect(b).toMatch(/get\("phone", ""\)\.size\(\) <= 40/);
    expect(b).not.toMatch(/if true/);
  });
  it("visit notes and photos are the team's only: no read-only visit, bounded shape (Services plan 2)", () => {
    const b = block("clientVisits");
    expect(b).toMatch(/allow read, delete: if isAdmin\(\);/);
    expect(b).not.toMatch(/isAdminReader|isBookkeeper|if true/);
    expect(b).toMatch(/hasOnly\(\["client", "email", "day", "note", "photos", "createdAt", "updatedAt"\]\)/);
    expect(b).toMatch(/note\.size\(\) <= 4000/);
    expect(b).toMatch(/photos\.size\(\) <= 8/);
    const storage = readFileSync(new URL("../../../storage.rules", import.meta.url), "utf8");
    const photos = storage.slice(storage.indexOf("match /client-photos/"), storage.indexOf("match /digital-assets/"));
    expect(photos).toMatch(/allow read, delete: if isAdmin\(\);/);
    expect(photos).toMatch(/contentType\.matches\("image\/\.\*"\)/);
    expect(photos).not.toMatch(/if true/);
  });
  it("the first-week checklist is admin-only with a bounded shape (plan 3.3)", () => {
    const b = block("firstWeek");
    expect(b).toMatch(/allow read: if isAdminReader\(\);/);
    expect(b).toMatch(/hasOnly\(\["sellingToday", "publishes", "sells", "sellsProducts", "sellsMakers", "leadSide", "otherSells", "otherService", "typeChange", "offer", "ways", "alsoSells", "productGroups", "country", "plan", "done", "hiddenAt", "welcome", "progress", "details", "bring", "google", "payments", "shipping", "finalCheck", "createdAt", "updatedAt"\]\)/);
    expect(b).toMatch(/"details" in request\.resource\.data/);
  expect(b).toMatch(/"bring" in request\.resource\.data/);
  expect(b).toMatch(/"shipping" in request\.resource\.data/);
  expect(b).toMatch(/"finalCheck" in request\.resource\.data/);
  expect(b).toMatch(/"google" in request\.resource\.data/);
  expect(b).toMatch(/shipping\.keys\(\)\.hasOnly\(\["at", "starter", "skipped"\]\)/);
  expect(b).toMatch(/"payments" in request\.resource\.data/);
  expect(b).toMatch(/payments\.keys\(\)\.hasOnly\(\["at", "ready", "skipped"\]\)/);
  expect(b).toMatch(/bring\.keys\(\)\.hasOnly\(\["at", "from", "skipped"\]\)/);
    // The sign-up answers are the platform's: the admin can add ticks, the welcome and progress, never change them.
    expect(b).toMatch(/request\.resource\.data\.get\("sellingToday", null\) == resource\.data\.get\("sellingToday", null\)/);
    expect(b).not.toMatch(/if true/);
    expect(b).not.toMatch(/delete/);
    // The file kept in setup (code plan 18.9): the platform writes its pieces, the admin only reads them.
    expect(b).toMatch(/match \/parts\/\{part\} \{\s*allow read: if isAdminReader\(\);\s*allow write: if false;/);
  });
  it("marketing opt-outs are readable by the admin and never writable from a browser", () => {
    const b = block("marketing-optout");
    expect(b).toMatch(/allow read: if isAdminReader\(\);/);
    expect(b).toMatch(/allow write: if false;/);
  });
  it("stockists (trade accounts) are readable by the admin and writable only by the admin", () => {
    for (const name of ["stockists", "tradeRules"]) {
      const b = block(name);
      expect(b).toMatch(/allow read: if isAdminReader\(\);/);
      expect(b).toMatch(/allow write: if isAdmin\(\);/);
      expect(b).not.toMatch(/if true/);
    }
  });
});
