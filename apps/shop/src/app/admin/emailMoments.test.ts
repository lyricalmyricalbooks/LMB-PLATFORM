import { describe, expect, it } from "vitest";
import { EMAIL_MOMENTS, plainTokens, tokenLabel, whenLine } from "./emailMoments";
import { PLACEHOLDERS } from "./emailTemplateChecks";

describe("the Emails list", () => {
  it("shows every customer email once", () => {
    const ids = EMAIL_MOMENTS.flatMap((m) => m.emails.map((e) => e.id)).sort();
    expect(ids).toEqual(Object.keys(PLACEHOLDERS).sort());
  });
  it("says when each goes, with the owner's own timing", () => {
    expect(whenLine("still_thinking", { delayHours: 72 })).toBe("3 days after they looked at something");
    expect(whenLine("review_request", { delayDays: 1 })).toBe("1 day after it ships");
    expect(whenLine("review_request")).toBe("14 days after it ships");
  });
  it("has a plain name for every detail", () => {
    const raw = [...new Set(Object.values(PLACEHOLDERS).flat())].filter((n) => tokenLabel(n) === n.replace(/_/g, " "));
    expect(raw).toEqual([]);
    expect(plainTokens("{{order_id}} and {{typo}}")).toBe("“Order number” and {{typo}}");
  });
});
