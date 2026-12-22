import { describe, expect, it } from "vitest";
import { orderNoteHtml } from "./orderNoteLine";

describe("orderNoteHtml", () => {
  it("shows the note, keeping its lines and nothing else of markup", () => {
    expect(orderNoteHtml({ orderNote: "For Ann <3\nNo prices please" })).toContain("For Ann &lt;3<br>No prices please");
  });
  it("adds nothing when there is no note", () => {
    expect(orderNoteHtml({ orderNote: "  " })).toBe("");
    expect(orderNoteHtml({})).toBe("");
  });
});
