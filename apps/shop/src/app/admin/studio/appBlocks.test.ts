import { describe, it, expect } from "vitest";
import { validateAppBlock } from "./appBlocks";

describe("Studio appBlocks", () => {
  it("accepts valid app block definitions in allowed slots", () => {
    expect(
      validateAppBlock({
        id: "bookshop-badge",
        title: "Bookshop Trust Badge",
        slot: "pdp",
        settings: { showBorder: true, label: "Indie Press" },
      }),
    ).toEqual({ ok: true });
  });

  it("rejects disallowed slots and script injection payloads", () => {
    expect(validateAppBlock({ id: "x1", title: "Bad", slot: "head" as any }).ok).toBe(false);
    expect(
      validateAppBlock({
        id: "x2",
        title: "XSS",
        slot: "section",
        settings: { html: "<script>alert(1)</script>" },
      }).ok,
    ).toBe(false);
  });
});
