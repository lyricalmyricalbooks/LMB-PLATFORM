import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeContentExport } from "./contentMigrator.js";

describe("newsletter & blog content migrator (M4)", () => {
  it("imports Ghost-style JSON exports and strips script tags", () => {
    const json = JSON.stringify({
      db: [{
        data: {
          posts: [
            {
              title: "Studio Notes",
              slug: "studio-notes",
              html: "<p>Hello press</p><script>alert(1)</script>",
              custom_excerpt: "Inside the print room",
              feature_image: "https://cdn.example.com/studio.jpg",
              status: "published",
              published_at: "2026-10-01T10:00:00Z",
              tags: [{ name: "Print" }],
            },
          ],
        },
      }],
    });

    const res = normalizeContentExport(json, { origin: "https://oldpress.example" });
    assert.equal(res.format, "json");
    assert.equal(res.posts.length, 1);
    assert.equal(res.posts[0].body, "<p>Hello press</p>");
    assert.deepEqual(res.redirects, [{ from: "/studio-notes", to: "/journal/studio-notes", status: 301 }]);
  });

  it("imports RSS/Atom XML feeds and CSV blog exports", () => {
    const rss = `<?xml version="1.0"?><rss><channel><item><title>Autumn Launch</title><link>https://oldpress.example/p/autumn-launch</link><description><![CDATA[<p>Read more</p>]]></description><pubDate>Tue, 01 Dec 2026 12:00:00 GMT</pubDate><category>News</category></item></channel></rss>`;
    const feedRes = normalizeContentExport(rss, { origin: "https://oldpress.example" });
    assert.equal(feedRes.format, "feed");
    assert.equal(feedRes.posts[0].slug, "autumn-launch");
    assert.equal(feedRes.redirects[0].from, "/p/autumn-launch");

    const csv = [
      "Title,Slug,Body,Date,Tags",
      "Paper Guide,paper-guide,<p>120gsm cotton</p>,2026-11-15T00:00:00Z,\"paper, print\"",
    ].join("\n");
    const csvRes = normalizeContentExport(csv);
    assert.equal(csvRes.format, "csv");
    assert.equal(csvRes.posts.length, 1);
    assert.equal(csvRes.redirects[0].to, "/journal/paper-guide");
  });
});
