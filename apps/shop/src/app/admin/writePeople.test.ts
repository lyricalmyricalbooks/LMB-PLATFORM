import { describe, expect, test, vi } from "vitest";
import { memberIdeas, messageProblem, peopleWithEmail, rentalIdeas, sendAll, sentNotes, visitIdeas } from "./writePeople";
import { memberPayments, memberSince } from "./membersView";

const M = { messageId: "note-0001", subject: "Hello", body: "See you there." };

describe("writing to everyone", () => {
  test("a gap left in a starting text stops it going", () => {
    expect(messageProblem(M)).toBeNull();
    expect(messageProblem({ ...M, subject: " " })?.field).toBe("subject");
    expect(messageProblem({ ...M, body: "Please bring …" })?.field).toBe("body");
  });
  test("it asks again until nobody is left, and passes on the ones it missed", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ ok: true, sent: 9, failed: [{ id: "b3", name: "Ben" }], left: 10 })
      .mockResolvedValueOnce({ ok: true, sent: 10, failed: [], left: 0 });
    const steps: number[] = [];
    expect(await sendAll(send, M, (n) => steps.push(n))).toEqual({ sent: 19, failed: [{ id: "b3", name: "Ben" }] });
    expect(steps).toEqual([9, 19]);
    expect(send.mock.calls[1][0]).toEqual({ ...M, skip: ["b3"] });
  });
  test("two orders by one person are one email", () => {
    expect(peopleWithEmail(["ada@example.com", " Ada@example.com", "", undefined, "no"])).toBe(1);
  });
  test("each message shows once, with how many got it, newest first", () => {
    const n = (id: string, at: string) => ({ id, at, subject: id });
    expect(sentNotes([{ notes: [n("a", "2026-12-01")] }, { notes: [n("a", "2026-12-02"), n("b", "2026-12-05")] }, {}]).map((x) => [x.id, x.at, x.people])).toEqual([["b", "2026-12-05", 1], ["a", "2026-12-01", 2]]);
  });
});

describe("starting texts", () => {
  const all = [
    ...visitIdeas({ name: "Pottery", when: "Sat, Dec 5", over: false }), ...visitIdeas({ name: "", when: "Sat, Dec 5", over: true }), ...visitIdeas({ name: "", when: "Sat, Dec 5", over: false }),
    ...["paid", "returned"].flatMap((status) => rentalIdeas({ item: "Kayak", status, late: false, due: "Dec 4" })), ...rentalIdeas({ item: "Kayak", status: "out", late: true, due: "Dec 4" }),
    ...["active", "pastDue", "ended"].flatMap((state) => memberIdeas({ plan: "Friends", state })), ...memberIdeas({ plan: "", state: "active" }),
  ];
  test.each(all.map((i) => [i.label, i] as const))("%s fits an email and reads clean", (_label, i) => {
    expect(i.subject.length).toBeLessThanOrEqual(120);
    expect(`${i.subject} ${i.body}`).not.toMatch(/undefined|null|\s{2,}(?=\w)(?<!\n\n)|—/);
  });
  test("a late rental and a failed payment open with the right words", () => {
    expect(rentalIdeas({ item: "Kayak", status: "out", late: true, due: "Dec 4" })[0].subject).toBe("Kayak was due back");
    expect(memberIdeas({ plan: "Friends", state: "pastDue" })[0].subject).toBe("The payment for your Friends membership didn't go through");
  });
});

describe("one member", () => {
  test("only their own payments, newest first", () => {
    const p = (id: string, membershipId: string, paidAt: string) => ({ id, membershipId, paidAt });
    expect(memberPayments([p("1", "m1", "2026-10-01"), p("2", "m2", "2026-11-01"), p("3", "m1", "2026-12-01")], "m1").map((x) => x.id)).toEqual(["3", "1"]);
  });
  test("how long they have been one", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const since = (startedAt: string, over = {}) => memberSince({ startedAt, endedAt: "", state: "active", ...over } as never, now);
    expect([since(""), since("2026-12-24T09:00:00Z"), since("2026-12-10T12:00:00Z"), since("2026-04-20T12:00:00Z"), since("2024-06-01T12:00:00Z")]).toEqual(["Not yet", "New", "14 days", "8 months", "2 years"]);
    expect(since("2026-10-01T12:00:00Z", { state: "ended", endedAt: "2026-10-11T12:00:00Z" })).toBe("10 days");
  });
});
