import { describe, expect, it } from "vitest";
import type { AdminAlert } from "./adminAlerts";
import { hideAlert, isHidden, newerHides, NO_HIDES, readHides, showAlert, showAllAlerts } from "./alertHides";

const now = Date.parse("2026-12-24T12:00:00Z"), DAY = 864e5;
const a = (tone: AdminAlert["tone"], action: AdminAlert["action"] = "orders"): AdminAlert => ({ id: "x", tone, title: "", detail: "", orderIds: ["o1"], action });

describe("alerts hidden for a while", () => {
  it("brings an urgent one back the next day and any other after a week", () => {
    for (const [tone, days] of [["danger", 1], ["warning", 7], ["info", 7]] as const) {
      const hides = hideAlert(NO_HIDES, a(tone), now);
      expect(isHidden(hides, a(tone), now + days * DAY - 1)).toBe(true);
      expect(isHidden(hides, a(tone), now + days * DAY)).toBe(false);
    }
  });
  it("comes back at once when a new order joins", () => {
    expect(isHidden(hideAlert(NO_HIDES, a("warning"), now), { ...a("warning"), orderIds: ["o1", "o2"] }, now)).toBe(false);
  });
  it("brings one back and leaves the others hidden", () => {
    const other = { ...a("warning"), id: "y" };
    const hides = showAlert(hideAlert(hideAlert(NO_HIDES, a("warning"), now), other, now), other, now);
    expect([isHidden(hides, a("warning"), now), isHidden(hides, other, now)]).toEqual([true, false]);
  });
  it("never hides a check that couldn't finish", () => {
    expect(isHidden(hideAlert(NO_HIDES, a("warning", "retry"), now), a("warning", "retry"), now)).toBe(false);
  });
  it("brings alerts hidden for good by the old list back within a day", () => {
    const hides = readHides(JSON.stringify(["x:o1", 7]), now);
    expect(isHidden(hides, a("warning"), now + 1)).toBe(true);
    expect(isHidden(hides, a("warning"), now + DAY)).toBe(false);
    expect(hides.at).toBe(0); // anything saved on the account wins over it
  });
  it("reads a broken, finished or far-off entry as not hidden", () => {
    for (const raw of ["", "nope", "null", "3", "{}", JSON.stringify({ at: 1, until: { "x:o1": "soon" } }), JSON.stringify({ at: 1, until: { "x:o1": now - 1 } }), JSON.stringify({ at: 1, until: { "x:o1": now + 400 * DAY } })])
      expect(isHidden(readHides(raw, now), a("warning"), now), raw).toBe(false);
  });
  it("takes whichever copy changed last, so showing them all again wins too", () => {
    const hidden = hideAlert(NO_HIDES, a("warning"), now), shown = showAllAlerts(now + 1);
    expect(newerHides(hidden, shown)).toBe(shown);
    expect(newerHides(shown, hidden)).toBe(shown);
    expect(newerHides(hidden, null)).toBe(hidden);
  });
});
