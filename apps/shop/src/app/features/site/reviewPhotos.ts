// Photos in reviews (improvements plan, item 42): what the shop shows and what the write-a-review form sends. The server
// (functions/reviewPhotos.js) draws every photo again, keeps it private and waits for the owner.
import type { Review } from "../../lib/reviews";

export const MAX_REVIEW_PHOTOS = 3;
/** What the photo picker offers. An iPhone turns its own format into a JPEG for this list. */
export const REVIEW_PHOTO_TYPES = "image/jpeg,image/png,image/webp";
const SEND_EDGE = 2000;

export type ReviewPhoto = { src: string; small?: string; w?: number; h?: number };
export type SentPhoto = { type: string; data: string };

/** The photos of a review the shop may show: only web addresses, three at most. */
export function shownPhotos(review: Pick<Review, "photos">): ReviewPhoto[] {
  return (Array.isArray(review?.photos) ? review.photos : []).filter((p) => /^(https:|blob:|data:image\/|\/)/.test(String(p?.src || ""))).slice(0, MAX_REVIEW_PHOTOS);
}

/** The reviews for the photo row: a pinned one first, then the better rated, then the newest. */
export function photoReviews<T extends Pick<Review, "photos" | "featured" | "rating" | "createdAt">>(reviews: T[], count = 3): T[] {
  return reviews.filter((r) => shownPhotos(r).length)
    .sort((a, b) => Number(b.featured === true) - Number(a.featured === true) || b.rating - a.rating || String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, count);
}

/** "March" for a purchase in the last year, "March 2025" for an older one, "" when it isn't known. */
export function monthBought(month: string | undefined, locale: string, now = new Date()): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month || "");
  if (!m) return "";
  const ago = (now.getUTCFullYear() - Number(m[1])) * 12 + now.getUTCMonth() + 1 - Number(m[2]);
  return new Intl.DateTimeFormat(locale, { month: "long", ...(ago > 10 ? { year: "numeric" as const } : {}), timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
}

/** A smaller JPEG copy of the photo, ready to send. Throws when the browser can't open the picture. */
export async function photoToSend(file: Blob): Promise<SentPhoto> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, SEND_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.85);
    if (!url.startsWith("data:image/jpeg;base64,")) throw new Error("no jpeg");
    return { type: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
  } finally {
    bitmap.close?.();
  }
}

/** Studio only: stand-in photo reviews so the row can be seen and edited before anyone has sent one. */
export function samplePhotoReviews(photo: string): Review[] {
  if (!photo) return [];
  const one = (id: string, authorName: string, rating: number, body: string): Review => ({ id, bookId: "", authorName, rating, body, status: "approved", createdAt: "", boughtMonth: "2026-03", photos: [{ src: photo }] });
  return [one("sample-1", "Priya", 5, "The colour is deeper than on screen. It lives by my kettle now."), one("sample-2", "Sam", 4, "Smaller than I pictured, which suits my windowsill."), one("sample-3", "Mina", 5, "Bought one, went back for two more.")];
}
