import { afterEach, describe, expect, it, vi } from "vitest";
import { demoChoice, demoDesign } from "./demoShop";
import { DEMO_CONTACT, isBookingPreview, previewAnswer } from "../app/features/site/bookTimePreview";

function openDemo(starter: string, kind = "services", french = false) {
  const sample = demoDesign(demoChoice({ starter, kind, sells: "home" }), "/demo/", undefined, french);
  vi.stubGlobal("window", { location: { search: "" }, __studioPreviewOnly: true,
    __studioPreviewState: { ...sample.bookingSamples, demoCurrency: "USD" } });
  return sample;
}
const ask = (action: string, body = {}) =>
  previewAnswer(action, body, "CAD", Date.parse("2026-11-16T15:00:00Z"), "America/Toronto");

describe("public appointment demos", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives the mixed furniture shop its own bilingual team alongside the catalogue", () => {
    const english = openDemo("starter-commission", "both");
    const french = openDemo("starter-commission", "both", true);
    expect(french.books.length).toBeGreaterThan(0);
    expect(french.bookingSamples.starterServices[0].name).toBe("Première rencontre");
    expect(english.bookingSamples.starterServices[0].name).toBe("First conversation");
    expect(ask("bookingInfo").staff).toHaveLength(2);
    expect(openDemo("starter-commission", "products").bookingSamples.starterServices).toEqual([]);
  });

  it("keeps a multi-person booking intact when moved and cancelled", () => {
    openDemo("starter-workshop");
    expect(isBookingPreview()).toBe(true);
    const { services, staff, currency } = ask("bookingInfo");
    expect(currency).toBe("USD");
    const service = services[0];
    const choice = { serviceId: service.id, staffId: staff[0].id, guests: 2 };
    const day = "2026-11-17";
    const { days, left } = ask("bookingTimes", { ...choice, from: day, days: 1 });
    const [start, later] = days[day];
    expect(days[day]).toHaveLength(2);
    expect(days[day].every((t: string) => left[t] >= 2)).toBe(true);
    ask("bookingStart", { ...choice, start, email: "ignored@example.org" });
    const expected = { ...choice, email: DEMO_CONTACT.email, currency, priceMinor: service.priceMinor * 2, staffName: staff[0].name };
    expect(ask("bookingView").booking).toMatchObject({ ...expected, start });
    const moved = ask("bookingMove", { start: later }).booking;
    expect(moved).toMatchObject({ ...expected, start: later });
    expect(Date.parse(moved.end) - Date.parse(moved.start)).toBe(service.minutes * 60_000);
    expect(ask("bookingCancel").booking).toMatchObject({ ...expected, status: "cancelled", refunded: true });
    expect(ask("bookingMove", { start }).booking.start).toBe(later);
  });
});
