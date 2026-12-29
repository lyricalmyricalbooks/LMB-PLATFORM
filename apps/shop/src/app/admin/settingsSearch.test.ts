import { describe, expect, it } from "vitest";
import { matchesSettingsQuery } from "./settingsSearch";

describe("settingsSearch", () => {
  it("matches by page label or common plain owner keywords", () => {
    expect(matchesSettingsQuery({ id: "settings/payments", label: "Payments" }, "stripe")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/taxes", label: "Taxes" }, "gst")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/security", label: "Security" }, "2fa")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/shipping", label: "Shipping" }, "shippo")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/close", label: "Close shop" }, "cancel")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/taxes", label: "Taxes" }, "stripe")).toBe(false);
  });

  it("finds the page for a whole phrase", () => {
    expect(matchesSettingsQuery({ id: "settings/security", label: "Security" }, "change my password")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/general", label: "Your shop" }, "close for vacation")).toBe(true);
    expect(matchesSettingsQuery({ id: "settings/taxes", label: "Taxes" }, "change my password")).toBe(false);
  });

  it("matches everything when query is empty or whitespace", () => {
    expect(matchesSettingsQuery({ id: "settings/general", label: "Your shop" }, "   ")).toBe(true);
  });
});
