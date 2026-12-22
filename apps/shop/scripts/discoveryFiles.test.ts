import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { indexNowKey, sitemapPages, writeDiscoveryFiles } from "./discoveryFiles.mjs";

const dist = mkdtempSync(path.join(tmpdir(), "discovery-"));
afterAll(() => rmSync(dist, { recursive: true, force: true }));
const xml = `<urlset>
  <url>
    <loc>https://moth.example/</loc>
    <lastmod>2026-12-01</lastmod>
  </url>
  <url>
    <loc>https://moth.example/books/a&amp;b</loc>
  </url>
</urlset>`;

describe("discovery files", () => {
  it("reads each page and its date from the sitemap", () => {
    expect(sitemapPages(xml)).toEqual([
      { loc: "https://moth.example/", lastmod: "2026-12-01" },
      { loc: "https://moth.example/books/a&b", lastmod: null },
    ]);
  });

  it("writes the shop summary and the key file, and takes the summary away when AI tools are kept out", () => {
    const key = indexNowKey("https://moth.example");
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    writeDiscoveryFiles({ dist, siteUrl: "https://moth.example", sitemapXml: xml, manifest: { schemaVersion: "1.0" } });
    expect(existsSync(path.join(dist, "agent-commerce.json"))).toBe(true);
    expect(readFileSync(path.join(dist, `${key}.txt`), "utf8")).toBe(key);
    expect(JSON.parse(readFileSync(path.join(dist, ".indexnow.json"), "utf8")).urls).toHaveLength(2);
    writeDiscoveryFiles({ dist, siteUrl: "https://moth.example", sitemapXml: xml, manifest: null });
    expect(existsSync(path.join(dist, "agent-commerce.json"))).toBe(false);
  });
});
