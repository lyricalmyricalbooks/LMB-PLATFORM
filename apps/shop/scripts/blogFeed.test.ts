import { describe, expect, it } from "vitest";
import { blogFeedXml, feedPosts } from "./blogFeed.mjs";
import { pageLive, publishedFingerprint } from "./publicStorefrontData.mjs";

const NOW = "2026-12-02T18:00:00.000Z";
const post = (o: any) => ({ id: o.slug, kind: "post", status: "published", body: "<p>Words &amp; more.</p>", createdAt: "2026-11-01T00:00:00Z", ...o });

describe("blog feed", () => {
  it("lists live posts newest first and leaves out drafts, pages and scheduled posts", () => {
    const pages = [
      { id: "about", slug: "about", status: "published", body: "" },
      post({ slug: "old", publishedOn: "2026-10-01" }),
      post({ slug: "new", publishedOn: "2026-12-01", author: "Ana", tags: ["News"] }),
      post({ slug: "later", publishedOn: "2026-12-20" }),
      post({ slug: "draft", status: "draft", publishedOn: "2026-11-20" }),
    ];
    expect(feedPosts(pages, NOW).map((p: any) => p.slug)).toEqual(["new", "old"]);
    const xml = blogFeedXml("https://shop.example/", pages, { shopName: "Shop & Co", now: NOW });
    expect(xml).toContain("<link>https://shop.example/page/new</link>");
    expect(xml).toContain("<dc:creator>Ana</dc:creator>");
    expect(xml).toContain("<category>News</category>");
    expect(xml).toContain("<description>Words &amp; more.</description>");
    expect(xml).not.toContain("later");
  });

  it("writes nothing for a shop without posts", () => {
    expect(blogFeedXml("https://shop.example", [{ id: "a", slug: "a", status: "published" }], { now: NOW })).toBe("");
  });

  it("a scheduled post goes live on its day in the shop's time, and the fingerprint changes that day", () => {
    const p = post({ slug: "s", publishedOn: "2026-12-03" });
    expect(pageLive(p, "2026-12-03T04:00:00.000Z")).toBe(false); // 11 PM on the 2nd in Toronto
    expect(pageLive(p, "2026-12-03T06:00:00.000Z")).toBe(true);
    const data = { books: [], pages: [p], settings: {} };
    expect(publishedFingerprint(data, "2026-12-02T12:00:00.000Z")).not.toBe(publishedFingerprint(data, "2026-12-03T12:00:00.000Z"));
  });
});
