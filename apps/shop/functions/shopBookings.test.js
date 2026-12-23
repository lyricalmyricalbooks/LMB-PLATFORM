import { beforeEach, describe, expect, it } from "vitest";
import { bookingsForAsk, ranges } from "./shopBookings.js";
import { shopForAsk, buildAsk } from "./shopAsk.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";
import { NOW, SHOP, STUDIO } from "../scripts/askTasks.mjs";

beforeEach(resetClock);
/** The sample studio with one person in it, so a day's hours are the studio's own. */
const { staff: _team, ...alone } = STUDIO["bookingSettings/main"];
const read = (over = {}, now = NOW) => bookingsForAsk(fakeDb({ ...structuredClone(STUDIO), "bookingSettings/main": structuredClone(alone), ...over }), now);
const wednesday = (b) => b.days.find((d) => d.day === "2026-12-23");

describe("bookings as the helper sees them", () => {
  it("says nothing for a shop that takes no bookings, and leaves its request as it was", async () => {
    const shop = await shopForAsk(fakeDb(structuredClone(SHOP)), "hello", NOW);
    expect(shop.bookings).toBeUndefined();
    expect(buildAsk("hello", shop, NOW).contents[0].parts[0].text).not.toContain("Bookings (this shop");
  });

  it("lists what is booked in the shop's own time, and never who booked or what they wrote", async () => {
    const got = await read();
    expect(got.booked.map((b) => [b.day, b.time, b.service, b.status])).toEqual([
      ["2026-12-22", "4:00 pm to 4:45 pm", "Cut", "confirmed"],
      ["2026-12-23", "11:00 am to 11:45 am", "Cut", "confirmed"],
      ["2026-12-23", "3:00 pm to 5:00 pm", "Colour", "confirmed"],
      ["2026-12-24", "2:00 pm to 2:45 pm", "Cut", "waiting for your yes"],
      ["2027-01-05", "12:00 pm to 12:45 pm", "Cut", "confirmed"],
    ]);
    expect(JSON.stringify(got)).not.toMatch(/Ada|example\.com|Ignore/);
    const sent = buildAsk("What is booked?", await shopForAsk(fakeDb(structuredClone(STUDIO)), "x", NOW), NOW).contents[0].parts[0].text;
    expect(sent).toContain("Bookings (this shop");
    expect(sent).not.toMatch(/Ada|Ignore/);
  });

  it("works out how full each day is and when a service still fits", async () => {
    const got = await read();
    expect(wednesday(got)).toMatchObject({ weekday: "Wednesday", bookings: 2, hoursBooked: 2.75, hoursOpen: 8 });
    expect(wednesday(got).free.Colour).toBe("12:00 pm to 1:00 pm");
    expect(got.days.find((d) => d.day === "2026-12-25")).toMatchObject({ closed: true, free: {} });
    expect(got.past).toMatchObject({ visits: 4, noShows: 1, byWeekday: { Saturday: 3, Friday: 1 } });
  });

  it("puts the open days in order, quietest first", async () => {
    const { thisWeek, next14Days } = (await read()).quietestFirst;
    expect(thisWeek.map((d) => [d.weekday, d.percentBooked])).toEqual([["Saturday", 0], ["Tuesday", 9], ["Thursday", 9], ["Wednesday", 34]]);
    expect(next14Days).toHaveLength(9);
    expect(next14Days.at(-1)).toMatchObject({ day: "2026-12-23", hoursBooked: 2.75, hoursOpen: 8 });
  });

  it("adds the week up, by team member too, and drops today from the quiet days once the shop has closed", async () => {
    expect((await read()).week).toEqual({ bookings: 4, hoursBooked: 4.25, stillToPay: 320, byTeamMember: { Sam: { bookings: 1, hoursBooked: 0.75 }, Riya: { bookings: 1, hoursBooked: 2 } } });
    const late = await read({}, new Date("2026-12-23T00:30:00Z"));
    expect(late.quietestFirst.thisWeek.map((d) => d.weekday)).toEqual(["Saturday", "Thursday", "Wednesday"]);
  });

  it("counts a class of several people once in the day, and drops a hold nobody paid for", async () => {
    const cut = STUDIO["bookings/wed1"];
    const got = await read({ "bookings/wed1b": structuredClone(cut), "bookings/held": { ...cut, status: "held", holdUntil: "2026-12-22T14:00:00.000Z" } });
    expect(got.booked[1]).toMatchObject({ people: 2, stillToPay: 120 });
    expect(wednesday(got)).toMatchObject({ bookings: 2, hoursBooked: 2.75 });
  });

  it("still answers about products when bookings can't be read", async () => {
    const db = fakeDb(structuredClone(STUDIO));
    const broken = { ...db, collection: (name) => { if (name === "bookingServices") throw new Error("down"); return db.collection(name); } };
    expect((await shopForAsk(broken, "x", NOW)).products).toHaveLength(2);
  });

  it("says an unbroken run of times as one", () => {
    const at = (m) => m * 60000;
    expect(ranges([0, 30, 60, 120, 180, 210].map(at), 30, (ms) => String(ms / 60000))).toBe("0 to 60, 120, 180, 210");
  });
});
