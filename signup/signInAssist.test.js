import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  draftDifferences,
  clearOnboardingDraft,
  loadOnboardingDraft,
  normalizeCodeInput,
  resolveStoreEntry,
  saveOnboardingDraft,
  syncSetupDraft,
  shouldFallbackFromPopup,
} from "./signInAssist.js";

describe("zero-friction front door & single-sign-in handoff (O3)", () => {
  it("normalizes spaced/dashed 6-digit codes and detects popup/in-app browser fallbacks", () => {
    assert.deepEqual(normalizeCodeInput("123-456"), { digits: "123456", valid: true });
    assert.deepEqual(normalizeCodeInput("12 34"), { digits: "1234", valid: false });

    assert.equal(shouldFallbackFromPopup("auth/popup-blocked").fallback, true);
    assert.equal(shouldFallbackFromPopup("", "Mozilla/5.0 Instagram 300.0").fallback, true);
    assert.equal(shouldFallbackFromPopup("", "Mozilla/5.0 Chrome/120.0").fallback, false);
  });

  it("persists onboarding drafts and retries single-sign-in handoff before fallback", async () => {
    const map = new Map();
    const storage = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => { map.set(k, v); },
      removeItem: (k) => { map.delete(k); },
    };
    saveOnboardingDraft(storage, { pressName: "Moth Press", country: "CA" });
    assert.equal(loadOnboardingDraft(storage)?.pressName, "Moth Press");
    clearOnboardingDraft(storage);
    assert.equal(loadOnboardingDraft(storage), null);

    let tries = 0;
    const entry = await resolveStoreEntry({
      shopId: "moth-press",
      openUrl: "https://moth-press.shops.example/admin",
      switchFn: async () => {
        tries += 1;
        if (tries === 1) throw new Error("transient");
        return { url: "https://moth-press.shops.example/admin?signin=tok" };
      },
    });
    assert.equal(tries, 2);
    assert.equal(entry.signedIn, true);
  });
});

it("only resumes recent drafts for the same business", () => {
  let raw;
  const tab = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  saveOnboardingDraft(tab, { pressId: "one", shopType: "both" });
  assert.equal(loadOnboardingDraft(tab, "two"), null);
  assert.equal(loadOnboardingDraft(tab, "one").shopType, "both");
  raw = JSON.stringify({ pressId: "one", savedAt: Date.now() - 86400001 });
  assert.equal(loadOnboardingDraft(tab, "one"), null);
});

it("queues edits during a slow save and submits only the newest confirmed version", async () => {
  let finish;
  const sent = [], states = [];
  const sync = syncSetupDraft({ pressId: "p", notify: state => states.push(state), send: payload => {
    sent.push(payload);
    if (!payload.draftVersion) return new Promise(resolve => { finish = resolve; });
    return { draftVersion: 2 };
  } });
  sync.edit({ pressName: "First" });
  const first = sync.flush();
  await Promise.resolve();
  sync.edit({ pressName: "Latest" });
  finish({ draftVersion: 1 });
  await first;
  await sync.flush();
  assert.equal(await sync.prepare(), 2);
  assert.deepEqual(sent.map(row => [row.pressName, row.draftVersion]), [["First", 0], ["Latest", 1]]);
  assert.equal(states.at(-1), "saved");
  sync.stop();
});

it("a draft conflict blocks submission, while an interrupted save can retry", async () => {
  const states = [];
  let status = 503;
  const sync = syncSetupDraft({ pressId: "p", notify: state => states.push(state), send: async () => {
    if (status) throw Object.assign(new Error(), { status });
    return { draftVersion: 1 };
  } });
  sync.edit({ pressName: "Local" });
  await sync.flush();
  assert.equal(states.at(-1), "offline");
  status = 0;
  await sync.flush();
  assert.equal(states.at(-1), "saved");
  status = 409;
  sync.edit({ pressName: "Another" });
  await sync.flush();
  assert.equal(states.at(-1), "conflict");
  await assert.rejects(sync.prepare(), /Reload/);
  sync.stop();
});

it("compares only changed editable fields for the same setup, never consent or a custom design", () => {
  const local = { pressId: "a", draftVersion: 1, country: "US", language: "fr", termsAccepted: true, look: "basic" };
  const record = { pressId: "a", draftVersion: 2, design: {}, setupDraft: { country: "CA", language: "fr" } };
  assert.deepEqual(draftDifferences(local, record), [{ key: "country", device: "US", saved: "CA" }]);
  assert.deepEqual(draftDifferences(local, { ...record, pressId: "b" }), []);
  assert.deepEqual(draftDifferences(local, { ...record, draftVersion: 1 }), []);
});

it("keeps edits made during a conflict local without overwriting another device", async () => {
  let value, calls = 0;
  const storage = { setItem: (_, data) => { value = data; }, getItem: () => value };
  const sync = syncSetupDraft({ storage, pressId: "a", notify() {}, async send() {
    calls++;
    throw Object.assign(new Error("changed"), { status: 409 });
  } });
  sync.edit({ pressName: "First" });
  await sync.flush();
  sync.edit({ pressName: "Last" });
  await sync.flush();
  assert.equal(loadOnboardingDraft(storage, "a").pressName, "Last");
  assert.equal(calls, 1);
  await assert.rejects(sync.prepare());
  sync.stop();
});
