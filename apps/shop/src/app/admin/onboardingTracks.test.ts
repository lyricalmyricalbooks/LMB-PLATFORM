import { describe, expect, it } from "vitest";
import {
  buildGuidedTrack,
  buildPracticeOrderDraft,
  buildSampleCatalogFor,
  filterOutSampleItems,
} from "./onboardingTracks";

describe("onboardingTracks (Pillar O4)", () => {
  it("selects moving, services, or fresh 5-step tracks and calculates minutes left", () => {
    const moving = buildGuidedTrack({ sellingToday: "moving", hasProducts: true });
    expect(moving.track).toBe("moving");
    expect(moving.steps[0]!.id).toBe("import-items");
    expect(moving.completedCount).toBe(1);
    expect(moving.nextStep?.id).toBe("pick-look");

    const services = buildGuidedTrack({ sells: "services" });
    expect(services.track).toBe("services");
    expect(services.steps[0]!.id).toBe("add-service");

    const fresh = buildGuidedTrack({ sells: "books", hasLook: true, hasProducts: true });
    expect(fresh.track).toBe("fresh");
    expect(fresh.percent).toBe(40);
    expect(fresh.minutesLeft).toBe(8);
  });

  it("creates sample items and cleanly removes only samples when cleared", () => {
    const samples = buildSampleCatalogFor("books");
    expect(samples).toHaveLength(3);
    const mixed = [...samples, { id: "real-1", title: "My Real Book", isSample: false as const }];
    const cleaned = filterOutSampleItems(mixed);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0]!.id).toBe("real-1");
  });

  it("builds a zero-risk practice order draft", () => {
    const draft = buildPracticeOrderDraft({
      book: { id: "b1", title: "Winter Notes", price: 22 },
      currency: "cad",
      buyerEmail: "Owner@Example.com",
    });
    expect(draft.practice).toBe(true);
    expect(draft.currency).toBe("CAD");
    expect(draft.buyerEmail).toBe("owner@example.com");
    expect(draft.total).toBe(22);
  });
});
