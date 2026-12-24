// The designer's preview of a blog with nothing written yet: a few posts, so its layouts can be seen before the first one.
// Real posts take their place as soon as there is one. Only a real designer preview gets these (bookTimePreview.ts), never
// a shopper, and never a sample shop on the public website.
import type { JournalPost } from "../../../shared/journalPosts";
import { isBookingPreview, isShopDemo } from "./bookTimePreview";

const SAMPLES: [title: string, excerpt: string, tags: string[]][] = [
  ["Your newest post shows here", "A sample, so you can see the layout. Your own posts take its place.", ["News"]],
  ["How it is made", "Show the work behind one thing you sell.", ["Behind the scenes"]],
  ["What to give this season", "A short list of things from the shop, and who they suit.", ["Ideas"]],
  ["A visit to the workshop", "Photos and a few lines are enough.", ["Behind the scenes"]],
  ["New in the shop", "What arrived, and why you chose it.", ["News"]],
];
const DATES = ["2026-11-20", "2026-11-06", "2026-10-23", "2026-10-09", "2026-09-25"];
const BODY = "<p>This is a sample post. Write your own under Pages, and it shows here with its photo.</p><h2>A heading breaks up a longer post</h2><p>Say what is new, how something is made, or what you would recommend. Short paragraphs read best on a phone.</p><blockquote>One line worth reading twice.</blockquote><p>End with what a reader can do next: look at a product, come to an event or write to you.</p>";

/** The designer's "Each post": the shop's newest post, or a sample one until there is one. */
export const NEWEST_POST = "sample-1";
export const showsSamplePosts = () => isBookingPreview() && !isShopDemo();

const photoOf = (book: any): string => book?.photos?.[0]?.url || book?.coverImage || "";
const homePhotos = (design: any): string[] =>
  [...JSON.stringify([design?.hero, design?.heroPage?.sections]).matchAll(/"\w*(?:image|photo|poster)\w*":"((?:https?:\/)?\/[^"]+)"/gi)].map((m) => m[1]);
/** Their photos are the shop's own: its products', else the home page's. */
export function samplePosts(books: any[] = [], design?: any): JournalPost[] {
  const own = books.map(photoOf).filter(Boolean), photos = own.length ? own : homePhotos(design);
  return SAMPLES.map(([title, excerpt, tags], i) => ({
    id: `sample-${i + 1}`, slug: `sample-${i + 1}`, title, excerpt, tags, body: BODY, status: "published" as const,
    publishedAt: `${DATES[i]}T15:00:00.000Z`, coverImage: photos.length ? photos[i % photos.length] : undefined,
  }));
}
