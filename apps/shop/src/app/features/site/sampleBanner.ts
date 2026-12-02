/**
 * A starter's banner still as the starter wrote it (`sample: true` until the owner edits or keeps it) shows only in the
 * preview: its lines belong to the made-up sample brand (plan "Starters on a real shop", part 2, 1 December 2026).
 */
export const SAMPLE_BANNER_TYPES = new Set(["MarqueeSection"]);
export const sampleBanner = (section: any): boolean => section?.sample === true && SAMPLE_BANNER_TYPES.has(section?.type);
