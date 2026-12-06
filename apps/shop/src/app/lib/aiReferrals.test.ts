import { describe, it, expect } from "vitest";
import { classifyAiReferrer, summarizeAiTraffic } from "./aiReferrals";

describe("aiReferrals (Pillar 6)", () => {
  it("classifies AI answer-engine referrers and utm_source tags", () => {
    expect(classifyAiReferrer("https://chatgpt.com/c/123")).toEqual({ isAi: true, engine: "ChatGPT" });
    expect(classifyAiReferrer("https://www.perplexity.ai/search/foo")).toEqual({ isAi: true, engine: "Perplexity" });
    expect(classifyAiReferrer("", "claude")).toEqual({ isAi: true, engine: "Claude" });
    expect(classifyAiReferrer("https://www.google.com/")).toEqual({ isAi: false, engine: null });
  });

  it("summarizes AI sessions, orders, revenue, and conversion rate cleanly", () => {
    const summary = summarizeAiTraffic(
      [{ referrer: "https://chatgpt.com/" }, { referrer: "https://perplexity.ai/" }, { referrer: "https://google.com/" }],
      [{ referrer: "https://chatgpt.com/", total: 48, paymentStatus: "paid" }],
    );
    expect(summary.totalAiSessions).toBe(2);
    expect(summary.totalAiOrders).toBe(1);
    expect(summary.totalAiRevenue).toBe(48);
    expect(summary.conversionRatePct).toBe(50);
  });
});
