import { describe, expect, it, vi } from "vitest";
vi.mock("../../lib/firebase", () => ({ firestore: {}, db: {} }));
vi.mock("../../lib/firebaseApp", () => ({ app: {}, db: {}, appCheck: null, authState: { loaded: true } }));
vi.mock("../../lib/firestoreLite", () => ({ liteDb: {}, liteFirestore: {} }));
import { filterMessages, formAnswers, restoredStatus, type ContactMessage } from "./Messages";

const m = (id: string, status: ContactMessage["status"], extra: Partial<ContactMessage> = {}): ContactMessage =>
  ({ id, name: `N${id}`, email: `${id}@x.com`, message: "hello", status, ...extra });

describe("contact message inbox filters", () => {
  const all = [m("a", "new"), m("b", "emailed"), m("c", "read", { message: "wholesale query" }), m("d", "archived")];
  it("inbox hides archived, unread keeps new + emailed", () => {
    expect(filterMessages(all, "inbox", "").map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(filterMessages(all, "unread", "").map((x) => x.id)).toEqual(["a", "b"]);
    expect(filterMessages(all, "archived", "").map((x) => x.id)).toEqual(["d"]);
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
