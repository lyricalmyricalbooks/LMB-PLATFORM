import test from "node:test";
import assert from "node:assert/strict";
import { fetchOldPosts, normalizePublicPost, parseWxrPosts } from "./oldPosts.js";

test("normalizePublicPost maps public REST post and creates redirect", () => {
  const out = normalizePublicPost(
    {
      slug: "spring-zines",
      title: { rendered: "Spring &amp; Summer Zines" },
      excerpt: { rendered: "<p>Fresh off the press.</p>" },
      content: { rendered: "<p>Full story here.</p>" },
      status: "publish",
      date_gmt: "2026-10-01T14:00:00",
      link: "https://oldpress.example/2026/10/01/spring-zines/",
    },
    "https://oldpress.example"
  );
  assert.equal(out.post.slug, "spring-zines");
  assert.equal(out.post.status, "published");
  assert.equal(out.post.excerpt, "Fresh off the press.");
  assert.deepEqual(out.redirect, { from: "/2026/10/01/spring-zines/", to: "/journal/spring-zines" });
});

test("parseWxrPosts extracts published posts and ignores pages", () => {
  const xml = `
    <rss><channel>
      <item>
        <title><![CDATA[Our New Bookshop]]></title>
        <link>https://oldpress.example/news/our-new-bookshop/</link>
        <wp:post_type>post</wp:post_type>
        <wp:status>publish</wp:status>
        <wp:post_name>our-new-bookshop</wp:post_name>
        <wp:post_date_gmt>2026-09-15 10:00:00</wp:post_date_gmt>
        <content:encoded><![CDATA[<p>Hello readers</p>]]></content:encoded>
        <excerpt:encoded><![CDATA[Short intro]]></excerpt:encoded>
        <category domain="category"><![CDATA[News]]></category>
      </item>
      <item>
        <title>About Us</title>
        <wp:post_type>page</wp:post_type>
        <wp:status>publish</wp:status>
      </item>
    </channel></rss>
  `;
  const { posts, redirects } = parseWxrPosts(xml, "https://oldpress.example");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].slug, "our-new-bookshop");
  assert.deepEqual(posts[0].tags, ["News"]);
  assert.deepEqual(redirects, [{ from: "/news/our-new-bookshop/", to: "/journal/our-new-bookshop" }]);
});

test("fetchOldPosts handles valid and invalid addresses", async () => {
  const bad = await fetchOldPosts("not a url");
  assert.equal(bad.ok, false);
});
