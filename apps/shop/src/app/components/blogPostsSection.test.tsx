import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogPostsSection } from "./SectionComponents";
import { shareSitePages } from "../features/site/sitePages";

const post = (slug: string, day: string, tags: string[]) => ({ id: slug, slug, title: slug, kind: "post", status: "published", publishedOn: day, tags, body: "", createdAt: "", updatedAt: "", order: 0, showInNav: false });

describe("Blog posts section", () => {
  const pages: any[] = [post("a", "2026-11-01", ["News"]), post("b", "2026-11-20", ["Events"]), post("later", "2099-01-01", ["News"])];

  it("lists the shop's posts newest first, leaving out ones dated ahead", () => {
    shareSitePages(pages);
    const html = renderToStaticMarkup(h(BlogPostsSection, { settings: {} }));
    expect([...html.matchAll(/data-blog-post="([^"]+)"/g)].map(m => m[1])).toEqual(["/page/b", "/page/a"]);
  });

  it("filters by the chosen tag and marks its button", () => {
    shareSitePages(pages);
    const html = renderToStaticMarkup(h(BlogPostsSection, { settings: { tag: "news", showTagFilter: true } }));
    expect([...html.matchAll(/data-blog-post="([^"]+)"/g)].map(m => m[1])).toEqual(["/page/a"]);
    expect(html).toMatch(/<a href="\?tag=News" aria-current="page"/);
  });

  it("keeps a section with its own typed cards showing those cards", () => {
    shareSitePages(pages);
    const html = renderToStaticMarkup(h(BlogPostsSection, { settings: { items: [{ id: "c", title: "Typed card", linkUrl: "/page/x" }] } }));
    expect(html).toContain("Typed card");
    expect(html).not.toContain("data-blog-post");
  });

  it("says so when there are no posts yet", () => {
    shareSitePages([]);
    expect(renderToStaticMarkup(h(BlogPostsSection, { settings: {} }))).toContain("No posts yet");
  });
});
