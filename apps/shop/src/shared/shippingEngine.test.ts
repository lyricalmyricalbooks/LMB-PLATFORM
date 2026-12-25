import { describe, expect, it } from "vitest";
import { daysOnly } from "./shippingEngine";

describe("daysOnly", () => {
  it("keeps the number and drops the word every page adds itself", () => {
    expect(["3–5", "3–5 days", "2 business days", " 1 day ", "4-6 Days."].map(daysOnly)).toEqual(["3–5", "3–5", "2", "1", "4-6"]);
  });
  it("leaves other words alone, and nothing as nothing", () => {
    expect(["Same day", "Next week", "", null, undefined].map(daysOnly)).toEqual(["Same day", "Next week", "", "", ""]);
  });
});
