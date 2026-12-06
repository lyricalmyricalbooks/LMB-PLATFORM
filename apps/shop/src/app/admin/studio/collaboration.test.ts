import { describe, it, expect } from "vitest";
import { mergeDraftChanges, addDraftComment, resolveDraftComment } from "./collaboration";

describe("Studio collaboration", () => {
  it("merges non-overlapping draft edits cleanly and reports true conflicts", () => {
    const base = { siteName: "Moth Press", primaryColor: "#000000", font: "Inter" };
    const local = { siteName: "Moth & Ink", primaryColor: "#000000", font: "Serif" };
    const server = { siteName: "Moth Press", primaryColor: "#e8402a", font: "Mono" };

    const res = mergeDraftChanges({ base, local, server });
    expect(res.merged.siteName).toBe("Moth & Ink");
    expect(res.merged.primaryColor).toBe("#e8402a");
    expect(res.conflicts).toEqual([{ key: "font", localValue: "Serif", serverValue: "Mono" }]);
  });

  it("adds and resolves draft review comments", () => {
    const list = addDraftComment([], { author: "Julian", targetId: "hero-1", body: "Tighten spacing", now: "2026-12-06T10:00:00Z" });
    expect(list).toHaveLength(1);
    const resolved = resolveDraftComment(list, list[0].id, "Alex", "2026-12-06T11:00:00Z");
    expect(resolved[0].resolvedBy).toBe("Alex");
    expect(resolved[0].resolvedAt).toBe("2026-12-06T11:00:00Z");
  });
});
