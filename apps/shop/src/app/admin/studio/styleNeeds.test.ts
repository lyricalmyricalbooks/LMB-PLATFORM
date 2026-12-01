// Controls that wait for another switch (styleSchema NEEDS): Studio says so instead of a control that seems broken.
import { describe, expect, it } from "vitest";
import { STYLE_GROUPS, needFor, unmetNeed } from "./styleSchema";

describe("controls that wait for a switch", () => {
  it("announcement controls wait for the bar, the ticker speed for the ticker", () => {
    expect(unmetNeed("announcementBg", { showAnnouncement: false })).toMatchObject({ key: "showAnnouncement" });
    expect(unmetNeed("announcementBg", { showAnnouncement: true })).toBeNull();
    expect(unmetNeed("announcementBg", {})).toBeNull();
    expect(unmetNeed("announcementSpeed", { announcementScrolling: false })).toMatchObject({ key: "announcementScrolling" });
    expect(unmetNeed("showAnnouncement", { showAnnouncement: false })).toBeNull();
  });

  it("bag badges wait for the badge row, the Back arrow for the Back link", () => {
    for (const k of ["cartDrawerShowSecureBadge", "cartDrawerShowTrackedBadge", "cartDrawerShowReturnsBadge"]) {
      expect(unmetNeed(k, { showCartTrustBadges: false })).toMatchObject({ key: "showCartTrustBadges" });
    }
    expect(unmetNeed("pdpShowBackArrow", { pdpShowBackLink: false })).toMatchObject({ key: "pdpShowBackLink" });
    expect(unmetNeed("pdpShowBackArrow", {})).toBeNull();
    expect(unmetNeed("backToTopPosition", { showBackToTop: false })).toMatchObject({ key: "showBackToTop" });
  });

  it("every switch a control waits for is itself a Style control", () => {
    const keys = new Set(STYLE_GROUPS.flatMap((g) => g.fields.map((f) => f.key)));
    for (const key of keys) {
      const need = needFor(key);
      if (need && need.key !== key) expect(keys.has(need.key), `${key} waits for ${need.key}`).toBe(true);
    }
  });
});
