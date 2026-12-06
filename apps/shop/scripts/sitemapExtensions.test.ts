import { describe, it, expect } from 'vitest';
import { sitemapArtifacts, splitSitemapIndex } from './sitemapData.mjs';

describe('sitemapExtensions (Pillar 2)', () => {
  it('emits journal posts, events, classes, hreflang alternates, and video tags when enabled', () => {
    const res = sitemapArtifacts(
      'https://press.example',
      [{ id: 'b1', slug: 'winter', status: 'published', photos: [{ url: 'https://press.example/a.jpg' }], videoUrl: 'https://press.example/v.mp4' }],
      [],
      [],
      {},
      {
        journalPosts: [{ slug: 'launch-notes', status: 'published', updatedAt: '2026-12-01' }],
        events: [{ id: 'ev1', status: 'published' }],
        classes: [{ id: 'cl1', status: 'published' }],
        bilingual: true,
        includeVideos: true,
      },
    );
    expect(res.xml).toContain('https://press.example/journal/launch-notes');
    expect(res.xml).toContain('https://press.example/events');
    expect(res.xml).toContain('https://press.example/classes');
    expect(res.xml).toContain('hreflang="fr-CA"');
    expect(res.xml).toContain('hreflang="x-default"');
    expect(res.xml).toContain('<video:content_loc>https://press.example/v.mp4</video:content_loc>');
  });

  it('splits large URL sets into sharded sitemaps and a sitemapindex', () => {
    const res = splitSitemapIndex(['https://press.example/a', 'https://press.example/b', 'https://press.example/c'], 'https://press.example', 2);
    expect(res.shards).toHaveLength(2);
    expect(res.indexXml).toContain('<sitemapindex');
    expect(res.indexXml).toContain('https://press.example/sitemap-1.xml');
    expect(res.indexXml).toContain('https://press.example/sitemap-2.xml');
  });
});
