import { describe, expect, it } from "vitest";
import { isServicesStorefront, leadsWithBooking, withServicesStorefront } from "./servicesStorefront";
import { automaticFooterItems } from "./footerNavigation";

const salon = { sells: "hair", design: {}, policies: { shipping: "We ship.", returns: "Returns.", privacy: "Private." } };

describe("services storefront", () => {
  it("is a services shop with no products on sale", () => {
    expect(isServicesStorefront("hair", 0)).toBe(true);
    expect(isServicesStorefront("hair", 2)).toBe(false);
    expect(isServicesStorefront("books", 0)).toBe(false);
    expect(isServicesStorefront(undefined, 0)).toBe(false);
    // A change of type (shop types plan): the type decides, whatever products the shop kept.
    expect(isServicesStorefront("hair", 12, "services")).toBe(true);
    expect(isServicesStorefront("hair", 0, "products")).toBe(false);
    expect(isServicesStorefront("hair", 3, "both")).toBe(false);
    expect(isServicesStorefront("hair", 0, "both")).toBe(true);
  });

  it("hides the bag, wishlist and currency picker until the owner sets them", () => {
    const out = withServicesStorefront(salon, 0);
    expect(out.design).toMatchObject({ hideCartButton: true, hideHeaderWishlist: true, hideCurrencySelector: true });
    const owner = withServicesStorefront({ ...salon, design: { hideCartButton: false } }, 0);
    expect(owner.design.hideCartButton).toBe(false);
  });

  it("drops the shipping and returns policies, keeps the rest", () => {
    expect(withServicesStorefront(salon, 0).policies).toEqual({ privacy: "Private." });
    expect(salon.policies.shipping).toBe("We ship.");
  });

  it("leaves other shops and services shops with products as they are", () => {
    expect(withServicesStorefront(salon, 3)).toBe(salon);
    const shop = { ...salon, sells: "clothing" };
    expect(withServicesStorefront(shop, 0)).toBe(shop);
  });

  it("drops the Shop and Track your order footer links", () => {
    const ids = automaticFooterItems(withServicesStorefront({ ...salon, bookingsLive: true }, 0), []).map(i => i.id);
    expect(ids).not.toContain("footer-shop");
    expect(ids).not.toContain("footer-track");
    expect(ids).toContain("footer-book");
    expect(automaticFooterItems({ design: {} }, []).map(i => i.id)).toContain("footer-track");
  });

  it("turns off a starter's Shop link, since nothing is on sale", () => {
    expect(withServicesStorefront({ ...salon, design: { navShopLink: "link" } }, 0).design.navShopLink).toBe("off");
    const shop = { sells: "clothing", design: { navShopLink: "link" } };
    expect(withServicesStorefront(shop, 4).design.navShopLink).toBe("link");
  });

  it("leads with booking for services websites and services-first Products and services shops", () => {
    expect(leadsWithBooking({ sells: "hair" }, 0)).toBe(true);
    expect(leadsWithBooking({ sells: "hair", shopKind: "services" }, 6)).toBe(true);
    // Products and services: services first unless the owner said products.
    expect(leadsWithBooking({ sells: "hair", shopKind: "both" }, 6)).toBe(true);
    expect(leadsWithBooking({ sells: "hair", shopKind: "both", shopLead: "services" }, 6)).toBe(true);
    expect(leadsWithBooking({ sells: "hair", shopKind: "both", shopLead: "products" }, 6)).toBe(false);
    // The type decides over the words of what it sells (a Both shop that says it sells clothing).
    expect(leadsWithBooking({ sells: "clothing", shopKind: "both" }, 6)).toBe(true);
    // A services shop made before the type was copied, with products on sale (the old test studio): services first.
    expect(leadsWithBooking({ sells: "hair" }, 7)).toBe(true);
    // Product shops never lead with booking, even with bookings switched on.
    expect(leadsWithBooking({ sells: "clothing" }, 0)).toBe(false);
    expect(leadsWithBooking({ sells: "hair", shopKind: "products" }, 3)).toBe(false);
    expect(leadsWithBooking({ sells: "books" }, 3)).toBe(false);
    expect(leadsWithBooking(null, 0)).toBe(false);
  });
});
