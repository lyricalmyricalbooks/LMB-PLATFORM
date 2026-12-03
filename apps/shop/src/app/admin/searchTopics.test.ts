import { describe, expect, it } from "vitest";
import { filterSearchTopics, SEARCH_TOPICS } from "./searchTopics";

describe("searchTopics", () => {
  it("keeps combined-only and shipping topics gated by shop capabilities", () => {
    const basic = filterSearchTopics(SEARCH_TOPICS, { combined: false, servicesOnly: true, hasAccountLink: false });
    expect(basic.some((t) => t.id === "topic-shipping")).toBe(false);
    expect(basic.some((t) => t.id === "topic-fair-mode")).toBe(false);
    expect(basic.some((t) => t.id === "topic-account")).toBe(false);
    expect(basic.some((t) => t.id === "topic-domain")).toBe(true);

    const full = filterSearchTopics(SEARCH_TOPICS, { combined: true, servicesOnly: false, hasAccountLink: true });
    expect(full.some((t) => t.id === "topic-shipping")).toBe(true);
    expect(full.some((t) => t.id === "topic-fair-mode")).toBe(true);
    expect(full.some((t) => t.id === "topic-account")).toBe(true);
  });

  it("uses plain owner-friendly words with no technical jargon", () => {
    const allText = SEARCH_TOPICS.map((t) => `${t.label} ${t.keywords.join(" ")}`).join(" ").toLowerCase();
    expect(allText).not.toMatch(/\b(firebase|firestore|webhook|oauth|dns|api)\b/);
  });
});
