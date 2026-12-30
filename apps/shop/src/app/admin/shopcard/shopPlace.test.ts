import { expect, test } from "vitest";
import { placeIn } from "./shopPlace";

const at = (properties: any, lng = 1, lat = 2) => ({ properties: { countrycode: "CA", city: "Halifax", ...properties }, geometry: { coordinates: [lng, lat] } });
const SHOP = { street: "12 Harbour St", city: "Halifax", zip: "B3J 1A1", country: "Canada" };

test("the shop's own door first, then its street", () => {
  expect(placeIn([at({}, 5, 6), at({ housenumber: "14" }), at({ housenumber: "12" }, -63.5, 44.6)], SHOP)).toEqual({ lat: 44.6, lng: -63.5 });
  expect(placeIn([at({ housenumber: "14" }), at({}, 5, 6)], SHOP)).toEqual({ lat: 6, lng: 5 });
});

test("never the same street in another town or country", () => {
  expect(placeIn([at({ housenumber: "12", city: "Toronto" }), at({ housenumber: "12", countrycode: "GB" })], SHOP)).toBeNull();
  expect(placeIn([at({ housenumber: "12", city: "Dartmouth", postcode: "b3j1a1" }, 7, 8)], SHOP)).toEqual({ lat: 8, lng: 7 });
  expect(placeIn([], SHOP)).toBeNull();
});
