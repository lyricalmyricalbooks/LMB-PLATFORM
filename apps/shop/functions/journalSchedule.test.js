import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { runJournalSchedule } = require("./journalSchedule");

describe("runJournalSchedule", () => {
  it("publishes due scheduled posts and leaves future posts scheduled", async () => {
    const updates = [];
    const docs = [
      { id: "p1", data: () => ({ status: "scheduled", publishedAt: "2026-12-05T10:00:00Z" }), ref: { update: vi.fn((u) => updates.push(["p1", u])) } },
      { id: "p2", data: () => ({ status: "scheduled", publishedAt: "2026-12-06T10:00:00Z" }), ref: { update: vi.fn((u) => updates.push(["p2", u])) } },
    ];
    const db = {
      collection: () => ({
        where: () => ({
          limit: () => ({
            get: async () => ({ empty: false, docs }),
          }),
        }),
      }),
    };
    const res = await runJournalSchedule(db, Date.parse("2026-12-05T12:00:00Z"));
    expect(res.published).toBe(1);
    expect(updates).toHaveLength(1);
    expect(updates[0][0]).toBe("p1");
    expect(updates[0][1].status).toBe("published");
  });
});
