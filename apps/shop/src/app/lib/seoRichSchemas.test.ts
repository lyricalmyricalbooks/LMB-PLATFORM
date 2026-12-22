import { describe, it, expect } from 'vitest';
import {
  schemaTypeForShop,
  siteStructuredData,
  faqPageData,
  videoObjectData,
  eventStructuredData,
  serviceStructuredData,
  blogPostingData,
  googleProductCategoryFor,
} from './bookSeo';

describe('seoRichSchemas (Pillar 1)', () => {
  it('keeps a photo address whole, reads a site-relative one, and never fails over a bad one', () => {
    const post = (image: string) => (blogPostingData({ headline: 'Notes', url: 'https://x.com/page/notes', publisherName: 'Press', datePublished: '2026-12-01', image }) as any).image;
    expect(post('https://files.example/o/cover.jpg?alt=media&token=t')).toBe('https://files.example/o/cover.jpg?alt=media&token=t');
    expect(post('/photos/cover.jpg')).toBe('https://x.com/photos/cover.jpg');
    expect(post('https://')).toBeUndefined();
    expect(post('data:image/png;base64,AAAA')).toBeUndefined();
    const event = eventStructuredData({ name: 'Launch', startDate: '2026-12-01', url: 'https://x.com/events?event=abcdef', image: '/photos/launch.jpg?v=2' }) as any;
    expect(event.image).toBe('https://x.com/photos/launch.jpg?v=2');
  });

  it('maps shop verticals cleanly to Schema.org LocalBusiness/Store subtypes', () => {
    expect(schemaTypeForShop(undefined)).toBe('BookStore');
    expect(schemaTypeForShop('books')).toBe('BookStore');
    expect(schemaTypeForShop('hair')).toBe('HairSalon');
    expect(schemaTypeForShop('clothing')).toBe('ClothingStore');
    expect(schemaTypeForShop('jewelry')).toBe('JewelryStore');
    expect(schemaTypeForShop('wellness')).toBe('HealthAndBeautyBusiness');
    expect(schemaTypeForShop('prints')).toBe('Store');
  });

  it('emits LocalBusiness hours, geo, service catalog, and SearchAction on WebSite', () => {
    const [org, site]: any[] = siteStructuredData({
      name: 'Studio North',
      url: 'https://studionorth.example',
      sells: 'hair',
      telephone: '+1-416-555-0100',
      priceRange: '$$',
      geo: { lat: 43.65, lng: -79.38 },
      openingHours: [{ days: ['Tuesday', 'Wednesday'], opens: '10:00', closes: '18:00' }],
      services: [{ name: 'Precision Cut', price: 85, currency: 'CAD' }],
      searchUrlTemplate: 'https://studionorth.example/?q={search_term_string}',
    });
    expect(org['@type']).toBe('HairSalon');
    expect(org.telephone).toBe('+1-416-555-0100');
    expect(org.geo).toMatchObject({ '@type': 'GeoCoordinates', latitude: 43.65, longitude: -79.38 });
    expect(org.openingHoursSpecification).toHaveLength(1);
    expect(org.hasOfferCatalog.itemListElement[0].price).toBe('85.00');
    expect(site.potentialAction['@type']).toBe('SearchAction');
  });

  it('builds FAQPage, VideoObject, Event, Service, BlogPosting, and Product Taxonomy schemas', () => {
    expect(faqPageData([])).toBeNull();
    expect(faqPageData([{ question: 'Sewn binding?', answer: 'Yes, Smyth-sewn.' }])?.mainEntity).toHaveLength(1);
    expect(videoObjectData({ name: 'Flip-through', thumbnailUrl: 'https://x.com/t.jpg', contentUrl: 'https://x.com/v.mp4' })?.['@type']).toBe('VideoObject');
    expect(eventStructuredData({ name: 'Book Launch', startDate: '2026-12-15T19:00:00Z', url: 'https://x.com/events', price: 0 })?.['@type']).toBe('Event');
    expect(serviceStructuredData({ name: 'Consultation', url: 'https://x.com/book', providerName: 'Studio', price: 60 })?.['@type']).toBe('Service');
    expect(blogPostingData({ headline: 'Print Notes', url: 'https://x.com/journal/print-notes', publisherName: 'Press', datePublished: '2026-12-01', wordCount: 450 })?.['@type']).toBe('BlogPosting');
    expect(googleProductCategoryFor({ productType: 'clothing' }, 'clothing')).toBe('Apparel & Accessories > Clothing');
    expect(googleProductCategoryFor({}, 'books')).toBe('Media > Books');
  });
});
