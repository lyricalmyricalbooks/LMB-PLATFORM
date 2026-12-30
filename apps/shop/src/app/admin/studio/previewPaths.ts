// Where each page template is on the storefront, for the canvas and for the pictures in All pages. Pure.
import { productHref } from "../../lib/productHref";
import { NEWEST_POST } from "../../features/site/journalPreview";
import type { AfterPaying } from "../../features/site/previewSampleCart";
import { parseAltSurface } from "../../features/site/templateAlternates";

export type PathContext = { productSlug?: string; collectionSlug?: string; sharedPageSlug?: string | null; pages: { slug: string; status?: string }[]; /** The blog: its newest post instead of its list. */ blogPost?: boolean; /** Checkout: the page a shopper sees after paying, by how the order stands; none before paying. */ after?: AfterPaying | null; /** Checkout before paying, with something wrong (previewCheckoutTrouble.ts). */ trouble?: string | null };

const FIXED: Record<string, string> = {
  storefront: "/?catalog=true", cartPage: "/checkout", page404: "/studio-missing-page", wishlistPage: "/wishlist", accountPage: "/account", trackingPage: "/track",
  bookingsPage: "/book", eventsPage: "/events", classesPage: "/classes", supportPage: "/support", membershipPage: "/membership", rentalsPage: "/rentals", setsPage: "/sets", journalPage: "/journal",
};

/** Settings, words and parts that are only on the thank-you page, after paying. */
const AFTER_PAYING = /^(showThanksOffer$|co(Thanks|Continue$|OrderNumber|Success|TrackOrder|OrderPlaced|OrderConfirmed|Offer|Account|Pending|PaymentInstructions|CheckEmail|Finalizing|Confirm|PaymentProcessing|PreviousPaid)|checkout(Success|ThanksOffer|ShopCard|Friend|TrackOrder|Continue|AccountOffer|PaymentInstructions))/;
export const showsAfterPaying = (key: string) => AFTER_PAYING.test(key);
/** Those only one of these pages has. The rest ("Thank you", the order number) are on every one, so the page shown stays. */
const ONLY_WHEN: [RegExp, AfterPaying][] = [
  [/^(coOrderPlaced|coPending|coPaymentInstructions|coCheckEmail|checkoutPaymentInstructions)/, "later"],
  [/^(coPaymentProcessing|coFinalizing)/, "processing"],
  [/^coConfirmingSlow/, "slow"], [/^coConfirmingUnverified/, "unsure"], [/^coConfirming/, "checking"], [/^coPreviousPaid/, "again"],
  [/^(coOrderConfirmed|coConfirmationSent|coOffer|showThanksOffer|checkoutThanksOffer|checkoutShopCard|checkoutFriend)/, "paid"],
];
export const afterPayingAs = (key: string): AfterPaying | undefined => ONLY_WHEN.find(([test]) => test.test(key))?.[1];

/** The address Studio previews `template` at, without `preview=true`. */
export function previewPath(template: { id: string; pageSlug?: string }, ctx: PathContext): string {
  if (template.id === "journalPage" && ctx.blogPost) return `/journal/${NEWEST_POST}`;
  // previewSampleCart.ts › PREVIEW_ORDER_ID and afterPayingFrom
  if (template.id === "cartPage" && ctx.after) return `/checkout?success=true&order_id=sample${ctx.after === "paid" ? "" : `&state=${ctx.after}`}`;
  if (template.id === "cartPage" && ctx.trouble) return `/checkout?state=${ctx.trouble}`;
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
