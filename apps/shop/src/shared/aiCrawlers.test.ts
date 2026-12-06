import { describe, expect, it } from "vitest";
import { AI_CRAWLERS, AI_SEARCH_CRAWLERS, AI_TRAINING_CRAWLERS, aiCrawlersAllowed, aiSearchAllowed, aiTrainingAllowed, robotsFor, withAiCrawlersBlocked } from "./aiCrawlers";

const ROBOTS = "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\n\nSitemap: https://shop.example/sitemap.xml\n";

describe("AI crawler switch", () => {
  it("is on unless the owner turned it off", () => {
    expect(aiCrawlersAllowed(undefined)).toBe(true);
    expect(aiCrawlersAllowed({})).toBe(true);
    expect(aiCrawlersAllowed({ aiCrawlers: true })).toBe(true);
    expect(aiCrawlersAllowed({ aiCrawlers: "no" })).toBe(true);
    expect(aiCrawlersAllowed({ aiCrawlers: false })).toBe(false);
  });

  it("leaves the file as it is when AI tools may read the shop", () => {
    expect(robotsFor(ROBOTS, {})).toBe(ROBOTS);
  });

  it("asks every AI reader to stay away, keeping everyone else's rules and the sitemap", () => {
    const out = robotsFor(ROBOTS, { aiCrawlers: false });
    expect(out.startsWith("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\n")).toBe(true);
    for (const name of AI_CRAWLERS) expect(out).toContain(`User-agent: ${name}\nDisallow: /\n`);
    expect(out.trimEnd().endsWith("Sitemap: https://shop.example/sitemap.xml")).toBe(true);
    expect(out.match(/^Sitemap:/gm)).toHaveLength(1);
  });

  it("never blocks Google Search, Google Shopping or the social feeds", () => {
    const out = withAiCrawlersBlocked(ROBOTS);
    for (const name of ["Googlebot", "Googlebot-Image", "Storebot-Google", "Google-InspectionTool", "Bingbot", "facebookexternalhit", "Pinterestbot"]) {
      expect(out).not.toMatch(new RegExp(`^User-agent: ${name}$`, "m"));
    }
  });

  it("is safe to run twice and works on a file with no sitemap line", () => {
    const once = withAiCrawlersBlocked(ROBOTS);
    expect(withAiCrawlersBlocked(once)).toBe(once);
    const bare = withAiCrawlersBlocked("User-agent: *\nAllow: /");
    expect(bare.startsWith("User-agent: *\nAllow: /\n\n# AI tools")).toBe(true);
    expect(bare).toContain("User-agent: GPTBot\nDisallow: /\n");
  });

  it("supports splitting AI search engines (allowed) from AI training scrapers (blocked)", () => {
    expect(aiSearchAllowed({ aiSearchCrawlers: true, aiTrainingCrawlers: false })).toBe(true);
    expect(aiTrainingAllowed({ aiSearchCrawlers: true, aiTrainingCrawlers: false })).toBe(false);
    const out = robotsFor(ROBOTS, { aiSearchCrawlers: true, aiTrainingCrawlers: false });
    for (const bot of AI_TRAINING_CRAWLERS) expect(out).toContain(`User-agent: ${bot}\nDisallow: /\n`);
    for (const bot of AI_SEARCH_CRAWLERS) expect(out).not.toContain(`User-agent: ${bot}\nDisallow: /\n`);
  });
});
