import { describe, expect, it } from "vitest";
import { localRate, needsPlace, partsOf, streetKey, type StateRates, type ZipFile } from "./usLocalTax";

const AT = new Date("2026-12-10T12:00:00Z");
const WA: StateRates = {
  state: "WA",
  rates: {
    state: [[20000101, 99991231, 0.065, 0.065, 0, 0]],
    "c:033": [[20000101, 99991231, 0.01, 0.01, 0, 0]],
    "p:57745": [[20000101, 20261231, 0.04, 0.04, 0, 0], [20270101, 99991231, 0.042, 0.042, 0, 0]],
    "p:48645": [[20000101, 99991231, 0.035, 0.03, 0, 0]],
  },
  names: { "c:033": "King County", "p:57745": "Renton", "p:48645": "Kent" },
};
const SPLIT: ZipFile = {
  sets: [["c:033"], ["p:57745"], ["p:48645"]],
  z: [[0], [1]],
  p: [[1000, 1999, 2]],
  a: { "NE 4TH ST": [[101, 299, "O", 1], [100, 198, "E", 2]], "MAIN AVE S": [[1, 99, "B", 2, 0, 20261231]] },
};

describe("streetKey", () => {
  it("writes a street the way the state files do", () => {
    expect(streetKey("123 North Main Street, Apt 4")).toEqual({ number: 123, street: "N MAIN ST" });
    expect(streetKey("2000 n.e. 4th st. #12")).toEqual({ number: 2000, street: "NE 4TH ST" });
    expect(streetKey("12B Park Avenue South")).toEqual({ number: 12, street: "PARK AVE S" });
    expect(streetKey("PO Box 12").number).toBeNull();
  });
});

describe("localRate", () => {
  it("adds the state, county and city with names", () => {
    const r = localRate({ street: "1 Any St", zip: "98001" }, { u: ["c:033", "p:57745"] }, WA, { at: AT });
    expect(r).toMatchObject({ rate: 11.5, how: "zip" });
    expect(r?.parts.map((p) => p.name)).toEqual(["WA", "King County", "Renton"]);
  });

  it("matches the house number and its side of the street", () => {
    expect(localRate({ street: "201 NE 4th Street", zip: "98056" }, SPLIT, WA, { at: AT })).toMatchObject({ how: "street", rate: 10.5 });
    expect(localRate({ street: "150 NE 4th St", zip: "98056" }, SPLIT, WA, { at: AT, away: false })).toMatchObject({ how: "street", rate: 10 });
  });

  it("matches a street written without its direction or type", () => {
    expect(localRate({ street: "201 4th", zip: "98056" }, SPLIT, WA, { at: AT })?.how).toBe("street");
  });

  it("uses the ZIP+4 when the street isn't listed", () => {
    expect(localRate({ street: "9 Elm St", zip: "98056-1500" }, SPLIT, WA, { at: AT, away: false })).toMatchObject({ how: "zip4", rate: 10 });
  });

  it("asks the place, then charges the highest rate rather than too little", () => {
    const address = { street: "9 Elm St", zip: "98056" };
    expect(needsPlace(address, SPLIT, AT)).toBe(true);
    expect(localRate(address, SPLIT, WA, { at: AT, place: { city: "57745" } })).toMatchObject({ how: "place", rate: 10.5 });
    expect(localRate(address, SPLIT, WA, { at: AT })).toMatchObject({ how: "highest", rate: 10.5 });
  });

  it("follows the dates: a rate change and a street line that ends", () => {
    const later = new Date("2027-01-05T12:00:00Z");
    expect(localRate({ street: "201 NE 4th St" }, SPLIT, WA, { at: later })?.rate).toBe(10.7);
    expect(localRate({ street: "5 Main Ave S" }, SPLIT, WA, { at: AT })?.how).toBe("street");
    expect(localRate({ street: "5 Main Ave S" }, SPLIT, WA, { at: later })?.how).toBe("highest");
  });

  it("uses the rate for sales from another state when the shop is away", () => {
    expect(partsOf(["p:48645"], WA, AT, true).rate).toBe(9.5);
    expect(partsOf(["p:48645"], WA, AT, false).rate).toBe(10);
  });

  it("finds nothing in a ZIP code with no lines in force", () => {
    expect(localRate({ zip: "98056" }, { sets: [], z: [] }, WA, { at: AT })).toBeNull();
  });
});
