// The setup record (code plan 18.2): the press may change only its setup answers, never its status or owner, and a record
// not seen for 60 days is marked for removal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { shopZoneChoices } from "./form.js";
import { MAX_DESIGN_BYTES, advanceStatus, newPressRecord, setupChange, setupExpired } from "./pressRecord.js";

const NOW = new Date("2026-11-02T12:00:00Z");
const record = () => newPressRecord({ pressId: "moth-press", ownerUid: "uid-ada", email: "Owner@Example.com", now: NOW });

test("sign-up makes one record in setup, owned by the verified email", () => {
  const r = record();
  assert.equal(r.status, "setup");
  assert.equal(r.ownerUid, "uid-ada");
  assert.equal(r.ownerEmail, "owner@example.com");
  assert.equal(r.createdAt, NOW.toISOString());
});

test("a press id must be short and plain", () => {
  assert.throws(() => newPressRecord({ pressId: "Bad Id!", ownerUid: "u", email: "a@b.co", now: NOW }));
});

test("setup answers change while in setup", () => {
  const result = setupChange(record(), { pressName: "  Moth Press ", sells: "Zines", country: "CA" });
  assert.deepEqual(result, { ok: true, fields: { pressName: "Moth Press", sells: "Zines", country: "CA" } });
});

test("a press cannot set its status, owner, import file or timestamps", () => {
  for (const key of ["status", "ownerUid", "ownerEmail", "lastSeenAt", "createdAt", "stagedImportPath", "pressId"]) {
    assert.equal(setupChange(record(), { [key]: "x" }).ok, false, key);
  }
});

test("over-long answers are refused in plain words", () => {
  const result = setupChange(record(), { pressName: "x".repeat(121) });
  assert.equal(result.ok, false);
  assert.match(result.message, /too long/);
});

test("nothing changes once the press is opening", () => {
  const opening = { ...record(), status: "opening" };
  assert.equal(setupChange(opening, { pressName: "New" }).ok, false);
});

test("status moves only one step at a time, by the platform", () => {
  assert.deepEqual(advanceStatus(record(), "opening"), { ok: true, status: "opening" });
  assert.equal(advanceStatus(record(), "open").ok, false);
  assert.equal(advanceStatus({ ...record(), status: "open" }, "setup").ok, false);
});

test("a setup record unseen for 60 days is due for removal, a recent one is not", () => {
  const r = record();
  assert.equal(setupExpired(r, new Date("2026-12-30T12:00:00Z")), false);
  assert.equal(setupExpired(r, new Date("2027-01-02T12:00:00Z")), true);
  assert.equal(setupExpired({ ...r, status: "opening" }, new Date("2027-06-01T00:00:00Z")), false);
});

test("a setup record whose last visit can't be read counts as unseen, so it can't stay forever", () => {
  for (const lastSeenAt of ["not a date", "", null, undefined]) {
    assert.equal(setupExpired({ ...record(), lastSeenAt }, new Date("2026-11-03T00:00:00Z")), true, String(lastSeenAt));
  }
});

// The rules file is checked by its text here; the Firestore emulator run (waitlist/firestore-emulator.mjs) is the full test.
test("the setup record rules let only its verified owner read it, and no one write it from a page", async () => {
  const { readFile } = await import("node:fs/promises");
  const rules = await readFile(new URL("../waitlist/firestore.rules", import.meta.url), "utf8");
  const block = rules.slice(rules.indexOf("match /presses/{pressId}"), rules.indexOf("// status/publish.js"));
  assert.match(block, /email_verified == true/);
  assert.match(block, /resource\.data\.ownerUid == request\.auth\.uid/);
  assert.match(block, /allow create, update, delete: if false;/);
  assert.equal((block.match(/allow /g) ?? []).length, 2, "a read rule and a no-writes rule, nothing else");
});

test("the moving answer (23.0): yes, fresh or not said; nothing else", () => {
  assert.equal(record().moving, "");
  assert.deepEqual(setupChange(record(), { moving: "fresh" }).fields, { moving: "fresh" });
  assert.deepEqual(setupChange(record(), { moving: "" }).fields, { moving: "" });
  assert.equal(setupChange(record(), { moving: "maybe" }).ok, false);
  assert.equal(setupChange(record(), { moving: 3 }).ok, false);
});

test("where the press sells today is one of the front door's answers, or skipped", () => {
  assert.equal(record().sellingToday, "");
  assert.deepEqual(setupChange(record(), { sellingToday: "spreadsheet" }), { ok: true, fields: { sellingToday: "spreadsheet" } });
  assert.deepEqual(setupChange(record(), { sellingToday: "" }), { ok: true, fields: { sellingToday: "" } });
  assert.equal(setupChange(record(), { sellingToday: "somewhere" }).ok, false);
});

test("a website designed before the store is made is kept whole, within a size", () => {
  const design = { themeBase: { id: "press-folio" }, copy: { siteName: "Moth Press" }, heroPage: { sections: [] } };
  assert.deepEqual(setupChange(record(), { design }), { ok: true, fields: { design } });
  assert.deepEqual(setupChange(record(), { design: null }), { ok: true, fields: { design: null } });
  for (const bad of ["a design", [1, 2], 7]) assert.equal(setupChange(record(), { design: bad }).ok, false, String(bad));
  const big = setupChange(record(), { design: { text: "x".repeat(MAX_DESIGN_BYTES) } });
  assert.equal(big.ok, false);
  assert.match(big.message, /too large/);
  assert.equal(record().design, null);
});

test("the shop clock follows the saved choice, then a domestic browser, then a regional default", () => {
  assert.equal(shopZoneChoices("CA", "America/Vancouver", "America/Toronto").value, "America/Vancouver");
  assert.equal(shopZoneChoices("US", "America/Vancouver", "America/Chicago").value, "America/Chicago");
  assert.equal(shopZoneChoices("US", "", "Europe/London").value, "America/New_York");
  assert.equal(shopZoneChoices("CA", "", "America/New_York").value, "America/Toronto");
  assert.deepEqual(shopZoneChoices("", "", "America/New_York").options, []);
  assert.ok(shopZoneChoices("US").options.includes("Pacific/Honolulu"));
  assert.ok(shopZoneChoices("CA").options.includes("America/St_Johns"));
});

test("reject invalid and mismatched clocks, clear a previous country's zone on legacy updates", () => {
  const shop = { ...record(), country: "CA", timeZone: "America/Edmonton" };
  for (const timeZone of ["America/Atlantis", "America/Denver", "US/Invalid", 20]) {
    assert.equal(setupChange(shop, { timeZone }).ok, false);
  }
  assert.deepEqual(setupChange(shop, { country: "US" }).fields, { country: "US", timeZone: "" });
  assert.equal(setupChange(shop, { country: "US", timeZone: "America/Phoenix" }).ok, true);
});
