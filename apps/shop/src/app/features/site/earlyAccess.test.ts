// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ calls: [] as any[], answer: {} as any, ok: true, user: null as any }));
vi.mock("../../lib/functionsBase", () => ({ functionFetch: async (_n: string, init: any) => { server.calls.push({ ...JSON.parse(init.body), auth: init.headers.Authorization }); return { ok: server.ok, json: async () => server.answer }; } }));
vi.mock("../../../lib/authSession", () => ({ restoredUser: async () => server.user }));
const { askEarly, earlyPiecesLeft, keepLinkedPass } = await import("./earlyAccess");
const { repriceCart } = await import("../../CartContext");

const PASS = `${"a".repeat(64)}.${"b".repeat(40)}`;
beforeEach(() => { localStorage.clear(); server.calls.length = 0; server.ok = true; server.user = null; server.answer = { early: true, pass: PASS, name: "Maya", email: "m•••@example.com", max: 2, bought: 0 }; });

describe("asking for early access", () => {
  it("keeps the link's pass and takes it out of the address", async () => {
    expect(keepLinkedPass("vase", `?early=${PASS}&variant=red`)).toBe("?variant=red");
    expect(await askEarly("vase")).toMatchObject({ pass: PASS, name: "Maya", max: 2 });
    expect(server.calls[0]).toMatchObject({ action: "launchEarly", bookId: "vase", pass: PASS });
  });
  it("asks nothing for a visitor with no link who isn't signed in", async () => {
    expect(await askEarly("mug")).toBeNull();
    expect(server.calls).toEqual([]);
  });
  it("asks for someone signed in, and forgets a pass that no longer works", async () => {
    server.user = { getIdToken: async () => "token" };
    server.answer = { early: false };
    keepLinkedPass("bowl", `?early=${PASS}`);
    expect(await askEarly("bowl")).toBeNull();
    expect(server.calls[0].auth).toBe("Bearer token");
    expect(localStorage.getItem("fm_early")).toBe("{}");
  });
  it("leaves the page as Coming soon when the server can't answer, and keeps the pass", async () => {
    server.ok = false;
    keepLinkedPass("cup", `?early=${PASS}`);
    expect(await askEarly("cup")).toBeNull();
    expect(localStorage.getItem("fm_early")).toContain(PASS);
  });
});

const soon = (hours: number, early: any = { round: "r1", minutes: 1440, keep: 20, max: 2 }) =>
  ({ id: "vase", title: "Vase", status: "published", comingSoon: true, launchAt: new Date(Date.now() + hours * 3600000).toISOString(), early, retailPrice: 70, trackInventory: true, stockLevel: 60 });
const line = (more = {}) => [{ id: "vase", title: "Vase", price: 70, quantity: 5, photoUrl: "", stockLimit: 60, preorder: false, releaseDate: "", ...more }] as any;

describe("an early line in the bag", () => {
  it("counts the pieces kept for launch day", () => {
    expect(earlyPiecesLeft(soon(5))).toBe(40);
    expect(earlyPiecesLeft({ ...soon(5), trackInventory: false })).toBeNull();
  });
  it("stays while early access is open, up to the most each", () => {
    expect(repriceCart(line({ earlyPass: PASS }), [soon(5)]).cart[0]).toMatchObject({ quantity: 2, earlyPass: PASS });
  });
  it("goes without a pass, or before early access opens", () => {
    expect(repriceCart(line(), [soon(5)]).cart).toEqual([]);
    expect(repriceCart(line({ earlyPass: PASS }), [soon(48)]).cart).toEqual([]);
  });
  it("becomes an ordinary line at the launch", () => {
    const [out] = repriceCart(line({ earlyPass: PASS, productLimit: 2 }), [soon(-1)]).cart;
    expect(out.quantity).toBe(5);
    expect(out.earlyPass).toBeUndefined();
  });
});
