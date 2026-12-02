import { describe, expect, it } from "vitest";
import { latestPosts, postCard, postDate, postExcerpt } from "./blogPosts";
import { blogSource } from "../../components/SectionComponents";

const page = (o: any) => ({ id: o.slug, title: o.slug, body: "", status: "published", createdAt: "2026-01-01T10:00:00Z", ...o });

describe("blog posts", () => {
  it("lists published posts only, newest first, and never ordinary pages", () => {
    const pages = [
      page({ slug: "about" }),
      page({ slug: "old", kind: "post", publishedOn: "2026-03-01" }),
      page({ slug: "new", kind: "post", publishedOn: "2026-11-30" }),
      page({ slug: "draft", kind: "post", status: "draft", publishedOn: "2026-12-01" }),
      page({ slug: "members", kind: "post", status: "members", publishedOn: "2026-12-01" }),
    ];
    expect(latestPosts(pages).map((p) => p.slug)).toEqual(["new", "old"]);
    expect(latestPosts(pages, { limit: 1 }).map((p) => p.slug)).toEqual(["new"]);
    // Studio's preview also shows drafts, so a post being written appears in its sections.
    expect(latestPosts(pages, { withDrafts: true }).map((p) => p.slug)).toEqual(["draft", "new", "old"]);
  });

  it("falls back to the day it was made, its opening words and its first picture", () => {
    const p = page({ slug: "x", kind: "post", body: `<p>Hello there.</p><img src="https://img.example/a.jpg">` });
    expect(postDate(p)).toBe("2026-01-01");
    expect(postExcerpt(p)).toBe("Hello there.");
    expect(postCard(p)).toMatchObject({ title: "x", date: "2026-01-01", imageUrl: "https://img.example/a.jpg", linkUrl: "/page/x" });
    expect(postCard({ ...p, excerpt: "Own words", coverImage: "https://img.example/c.jpg" })).toMatchObject({ excerpt: "Own words", imageUrl: "https://img.example/c.jpg" });
  });

  it("keeps a Blog posts section saved with typed cards showing those cards", () => {
    expect(blogSource({ items: [{ title: "Typed" }] })).toBe("cards");
    expect(blogSource({ items: [] })).toBe("posts");
    expect(blogSource({ source: "cards", items: [] })).toBe("cards");
    expect(blogSource({ source: "posts", items: [{ title: "Typed" }] })).toBe("posts");
  });
});
