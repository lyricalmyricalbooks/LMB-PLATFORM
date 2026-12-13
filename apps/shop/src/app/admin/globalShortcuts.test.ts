import { describe, it, expect } from "vitest";
import { matchShortcut, isEditableTarget } from "./globalShortcuts";

describe("globalShortcuts", () => {
  it("matches Cmd/Ctrl+K even inside inputs and ignores letter chords in editable targets", () => {
    const inputEl = { tagName: "INPUT", isContentEditable: false };
    expect(isEditableTarget(inputEl)).toBe(true);
    expect(matchShortcut({ key: "k", metaKey: true, target: inputEl })).toEqual({
      action: "open_search",
      nextChord: null,
    });
    expect(matchShortcut({ key: "g", target: inputEl })).toEqual({ action: null, nextChord: null });
  });

  it("matches g + destination navigation chords and ? help", () => {
    const first = matchShortcut({ key: "g" });
    expect(first).toEqual({ action: null, nextChord: "g" });
    expect(matchShortcut({ key: "o", pendingChord: first.nextChord })).toEqual({
      action: "go_orders",
      nextChord: null,
    });
    expect(matchShortcut({ key: "?" })).toEqual({ action: "open_help", nextChord: null });
  });
});

it("never repurposes a modified second key", () => {
  for (const flags of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
    expect(matchShortcut({ key: "c", pendingChord: "g", ...flags })).toEqual({ action: null, nextChord: null });
  }
});
