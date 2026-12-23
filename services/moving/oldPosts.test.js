import test from "node:test";
import assert from "node:assert/strict";
import { fetchOldPosts, normalizePublicPost, parseWxrPosts, readOldPosts } from "./oldPosts.js";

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

const nothing = { getJson: async () => null, getText: async () => null, getPage: async () => null };

test("readOldPosts reads a public post list with its tags and cover", async () => {
  const list = [{ slug: "hello", link: "https://moth.example/2025/hello/", title: { rendered: "Hello &amp; welcome" }, content: { rendered: "<p>Hi</p>" }, excerpt: { rendered: "<p>Hi</p>" }, date_gmt: "2025-02-01T10:00:00", _embedded: { "wp:featuredmedia": [{ source_url: "https://moth.example/a.jpg" }], "wp:term": [[{ name: "Uncategorized" }, { name: "News" }]] } }];
  const out = await readOldPosts("moth.example", { ...nothing, getJson: async (url) => (/wp\/v2\/posts.*page=1$/.test(url) ? list : null) });
  assert.deepEqual(out.posts, [{ title: "Hello & welcome", slug: "hello", html: "<p>Hi</p>", excerpt: "Hi", cover: "https://moth.example/a.jpg", tags: ["News"], date: "2025-02-01T10:00:00.000Z", oldPath: "/2025/hello/" }]);
});

test("readOldPosts reads a blog page that answers as data, page after page, on the same site only", async () => {
  const item = (n) => ({ title: `Post ${n}`, urlId: `2025/post-${n}`, fullUrl: `/journal/2025/post-${n}`, body: "<p>Words</p>", publishOn: 1735689600000, assetUrl: "https://cdn.example/p.jpg" });
  const site = {
    "https://moth.example/journal?format=json": { collection: { typeName: "blog-basic-grid" }, items: [item(1)], pagination: { nextPage: true, nextPageUrl: "/journal?offset=9" } },
    "https://moth.example/journal?offset=9&format=json": { collection: { typeName: "blog-basic-grid" }, items: [item(2)], pagination: { nextPage: true, nextPageUrl: "https://elsewhere.example/x" } },
  };
  const out = await readOldPosts("moth.example", { ...nothing, blogs: ["/journal", "//evil.example"], getJson: async (url) => site[url] ?? null });
  assert.deepEqual(out.posts.map((p) => [p.slug, p.oldPath, p.cover]), [["post-1", "/journal/2025/post-1", "https://cdn.example/p.jpg"], ["post-2", "/journal/2025/post-2", "https://cdn.example/p.jpg"]]);
});

test("readOldPosts reads a post feed, skips a product feed, and opens the page when the feed only has the first lines", async () => {
  const atom = `<feed><entry><title>Fern &amp;amp; moth</title><link rel="alternate" type="text/html" href="https://moth.example/blogs/news/fern"/><published>2025-03-01T00:00:00Z</published><content type="html">&lt;p&gt;Whole words&lt;/p&gt;</content></entry></feed>`;
  const rss = `<rss><channel><item><title><![CDATA[Short one]]></title><link>https://moth.example/post/short-one</link><description><![CDATA[Just the start]]></description><pubDate>Sat, 01 Feb 2025 10:00:00 GMT</pubDate><category>Studio</category></item></channel></rss>`;
  const asked = [];
  const out = await readOldPosts("moth.example", {
    ...nothing, blogs: ["/blogs/news"], feeds: ["https://moth.example/collections/all.atom", "https://elsewhere.example/feed"],
    getText: async (url) => { asked.push(url); return { "https://moth.example/blogs/news.atom": atom, "https://moth.example/blog-feed.xml": rss }[url] ?? null; },
    getPage: async () => "<main><h1>Short one</h1><p>Just the start, and then the rest of it.</p></main>",
  });
  assert.deepEqual(asked, ["https://moth.example/blogs/news.atom", "https://moth.example/blog-feed.xml", "https://moth.example/feed"]);
  assert.deepEqual(out.posts.map((p) => [p.title, p.slug, p.html, p.oldPath]), [
    ["Fern & moth", "fern", "<p>Whole words</p>", "/blogs/news/fern"],
    ["Short one", "short-one", "<p>Just the start, and then the rest of it.</p>", "/post/short-one"],
  ]);
  assert.deepEqual(out.posts[1].tags, ["Studio"]);
});

test("readOldPosts answers an empty list for a shop with no posts", async () => {
  assert.deepEqual(await readOldPosts("moth.example", nothing), { ok: true, host: "moth.example", posts: [] });
});
