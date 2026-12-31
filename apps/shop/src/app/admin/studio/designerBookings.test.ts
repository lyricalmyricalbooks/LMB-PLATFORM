import { describe, expect, it } from "vitest";
import { cleanBookingSettings, cleanService, type BookingService } from "../../../shared/bookingTimes";
import { SAMPLE_SERVICES } from "../../features/site/bookTimePreview";
import { publishServices, showsBookings, standInBookings, tradeSamples } from "./designerBookings";
import { missingFromService } from "./StudioAddService";
import { applyStarter } from "./starterDesign";
import { THEME_LIBRARY } from "./themeLibrary";
import { yoursItems } from "./yoursPrompt";

const trade = tradeSamples("hair", "starter-salon")!;
const mine = (n: number, group = "") => Array.from({ length: n }, (_, i) => cleanService({ name: `Own ${i}`, minutes: 30, payment: "atShop", priceMinor: 2000, group }, `own-${i}`) as BookingService);
const shop = (services: BookingService[]) => ({ services, settings: cleanBookingSettings(null) });
const ask = (over: Partial<Parameters<typeof standInBookings>[0]> = {}) => standInBookings({ setup: shop([]), info: null, live: false, trade, hidden: false, ...over });

describe("a starter's sample services in the designer", () => {
  it("fills an empty price list for the owner and shows shoppers none of it", () => {
    const all = ask();
    expect(all.stage?.services).toEqual(trade.services);
    expect(all.services).toHaveLength(trade.services!.length);
    expect(all.people).toHaveLength(trade.staff!.length);
    expect(all.shopper).toMatchObject({ exact: true, off: true, services: [], staff: [] });
  });
  it("puts the shop's own first, one sample fewer for each from its own group, and leaves at four", () => {
    const one = ask({ setup: shop(mine(1, "Extras")), live: true });
    expect(one.stage?.services?.[0].name).toBe("Own 0");
    expect(one.services).toHaveLength(trade.services!.length - 1);
    expect(one.services.filter(s => s.group === "Extras")).toHaveLength(trade.services!.filter(s => s.group === "Extras").length - 1);
    expect(one.services.map(s => s.id)).not.toContain("own-0");
    expect(one.shopper?.services).toHaveLength(1);
    expect(one.shopper?.off).toBeUndefined();
    expect(ask({ setup: shop(mine(4)) })).toMatchObject({ services: [], waiting: 0, own: 4 });
  });
  it("shows shoppers nothing while online booking is off, and never a service that is off", () => {
    expect(ask({ setup: shop(mine(2)) }).shopper?.off).toBe(true);
    expect(ask({ setup: shop(mine(2).map(s => ({ ...s, active: false }))), live: true }).own).toBe(0);
  });
  it("hides them when asked, and says how many are waiting", () => {
    expect(ask({ hidden: true })).toMatchObject({ services: [], people: [], waiting: trade.services!.length, stage: { services: [], staff: [] } });
  });
  it("Publish keeps saying what stays hidden once no sample service is left", () => {
    const page = (...types: string[]) => ({ heroPage: { sections: types.map(type => ({ type })) } });
    const four = ask({ setup: shop(mine(4)) });
    expect(publishServices(four, page("ServiceMenuSection"), false)).toEqual({ samples: null, own: 4, closed: true });
    expect(publishServices(four, page("ServiceMenuSection"), true)).toBeNull();
    expect(publishServices(four, page("ServiceMenuSection", "BookingTeamSection"), true)).toEqual({ samples: "people", own: 4, closed: false });
    expect(publishServices(ask(), page("ServiceMenuSection"), false)).toEqual({ samples: "services", own: 0, closed: true });
    expect(publishServices(ask(), page("HeroSection"), false)).toBeNull();
    expect(publishServices(ask({ setup: null }), page("ServiceMenuSection"), false)).toBeNull();
  });
  it("changes nothing until the shop's services are read, or with the switch off", () => {
    const before = ask({ setup: null });
    expect(before.stage).toBe(trade);
    expect(before.shopper).toBe(trade);
    expect(before.services).toEqual([]);
  });
  it("has general samples for a shop whose website brings none", () => {
    expect(ask({ trade: undefined }).stage?.services).toEqual(SAMPLE_SERVICES);
  });
  it("knows which websites show services", () => {
    expect(showsBookings({ heroPage: { sections: [{ type: "ServiceMenuSection" }] } })).toBe(true);
    expect(showsBookings({ heroPage: { sections: [{ type: "HeroSection" }] } })).toBe(false);
  });
});

describe("the add a service window", () => {
  const ok = { name: "Trim", minutes: "30", price: "25", places: "1" };
  it("asks for what is missing, and takes 0 as free", () => {
    expect(missingFromService(ok, false)).toBeNull();
    expect(missingFromService({ ...ok, price: "0" }, false)).toBeNull();
    expect(missingFromService({ ...ok, name: " " }, false)?.field).toBe("name");
    expect(missingFromService({ ...ok, minutes: "" }, false)?.field).toBe("minutes");
    expect(missingFromService({ ...ok, price: "" }, false)?.field).toBe("price");
    expect(missingFromService({ ...ok, price: "0.20" }, false)?.field).toBe("price");
    expect(missingFromService(ok, true)?.field).toBe("places");
  });
  it("is what Make it yours asks a shop of services for", () => {
    const items = yoursItems({ design: { themeBase: { id: "starter-salon" } }, live: null, lookSeen: false, product: false, service: true });
    if (items.length) expect(items.find(i => i.id === "product")?.what).toBe("your first service");
  });
});

describe("a starter's links to its sample products", () => {
  const meta = () => null;
  it("lead to the shop page in a real shop, and stay in the sample shop", () => {
    let linked = 0;
    for (const theme of THEME_LIBRARY as any[]) {
      const slugs = (design: any) => [...JSON.stringify(design).matchAll(/"\/(?:books|products)\/([^"]+)"/g)].map(m => m[1]);
      expect(slugs(applyStarter({}, theme, meta as any)), theme.id).toEqual([]);
      linked += slugs(applyStarter({}, theme, meta as any, undefined, undefined, { sample: true })).length;
    }
    expect(linked).toBeGreaterThan(10);
  });
});

describe("the shopper's view of bookings that aren't open", () => {
  it("says they never opened only when they never did, whatever services are left", () => {
    for (const services of [[], mine(1)]) {
      expect(ask({ setup: shop(services) }).shopper).toMatchObject({ off: true, unopened: true });
      expect(ask({ setup: shop(services), opened: true }).shopper).not.toHaveProperty("unopened");
    }
    expect(ask({ setup: shop(mine(1)), live: true, opened: true }).shopper).not.toHaveProperty("off");
  });
});
