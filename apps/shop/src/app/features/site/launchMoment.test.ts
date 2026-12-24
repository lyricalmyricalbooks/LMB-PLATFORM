import { describe, expect, it } from "vitest";
import { launchMoment } from "./launchMoment";

const at = Date.parse("2027-01-15T15:00:00Z"), zone = "America/New_York";
describe("a launch in words", () => {
  it("names the day alone when it is close, with the date when it isn't", () => {
    expect(launchMoment(at, { now: at - 86400000, zone, theirs: zone })).toEqual({ day: "Friday", time: "10 am" });
    expect(launchMoment(at, { now: at - 20 * 86400000, zone, theirs: zone }).day).toBe("Friday, January 15");
  });
  it("says today and tomorrow by the shop's calendar, not by hours", () => {
    const near = (hours: number, lang = "en") => launchMoment(at, { now: at - hours * 3600000, zone, theirs: zone, near: true, lang }).day;
    expect([near(9), near(11), near(33), near(35)]).toEqual(["today", "tomorrow", "tomorrow", "Friday"]);
    expect(near(11, "fr")).toBe("demain");
  });
  it("says whose time it is to a shopper on another clock", () => {
    expect(launchMoment(at, { now: at, zone, theirs: "America/Los_Angeles" }).time).toBe("10 am EST");
  });
  it("reads in French", () => {
    expect(launchMoment(at + 5.5 * 3600000, { now: at, lang: "fr", zone, theirs: zone })).toEqual({ day: "vendredi", time: "15 h 30" });
  });
});
