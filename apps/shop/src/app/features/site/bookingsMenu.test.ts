import { describe, expect, it } from "vitest";
import { bookingsMenu } from "./bookingsMenu";
import { bookingHeader } from "./StoreChrome";
import { sharedLocation } from "./bookTimeRules";

describe("booking menu (Booking menu plan, part 1)", () => {
  it("is the menu unless the owner picks cards, on the page's own canvas too", () => {
    expect(bookingsMenu(undefined)).toBe(true);
    expect(bookingsMenu({})).toBe(true);
    expect(bookingsMenu({ bookingsLayout: "cards" })).toBe(false);
    expect(bookingsMenu({ bookingsLayout: "cards", bookingsPage: { bookingsLayout: "menu" } })).toBe(true);
  });

  it("puts the phone header on one row only when the shop keeps the default tabs", () => {
    expect(bookingHeader({}).storefront.mobileNavStyle).toBe("icon");
    expect(bookingHeader({ mobileNavStyle: "menu" })).toEqual({ mobileNavStyle: "menu" });
    expect(bookingHeader({ storefront: { mobileNavStyle: "tabs" } }).storefront.mobileNavStyle).toBe("icon");
    const cards = { bookingsLayout: "cards" };
    expect(bookingHeader(cards)).toBe(cards);
  });

  it("shows the place once when every service is there", () => {
    expect(sharedLocation([{ location: "The studio" }, { location: "The studio" }])).toBe("The studio");
    expect(sharedLocation([{ location: "The studio" }, { location: "Annex" }])).toBe("");
    expect(sharedLocation([{ location: "The studio" }, { location: "The studio", atClient: true }])).toBe("");
    expect(sharedLocation([{}, {}])).toBe("");
    expect(sharedLocation([])).toBe("");
  });
});
