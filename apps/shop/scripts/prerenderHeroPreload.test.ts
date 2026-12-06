import { describe, it, expect } from 'vitest';
import { injectHeroPreload } from './prerenderHtml.mjs';

describe('prerenderHeroPreload (Pillar 4)', () => {
  it('injects fetchpriority="high" image preload once and skips data URLs', () => {
    const base = '<!DOCTYPE html><html><head><title>Book</title></head><body></body></html>';
    const withPreload = injectHeroPreload(base, 'https://cdn.example.com/cover.webp');
    expect(withPreload).toContain('<link rel="preload" as="image" fetchpriority="high" href="https://cdn.example.com/cover.webp">');
    // Idempotent on second pass
    expect(injectHeroPreload(withPreload, 'https://cdn.example.com/cover.webp')).toBe(withPreload);
    // Skips data URLs
    expect(injectHeroPreload(base, 'data:image/png;base64,abc')).toBe(base);
  });
});
