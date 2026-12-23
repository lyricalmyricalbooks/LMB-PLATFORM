import { describe, expect, it } from "vitest";
import { DEFAULT_COPY } from "./storeCopy";
import { firstFreeTimes, nextTimeText, otherServices, ownPrice, priceLine, serviceSearchWords, workDaysText, type Copy } from "./serviceWords";

const c: Copy = (key, vars = {}) => String((DEFAULT_COPY as Record<string, string>)[key]).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const cut: any = { id: "cut", name: "Cut and style", description: "A wash and a cut", minutes: 60, priceMinor: 6800, payment: "full", location: "The studio", group: "Hair" };
const spaces = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

describe("a service's words", () => {
  it("name the next free times as people say them", () => {
    const say = (iso: string) => spaces(nextTimeText(iso, "America/Toronto", "2026-12-22"));
    expect(say("2026-12-22T19:30:00.000Z")).toBe("Today 2:30 PM");
    expect(say("2026-12-23T15:00:00.000Z")).toBe("Tomorrow 10:00 AM");
    expect(say("2026-12-24T16:15:00.000Z")).toBe("Thu 11:15 AM");
    expect(say("2027-01-08T16:15:00.000Z")).toBe("Fri, Jan 8 11:15 AM");
  });
  it("are the owner's own on Google where they wrote some", () => {
    const own = serviceSearchWords({ ...cut, searchTitle: "Haircut in Halifax" }, [], "CAD", c);
    expect(own.title).toBe("Haircut in Halifax");
    expect(own.description).toBe(serviceSearchWords(cut, [], "CAD", c).description);
    expect(serviceSearchWords({ ...cut, searchDescription: "A cut by the harbour." }, [], "CAD", c)).toEqual({ title: serviceSearchWords(cut, [], "CAD", c).title, description: "A cut by the harbour." });
  });
  it("offer times on two days when they can, and never a full class", () => {
    expect(firstFreeTimes({ "2026-12-24": ["d"], "2026-12-23": ["a", "b", "c"] })).toEqual(["a", "b", "d"]);
    expect(firstFreeTimes({ "2026-12-23": ["a", "b", "c", "d"] })).toEqual(["a", "b", "c"]);
    expect(firstFreeTimes({ "2026-12-23": ["a", "b"] }, { a: 0, b: 2 })).toEqual(["b"]);
    expect(firstFreeTimes({})).toEqual([]);
  });
  it("say which days someone works, and nothing when it isn't known", () => {
    expect(workDaysText([1, 2, 3, 4], c)).toBe("Mon to Thu");
    expect(workDaysText([0, 5, 6], c)).toBe("Fri to Sun");
    expect(workDaysText([1, 3, 5], c)).toBe("Mon, Wed, Fri");
    expect(workDaysText([0, 1, 2, 3, 4, 5, 6], c)).toBe("Every day");
    expect(workDaysText([], c)).toBe("");
  });
  it("show a price only when there is one to show", () => {
    expect(priceLine(cut, [], "USD", c)).toBe("$68.00");
    expect(priceLine({ ...cut, priceShown: "from" }, [], "USD", c)).toBe("From $68.00");
    expect(priceLine({ ...cut, priceShown: "varies" }, [], "USD", c)).toBe("Price varies");
    expect(priceLine({ ...cut, priceMinor: 0 }, [], "USD", c)).toBe("Free");
    expect(ownPrice(cut, { id: "a", name: "Ana", serviceIds: [] } as any, "USD")).toBe("");
  });
  it("suggest the same group first, never the service itself", () => {
    const info: any = { services: [cut, { ...cut, id: "nails", group: "Nails" }, { ...cut, id: "colour" }, { ...cut, id: "gloss", photo: "x" }] };
    expect(otherServices(info, cut).map((s) => s.id)).toEqual(["gloss", "colour", "nails"]);
  });
  it("fit a search result, in the shop's own words", () => {
    const words = serviceSearchWords({ ...cut, priceShown: "from" }, [], "USD", c);
    expect(words.title).toBe("Cut and style, from $68");
    expect(words.description).toMatch(/^A wash and a cut\. .*1 hr.*The studio/);
    expect(serviceSearchWords({ ...cut, description: "Long words here ".repeat(40) }, [], "USD", c).description.length).toBeLessThanOrEqual(160);
  });
});
