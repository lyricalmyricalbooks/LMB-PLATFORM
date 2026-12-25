import { describe, expect, it } from "vitest";
import { draftProblem, isActiveIssue, missedBy, reachedText, readersText, type NewsletterIssue } from "./newsletterIssues";

describe("newsletter card words", () => {
  it("counts people plainly", () => {
    expect(reachedText({ status: "sending", sent: 120, audience: 340 })).toBe("120 of 340 people");
    expect(reachedText({ status: "sent", sent: 1, audience: 3 })).toBe("1 person");
    expect(reachedText({ status: "queued", sent: 0, audience: 1 })).toBe("0 of 1 person");
  });
  it("knows which newsletters are still going", () => {
    expect(isActiveIssue({ status: "queued" })).toBe(true);
    expect(isActiveIssue({ status: "sending" })).toBe(true);
    expect(isActiveIssue({ status: "paused" })).toBe(false);
  });
  it("matches the server's draft rules", () => {
    const ok = { subject: "Hi", body: "Hello", buttonText: "", buttonUrl: "" };
    expect(draftProblem(ok)).toBe("");
    expect(draftProblem({ ...ok, subject: " " })).toMatch(/subject/);
    expect(draftProblem({ ...ok, buttonText: "Go" })).toMatch(/web address/);
    expect(draftProblem({ ...ok, buttonText: "Go", buttonUrl: "http://x.example" })).toMatch(/https/);
  });
});

describe("the people an issue missed", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  const sent = { id: "n1", subject: "Spring", status: "sent", tracked: true, sent: 40, finishedAt: "2026-12-20T12:00:00Z", results: { opened: 25, clicked: 0, bought: 0, sold: 0, items: [], links: [] } } as NewsletterIssue;
  it("offers them once a day has passed", () => {
    expect(missedBy(sent, [sent], now)).toEqual({ n: 15, soon: false, again: null });
    expect(missedBy({ ...sent, finishedAt: "2026-12-25T02:00:00Z" }, [], now)?.soon).toBe(true);
  });
  it("shows the second one instead of offering a third, unless that was stopped", () => {
    const again = { ...sent, id: "n2", to: "unopened", group: { id: "n1", name: "Spring" }, status: "scheduled" } as NewsletterIssue;
    expect(missedBy(sent, [sent, again], now)?.again?.id).toBe("n2");
    expect(missedBy(sent, [sent, { ...again, status: "cancelled" }], now)?.again).toBeNull();
    expect(readersText(again, 15)).toBe("15 people who didn't open “Spring”");
  });
  it("says nothing for one nobody counted, or that everyone opened", () => {
    expect(missedBy({ ...sent, tracked: false }, [], now)).toBeNull();
    expect(missedBy({ ...sent, results: { ...sent.results!, opened: 40 } }, [], now)).toBeNull();
  });
});
