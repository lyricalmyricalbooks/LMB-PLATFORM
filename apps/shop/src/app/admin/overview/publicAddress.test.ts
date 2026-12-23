import { describe, expect, it } from "vitest";
import { ownDomain, publicAddress } from "./publicAddress";

describe("the shop's public address", () => {
  it("is its own address once it has one", () => {
    expect(publicAddress({ domain: { custom: "https://press.com/shop" } }, "https://free.example")).toBe("https://press.com");
  });
  it("is the free one while there is none, or only the made-up one a new shop starts with", () => {
    for (const custom of ["", undefined, "yourpress.example"]) {
      expect(ownDomain({ domain: { custom } })).toBe("");
      expect(publicAddress({ domain: { custom } }, "https://free.example")).toBe("https://free.example");
    }
  });
});
