import { describe, it, expect } from 'vitest';
import { sitemapArtifacts, splitSitemapIndex } from './sitemapData.mjs';

describe('sitemapExtensions (Pillar 2)', () => {
  it('emits journal posts, events, classes, hreflang alternates, and video tags when enabled', () => {
    const res = sitemapArtifacts(
      'https://press.example',
      [{ id: 'b1', slug: 'winter', status: 'published', photos: [{ url: 'https://press.example/a.jpg' }], videoUrl: 'https://press.example/v.mp4' }],
      [],
      [],
      { eventsLive: true, eventsLiveUntil: '2999-01-01T00:00:00Z', classesLive: true, bookingsLive: false },
      {
        journalPosts: [{ slug: 'launch-notes', status: 'published', updatedAt: '2026-12-01' }],
        bilingual: true,
        includeVideos: true,
      },
    );
    expect(res.xml).toContain('<loc>https://press.example/journal</loc>');
    expect(res.xml).toContain('https://press.example/journal/launch-notes');
    expect(res.xml).not.toContain('https://press.example/book<');
    expect(res.xml).toContain('https://press.example/events');
    expect(res.xml).toContain('https://press.example/classes');
    expect(res.xml).toContain('hreflang="fr-CA"');
    expect(res.xml).toContain('hreflang="x-default"');
    expect(res.xml).toContain('<video:content_loc>https://press.example/v.mp4</video:content_loc>');
  });

  it('leaves out pages that are off, events that are over and a journal with nothing published', () => {
    const { xml } = sitemapArtifacts('https://press.example', [], [], [], { eventsLive: true, eventsLiveUntil: '2020-01-01T00:00:00Z' }, { journalPosts: [{ slug: 'draft', status: 'draft' }] });
    for (const path of ['events', 'classes', 'book', 'journal']) expect(xml).not.toContain(`https://press.example/${path}`);
  });

  it('splits large URL sets into sharded sitemaps and a sitemapindex', () => {
    const res = splitSitemapIndex(['https://press.example/a', 'https://press.example/b', 'https://press.example/c'], 'https://press.example', 2);
    expect(res.shards).toHaveLength(2);
    expect(res.indexXml).toContain('<sitemapindex');
    expect(res.indexXml).toContain('https://press.example/sitemap-1.xml');
    expect(res.indexXml).toContain('https://press.example/sitemap-2.xml');
  });
});
