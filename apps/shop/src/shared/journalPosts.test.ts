import { describe, expect, it } from "vitest";
import { buildRssXml, cleanPost, isPostLive, postSlug } from "./journalPosts";

describe("journalPosts", () => {
  it("normalizes slugs and tags cleanly", () => {
    expect(postSlug("Édition Spéciale: Spring 2026!")).toBe("edition-speciale-spring-2026");
    const cleaned = cleanPost({
      title: "  New Risograph Zines  ",
      tags: ["Zines", "zines", " Printmaking ", ""],
      status: "published",
      publishedAt: "2026-12-01T12:00:00Z",
    });
    expect(cleaned.slug).toBe("new-risograph-zines");
    expect(cleaned.tags).toEqual(["Zines", "Printmaking"]);
    expect(cleaned.status).toBe("published");
  });

  it("evaluates live status for published and scheduled posts", () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    expect(isPostLive({ status: "draft", publishedAt: "2026-12-01T00:00:00Z" }, now)).toBe(false);
    expect(isPostLive({ status: "published", publishedAt: "2026-12-10T00:00:00Z" }, now)).toBe(true);
    expect(isPostLive({ status: "scheduled", publishedAt: "2026-12-05T11:59:00Z" }, now)).toBe(true);
    expect(isPostLive({ status: "scheduled", publishedAt: "2026-12-06T00:00:00Z" }, now)).toBe(false);
  });

  it("builds valid RSS XML for live posts only", () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    const xml = buildRssXml(
      { name: "Moth Press", url: "https://mothpress.example/", language: "en" },
      [
        { slug: "live-one", title: "Live & Direct", excerpt: "First post", status: "published", publishedAt: "2026-12-04T10:00:00Z", tags: ["News"] },
        { slug: "secret-draft", title: "Draft", excerpt: "Hidden", status: "draft", publishedAt: "2026-12-04T10:00:00Z" },
      ],
      now
    );
    expect(xml).toContain("<title>Moth Press</title>");
    expect(xml).toContain("<title>Live &amp; Direct</title>");
    expect(xml).toContain("https://mothpress.example/journal/live-one");
    expect(xml).not.toContain("secret-draft");
  });
});
