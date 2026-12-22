import { describe, expect, it } from "vitest";
import { aiEngineOfSourceKey, aiVisitsLine } from "./aiReferrals";
import { referralSourceOf } from "./referralSource";

describe("visits from AI tools", () => {
  it("knows the stored source keys", () => {
    expect(["chatgpt.com", "chatgpt com", "chatgpt", "perplexity ai", "gemini", "claude.ai", "copilot microsoft com"].map(aiEngineOfSourceKey))
      .toEqual(["ChatGPT", "ChatGPT", "ChatGPT", "Perplexity", "Gemini", "Claude", "Copilot"]);
    expect(["google", "direct", "instagram", "openairfest"].map(aiEngineOfSourceKey)).toEqual([null, null, null, null]);
  });
  it("keeps Gemini apart from Google searches", () => {
    expect(referralSourceOf("https://gemini.google.com/app", "shop.example")).toBe("gemini");
    expect(referralSourceOf("https://www.google.ca/search?q=a", "shop.example")).toBe("google");
  });
  it("adds up AI visits and orders, and says nothing without visits", () => {
    expect(aiVisitsLine([{ source: "chatgpt com", visits: 3, orders: 1 }, { source: "instagram", visits: 9, orders: 2 }])).toEqual({ visits: 3, orders: 1 });
    expect(aiVisitsLine([{ source: "instagram", visits: 9, orders: 2 }])).toBeNull();
  });
});
