import { afterEach, expect, it } from "vitest";
import { consentAllows, CONSENT_KEY } from "./consent";

const store: Record<string, string> = {};
(globalThis as any).window = { localStorage: { getItem: (k: string) => store[k] ?? null } };
afterEach(() => { delete store[CONSENT_KEY]; });

it("runs nothing optional until the shopper says yes to that kind", () => {
  expect(consentAllows("analytics")).toBe(false);
  expect(consentAllows("marketing")).toBe(false);
  store[CONSENT_KEY] = JSON.stringify({ necessary: true, analytics: false, marketing: true });
  expect(consentAllows("analytics")).toBe(false);
  expect(consentAllows("marketing")).toBe(true);
  store[CONSENT_KEY] = "{bad json";
  expect(consentAllows("marketing")).toBe(false);
});
