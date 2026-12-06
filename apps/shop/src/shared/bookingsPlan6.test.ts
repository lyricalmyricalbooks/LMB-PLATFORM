import { describe, it, expect } from "vitest";
import {
  expandRecurringSeries,
  pickNextWaitlistCandidate,
  cleanVideoMeetingLink,
  buildCalendarUpsertEvent,
} from "./bookingsPlan6";

describe("bookingsPlan6", () => {
  it("expands weekly recurring series and skips exception dates", () => {
    const occs = expandRecurringSeries({
      startIso: "2026-12-01T15:00:00.000Z",
      durationMinutes: 60,
      frequency: "weekly",
      count: 4,
      exceptions: ["2026-12-15"],
    });
    expect(occs).toHaveLength(3);
    expect(occs.map((o) => o.startIso.slice(0, 10))).toEqual(["2026-12-01", "2026-12-08", "2026-12-22"]);
  });

  it("picks FIFO waitlist candidate matching service and staff", () => {
    const entries = [
      { id: "w2", email: "b@x.com", serviceId: "srv1", staffId: "st1", status: "waiting" as const, createdAt: "2026-12-01T12:00:00Z" },
      { id: "w1", email: "a@x.com", serviceId: "srv1", staffId: "st1", status: "waiting" as const, createdAt: "2026-12-01T10:00:00Z" },
    ];
    const picked = pickNextWaitlistCandidate(entries, { serviceId: "srv1", staffId: "st1" }, Date.parse("2026-12-02T10:00:00Z"), 30);
    expect(picked?.entry.id).toBe("w1");
    expect(picked?.claimExpiresAt).toBe("2026-12-02T10:30:00.000Z");
  });

  it("validates allowed video links and builds two-way calendar upsert payloads", () => {
    expect(cleanVideoMeetingLink("https://us02web.zoom.us/j/123456")).toBe("https://us02web.zoom.us/j/123456");
    expect(cleanVideoMeetingLink("javascript:alert(1)")).toBeNull();
    expect(cleanVideoMeetingLink("https://evil.example/meet")).toBeNull();

    const ev = buildCalendarUpsertEvent(
      {
        id: "bk1",
        serviceName: "Portfolio Review",
        customerName: "Ada",
        startIso: "2026-12-10T14:00:00Z",
        endIso: "2026-12-10T15:00:00Z",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
      },
      { name: "Moth Press" },
    );
    expect(ev.status).toBe("CONFIRMED");
    expect(ev.location).toBe("https://meet.google.com/abc-defg-hij");
  });
});
