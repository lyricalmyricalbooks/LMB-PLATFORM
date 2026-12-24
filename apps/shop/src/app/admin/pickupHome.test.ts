// Pickup starts from the shop's own address, in Canada and the United States.
import { describe, expect, it } from "vitest";
import { nearArea, newPickup, shopHome } from "./pickupHome";
import { quoteLocalFulfillment, validateLocalFulfillment } from "../features/site/localFulfillment";

const VANCOUVER = { street: "1 Example Lane", city: "Vancouver", state: "BC", zip: "V6B 1A1", country: "Canada" };
const PORTLAND = { street: "1 Example Lane", city: "Portland", state: "Oregon", zip: "97205", country: "United States" };

describe("where a shop's pickup starts", () => {
  it("takes the country from the shop's address, then from its money", () => {
    expect(shopHome(PORTLAND, false).country).toBe("US");
    expect(shopHome(VANCOUVER, true).country).toBe("CA");
    expect(shopHome(undefined, true)).toEqual({ street: "", city: "", state: "", zip: "", country: "US" });
    expect(shopHome({ country: "France" }, false).country).toBe("CA");
  });
  it("is the shop's own city, open to everyone and valid once switched on", () => {
    for (const place of [VANCOUVER, PORTLAND, { city: "Montréal", state: "Québec", country: "Canada" }]) {
      const pickup = { ...newPickup(shopHome(place)), enabled: true };
      expect(pickup).toMatchObject({ postalPrefixes: [], address: { street: "", zip: "", city: place.city, state: place.state, country: place.country } });
      expect(validateLocalFulfillment({ enabled: true, pickupLocations: [pickup], deliveryZones: [] })).toEqual([]);
    }
    expect(newPickup(shopHome(VANCOUVER), true).address).toEqual(VANCOUVER);
  });
  it("names no city or province for a shop that has not said where it is", () => {
    expect(newPickup(shopHome({}, false)).address).toEqual({ street: "", city: "", state: "", zip: "", country: "Canada" });
  });
});

describe("who is near the shop", () => {
  it("reads the start of the shop's own code", () => {
    expect(nearArea("v6b 1a1", "CA")).toBe("V6");
    expect(nearArea("H2X 1Y4", "CA")).toBe("H");
    expect(nearArea("M6G 3H1", "CA")).toBe("M");
    expect(nearArea("97205-1234", "US")).toBe("972");
    expect(nearArea("97205", "CA")).toBe("");
    expect(nearArea("V6B 1A1", "US")).toBe("");
    expect(nearArea("", "CA")).toBe("");
  });
  it("offers pickup at checkout to those shoppers and nobody else", () => {
    const offered = (place: typeof VANCOUVER, country: string, zip: string) => {
      const home = shopHome(place);
      const pickup = { ...newPickup(home), enabled: true, postalPrefixes: [nearArea(home.zip, home.country)] };
      return quoteLocalFulfillment({ enabled: true, pickupLocations: [pickup], deliveryZones: [] }, { country, zip }, 10, [{ quantity: 1 }]).length;
    };
    expect(offered(VANCOUVER, "CA", "V6K 2B2")).toBe(1);
    expect(offered(VANCOUVER, "CA", "M6G 3H1")).toBe(0);
    expect(offered(PORTLAND, "US", "97214")).toBe(1);
    expect(offered(PORTLAND, "US", "10001")).toBe(0);
  });
});
