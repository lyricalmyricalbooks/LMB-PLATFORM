import { describe, expect, it } from "vitest";
import { PLAYBOOKS, matchPlaybook, runPlaybook } from "./playbooks";

const NOW = new Date("2026-12-26T15:00:00Z");

describe("zero-AI helper playbooks (F16)", () => {
  it("matches English and Canadian French playbook prompts", () => {
    expect(matchPlaybook("Run the weekend sale prep")).toBe("weekend-sale");
    expect(matchPlaybook("préparation vente de fin de semaine")).toBe("weekend-sale");
    expect(matchPlaybook("Run the holiday check")).toBe("holiday-away");
    expect(matchPlaybook("vérification vacances")).toBe("holiday-away");
    expect(matchPlaybook("Run the launch checklist")).toBe("launch-check");
    expect(matchPlaybook("liste de lancement")).toBe("launch-check");
    expect(matchPlaybook("Run the month-end closeout")).toBe("month-end");
    expect(matchPlaybook("bilan fin de mois")).toBe("month-end");
    expect(matchPlaybook("Put the mug on sale 20% off")).toBeNull();
    expect(PLAYBOOKS).toHaveLength(4);
  });

  it("builds all four reports strictly from local records with zero customer PII", () => {
    const inputs = {
      books: [
        { id: "m1", title: "Blue Mug", status: "published", retailPrice: 20, isOnSale: true, salePrice: 16, trackInventory: true, stockLevel: 2, metaDescription: "" },
        { id: "l1", title: "Winter Print", status: "draft", retailPrice: 40, comingSoon: true, launchAt: "2027-01-02T12:00:00Z", trackInventory: true, stockLevel: 0 },
      ],
      orders: [
        {
          id: "o1", paymentStatus: "paid", status: "pending", fulfillmentStatus: "unfulfilled", total: 35, createdAt: "2026-12-20T12:00:00Z",
          customer: { name: "Jane Doe", email: "jane.doe@example.com", phone: "555-234-5678" },
        },
      ],
      discounts: [
        { code: "OLD10", isActive: true, expiryDate: "2026-12-01" },
        { code: "PRIV10", isActive: true, expiryDate: "2026-12-01", madeFor: "jane.doe@example.com" },
      ],
      settings: { linkPage: { on: true, layout: "stack", cards: [] }, design: { showUnderConstruction: false } },
      notices: [{ id: "slow-stock", title: "Slow item", why: "Not selling in 90 days." }],
      routines: { email: false, pausedUntil: "2026-12-30", jobs: [] },
    };

    for (const pb of PLAYBOOKS) {
      const report = runPlaybook(pb.id, inputs, NOW);
      const dump = JSON.stringify(report);
      expect(report.from).toContain("no AI");
      expect(dump).not.toMatch(/Jane Doe|jane\.doe@example\.com|555-234-5678|PRIV10/);
    }

    expect(runPlaybook("weekend-sale", inputs, NOW).groups[0].rows.find((r) => r.title === "Link page")?.figure).toBe("On");
    expect(runPlaybook("holiday-away", inputs, NOW).groups[0].rows.find((r) => r.title === "Routines while away")?.figure).toBe("Snoozed");
    expect(runPlaybook("launch-check", inputs, NOW).groups[0].rows.find((r) => r.title === "Stock ready")?.figure).toBe("1 at 0");
    expect(runPlaybook("month-end", inputs, NOW).groups[0].rows.find((r) => r.title === "Expired active codes")?.figure).toBe("1");
  });
});
