import { test } from "node:test";
import assert from "node:assert/strict";
import { GUARD_RECORD, guardRelease, releaseTrouble, threshold } from "./releaseGuard.js";
import { TEMPLATES } from "../email/templates.js";
import { platformSettings } from "../settings.js";

const NOW = "2026-12-08T12:00:00.000Z";
const now = () => new Date(NOW);
const OUT = "2026-12-08T11:00:00.000Z";
const shop = (shopId, version, at, checks = {}) => ({ shopId, status: "live", release: { version, at }, health: { checks } });
const failing = (since) => ({ ok: false, since });

function world(rows) {
  const map = new Map();
  const sent = [];
  return {
    registry: { listShops: async () => rows },
    state: { get: async (k) => map.get(k) ?? null, set: async (k, v) => void map.set(k, v) },
    notify: { sendPlatform: async (m) => void sent.push(m) },
    map, sent,
  };
}

test("how many failing shops stop an update: a fifth, at least one, at most five", () => {
  assert.deepEqual([1, 4, 5, 8, 20, 100].map(threshold), [1, 1, 1, 2, 4, 5]);
});

test("only shops on the newest update that started failing after it went out, inside the two hours", () => {
  const rows = [
    shop("a", "1.5.0", OUT, { pages: failing("2026-12-08T11:10:00Z") }),
    shop("b", "1.5.0", OUT, { checkout: failing("2026-12-08T10:00:00Z") }), // failing before the update: not its fault
    shop("c", "1.4.0", "2026-12-01T00:00:00Z", { pages: failing("2026-12-08T11:30:00Z") }), // not on the update
    shop("d", "1.5.0", OUT, { pages: { ok: true } }),
    { shopId: "e", status: "making" },
  ];
  const trouble = releaseTrouble(rows, { now });
  assert.equal(trouble.version, "1.5.0");
  assert.equal(trouble.onRelease, 3);
  assert.deepEqual(trouble.failing, [{ shopId: "a", checks: ["pages"] }]);
  assert.equal(trouble.stop, true);
  assert.equal(releaseTrouble(rows, { now: () => new Date("2026-12-08T13:30:00Z") }).stop, false, "after two hours it's no longer the update");
  assert.equal(releaseTrouble([], { now }), null);
});

test("it pauses updates once, emails the alert address, and never pauses the same update again after a resume", async () => {
  const w = world([shop("a", "1.5.0", OUT, { pages: failing("2026-12-08T11:10:00Z") }), shop("b", "1.5.0", OUT)]);
  const first = await guardRelease({ ...w, alertTo: "alerts@example.com", now });
  assert.equal(first.stopped, true);
  assert.equal(w.map.get("releasePause").paused, true);
  assert.equal(w.map.get("releasePause").by, "the automatic check");
  assert.match(w.map.get("releasePause").reason, /1 of 2 shops on update 1\.5\.0/);
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].kind, "release-stopped");
  const mail = TEMPLATES["release-stopped"](w.sent[0].data, { settings: platformSettings({}) });
  assert.match(mail.subject, /Updates paused: 1\.5\.0/);
  assert.match(mail.text, /a \(pages\)/);

  w.map.set("releasePause", { paused: false, by: "admin@example.com" });
  const again = await guardRelease({ ...w, alertTo: "alerts@example.com", now });
  assert.equal(again.stopped, false);
  assert.equal(again.already, true);
  assert.equal(w.map.get("releasePause").paused, false, "a person's resume stands");
  assert.equal(w.map.get(GUARD_RECORD).version, "1.5.0");
});

test("a healthy update changes nothing", async () => {
  const w = world([shop("a", "1.5.0", OUT, { pages: { ok: true } })]);
  assert.equal((await guardRelease({ ...w, alertTo: "x@example.com", now })).stopped, false);
  assert.equal(w.map.size, 0);
  assert.equal(w.sent.length, 0);
});
