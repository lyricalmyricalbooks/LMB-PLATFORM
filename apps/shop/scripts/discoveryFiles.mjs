// The two files search engines and AI agents read beside the sitemap: agent-commerce.json (only while the shop lets AI
// tools read it) and IndexNow's proof-of-ownership key with the list of pages the page refresh tells search engines about.
import { createHash } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const INDEXNOW_FILE = '.indexnow.json';
/** Public by design: IndexNow only proves the site's owner put the file there. */
export const indexNowKey = (siteUrl) => createHash('sha256').update(`${siteUrl}:indexnow`).digest('hex').slice(0, 32);

const unescapeXml = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** [{ loc, lastmod }] from a sitemap this build wrote; lastmod is "YYYY-MM-DD" or null. */
export function sitemapPages(xml) {
  return [...String(xml).matchAll(/<url>\s*<loc>([^<]*)<\/loc>(?:\s*<lastmod>([^<]*)<\/lastmod>)?/g)]
    .map(([, loc, lastmod]) => ({ loc: unescapeXml(loc), lastmod: lastmod || null }));
}

/** Writes (or removes) the discovery files in `dist`. `manifest` is null when the shop keeps AI tools away. */
export function writeDiscoveryFiles({ dist, siteUrl, sitemapXml, manifest }) {
  const commerce = resolve(dist, 'agent-commerce.json');
  if (manifest) writeFileSync(commerce, JSON.stringify(manifest));
  else rmSync(commerce, { force: true });
  const key = indexNowKey(siteUrl);
  writeFileSync(resolve(dist, `${key}.txt`), key);
  writeFileSync(resolve(dist, INDEXNOW_FILE), JSON.stringify({ key, urls: sitemapPages(sitemapXml) }));
}
