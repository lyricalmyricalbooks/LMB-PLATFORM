import { describe, expect, it } from "vitest";
import { cleanTracking } from "./barcodeScan";

describe("cleanTracking", () => {
  it("keeps a plain number, upper-cased and without spaces", () => {
    expect(cleanTracking("1z999aa1 0123456784")).toBe("1Z999AA10123456784");
    expect(cleanTracking("7023210039414604")).toBe("7023210039414604");
  });
  it("drops the ZIP a US Postal label puts in front", () => {
    const number = "9400111899223197428490";
    expect(cleanTracking("42090210" + number)).toBe(number);
    expect(cleanTracking("420902101234" + number)).toBe(number);
    expect(cleanTracking("42090210\x1d" + number)).toBe(number);
  });
  it("takes the last twelve digits of FedEx's long barcode", () => {
    expect(cleanTracking("9".repeat(22) + "123456789012")).toBe("123456789012");
  });
  it("ignores short codes and links", () => {
    expect(cleanTracking("M6G3H1")).toBe("");
    expect(cleanTracking("https://example.com/x")).toBe("");
  });
});
