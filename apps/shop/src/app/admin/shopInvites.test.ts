import { describe, expect, it } from "vitest";
import { billWords, emailLink, inviteDay, inviteWords, offerLine, shopLine, shortLink } from "./shopInvites";

const NOW = Date.parse("2026-12-24T15:00:00Z");
const MONTH = { months: 1, amount: "" };

describe("Refer a shop's words", () => {
  it("says what each side gets, however the platform has set it", () => {
    expect(offerLine(MONTH)).toBe("When they start paying, you each get a month's fee free.");
    expect(offerLine({ months: 2, amount: "" })).toBe("When they start paying, you each get 2 months' fees free.");
    expect(offerLine({ months: 0, amount: "$7.50" })).toBe("When they start paying, you each get $7.50 off your bills.");
  });

  it("puts the link in the email and the message", () => {
    const invite = { link: "https://platform.example/from/moth-press", offer: MONTH };
    expect(inviteWords(invite).body).toContain("we each get a free month once your free trial is over:\n\nhttps://platform.example/from/moth-press");
    expect(emailLink(invite)).toMatch(/^mailto:\?subject=A%20shop%20of%20your%20own&body=Hi/);
    expect(shortLink(invite.link)).toBe("platform.example/from/moth-press");
  });

  it("names the bill's lines plainly, in one language", () => {
    expect(billWords({ words: "Colophon plan", kind: "fee" })).toBe("Monthly fee");
    expect(billWords({ words: "Free month, Juniper Tea / Mois gratuit, Juniper Tea", kind: "free-month" })).toBe("Free month, Juniper Tea");
    expect(billWords({ words: "Running cost, October 2026", kind: "running-cost" })).toBe("Running cost, October 2026");
    expect(billWords({ words: "Colophon fee" })).toBe("Colophon fee");
  });

  it("says where each invited shop is", () => {
    const line = (state: string, until?: string) => shopLine({ state, until }, MONTH, NOW);
    expect(line("opened")).toBe("Started signing up");
    expect(line("trial", "2027-01-02T12:00:00Z")).toBe("On their free trial until January 2, 2027");
    expect(line("trial", "2026-12-30T12:00:00Z")).toBe("On their free trial until December 30");
    expect(line("waiting")).toBe("Trial over, not paying yet");
    expect(line("paid")).toBe("Paid their first bill. You both got a free month.");
    expect(line("left")).toBe("Didn't stay");
    // A state this admin doesn't know yet, or one that earned nothing, never claims a free month.
    expect(line("paid-only")).toBe("Paid their first bill");
    expect(inviteDay("2026-12-02T15:00:00Z", NOW)).toBe("December 2");
  });
});
