import { describe, expect, it } from "vitest";
import { reviewLines } from "./SalesTaxSetup";

describe("Sales tax review for a US shop", () => {
  it("says which states get the full local rate for each address", () => {
    const lines = Object.fromEntries(reviewLines({ country: "US", registered: true, permits: [{ code: "WA" }, { code: "TX" }, { code: "MA" }] } as any));
    expect(lines.Washington).toBe("6.5% + city and county rate for each address, shipping taxed");
    expect(lines.Texas).toBe("6.25% state rate only, shipping taxed. Change it in Tax rates to add city and county tax");
    expect(lines.Massachusetts).toBe("6.25% everywhere");
  });
});
