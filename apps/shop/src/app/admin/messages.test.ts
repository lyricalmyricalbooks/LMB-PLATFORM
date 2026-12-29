import { describe, expect, it, vi } from "vitest";
vi.mock("../../lib/firebase", () => ({ firestore: {}, db: {} }));
vi.mock("../../lib/firebaseApp", () => ({ app: {}, db: {}, appCheck: null, authState: { loaded: true } }));
vi.mock("../../lib/firestoreLite", () => ({ liteDb: {}, liteFirestore: {} }));
import { filterMessages, formAnswers, inFolder, lastSevenDays, restoredStatus, waitingLongest, type ContactMessage } from "./Messages";

const m = (id: string, status: ContactMessage["status"], extra: Partial<ContactMessage> = {}): ContactMessage =>
  ({ id, name: `N${id}`, email: `${id}@x.com`, message: "hello", status, ...extra });

describe("contact message inbox filters", () => {
  const all = [m("a", "new"), m("b", "emailed"), m("c", "read", { message: "wholesale query" }), m("d", "archived")];
  it("inbox hides archived, unread keeps new + emailed", () => {
    expect(filterMessages(all, "inbox", "").map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(filterMessages(all, "unread", "").map((x) => x.id)).toEqual(["a", "b"]);
    expect(filterMessages(all, "archived", "").map((x) => x.id)).toEqual(["d"]);
  });
  it("keeps the open message in Unread once it is read, and lets it go when it is archived", () => {
    expect(inFolder(all, "unread", "", "c").map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(inFolder(all, "unread", "", "d").map((x) => x.id)).toEqual(["a", "b"]);
    expect(inFolder(all, "archived", "", "c").map((x) => x.id)).toEqual(["d"]);
  });
  it("searches name, email and text", () => {
    expect(filterMessages(all, "inbox", "WHOLESALE").map((x) => x.id)).toEqual(["c"]);
  });
  it("replied folder lists replied (not archived) messages; archive restores keep replied", () => {
    const list = [m("a", "replied"), m("b", "read", { replies: [{ at: "x", body: "hi" }] }), m("c", "read"), m("d", "archived", { replies: [{ at: "x", body: "y" }] })];
    expect(filterMessages(list, "replied", "").map((x) => x.id)).toEqual(["a", "b"]);
    expect(restoredStatus(list[3])).toBe("replied");
    expect(restoredStatus(list[2])).toBe("read");
  });
});

describe("form messages (Studio forms, 2 December 2026)", () => {
  const base = { id: "f1", name: "Ada", email: "ada@example.com", status: "new" as const };
  it("shows a form's answered questions, and hides a message that only repeats them", () => {
    const answers = [{ label: "How many?", value: "3" }, { label: "When", value: "" }];
    expect(formAnswers({ ...base, message: "How many?: 3", answers })).toEqual({ rows: [{ label: "How many?", value: "3" }], messageIsAnswers: true });
    expect(formAnswers({ ...base, message: "Gift wrap please", answers }).messageIsAnswers).toBe(false);
    expect(formAnswers({ ...base, message: "Hello" })).toEqual({ rows: [], messageIsAnswers: false });
  });
  it("finds a message by its form's name", () => {
    expect(filterMessages([{ ...base, message: "x", form: "Custom order" }], "inbox", "custom").map(m => m.id)).toEqual(["f1"]);
  });
});

describe("the board at the top of Messages", () => {
  const now = new Date(2026, 0, 2, 12); // two days into a new year, so the week crosses it
  const at = (month: number, day: number, year = 2025) => new Date(year, month, day, 9).toISOString();
  it("counts the last seven days, today last, and leaves older messages out", () => {
    const list = [m("a", "new", { createdAt: at(0, 2, 2026) }), m("b", "read", { createdAt: at(11, 31) }), m("c", "new", { createdAt: at(11, 31) }), m("old", "new", { createdAt: at(11, 20) })];
    expect(lastSevenDays(list, now).map((d) => d.count)).toEqual([0, 0, 0, 0, 2, 0, 1]);
  });
  it("leads with the unread message that has waited longest", () => {
    const list = [m("new", "new", { createdAt: at(11, 30) }), m("older", "new", { createdAt: at(11, 28) }), m("answered", "replied", { createdAt: at(11, 1) }), m("filed", "archived", { createdAt: at(11, 1) })];
    expect(waitingLongest(list)?.id).toBe("older");
    expect(waitingLongest([list[2], list[3]])).toBeNull();
  });
});
