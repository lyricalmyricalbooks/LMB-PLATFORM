import { describe, expect, it } from "vitest";
import { accessRows, lastSeenWords } from "./accessPeople";
import { activityDays, activityPart, activityWords } from "./activityLog";
import { deliveryAdvice, emailsTo } from "./emailSenderView";
import { answerCounts, questionAnswers } from "./questions/questionAnswers";
import { newQuestion } from "./questions/questionsView";
import { ROLE_CAN } from "./TeamPerson";
import { TEAM_ROLES } from "./adminAccess";

const now = new Date("2026-12-25T15:00:00Z").getTime();
const ago = (d: number) => new Date(now - d * 864e5).toISOString();

describe("Security › Who can get in", () => {
  it("lists full access, then people gone quiet and invites never used first", () => {
    const rows = accessRows([
      { email: "a@x.example", role: "owner", joinedAt: ago(300), lastSignInAt: ago(3) },
      { email: "b@x.example", role: "staff", joinedAt: ago(300), lastSignInAt: ago(120) },
      { email: "c@x.example", role: "bookkeeper", addedAt: ago(20) },
      { email: "d@x.example", role: "staff", joinedAt: ago(9), lastSignInAt: ago(2) },
      { email: "e@x.example", role: "staff", addedAt: ago(3) },
    ], now);
    expect(rows.map((r) => [r.email[0], r.why])).toEqual([["b", "quiet"], ["c", "invite"], ["a", "full"]]);
    expect(rows[0].note).toBe("Last here 4 months ago");
  });
  it("says when someone was last here", () => {
    expect([0, 1, 59, 120].map((d) => lastSeenWords({ lastSignInAt: ago(d) }, now))).toEqual(["Today", "1 day ago", "59 days ago", "4 months ago"]);
    expect(lastSeenWords({}, now)).toBe("Not yet");
  });
  it("has words for every role", () => { for (const r of TEAM_ROLES) expect(ROLE_CAN[r].can.length && ROLE_CAN[r].cannot.length).toBeGreaterThan(0); });
});

describe("Checkout questions › answers", () => {
  const q = { ...newQuestion("pick"), id: "wrap", label: "Wrap?", choices: [{ id: "a", label: "Plain" }, { id: "b", label: "Ribbon" }] };
  const order = (id: string, value: string, more = {}) => ({ id, createdAt: ago(Number(id)), answers: [{ id: "wrap", kind: "pick", label: "Wrap?", value }], ...more });
  const orders = [order("3", "Ribbon"), order("1", "Ribbon"), order("2", "Old choice"), order("4", "Plain", { isTest: true }), order("5", "Plain", { status: "cancelled" })];
  it("counts each choice, keeps ones nobody picked and ones no longer offered, and leaves out tests and cancelled orders", () => {
    const a = questionAnswers(q, orders, "2026-12-25");
    expect(a.choices.map((c) => [c.name, c.value])).toEqual([["Ribbon", 2], ["Old choice", 1], ["Plain", 0]]);
    expect(a.all.map((x) => x.order.id)).toEqual(["1", "2", "3"]);
    expect(answerCounts(orders)).toEqual({ wrap: 3 });
  });
  it("lists the days still to come", () => {
    const d = { ...newQuestion("date"), id: "when" };
    const on = (value: string) => ({ id: value, answers: [{ id: "when", kind: "date", label: "When?", value }] });
    expect(questionAnswers(d, [on("2026-12-20"), on("2026-12-29"), on("2026-12-28")], "2026-12-25").days.map((x) => x.key)).toEqual(["2026-12-28", "2026-12-29"]);
  });
});

describe("Emails › one person", () => {
  it("finds their emails whatever the case and says what to do", () => {
    const rows = [{ id: "1", to: "Ada@x.example", status: "failed", error: "552 Mailbox full" }, { id: "2", to: "ben@x.example", status: "sent" }];
    expect(emailsTo(rows, "ada@x.example ").map((r) => r.id)).toEqual(["1"]);
    expect(deliveryAdvice(rows[0])).toContain("inbox is full");
    expect(deliveryAdvice(rows[1])).toBe("");
  });
});

describe("Activity logs", () => {
  it("reads in plain words, whatever wrote the line", () => {
    expect(activityWords({ message: "Updated settings: taxes, someNewThing" })).toBe("Changed settings: sales tax, some new thing");
    expect(activityWords({ message: "Created campaign: WINTER10" })).toBe("Created discount: WINTER10");
    expect(activityWords({ message: "Assigned 3 books to shipping profile: abc123" })).toBe("Assigned 3 books to a shipping profile");
    expect(activityWords({ type: "restore", day: "2026-12-01" })).toBe("Brought back a backup from 2026-12-01");
    expect(activityPart({ type: "something" })).toBe("other");
  });
  it("puts the lines under their day", () => {
    const at = new Date(now);
    const days = activityDays([{ id: "a", type: "orders", message: "x", createdAt: ago(0) }, { id: "b", type: "orders", message: "y", createdAt: ago(1) }, { id: "c", type: "orders", message: "z", createdAt: "bad" }], at);
    expect(days.map((d) => d.day)).toEqual(["Today", "Yesterday", "Earlier"]);
  });
});
