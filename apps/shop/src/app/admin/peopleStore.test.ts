import { describe, expect, it } from "vitest";
import { findPeople, peopleFrom, personSays, type Person } from "./peopleStore";

const person = (p: Partial<Person>): Person => ({ key: p.email || p.name || "", name: "", email: "", phone: "", orders: 0, bookings: 0, lastAt: 0, ...p });
const people = [
  person({ name: "Zoé Benoit", email: "zoe@example.com", lastAt: 5 }),
  person({ name: "Ben Okafor", email: "ben@example.com", lastAt: 1, orders: 1, bookings: 2 }),
  person({ name: "Ada Moreau", phone: "(416) 555-0123", lastAt: 9 }),
];

describe("finding a customer", () => {
  it("puts names that start with what was typed first", () => { expect(findPeople(people, "ben").map((p) => p.name)).toEqual(["Ben Okafor", "Zoé Benoit"]); });
  it("ignores accents and finds a phone number however it is written", () => {
    expect(findPeople(people, "zoe")[0].name).toBe("Zoé Benoit");
    expect(findPeople(people, "416 555")[0].name).toBe("Ada Moreau");
  });
  it("finds nobody for an empty box", () => { expect(findPeople(people, "  ")).toEqual([]); });
  it("says what they have done", () => { expect(personSays(people[1])).toBe("2 bookings · 1 order"); expect(personSays(people[2])).toBe("(416) 555-0123"); });
  it("keeps people who only left a phone number, once each, with their last visit", () => {
    const b = (id: string, start: string) => ({ id, start, end: start, status: "confirmed", serviceId: "s1", serviceName: "Fitting", staffId: "", customer: { name: "Ada", email: "", phone: "416-555-0123" } }) as never;
    const out = peopleFrom([], [b("1", "2026-12-01T10:00:00.000Z"), b("2", "2026-12-10T10:00:00.000Z")], [], Date.parse("2026-12-24T00:00:00Z"));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Ada", bookings: 2, last: { serviceName: "Fitting", start: "2026-12-10T10:00:00.000Z" } });
  });
});
