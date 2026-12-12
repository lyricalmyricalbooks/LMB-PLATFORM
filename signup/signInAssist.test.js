import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
  normalizeCodeInput,
  resolveStoreEntry,
  saveOnboardingDraft,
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
