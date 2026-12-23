import { beforeEach, describe, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({ api: { calls: [] as unknown[][], answers: {} as Record<string, any> } }));
vi.mock("../api", () => ({ adminApi: {} }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: {} }));
vi.mock("../messagesApi", () => ({ messagesData: {} }));
vi.mock("../Customers", () => ({ emailHash: async () => "" }));
vi.mock("../bookingsApi", () => ({}));
const server = (page: string) => async (op: string, body: unknown = {}) => { api.calls.push([`${page}.${op}`, body]); const a = api.answers[`${page}.${op}`]; return structuredClone(typeof a === "function" ? a(body) : a || {}); };
vi.mock("../eventsApi", () => ({ eventsAdmin: (...a: [string, unknown]) => server("events")(...a) }));
vi.mock("../rentalsApi", () => ({ rentalsAdmin: (...a: [string, unknown]) => server("rentals")(...a) }));
vi.mock("../givingApi", () => ({ givingAdmin: (...a: [string, unknown]) => server("giving")(...a) }));
vi.mock("../membersApi", () => ({ membersAdmin: (...a: [string, unknown]) => server("members")(...a) }));

import { canUndo, FINISHERS } from "./finish";

const check = async (run: string, args: any): Promise<any> => FINISHERS[run].check(args);
const saves = (name: string) => api.calls.filter(([op]) => op === name).map(([, body]) => body as any);
let event: any, order: any, fund: any, plan: any;
beforeEach(() => {
  api.calls = [];
  event = { id: "e1", title: "Zine night", start: "2027-01-08T00:00:00.000Z", end: "", status: "live", tickets: [{ id: "t1", name: "Seat", priceMinor: 1500, places: 30, maxPerOrder: 6 }], orders: 3, soldTotal: 4, paidMinor: 6000 };
  order = { id: "x1", status: "paid", name: "Ada", email: "ada@example.com", chargedMinor: 3000, tickets: [{ code: "A", ticketId: "t1", name: "Seat" }, { code: "B", ticketId: "t1", name: "Seat" }] };
  fund = { id: "f1", title: "Press", story: "", goalMinor: 500000, endsOn: "2027-01-31", status: "live", showWall: true, wall: [{ name: "Ada" }], rewards: [{ id: "r", title: "Print", taken: 4 }] };
  plan = { id: "pl", name: "Friends", description: "", perks: [], interval: "month", priceMinor: 800, trialDays: 0, hidden: false, memberPercent: 10, gifts: [{ months: 3, priceMinor: 2400 }] };
  api.answers = {
    "events.list": () => ({ events: [event] }), "events.orders": () => ({ orders: [order] }), "events.saveEvent": (b: any) => { event = { ...event, ...b.event }; return { ok: true }; },
    "giving.list": () => ({ fundraisers: [fund], gifts: [], settings: { amounts: [500] } }), "members.list": () => ({ ready: true, plans: [plan], members: [] }),
  };
});

describe("what a card finishes for events, rentals, donations and memberships", () => {
  it("changes an event and puts it back, but never over somebody else's change", async () => {
    const args = { id: "e1", patch: { title: "Zine evening" }, was: { title: "Zine night" } };
    expect((await check("changeEvent", args)).yes).toBe("Change it");
    await FINISHERS.changeEvent.run(args);
    expect(saves("events.saveEvent")[0].event).toMatchObject({ id: "e1", title: "Zine evening", tickets: [{ id: "t1", places: 30 }] });
    await FINISHERS.changeEvent.undo!(args);
    expect(event.title).toBe("Zine night");
    event.title = "Something else";
    expect((await check("changeEvent", args)).stop).toContain("changed");
    await expect(FINISHERS.changeEvent.undo!(args)).rejects.toThrow("stays as it is");
  });
  it("calls an event off in rounds, skips a refund that failed, and says so", async () => {
    const rounds = [{ done: 2, amountMinor: 4000, failed: [], left: 2 }, { done: 0, amountMinor: 0, failed: [{ id: "bad" }], left: 1 }, { done: 1, amountMinor: 1500, failed: [], left: 0 }];
    api.answers["events.cancelEvent"] = () => rounds.shift();
    const said = await FINISHERS.cancelEvent.run({ id: "e1", refund: true });
    expect(saves("events.cancelEvent").at(-1)).toMatchObject({ skip: ["bad"] });
    expect(said).toMatch(/3 orders given back, \D*55\.00 in all/); expect(said).toContain("1 order couldn't be refunded");
  });
  it("stops when a round moves nothing on", async () => {
    api.answers["events.cancelEvent"] = { done: 0, amountMinor: 0, failed: [], left: 5 };
    await FINISHERS.cancelEvent.run({ id: "e1", refund: true });
    expect(saves("events.cancelEvent")).toHaveLength(1);
  });
  it("refunds the tickets the owner saw, not whatever is there now", async () => {
    const args = { eventId: "e1", orderId: "x1", codes: [], money: true, tickets: 2 };
    expect((await check("refundTickets", args)).yes).toMatch(/^Refund \D*30\.00$/);
    order.tickets.pop();
    expect((await check("refundTickets", args)).stop).toContain("changed");
  });
  it("knows a fundraiser is unchanged when only its givers and rewards taken moved", async () => {
    const was = { title: "Press", story: "", goalMinor: 500000, endsOn: "2027-01-31", wall: true, rewards: [{ id: "r", title: "Print", taken: 1 }] };
    const args = { id: "f1", start: false, was, fundraiser: { ...was, goalMinor: 600000 } };
    expect((await check("saveFundraiser", args)).yes).toBe("Change it");
    fund.showWall = false;
    expect((await check("saveFundraiser", args)).stop).toContain("changed");
    expect([canUndo({ run: "saveFundraiser", args: args }), canUndo({ run: "saveFundraiser", args: { ...args, start: true } }), canUndo({ run: "saveFundraiser", args: { ...args, was: null } })]).toEqual([true, false, false]);
  });
  it("keeps a membership giftable when something else about it changes", async () => {
    await FINISHERS.changePlan.run({ id: "pl", patch: { memberPercent: 15 }, was: { memberPercent: 10 } });
    expect(saves("members.savePlan")[0]).toMatchObject({ id: "pl", plan: { memberPercent: 15, gifts: true, box: null, priceMinor: 800 } });
  });
  it("never lets a gone thing come back, or a fee pass what was agreed", async () => {
    expect(canUndo({ run: "rentalUnit", args: { state: "gone" } })).toBe(false); expect(canUndo({ run: "rentalUnit", args: { state: "repair" } })).toBe(true);
    api.answers["rentals.list"] = { items: [], rentals: [{ id: "r", status: "out", name: "Bo", email: "", card: "Visa 4242", feeRoomMinor: 2000 }] };
    const fee = { id: "r", was: "out", amountMinor: 2500, reason: "late", note: "" };
    expect((await check("rentalFee", fee)).stop).toMatch(/At most \D*20\.00/);
    expect((await check("rentalFee", { ...fee, amountMinor: 1500 })).rows).toEqual([["Who", "Bo"], ["The card", "Visa 4242"], ["They get", "An email about it"]]);
  });
});
