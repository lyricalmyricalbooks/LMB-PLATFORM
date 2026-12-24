export const FEED_FILE: string;
export const UNNAMED_SHOP: string;
export function feedShopName(settings: any): string;
export interface MerchantFeedItem {
  id: string; groupId: string; title: string; description: string; link: string; image: string; additionalImages: string[];
  price: string; salePrice: string; saleDates: string; availability: "in_stock" | "out_of_stock" | "preorder" | "backorder";
  /** What the shelf file says; '' when the item isn't in it. */
  shelf: "" | "in_stock" | "limited_availability" | "out_of_stock";
  availabilityDate: string; gtin: string; brand: string; condition: string; googleCategory: string; productType: string; bundle: boolean; creators: string[];
  /** An AI wrote these words, so Google is told. */
  aiTitle?: boolean; aiDescription?: boolean;
  kind: string; size?: string; color?: string; material?: string; gender?: string; ageGroup?: string;
}
export interface MerchantFeedSkip { id: string; title: string; reason: string }
export function shopDate(now?: Date): string;
export function releaseArrived(scheduleDate: unknown, now?: Date): boolean;
export function unitPrice(book: any, variant: any, now?: Date): number;
export function preorderDate(book: any, now?: Date): string | null;
export function stockOf(book: any, variantId?: string | null): number;
export function bundleStock(book: any, getBook: (id: string) => any): number;
export function isbn13(value: unknown): string;
export function gtinOf(value: unknown): string;
export function detailAttributes(book: any): { color: string; material: string; pattern: string; gender: string; ageGroup: string };
export function kindOf(book: any): string;
export function variantAttributes(variant: any): { size: string; color: string; material: string };
export function apparelAudience(book: any): { gender: string; ageGroup: string };
export function creatorNames(book: any): string[];
export function isLive(book: any, now?: Date): boolean;
export function plain(value: unknown): string;
export function cut(text: string, max: number): string;
export function merchantFeedItems(siteUrl: string, books: any[], options?: { shopName?: string; now?: Date; productBase?: "books" | "products"; currency?: string; typeCategory?: (typeId: string) => string; aiWrote?: (book: any, field: "title" | "description" | "metaDescription") => boolean }): { items: MerchantFeedItem[]; skipped: MerchantFeedSkip[] };
export function merchantFeedXml(siteUrl: string, items: MerchantFeedItem[], options?: { shopName?: string }): string;
export function wasPrice(book: any, now?: Date): number;
export const SHELF_FILE: string;
export interface ShelfSettings { on: boolean; code: string; codeDone: boolean; locationId: string }
export function shelfSettings(saved: any): ShelfSettings;
export function shelfItems(items: MerchantFeedItem[]): MerchantFeedItem[];
export function shelfFeedXml(siteUrl: string, items: MerchantFeedItem[], saved: any, options?: { shopName?: string }): string;
export const SOCIAL_FEED_FILE: string;
export function socialFeedCsv(items: MerchantFeedItem[]): string;
export const PRODUCT_LIST_FILE: string;
export function listPhoto(siteUrl: string, url: string, copies?: { url?: string; w?: number }[]): string;
export function listItems(siteUrl: string, items: MerchantFeedItem[], books: any[]): MerchantFeedItem[];
export function productListXml(siteUrl: string, items: MerchantFeedItem[], options?: { shopName?: string }): string;
export function feedTimeZone(): string;
export function shopOffset(day: string): string;
export function googleCategory(format: unknown, kind?: string, own?: string): string;
