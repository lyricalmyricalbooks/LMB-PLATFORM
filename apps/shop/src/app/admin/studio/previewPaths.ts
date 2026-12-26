// Where each page template is on the storefront, for the canvas and for the pictures in All pages. Pure.
import { productHref } from "../../lib/productHref";
import { NEWEST_POST } from "../../features/site/journalPreview";
import { parseAltSurface } from "../../features/site/templateAlternates";

export type PathContext = { productSlug?: string; collectionSlug?: string; sharedPageSlug?: string | null; pages: { slug: string; status?: string }[]; /** The blog: its newest post instead of its list. */ blogPost?: boolean; /** Checkout: the thank-you page a shopper sees after paying. */ paid?: boolean };

const FIXED: Record<string, string> = {
  storefront: "/?catalog=true", cartPage: "/checkout", page404: "/studio-missing-page", wishlistPage: "/wishlist", accountPage: "/account", trackingPage: "/track",
  bookingsPage: "/book", eventsPage: "/events", classesPage: "/classes", supportPage: "/support", membershipPage: "/membership", rentalsPage: "/rentals", setsPage: "/sets", journalPage: "/journal",
};

/** Settings, words and parts that are only on the thank-you page, after paying. */
const AFTER_PAYING = /^(showThanksOffer$|co(Thanks|Continue$|OrderNumber|Success|TrackOrder|OrderPlaced|OrderConfirmed|Offer|Account)|checkout(Success|ThanksOffer|Friend|TrackOrder|Continue|AccountOffer|PaymentInstructions))/;
export const showsAfterPaying = (key: string) => AFTER_PAYING.test(key);

/** The address Studio previews `template` at, without `preview=true`. */
export function previewPath(template: { id: string; pageSlug?: string }, ctx: PathContext): string {
  if (template.id === "journalPage" && ctx.blogPost) return `/journal/${NEWEST_POST}`;
  if (template.id === "cartPage" && ctx.paid) return "/checkout?success=true&order_id=sample"; // previewSampleCart.ts › PREVIEW_ORDER_ID
  if (FIXED[template.id]) return FIXED[template.id];
  // "template=default" keeps the default layout even for a book or category that uses an alternate.
  const alt = parseAltSurface(template.id), base = alt?.base || template.id;
  if (base === "productPage") return `${productHref(ctx.productSlug || "")}?template=${alt ? alt.id : "default"}`;
  if (base === "collectionPage") return `/collections/${ctx.collectionSlug}?template=${alt ? alt.id : "default"}`;
  if (template.id === "page") {
    const { pages, sharedPageSlug: last } = ctx;
    return `/page/${(last && pages.some(p => p.slug === last) ? last : pages.find(p => p.status === "published")?.slug) || ""}`;
  }
  return template.pageSlug ? `/page/${template.pageSlug}` : "/";
}
