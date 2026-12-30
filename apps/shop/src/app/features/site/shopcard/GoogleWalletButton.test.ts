import { expect, test } from "vitest";
import { googleButton, isApplePhone } from "./GoogleWalletButton";

test("Google's own button in the page's language, English where there is none", () => {
  const same = (a: string, b: string) => expect(googleButton(a)).toBe(googleButton(b));
  same("fr", "fr-CA"); same("FR-be", "fr-CA"); same("es", "es-MX"); same("ja", "en-CA"); same("", "en");
  expect(new Set(["en-CA", "en-US", "fr-CA", "fr-FR", "de", "es", "es-ES"].map(googleButton)).size).toBe(7);
});

test("iPhones and iPads never see it; a Mac without a touch screen does", () => {
  expect(isApplePhone({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)", maxTouchPoints: 5 })).toBe(true);
  expect(isApplePhone({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 5 })).toBe(true);
  expect(isApplePhone({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 0 })).toBe(false);
  expect(isApplePhone({ userAgent: "Mozilla/5.0 (Linux; Android 16; Pixel 9)", maxTouchPoints: 5 })).toBe(false);
});
